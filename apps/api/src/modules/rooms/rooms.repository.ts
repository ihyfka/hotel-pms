import pg from "pg";
import { query } from "../../config/database.js";
import {
  serializeRoom,
  serializeRoomTier,
} from "../../shared/utils/serialize.js";
import { multiplyMoney } from "../../shared/utils/money.js";
import {
  HousekeepingStatus,
  OccupancyStatus,
  Room,
  RoomTier,
  TierAvailability,
} from "../../shared/types/index.js";
import {
  QueryRoomsInput,
  UpdateRoomTierInput,
} from "../../shared/validations/index.js";

const ROOM_SELECT = `
  SELECT
    r.*,
    rt.code AS "roomTypeCode",
    rt.name AS "roomTypeName",
    rt."basePrice" AS "basePrice",
    EXISTS (
      SELECT 1 FROM room_issues ri
      WHERE ri."roomId" = r.id
        AND ri."hotelId" = r."hotelId"
        AND ri.severity = 'high'
        AND ri.status = 'open'
    ) AS "outOfOrder",
    (
      SELECT COUNT(*)::int FROM room_issues ri
      WHERE ri."roomId" = r.id
        AND ri."hotelId" = r."hotelId"
        AND ri.status = 'open'
    ) AS "openIssuesCount",
    (
      SELECT json_build_object(
        'reservationId', res.id,
        'reservationNumber', res."reservationNumber",
        'guestName', g.name,
        'status', res.status,
        'checkInDate', res."checkInDate"::text,
        'checkOutDate', res."checkOutDate"::text
      )
      FROM room_allocations ra
      JOIN reservations res ON res.id = ra."reservationId"
      JOIN guests g ON g.id = res."guestId"
      WHERE ra."roomId" = r.id
        AND ra."hotelId" = r."hotelId"
        AND ra."releasedAt" IS NULL
        AND res.status IN ('confirmed', 'checked_in')
      ORDER BY ra."assignedAt" DESC
      LIMIT 1
    ) AS "activeReservation"
  FROM rooms r
  JOIN room_tiers rt ON rt.id = r."roomTypeId"
`;

export class RoomsRepository {
  async findTiers(hotelId: string): Promise<RoomTier[]> {
    const res = await query(
      `SELECT * FROM room_tiers WHERE "hotelId" = $1 ORDER BY "basePrice" ASC`,
      [hotelId],
    );
    return res.rows.map(serializeRoomTier);
  }

  async findTierById(
    hotelId: string,
    tierId: string,
    client?: pg.PoolClient,
  ): Promise<RoomTier | null> {
    const sql = `SELECT * FROM room_tiers WHERE id = $1 AND "hotelId" = $2 LIMIT 1`;
    const res = client
      ? await client.query(sql, [tierId, hotelId])
      : await query(sql, [tierId, hotelId]);
    return res.rows[0] ? serializeRoomTier(res.rows[0]) : null;
  }

  async updateTier(
    hotelId: string,
    tierId: string,
    input: UpdateRoomTierInput,
    client?: pg.PoolClient,
  ): Promise<RoomTier | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (input.name !== undefined) {
      fields.push(`name = $${idx++}`);
      values.push(input.name);
    }
    if (input.description !== undefined) {
      fields.push(`description = $${idx++}`);
      values.push(input.description);
    }
    if (input.basePrice !== undefined) {
      fields.push(`"basePrice" = $${idx++}`);
      values.push(input.basePrice.toFixed(2));
    }
    if (input.amenities !== undefined) {
      fields.push(`amenities = $${idx++}::jsonb`);
      values.push(JSON.stringify(input.amenities));
    }
    fields.push(`"updatedAt" = NOW()`);

