import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../shared/errors/AppError.js";
import { ErrorCodes } from "../shared/errors/errorCodes.js";
import { pool } from "../config/database.js";
import type { StaffRole } from "../shared/types/common.js";

export interface AuthenticatedUser {
  id: string;
  hotelId: string;
  workerId: string;
  email: string;
  name: string;
  role: StaffRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      hotelId?: string;
    }
  }
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(
      AppError.unauthorized(
        "Missing or invalid Authorization header",
        ErrorCodes.UNAUTHORIZED,
      ),
    );
  }

  const token = authHeader.split(" ")[1];

  let decoded: jwt.JwtPayload;
  try {
    const verified = jwt.verify(token, env.JWT_SECRET, {
      issuer: env.JWT_ISSUER,
    });
    if (typeof verified === "string") {
      return next(
        AppError.unauthorized(
          "Malformed authentication token",
          ErrorCodes.UNAUTHORIZED,
        ),
      );
    }
    decoded = verified;
  } catch (err: any) {
    if (err.name === "TokenExpiredError") {
      return next(
        AppError.unauthorized("Token expired", ErrorCodes.UNAUTHORIZED),
      );
    }
    return next(
      AppError.unauthorized(
        "Invalid authentication token",
        ErrorCodes.UNAUTHORIZED,
      ),
    );
  }

  if (
    typeof decoded.id !== "string" ||
    typeof decoded.hotelId !== "string" ||
    typeof decoded.sid !== "string"
  ) {
    return next(
      AppError.unauthorized(
        "Malformed authentication token",
        ErrorCodes.UNAUTHORIZED,
      ),
    );
  }

  try {
    const result = await pool.query(
      `SELECT u.id, u."hotelId", u."workerId", u.email, u.name, u.role
       FROM sessions s
       JOIN users u ON u.id = s."userId" AND u."hotelId" = s."hotelId"
       WHERE s.id = $1
         AND s."userId" = $2
         AND s."hotelId" = $3
         AND s."revokedAt" IS NULL
         AND s."expiresAt" > NOW()
         AND u.status = 'active'`,
      [decoded.sid, decoded.id, decoded.hotelId],
    );
    if (result.rows.length === 0) {
      return next(
        AppError.unauthorized(
          "Session is revoked or expired",
          ErrorCodes.UNAUTHORIZED,
        ),
      );
    }

    req.user = result.rows[0] as AuthenticatedUser;
    req.hotelId = req.user.hotelId;
    return next();
  } catch (err) {
    return next(err);
  }
}
