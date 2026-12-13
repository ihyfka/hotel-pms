import pg from "pg";
import { query } from "../../config/database.js";
import {
  serializeGuest,
  serializeReservation,
} from "../../shared/utils/serialize.js";
import type {
  Guest,
  Reservation,
  ReservationSource,
  ReservationStatus,
} from "../../shared/types/index.js";
import type { QueryReservationsInput } from "../../shared/validations/index.js";

const RESERVATION_SELECT = `
  SELECT
    res.*,
    rt.code AS "roomTypeCode",
    rt.name AS "roomTypeName",
    g.name AS "guestName",
    g.email AS "guestEmail",
    g.phone AS "guestPhone",
    (
      SELECT json_build_object(
        'id', ra.id,
        'hotelId', ra."hotelId",
        'reservationId', ra."reservationId",
        'roomId', ra."roomId",
        'roomNumber', r."roomNumber",
        'assignedRangeStart', ra."assignedRangeStart",
        'assignedRangeEnd', ra."assignedRangeEnd",
        'assignedBy', ra."assignedBy",
        'assignedAt', ra."assignedAt",
        'releasedAt', ra."releasedAt",
        'releasedBy', ra."releasedBy",
        'notes', ra.notes
      )
      FROM room_allocations ra
      JOIN rooms r ON r.id = ra."roomId"
      WHERE ra."reservationId" = res.id
        AND ra."releasedAt" IS NULL
      LIMIT 1
    ) AS "activeAllocation"
  FROM reservations res
  JOIN room_tiers rt ON rt.id = res."roomTypeId"
  JOIN guests g ON g.id = res."guestId"
`;

export class ReservationsRepository {
  async findOrCreateGuest(
    hotelId: string,
    params: { name: string; email?: string; phone?: string },
    client?: pg.PoolClient,
  ): Promise<Guest> {
    const email = params.email?.trim().toLowerCase() || null;
    const phone = params.phone?.trim() || null;

    const findSql = `
      SELECT * FROM guests
      WHERE "hotelId" = $1
        AND (
          ($2::text IS NOT NULL AND LOWER(email) = $2)
          OR ($3::text IS NOT NULL AND phone = $3)
        )
      ORDER BY "createdAt" ASC
      LIMIT 1
    `;
    const existingRes = client
      ? await client.query(findSql, [hotelId, email, phone])
      : await query(findSql, [hotelId, email, phone]);

    if (existingRes.rows[0]) {
      const existing = existingRes.rows[0];
      const updateSql = `
        UPDATE guests
        SET name = COALESCE(NULLIF($1, ''), name),
            email = COALESCE($2, email),
            phone = COALESCE($3, phone),
            "updatedAt" = NOW()
        WHERE id = $4
        RETURNING *
      `;
      const updated = client
        ? await client.query(updateSql, [params.name, email, phone, existing.id])
        : await query(updateSql, [params.name, email, phone, existing.id]);
      return serializeGuest(updated.rows[0]);
    }

    const insertSql = `
      INSERT INTO guests ("hotelId", name, email, phone)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;
    const inserted = client
      ? await client.query(insertSql, [hotelId, params.name, email, phone])
      : await query(insertSql, [hotelId, params.name, email, phone]);
    return serializeGuest(inserted.rows[0]);
  }

  async listGuests(hotelId: string): Promise<Guest[]> {
    const res = await query(
      `SELECT g.*, COUNT(res.id)::int AS "stayCount"
       FROM guests g
       LEFT JOIN reservations res ON res."guestId" = g.id AND res."hotelId" = g."hotelId"
       WHERE g."hotelId" = $1
       GROUP BY g.id
       ORDER BY g."createdAt" DESC`,
      [hotelId],
    );
    return res.rows.map((row: any) => ({
      ...serializeGuest(row),
      stayCount: Number(row.stayCount ?? 0),
    }));
  }

  async getGuestWithHistory(hotelId: string, guestId: string) {
    const guestRes = await query(
      `SELECT * FROM guests WHERE id = $1 AND "hotelId" = $2 LIMIT 1`,
      [guestId, hotelId],
    );
    if (!guestRes.rows[0]) return null;

    const staysRes = await query(
      `${RESERVATION_SELECT}
       WHERE res."hotelId" = $1 AND res."guestId" = $2
       ORDER BY res."checkInDate" DESC`,
      [hotelId, guestId],
    );
    return {
      guest: serializeGuest(guestRes.rows[0]),
      reservations: staysRes.rows.map(serializeReservation),
    };
  }

  async expireStalePending(
    hotelId: string,
    client?: pg.PoolClient,
  ): Promise<number> {
    const sql = `
      UPDATE reservations
      SET status = 'expired', "expiresAt" = NULL, "updatedAt" = NOW()
      WHERE "hotelId" = $1
        AND status = 'pending_payment'
        AND "expiresAt" <= NOW()
    `;
    const res = client
      ? await client.query(sql, [hotelId])
      : await query(sql, [hotelId]);
    return res.rowCount ?? 0;
  }

  async findAll(
    hotelId: string,
    filters: QueryReservationsInput,
  ): Promise<{ items: Reservation[]; total: number }> {
    await this.expireStalePending(hotelId);

    const conditions = [`res."hotelId" = $1`];
    const params: unknown[] = [hotelId];
    let idx = 2;

    if (filters.status) {
      conditions.push(`res.status = $${idx++}`);
      params.push(filters.status);
    }
    if (filters.roomTypeId) {
      conditions.push(`res."roomTypeId" = $${idx++}`);
      params.push(filters.roomTypeId);
    }
    if (filters.search) {
      conditions.push(
        `(res."reservationNumber" ILIKE $${idx} OR g.name ILIKE $${idx} OR g.email ILIKE $${idx} OR g.phone ILIKE $${idx})`,
      );
      params.push(`%${filters.search}%`);
      idx++;
    }

    const whereClause = conditions.join(" AND ");
    const offset = (filters.page - 1) * filters.limit;

    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*) AS count
       FROM reservations res
       JOIN guests g ON g.id = res."guestId"
       WHERE ${whereClause}`,
      params,
    );
    const total = Number(countRes.rows[0]?.count ?? 0);

