import pg from "pg";
import { query } from "../../config/database.js";
import { serializeAllocation } from "../../shared/utils/serialize.js";
import type { RoomAllocation } from "../../shared/types/index.js";

const ALLOC_SELECT = `
  SELECT ra.*, r."roomNumber" AS "roomNumber"
  FROM room_allocations ra
  JOIN rooms r ON r.id = ra."roomId"
`;

export class AllocationsRepository {
  async findActiveByReservationId(
    hotelId: string,
    reservationId: string,
    client?: pg.PoolClient,
  ): Promise<RoomAllocation | null> {
    const sql = `
      ${ALLOC_SELECT}
      WHERE ra."hotelId" = $1
        AND ra."reservationId" = $2
        AND ra."releasedAt" IS NULL
      LIMIT 1
    `;
    const res = client
      ? await client.query(sql, [hotelId, reservationId])
      : await query(sql, [hotelId, reservationId]);
    return res.rows[0] ? serializeAllocation(res.rows[0]) : null;
  }

  async create(
    params: {
      hotelId: string;
      reservationId: string;
      roomId: string;
      assignedRangeStart: Date;
      assignedRangeEnd: Date;
      assignedBy: string | null;
      notes?: string;
    },
    client?: pg.PoolClient,
  ): Promise<RoomAllocation> {
    const sql = `
      INSERT INTO room_allocations (
        "hotelId", "reservationId", "roomId", "assignedRangeStart", "assignedRangeEnd", "assignedBy", notes
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id
    `;
    const values = [
      params.hotelId,
      params.reservationId,
      params.roomId,
      params.assignedRangeStart,
      params.assignedRangeEnd,
      params.assignedBy,
      params.notes ?? null,
    ];
    const res = client ? await client.query(sql, values) : await query(sql, values);
    const full = await this.findById(params.hotelId, res.rows[0].id, client);
    return full!;
  }

  async findById(
    hotelId: string,
    id: string,
    client?: pg.PoolClient,
  ): Promise<RoomAllocation | null> {
    const sql = `${ALLOC_SELECT} WHERE ra.id = $1 AND ra."hotelId" = $2 LIMIT 1`;
    const res = client
      ? await client.query(sql, [id, hotelId])
      : await query(sql, [id, hotelId]);
    return res.rows[0] ? serializeAllocation(res.rows[0]) : null;
  }

  async release(
    hotelId: string,
    allocationId: string,
    releasedBy: string | null,
    client?: pg.PoolClient,
  ): Promise<void> {
    const sql = `
      UPDATE room_allocations
      SET "releasedAt" = NOW(), "releasedBy" = $1
      WHERE id = $2 AND "hotelId" = $3 AND "releasedAt" IS NULL
    `;
    if (client) {
      await client.query(sql, [releasedBy, allocationId, hotelId]);
    } else {
      await query(sql, [releasedBy, allocationId, hotelId]);
    }
  }
}

export const allocationsRepository = new AllocationsRepository();
