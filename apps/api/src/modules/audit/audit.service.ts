import pg from "pg";
import {
  auditRepository,
  AuditRepository,
  CreateAuditLogParams,
} from "./audit.repository.js";
import { QueryAuditLogsInput } from "../../shared/validations/index.js";
import { buildPaginatedResponse } from "../../shared/utils/pagination.js";

export class AuditService {
  constructor(private readonly repo: AuditRepository = auditRepository) {}

  async log(params: CreateAuditLogParams, client?: pg.PoolClient) {
    return this.repo.insert(params, client);
  }

  async listLogs(hotelId: string, filters: QueryAuditLogsInput) {
    const { items, total } = await this.repo.findAll(hotelId, filters);
    return buildPaginatedResponse(items, total, filters.page, filters.limit);
  }
}

export const auditService = new AuditService();
