import pg from "pg";
import { query } from "../../config/database.js";
import { serializePayment } from "../../shared/utils/serialize.js";
import type { Payment } from "../../shared/types/index.js";

export class PaymentsRepository {
  async findByReservationId(
    hotelId: string,
    reservationId: string,
    client?: pg.PoolClient,
  ): Promise<Payment[]> {
    const sql = `
      SELECT * FROM payments
      WHERE "hotelId" = $1 AND "reservationId" = $2
      ORDER BY "createdAt" DESC
    `;
    const res = client
      ? await client.query(sql, [hotelId, reservationId])
      : await query(sql, [hotelId, reservationId]);
    return res.rows.map(serializePayment);
  }

  async findById(
    hotelId: string,
    paymentId: string,
    client?: pg.PoolClient,
  ): Promise<Payment | null> {
    const sql = `SELECT * FROM payments WHERE id = $1 AND "hotelId" = $2 LIMIT 1`;
    const res = client
      ? await client.query(sql, [paymentId, hotelId])
      : await query(sql, [paymentId, hotelId]);
    return res.rows[0] ? serializePayment(res.rows[0]) : null;
  }

  async findByProviderEventId(
    hotelId: string,
    providerEventId: string,
    client?: pg.PoolClient,
  ): Promise<Payment | null> {
    const sql = `
      SELECT * FROM payments
      WHERE "hotelId" = $1 AND "providerEventId" = $2
      LIMIT 1
    `;
    const res = client
      ? await client.query(sql, [hotelId, providerEventId])
      : await query(sql, [hotelId, providerEventId]);
    return res.rows[0] ? serializePayment(res.rows[0]) : null;
  }

  async findByProviderReference(
    hotelId: string,
    providerReference: string,
    client?: pg.PoolClient,
  ): Promise<Payment | null> {
    const sql = `
      SELECT * FROM payments
      WHERE "hotelId" = $1 AND "providerReference" = $2
      LIMIT 1
    `;
    const res = client
      ? await client.query(sql, [hotelId, providerReference])
      : await query(sql, [hotelId, providerReference]);
    return res.rows[0] ? serializePayment(res.rows[0]) : null;
  }
}

export const paymentsRepository = new PaymentsRepository();
