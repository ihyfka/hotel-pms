import { describe, it, expect } from "vitest";
import jwt from "jsonwebtoken";
import { env } from "../../src/config/env.js";
import {
  hashPassword,
  verifyPassword,
  authService,
} from "../../src/modules/auth/auth.service.js";
import type { StaffUser } from "../../src/shared/types/index.js";

describe("Auth Service", () => {
  it("hashes and verifies passwords with timing-safe scrypt", () => {
    const hash = hashPassword("DEMO-ONLY-FRONTDESK-2026");
    expect(verifyPassword("DEMO-ONLY-FRONTDESK-2026", hash)).toBe(true);
    expect(verifyPassword("WrongPass!", hash)).toBe(false);
  });

  it("generates a 15-minute JWT bound to a session", () => {
    const user: StaffUser = {
      id: "00000000-0000-4000-8000-000000000103",
      hotelId: "00000000-0000-4000-8000-000000000001",
      workerId: "WRK-003",
      email: "frontdesk@hotel.com",
      name: "Chidi Nwosu",
      role: "frontdesk",
      status: "active",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const sessionId = "00000000-0000-4000-8000-000000000901";
    const token = authService.generateToken(user, sessionId);
    expect(typeof token).toBe("string");
    expect(token.split(".")).toHaveLength(3);

    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: env.JWT_ISSUER,
    });
    expect(payload).toMatchObject({
      id: user.id,
      hotelId: user.hotelId,
      sid: sessionId,
    });
    const jwtPayload = payload as jwt.JwtPayload;
    expect(jwtPayload.exp! - jwtPayload.iat!).toBe(15 * 60);
  });
});
