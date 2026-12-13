import { describe, it, expect } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { authService } from "../../src/modules/auth/auth.service.js";
import { isSchemaVersionCurrent } from "../../src/db/migrator.js";
import { pool } from "../../src/config/database.js";

const app = createApp();
const frontdeskSessionId = "00000000-0000-4000-8000-000000000901";
const managerSessionId = "00000000-0000-4000-8000-000000000902";
const revokedSessionId = "00000000-0000-4000-8000-000000000903";

const frontdeskToken = authService.generateToken({
  id: "00000000-0000-4000-8000-000000000103",
  hotelId: "00000000-0000-4000-8000-000000000001",
  workerId: "WRK-003",
  email: "frontdesk@hotel.com",
  name: "Chidi Nwosu",
  role: "frontdesk",
  status: "active",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}, frontdeskSessionId);

const managerToken = authService.generateToken({
  id: "00000000-0000-4000-8000-000000000102",
  hotelId: "00000000-0000-4000-8000-000000000001",
  workerId: "WRK-002",
  email: "manager@hotel.com",
  name: "Amara Okafor",
  role: "manager",
  status: "active",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}, managerSessionId);
const revokedToken = authService.generateToken(
  {
    id: "00000000-0000-4000-8000-000000000103",
    hotelId: "00000000-0000-4000-8000-000000000001",
    workerId: "WRK-003",
    email: "frontdesk@hotel.com",
    name: "Chidi Nwosu",
    role: "frontdesk",
    status: "active",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  revokedSessionId,
);

vi.spyOn(pool, "query").mockImplementation(
  ((queryText: string, values?: unknown[]) => {
    if (queryText.includes("SELECT 1 as healthy")) {
      return Promise.resolve({ rows: [{ healthy: 1 }], rowCount: 1 }) as never;
    }
    if (queryText.includes("FROM schema_migrations")) {
      return Promise.resolve({ rows: [], rowCount: 0 }) as never;
    }
    if (!queryText.includes("FROM sessions s")) {
      return Promise.resolve({ rows: [], rowCount: 0 }) as never;
    }

    const sessionId = values?.[0];
    if (sessionId === revokedSessionId) {
      return Promise.resolve({ rows: [], rowCount: 0 }) as never;
    }
    const userId =
      sessionId === frontdeskSessionId
        ? "00000000-0000-4000-8000-000000000103"
        : "00000000-0000-4000-8000-000000000102";
    const role = sessionId === frontdeskSessionId ? "frontdesk" : "manager";
    return Promise.resolve({
      rows: [
        {
          id: userId,
          hotelId: "00000000-0000-4000-8000-000000000001",
          workerId: role === "frontdesk" ? "WRK-003" : "WRK-002",
          email: `${role}@hotel.com`,
          name: role,
          role,
        },
      ],
      rowCount: 1,
    }) as never;
  }) as typeof pool.query,
);

describe("API RBAC & Contract Guardrails", () => {
  it("responds healthy on /health", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("healthy");
  });

  it("reports not ready when the applied schema version is behind", async () => {
    const res = await request(app).get("/health/ready");
    expect(res.status).toBe(503);
    expect(res.body.status).toBe("schema_mismatch");
  });

  it("reports schema readiness only for the exact migration version", () => {
    expect(isSchemaVersionCurrent(["001.sql"], ["001.sql"])).toBe(true);
    expect(isSchemaVersionCurrent(["001.sql", "002.sql"], ["001.sql"])).toBe(
      false,
    );
    expect(isSchemaVersionCurrent(["001.sql"], ["001.sql", "002.sql"])).toBe(
      false,
    );
  });

  it("blocks unauthenticated access to staff routes", async () => {
    const res = await request(app).get("/api/v1/rooms");
    expect(res.status).toBe(401);
  });

  it("rejects access tokens whose session has been revoked", async () => {
    const res = await request(app)
      .get("/api/v1/rooms")
      .set("Authorization", `Bearer ${revokedToken}`);
    expect(res.status).toBe(401);
  });

  it("rejects public requests that select a different hotel", async () => {
    const res = await request(app)
      .post("/api/v1/reservations/guest")
      .set("x-hotel-id", "00000000-0000-4000-8000-000000000002")
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe(
      "x-hotel-id does not match the configured hotel",
    );
  });

  it("forbids frontdesk from manager-only executive reports and audit logs", async () => {
    const execRes = await request(app)
      .get("/api/v1/reports/executive")
      .set("Authorization", `Bearer ${frontdeskToken}`);
    expect(execRes.status).toBe(403);

    const auditRes = await request(app)
      .get("/api/v1/audit")
      .set("Authorization", `Bearer ${frontdeskToken}`);
    expect(auditRes.status).toBe(403);

    const inviteRes = await request(app)
      .get("/api/v1/auth/workers")
      .set("Authorization", `Bearer ${managerToken}`);
    expect(inviteRes.status).toBe(403);
  });

  it("rejects Bachs webhook with invalid HMAC signature", async () => {
    const res = await request(app)
      .post("/api/v1/payments/webhooks/bachs")
      .set("x-bachs-signature", "bad_signature")
      .send({
        event: "collection.success",
        eventId: "evt_bad",
        providerReference: "BACHS-000",
        reservationId: "00000000-0000-4000-8000-000000000999",
        amount: "45000.00",
      });
    expect(res.status).toBe(401);
  });
});