    const rowsRes = await query(
      `${RESERVATION_SELECT}
       WHERE ${whereClause}
       ORDER BY res."createdAt" DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, filters.limit, offset],
    );

    return {
      items: rowsRes.rows.map(serializeReservation),
      total,
    };
  }

  async findById(
    hotelId: string,
    id: string,
    client?: pg.PoolClient,
  ): Promise<Reservation | null> {
    await this.expireStalePending(hotelId, client);
    const sql = `${RESERVATION_SELECT} WHERE res.id = $1 AND res."hotelId" = $2 LIMIT 1`;
    const res = client
      ? await client.query(sql, [id, hotelId])
      : await query(sql, [id, hotelId]);
    return res.rows[0] ? serializeReservation(res.rows[0]) : null;
  }

  async findByIdRaw(
    hotelId: string,
    id: string,
    client?: pg.PoolClient,
  ): Promise<Reservation | null> {
    const sql = `${RESERVATION_SELECT} WHERE res.id = $1 AND res."hotelId" = $2 LIMIT 1`;
    const res = client
      ? await client.query(sql, [id, hotelId])
      : await query(sql, [id, hotelId]);
    return res.rows[0] ? serializeReservation(res.rows[0]) : null;
  }

  async findByNumberAndContact(
    hotelId: string,
    reservationNumber: string,
    contact: string,
  ): Promise<Reservation | null> {
    await this.expireStalePending(hotelId);
    const normalizedContact = contact.trim().toLowerCase();
    const res = await query(
      `${RESERVATION_SELECT}
       WHERE res."hotelId" = $1
         AND UPPER(res."reservationNumber") = UPPER($2)
         AND (LOWER(g.email) = $3 OR g.phone = $4)
       LIMIT 1`,
      [hotelId, reservationNumber.trim(), normalizedContact, contact.trim()],
    );
    return res.rows[0] ? serializeReservation(res.rows[0]) : null;
  }

  async create(
    params: {
      hotelId: string;
      reservationNumber: string;
      roomTypeId: string;
      guestId: string;
      checkInDate: string;
      checkOutDate: string;
      source: ReservationSource;
      totalAmount: string;
      amountPaid: string;
      balanceDue: string;
      status: ReservationStatus;
      expiresAt: Date | null;
      rescheduledFromId?: string | null;
      specialRequests?: string | null;
      createdBy?: string | null;
    },
    client?: pg.PoolClient,
  ): Promise<Reservation> {
    const confirmedAt = params.status === "confirmed" ? new Date() : null;
    const sql = `
      INSERT INTO reservations (
        "hotelId", "reservationNumber", "roomTypeId", "guestId",
        "checkInDate", "checkOutDate", source,
        "totalAmount", "amountPaid", "balanceDue",
        status, "expiresAt", "rescheduledFromId", "specialRequests",
        "createdBy", "confirmedAt"
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING id
    `;
    const values = [
      params.hotelId,
      params.reservationNumber,
      params.roomTypeId,
      params.guestId,
      params.checkInDate,
      params.checkOutDate,
      params.source,
      params.totalAmount,
      params.amountPaid,
      params.balanceDue,
      params.status,
      params.expiresAt,
      params.rescheduledFromId ?? null,
      params.specialRequests ?? null,
      params.createdBy ?? null,
      confirmedAt,
    ];
    const res = client ? await client.query(sql, values) : await query(sql, values);
    return (await this.findByIdRaw(params.hotelId, res.rows[0].id, client))!;
  }

  async updateStatus(
    hotelId: string,
    id: string,
    status: ReservationStatus,
    extra: {
      cancellationReason?: string | null;
      rescheduledToId?: string | null;
    } = {},
    client?: pg.PoolClient,
  ): Promise<Reservation> {
    const sets = [`status = $1`, `"updatedAt" = NOW()`];
    const values: unknown[] = [status];
    let idx = 2;

    if (status !== "pending_payment") {
      sets.push(`"expiresAt" = NULL`);
    }
    if (status === "confirmed") sets.push(`"confirmedAt" = COALESCE("confirmedAt", NOW())`);
    if (status === "checked_in") sets.push(`"checkedInAt" = NOW()`);
    if (status === "checked_out") sets.push(`"checkedOutAt" = NOW()`);
    if (status === "cancelled") {
      sets.push(`"cancelledAt" = NOW()`);
      if (extra.cancellationReason !== undefined) {
        sets.push(`"cancellationReason" = $${idx++}`);
        values.push(extra.cancellationReason);
      }
      if (extra.rescheduledToId !== undefined) {
        sets.push(`"rescheduledToId" = $${idx++}`);
        values.push(extra.rescheduledToId);
      }
    }
    if (status === "no_show") sets.push(`"noShowAt" = NOW()`);

    values.push(id, hotelId);
    const sql = `
      UPDATE reservations
      SET ${sets.join(", ")}
      WHERE id = $${idx++} AND "hotelId" = $${idx++}
      RETURNING id
    `;
    if (client) {
      await client.query(sql, values);
    } else {
      await query(sql, values);
    }
    return (await this.findByIdRaw(hotelId, id, client))!;
  }

  async recomputeFinancials(
    hotelId: string,
    reservationId: string,
    client: pg.PoolClient,
  ): Promise<Reservation> {
    const sql = `
      WITH paid AS (
        SELECT COALESCE(SUM(amount), 0)::numeric(12,2) AS total_paid
        FROM payments
        WHERE "hotelId" = $1
          AND "reservationId" = $2
          AND status = 'succeeded'
      )
      UPDATE reservations r
      SET "amountPaid" = paid.total_paid,
          "balanceDue" = GREATEST(0, r."totalAmount" - paid.total_paid),
          "updatedAt" = NOW()
      FROM paid
      WHERE r.id = $2 AND r."hotelId" = $1
      RETURNING r.id
    `;
    await client.query(sql, [hotelId, reservationId]);
    return (await this.findByIdRaw(hotelId, reservationId, client))!;
  }

  async findDueForNoShow(
    hotelId: string,
    todayDate: string,
    client: pg.PoolClient,
  ): Promise<Reservation[]> {
    const res = await client.query(
      `${RESERVATION_SELECT}
       WHERE res."hotelId" = $1
         AND res.status = 'confirmed'
         AND res."checkInDate" < $2::date`,
      [hotelId, todayDate],
    );
    return res.rows.map(serializeReservation);
  }
}

export const reservationsRepository = new ReservationsRepository();
