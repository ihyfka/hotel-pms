import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import type { PoolClient } from "pg";
import { env } from "../../config/env.js";
import { pool, withTransaction } from "../../config/database.js";
import { AppError } from "../../shared/errors/AppError.js";
import { ErrorCodes } from "../../shared/errors/errorCodes.js";
import {
  serializeStaffInvite,
  serializeStaffUser,
} from "../../shared/utils/serialize.js";
import {
  AcceptInviteInput,
  CreateInviteInput,
  LoginInput,
  UpdateWorkerInput,
} from "../../shared/validations/index.js";
import { auditService } from "../audit/audit.service.js";
import type { StaffRole, StaffUser } from "../../shared/types/index.js";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

const ACCESS_TOKEN_TTL = "15m";
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export class AuthService {
  async login(input: LoginInput, hotelId: string) {
    const identifier = input.identifier.trim().toLowerCase();
    const res = await pool.query(
      `SELECT * FROM users
       WHERE "hotelId" = $1
         AND (LOWER(email) = $2 OR LOWER("workerId") = $2)
       LIMIT 1`,
      [hotelId, identifier],
    );

    if (res.rows.length === 0) {
      throw AppError.unauthorized(
        "Invalid worker ID/email or password",
        ErrorCodes.INVALID_CREDENTIALS,
      );
    }

    const row = res.rows[0];

    if (row.status === "suspended" || row.status === "deactivated") {
      throw AppError.forbidden(
        "Account is suspended or deactivated",
        ErrorCodes.ACCOUNT_SUSPENDED,
      );
    }

    if (row.status !== "active" || !row.passwordHash) {
      throw AppError.forbidden(
        "Account onboarding is incomplete. Please accept your invite first.",
        ErrorCodes.FORBIDDEN,
      );
    }

    if (!verifyPassword(input.password, row.passwordHash)) {
      throw AppError.unauthorized(
        "Invalid worker ID/email or password",
        ErrorCodes.INVALID_CREDENTIALS,
      );
    }

    const user = serializeStaffUser(row);
    const session = await withTransaction((client) =>
      this.createSession(client, user),
    );
    return { ...session, user };
  }

  async refreshSession(rawRefreshToken: string) {
    return withTransaction(async (client) => {
      const sessionRes = await client.query(
        `SELECT s.id AS "sessionId", u.*
         FROM sessions s
         JOIN users u ON u.id = s."userId" AND u."hotelId" = s."hotelId"
         WHERE s."refreshTokenHash" = $1
           AND s."revokedAt" IS NULL
           AND s."expiresAt" > NOW()
           AND u.status = 'active'
         FOR UPDATE OF s`,
        [hashToken(rawRefreshToken)],
      );
      if (sessionRes.rows.length === 0) {
        throw AppError.unauthorized(
          "Refresh token is invalid or expired",
          ErrorCodes.UNAUTHORIZED,
        );
      }

      const row = sessionRes.rows[0];
      const user = serializeStaffUser(row);
      const session = await this.rotateSession(client, user, row.sessionId);
      return { ...session, user };
    });
  }

  async logout(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) return;
    await pool.query(
      `DELETE FROM sessions WHERE "refreshTokenHash" = $1`,
      [hashToken(rawRefreshToken)],
    );
  }

  async getCurrentUser(userId: string, hotelId: string): Promise<StaffUser> {
    const res = await pool.query(
      `SELECT * FROM users WHERE id = $1 AND "hotelId" = $2 LIMIT 1`,
      [userId, hotelId],
    );
    if (res.rows.length === 0) {
      throw AppError.notFound("Staff user not found", ErrorCodes.NOT_FOUND);
    }
    return serializeStaffUser(res.rows[0]);
  }

  async createInvite(
    hotelId: string,
    input: CreateInviteInput,
    actor: { id: string; role: StaffRole },
  ) {
    const rawToken = crypto.randomBytes(24).toString("hex");
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    return withTransaction(async (client) => {
      const existing = await client.query(
        `SELECT id FROM users
         WHERE "hotelId" = $1 AND (LOWER(email) = $2 OR LOWER("workerId") = $3)
         LIMIT 1`,
        [hotelId, input.email.toLowerCase(), input.workerId.toLowerCase()],
      );
      if (existing.rows.length > 0) {
        throw AppError.conflict(
          "A staff member with this email or worker ID already exists",
          ErrorCodes.CONFLICT,
        );
      }

      const userRes = await client.query(
        `INSERT INTO users ("hotelId", "workerId", email, name, role, status)
         VALUES ($1, $2, $3, $4, $5, 'invited')
         RETURNING *`,
        [
          hotelId,
          input.workerId,
          input.email.toLowerCase(),
          input.name,
          input.role,
        ],
      );
      const userRow = userRes.rows[0];

      const inviteRes = await client.query(
        `INSERT INTO staff_invites ("hotelId", "userId", "workerId", email, name, role, "tokenHash", status, "invitedBy", "expiresAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8, $9)
         RETURNING *`,
        [
          hotelId,
          userRow.id,
          input.workerId,
          input.email.toLowerCase(),
          input.name,
          input.role,
          tokenHash,
          actor.id,
          expiresAt,
        ],
      );

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "worker.invite_created",
          entityType: "user",
          entityId: userRow.id,
          metadata: {
            workerId: input.workerId,
            email: input.email,
            role: input.role,
          },
        },
        client,
      );

      return {
        invite: serializeStaffInvite(inviteRes.rows[0]),
        inviteToken: rawToken,
        invitePath: `/staff/accept-invite?token=${rawToken}`,
      };
    });
  }

  async previewInvite(rawToken: string) {
    const tokenHash = hashToken(rawToken);
    const res = await pool.query(
      `SELECT * FROM staff_invites WHERE "tokenHash" = $1 LIMIT 1`,
      [tokenHash],
    );
    if (res.rows.length === 0) {
      throw AppError.notFound(
        "Invite token not found",
        ErrorCodes.INVITE_INVALID,
      );
    }

    const invite = res.rows[0];
    if (invite.status !== "pending") {
      throw AppError.conflict(
        `Invite has already been ${invite.status}`,
        ErrorCodes.INVITE_INVALID,
      );
    }
    if (new Date(invite.expiresAt) <= new Date()) {
      throw AppError.badRequest(
        "Invite token has expired",
        ErrorCodes.INVITE_EXPIRED,
      );
    }

    await pool.query(
      `UPDATE users SET status = 'pending_activation', "updatedAt" = NOW()
       WHERE id = $1 AND status = 'invited'`,
      [invite.userId],
    );

    return serializeStaffInvite(invite);
  }

  async acceptInvite(input: AcceptInviteInput) {
    const tokenHash = hashToken(input.token);
    const passwordHash = hashPassword(input.password);

    return withTransaction(async (client) => {
      const inviteRes = await client.query(
        `SELECT * FROM staff_invites WHERE "tokenHash" = $1 FOR UPDATE`,
        [tokenHash],
      );
      if (inviteRes.rows.length === 0) {
        throw AppError.notFound(
          "Invite token not found",
          ErrorCodes.INVITE_INVALID,
        );
      }

      const invite = inviteRes.rows[0];
      if (invite.status !== "pending") {
        throw AppError.conflict(
          `Invite has already been ${invite.status}`,
          ErrorCodes.INVITE_INVALID,
        );
      }
      if (new Date(invite.expiresAt) <= new Date()) {
        await client.query(
          `UPDATE staff_invites SET status = 'expired' WHERE id = $1`,
          [invite.id],
        );
        throw AppError.badRequest(
          "Invite token has expired",
          ErrorCodes.INVITE_EXPIRED,
        );
      }

      const userRes = await client.query(
        `UPDATE users
         SET "passwordHash" = $1, status = 'active', "updatedAt" = NOW()
         WHERE id = $2
         RETURNING *`,
        [passwordHash, invite.userId],
      );

      await client.query(
        `UPDATE staff_invites
         SET status = 'accepted', "acceptedAt" = NOW()
         WHERE id = $1`,
        [invite.id],
      );

      const user = serializeStaffUser(userRes.rows[0]);

      await auditService.log(
        {
          hotelId: user.hotelId,
          actorId: user.id,
          actorRole: user.role,
          action: "worker.invite_accepted",
          entityType: "user",
          entityId: user.id,
          metadata: { workerId: user.workerId },
        },
        client,
      );

      return { user };
    });
  }

  async listWorkers(hotelId: string) {
    const [usersRes, invitesRes] = await Promise.all([
      pool.query(
        `SELECT * FROM users WHERE "hotelId" = $1 ORDER BY "createdAt" ASC`,
        [hotelId],
      ),
      pool.query(
        `SELECT * FROM staff_invites WHERE "hotelId" = $1 ORDER BY "createdAt" DESC`,
        [hotelId],
      ),
    ]);

    return {
      workers: usersRes.rows.map(serializeStaffUser),
      invites: invitesRes.rows.map(serializeStaffInvite),
    };
  }

  async updateWorker(
    hotelId: string,
    targetUserId: string,
    input: UpdateWorkerInput,
    actor: { id: string; role: StaffRole },
  ): Promise<StaffUser> {
    return withTransaction(async (client) => {
      const existingRes = await client.query(
        `SELECT * FROM users WHERE id = $1 AND "hotelId" = $2 FOR UPDATE`,
        [targetUserId, hotelId],
      );
      if (existingRes.rows.length === 0) {
        throw AppError.notFound("Worker not found", ErrorCodes.NOT_FOUND);
      }

      const current = existingRes.rows[0];
      if (
        current.status === "deactivated" &&
        input.status &&
        input.status !== "deactivated"
      ) {
        throw AppError.conflict(
          "Deactivated accounts are terminal and cannot be reactivated",
          ErrorCodes.INVALID_STATUS_TRANSITION,
        );
      }

      const nextRole = input.role ?? current.role;
      const nextStatus = input.status ?? current.status;

      const updatedRes = await client.query(
        `UPDATE users
         SET role = $1, status = $2, "updatedAt" = NOW()
         WHERE id = $3 AND "hotelId" = $4
         RETURNING *`,
        [nextRole, nextStatus, targetUserId, hotelId],
      );

      if (nextRole !== current.role || nextStatus !== current.status) {
        await client.query(
          `DELETE FROM sessions WHERE "userId" = $1 AND "hotelId" = $2`,
          [targetUserId, hotelId],
        );
      }

      await auditService.log(
        {
          hotelId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "worker.updated",
          entityType: "user",
          entityId: targetUserId,
          metadata: {
            previousRole: current.role,
            newRole: nextRole,
            previousStatus: current.status,
            newStatus: nextStatus,
          },
        },
        client,
      );

      return serializeStaffUser(updatedRes.rows[0]);
    });
  }

  generateToken(user: StaffUser, sessionId: string): string {
    return jwt.sign(
      {
        id: user.id,
        hotelId: user.hotelId,
        sid: sessionId,
      },
      env.JWT_SECRET,
      { expiresIn: ACCESS_TOKEN_TTL, issuer: env.JWT_ISSUER },
    );
  }

  private async createSession(client: PoolClient, user: StaffUser) {
    const refreshToken = crypto.randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
    const result = await client.query<{ id: string }>(
      `INSERT INTO sessions ("hotelId", "userId", "expiresAt", "refreshTokenHash")
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [user.hotelId, user.id, expiresAt, hashToken(refreshToken)],
    );
    const sessionId = result.rows[0].id;
    return {
      token: this.generateToken(user, sessionId),
      refreshToken,
      refreshExpiresAt: expiresAt.toISOString(),
    };
  }

  private async rotateSession(
    client: PoolClient,
    user: StaffUser,
    sessionId: string,
  ) {
    const refreshToken = crypto.randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
    await client.query(
      `UPDATE sessions
       SET "refreshTokenHash" = $1, "expiresAt" = $2
       WHERE id = $3`,
      [hashToken(refreshToken), expiresAt, sessionId],
    );
    return {
      token: this.generateToken(user, sessionId),
      refreshToken,
      refreshExpiresAt: expiresAt.toISOString(),
    };
  }
}

export const authService = new AuthService();