    values.push(tierId, hotelId);
    const sql = `
      UPDATE room_tiers
      SET ${fields.join(", ")}
      WHERE id = $${idx++} AND "hotelId" = $${idx++}
      RETURNING *
    `;
    const res = client
      ? await client.query(sql, values)
      : await query(sql, values);
    return res.rows[0] ? serializeRoomTier(res.rows[0]) : null;
  }

  async findAllRooms(hotelId: string, filters: QueryRoomsInput): Promise<Room[]> {
    const conditions = [`r."hotelId" = $1`];
    const params: unknown[] = [hotelId];
    let idx = 2;

    if (filters.floor !== undefined) {
      conditions.push(`r.floor = $${idx++}`);
      params.push(filters.floor);
    }
    if (filters.roomTypeId) {
      conditions.push(`r."roomTypeId" = $${idx++}`);
      params.push(filters.roomTypeId);
    }
    if (filters.occupancy) {
      conditions.push(`r.occupancy = $${idx++}`);
      params.push(filters.occupancy);
    }
    if (filters.housekeeping) {
      conditions.push(`r.housekeeping = $${idx++}`);
      params.push(filters.housekeeping);
    }
    if (filters.isBlocked !== undefined) {
      conditions.push(`r."isBlocked" = $${idx++}`);
      params.push(filters.isBlocked);
    }
    if (filters.search) {
      conditions.push(`r."roomNumber" ILIKE $${idx++}`);
      params.push(`%${filters.search}%`);
    }

    const sql = `
      ${ROOM_SELECT}
      WHERE ${conditions.join(" AND ")}
      ORDER BY r.floor ASC, r."roomNumber" ASC
    `;
    const res = await query(sql, params);
    let rooms = res.rows.map(serializeRoom);
    if (filters.outOfOrder !== undefined) {
      rooms = rooms.filter((rm) => rm.outOfOrder === filters.outOfOrder);
    }
    return rooms;
  }

  async findRoomById(
    hotelId: string,
    roomId: string,
    client?: pg.PoolClient,
  ): Promise<Room | null> {
    const sql = `${ROOM_SELECT} WHERE r.id = $1 AND r."hotelId" = $2 LIMIT 1`;
    const res = client
      ? await client.query(sql, [roomId, hotelId])
      : await query(sql, [roomId, hotelId]);
    return res.rows[0] ? serializeRoom(res.rows[0]) : null;
  }

  async updateHousekeeping(
    hotelId: string,
    roomId: string,
    housekeeping: HousekeepingStatus,
    client?: pg.PoolClient,
  ): Promise<Room | null> {
    const sql = `
      UPDATE rooms SET housekeeping = $1, "updatedAt" = NOW()
      WHERE id = $2 AND "hotelId" = $3
      RETURNING id
    `;
    const res = client
      ? await client.query(sql, [housekeeping, roomId, hotelId])
      : await query(sql, [housekeeping, roomId, hotelId]);
    if (!res.rows[0]) return null;
    return this.findRoomById(hotelId, roomId, client);
  }

  async updateBlock(
    hotelId: string,
    roomId: string,
    isBlocked: boolean,
    client?: pg.PoolClient,
  ): Promise<Room | null> {
    const sql = `
      UPDATE rooms SET "isBlocked" = $1, "updatedAt" = NOW()
      WHERE id = $2 AND "hotelId" = $3
      RETURNING id
    `;
    const res = client
      ? await client.query(sql, [isBlocked, roomId, hotelId])
      : await query(sql, [isBlocked, roomId, hotelId]);
    if (!res.rows[0]) return null;
    return this.findRoomById(hotelId, roomId, client);
  }

  async updateOccupancyAndHousekeeping(
    hotelId: string,
    roomId: string,
    occupancy: OccupancyStatus,
    housekeeping?: HousekeepingStatus,
    client?: pg.PoolClient,
  ): Promise<Room | null> {
    const sql = housekeeping
      ? `UPDATE rooms SET occupancy = $1, housekeeping = $2, "updatedAt" = NOW() WHERE id = $3 AND "hotelId" = $4 RETURNING id`
      : `UPDATE rooms SET occupancy = $1, "updatedAt" = NOW() WHERE id = $2 AND "hotelId" = $3 RETURNING id`;
    const params = housekeeping
      ? [occupancy, housekeeping, roomId, hotelId]
      : [occupancy, roomId, hotelId];
    const res = client
      ? await client.query(sql, params)
      : await query(sql, params);
    if (!res.rows[0]) return null;
    return this.findRoomById(hotelId, roomId, client);
  }

  /**
   * Dynamic Nightly Availability (no decrement counters):
   * For every night in [checkInDate, checkOutDate), count reservations in
   * ('confirmed', 'checked_in') or ('pending_payment' with expiresAt > NOW()).
   */
  async getDynamicTierAvailability(
    hotelId: string,
    checkInDate: string,
    checkOutDate: string,
    client?: pg.PoolClient,
  ): Promise<TierAvailability[]> {
    const sql = `
      WITH stay_nights AS (
        SELECT generate_series($2::date, ($3::date - interval '1 day')::date, interval '1 day')::date AS night
      ),
      tier_night_counts AS (
        SELECT
          rt.id AS "roomTypeId",
          sn.night,
          COUNT(res.id)::int AS "activeCount"
        FROM room_tiers rt
        CROSS JOIN stay_nights sn
        LEFT JOIN reservations res
          ON res."hotelId" = rt."hotelId"
          AND res."roomTypeId" = rt.id
          AND res."checkInDate" <= sn.night
          AND res."checkOutDate" > sn.night
          AND (
            res.status IN ('confirmed', 'checked_in')
            OR (res.status = 'pending_payment' AND res."expiresAt" > NOW())
          )
        WHERE rt."hotelId" = $1
        GROUP BY rt.id, sn.night
      ),
      peak_counts AS (
        SELECT "roomTypeId", COALESCE(MAX("activeCount"), 0)::int AS "maxActiveCount"
        FROM tier_night_counts
        GROUP BY "roomTypeId"
      )
      SELECT
        rt.*,
        COALESCE(pc."maxActiveCount", 0)::int AS "maxActiveCount"
      FROM room_tiers rt
      LEFT JOIN peak_counts pc ON pc."roomTypeId" = rt.id
      WHERE rt."hotelId" = $1
      ORDER BY rt."basePrice" ASC
    `;

    const res = client
      ? await client.query(sql, [hotelId, checkInDate, checkOutDate])
      : await query(sql, [hotelId, checkInDate, checkOutDate]);

    const dIn = new Date(`${checkInDate}T00:00:00Z`);
    const dOut = new Date(`${checkOutDate}T00:00:00Z`);
    const nights = Math.max(
      1,
      Math.round((dOut.getTime() - dIn.getTime()) / (1000 * 60 * 60 * 24)),
    );

    return res.rows.map((row: any) => {
      const tier = serializeRoomTier(row);
      const capacityPool = tier.physicalRoomCount + tier.overbookingAllowance;
      const availableCount = Math.max(
        0,
        capacityPool - Number(row.maxActiveCount ?? 0),
      );

      return {
        roomTypeId: tier.id,
        code: tier.code,
        name: tier.name,
        description: tier.description,
        basePrice: tier.basePrice,
        capacity: tier.capacity,
        amenities: tier.amenities,
        physicalRoomCount: tier.physicalRoomCount,
        availableCount,
        nights,
        totalAmount: multiplyMoney(tier.basePrice, nights),
      };
    });
  }

  async findAllocatableRoomsForTier(
    hotelId: string,
    roomTypeId: string,
    checkInDate: string,
    checkOutDate: string,
    client?: pg.PoolClient,
  ): Promise<Room[]> {
    const startIso = `${checkInDate}T14:00:00Z`;
    const endIso = `${checkOutDate}T11:00:00Z`;
    const sql = `
      ${ROOM_SELECT}
      WHERE r."hotelId" = $1
        AND r."roomTypeId" = $2
        AND NOT EXISTS (
          SELECT 1 FROM room_allocations ra
          WHERE ra."roomId" = r.id
            AND ra."releasedAt" IS NULL
            AND tstzrange(ra."assignedRangeStart", COALESCE(ra."releasedAt", ra."assignedRangeEnd"), '[)')
                && tstzrange($3::timestamptz, $4::timestamptz, '[)')
        )
      ORDER BY r.floor ASC, r."roomNumber" ASC
    `;

    const res = client
      ? await client.query(sql, [hotelId, roomTypeId, startIso, endIso])
      : await query(sql, [hotelId, roomTypeId, startIso, endIso]);
    return res.rows.map(serializeRoom);
  }
}

export const roomsRepository = new RoomsRepository();
