import pg from "pg";
import { query } from "../../config/database.js";
import { serializeRoomIssue } from "../../shared/utils/serialize.js";
import type { RoomIssue } from "../../shared/types/index.js";
import type {
  CreateRoomIssueInput,
  QueryRoomIssuesInput,
  ResolveRoomIssueInput,
} from "../../shared/validations/index.js";

const ISSUE_SELECT = `
  SELECT
    ri.*,
    r."roomNumber" AS "roomNumber",
    rep.name AS "reportedByName",
    resv.name AS "resolvedByName"
  FROM room_issues ri
  JOIN rooms r ON r.id = ri."roomId"
  LEFT JOIN users rep ON rep.id = ri."reportedBy"
  LEFT JOIN users resv ON resv.id = ri."resolvedBy"
`;

export class RoomIssuesRepository {
  async findAll(
    hotelId: string,
    filters: QueryRoomIssuesInput,
  ): Promise<RoomIssue[]> {
    const conditions = [`ri."hotelId" = $1`];
    const params: unknown[] = [hotelId];
    let idx = 2;

    if (filters.roomId) {
      conditions.push(`ri."roomId" = $${idx++}`);
      params.push(filters.roomId);
    }
    if (filters.status) {
      conditions.push(`ri.status = $${idx++}`);
      params.push(filters.status);
    }
    if (filters.severity) {
      conditions.push(`ri.severity = $${idx++}`);
      params.push(filters.severity);
    }
    if (filters.type) {
      conditions.push(`ri.type = $${idx++}`);
      params.push(filters.type);
    }

    const res = await query(
      `${ISSUE_SELECT} WHERE ${conditions.join(" AND ")} ORDER BY ri."reportedAt" DESC`,
      params,
    );
    return res.rows.map(serializeRoomIssue);
  }

  async findById(
    hotelId: string,
    issueId: string,
    client?: pg.PoolClient,
  ): Promise<RoomIssue | null> {
    const sql = `${ISSUE_SELECT} WHERE ri.id = $1 AND ri."hotelId" = $2 LIMIT 1`;
    const res = client
      ? await client.query(sql, [issueId, hotelId])
      : await query(sql, [issueId, hotelId]);
    return res.rows[0] ? serializeRoomIssue(res.rows[0]) : null;
  }

  async create(
    hotelId: string,
    input: CreateRoomIssueInput,
    reportedBy: string,
    client?: pg.PoolClient,
  ): Promise<RoomIssue> {
    const sql = `
      INSERT INTO room_issues ("hotelId", "roomId", type, severity, description, status, "reportedBy")
      VALUES ($1, $2, $3, $4, $5, 'open', $6)
      RETURNING id
    `;
    const res = client
      ? await client.query(sql, [
          hotelId,
          input.roomId,
          input.type,
          input.severity,
          input.description,
          reportedBy,
        ])
      : await query(sql, [
          hotelId,
          input.roomId,
          input.type,
          input.severity,
          input.description,
          reportedBy,
        ]);
    const issue = await this.findById(hotelId, res.rows[0].id, client);
    return issue!;
  }

  async resolve(
    hotelId: string,
    issueId: string,
    input: ResolveRoomIssueInput,
    resolvedBy: string,
    client?: pg.PoolClient,
  ): Promise<RoomIssue | null> {
    const sql = `
      UPDATE room_issues
      SET status = $1,
          "resolvedBy" = $2,
          "resolvedAt" = NOW(),
          "resolutionNotes" = $3,
          "updatedAt" = NOW()
      WHERE id = $4 AND "hotelId" = $5
      RETURNING id
    `;
    const res = client
      ? await client.query(sql, [
          input.status,
          resolvedBy,
          input.resolutionNotes ?? null,
          issueId,
          hotelId,
        ])
      : await query(sql, [
          input.status,
          resolvedBy,
          input.resolutionNotes ?? null,
          issueId,
          hotelId,
        ]);
    if (!res.rows[0]) return null;
    return this.findById(hotelId, issueId, client);
  }
}

export const roomIssuesRepository = new RoomIssuesRepository();
