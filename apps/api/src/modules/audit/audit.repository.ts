import pg from "pg";
import { query } from "../../config/database.js";
import { serializeAuditLog } from "../../shared/utils/serialize.js";
import { AuditLogEntry } from "../../shared/types/index.js";
import { QueryAuditLogsInput } from "../../shared/validations/index.js";

export interface CreateAuditLogParams {
  hotelId: string;
  actorId?: string | null;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}

export class AuditRepository {
  async insert(
    params: CreateAuditLogParams,
    client?: pg.PoolClient,
  ): Promise<AuditLogEntry> {
    const sql = `
      INSERT INTO audit_logs ("hotelId", "actorId", "actorRole", action, "entityType", "entityId", metadata)
      VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
      RETURNING *
    `;
    const values = [
      params.hotelId,
      params.actorId ?? null,
      params.actorRole,
      params.action,
      params.entityType,
      params.entityId,
      JSON.stringify(params.metadata ?? {}),
    ];

    const res = client ? await client.query(sql, values) : await query(sql, values);
    return serializeAuditLog(res.rows[0]);
  }

  async findAll(
    hotelId: string,
    filters: QueryAuditLogsInput,
  ): Promise<{ items: AuditLogEntry[]; total: number }> {
    const conditions = [`"hotelId" = $1`];
    const params: unknown[] = [hotelId];
    let idx = 2;

    if (filters.entityType) {
      conditions.push(`"entityType" = $${idx++}`);
      params.push(filters.entityType);
    }
    if (filters.action) {
      conditions.push(`action ILIKE $${idx++}`);
      params.push(`%${filters.action}%`);
    }

    const whereClause = conditions.join(" AND ");
    const offset = (filters.page - 1) * filters.limit;

    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM audit_logs WHERE ${whereClause}`,
      params,
    );
    const total = Number(countRes.rows[0]?.count ?? 0);

    const rowsRes = await query(
      `SELECT * FROM audit_logs
       WHERE ${whereClause}
       ORDER BY "createdAt" DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, filters.limit, offset],
    );

    return {
      items: rowsRes.rows.map(serializeAuditLog),
      total,
    };
  }
}

export const auditRepository = new AuditRepository();
