import { withTransaction } from "../../config/database.js";
import { AppError } from "../../shared/errors/AppError.js";
import { ErrorCodes } from "../../shared/errors/errorCodes.js";
import { auditService } from "../audit/audit.service.js";
import { roomsRepository } from "../rooms/rooms.repository.js";
import {
  roomIssuesRepository,
  RoomIssuesRepository,
} from "./roomIssues.repository.js";
import type { RoomIssue, StaffRole } from "../../shared/types/index.js";
import type {
  CreateRoomIssueInput,
  QueryRoomIssuesInput,
  ResolveRoomIssueInput,
} from "../../shared/validations/index.js";

export class RoomIssuesService {
  constructor(
    private readonly repo: RoomIssuesRepository = roomIssuesRepository,
  ) {}

  async listIssues(
    hotelId: string,
    filters: QueryRoomIssuesInput,
  ): Promise<RoomIssue[]> {
    return this.repo.findAll(hotelId, filters);
  }

  async createIssue(
    hotelId: string,
    input: CreateRoomIssueInput,
    actor: { id: string; role: StaffRole },
  ): Promise<RoomIssue> {
    return withTransaction(async (client) => {
      const room = await roomsRepository.findRoomById(
        hotelId,
        input.roomId,
        client,
      );
      if (!room) {
        throw AppError.notFound(
          `Room ${input.roomId} not found`,
          ErrorCodes.ROOM_NOT_FOUND,
        );
      }

      const issue = await this.repo.create(hotelId, input, actor.id, client);

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "room_issue.created",
          entityType: "room_issue",
          entityId: issue.id,
          metadata: {
            roomId: room.id,
            roomNumber: room.roomNumber,
            type: issue.type,
            severity: issue.severity,
          },
        },
        client,
      );

      return issue;
    });
  }

  async resolveIssue(
    hotelId: string,
    issueId: string,
    input: ResolveRoomIssueInput,
    actor: { id: string; role: StaffRole },
  ): Promise<RoomIssue> {
    return withTransaction(async (client) => {
      const existing = await this.repo.findById(hotelId, issueId, client);
      if (!existing) {
        throw AppError.notFound(
          `Room issue ${issueId} not found`,
          ErrorCodes.ROOM_ISSUE_NOT_FOUND,
        );
      }
      if (existing.status !== "open") {
        throw AppError.conflict(
          `Room issue is already ${existing.status}`,
          ErrorCodes.INVALID_STATUS_TRANSITION,
        );
      }

      const updated = await this.repo.resolve(
        hotelId,
        issueId,
        input,
        actor.id,
        client,
      );

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: `room_issue.${input.status}`,
          entityType: "room_issue",
          entityId: issueId,
          metadata: {
            roomNumber: existing.roomNumber,
            resolutionNotes: input.resolutionNotes ?? null,
          },
        },
        client,
      );

      return updated!;
    });
  }
}

export const roomIssuesService = new RoomIssuesService();
