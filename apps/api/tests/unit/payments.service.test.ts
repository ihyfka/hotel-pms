import { describe, it, expect } from "vitest";
import {
  isProviderEventConflict,
  signBachsPayload,
  verifyBachsSignature,
} from "../../src/modules/payments/payments.service.js";

describe("Bachs Webhook HMAC Verification", () => {
  it("verifies valid HMAC signatures and rejects tampered payloads", () => {
    const rawBody = JSON.stringify({
      event: "collection.success",
      eventId: "evt_001",
      providerReference: "BACHS-1234",
      reservationId: "00000000-0000-4000-8000-000000000999",
      amount: "45000.00",
    });
    const sig = signBachsPayload(rawBody);
    expect(verifyBachsSignature(rawBody, sig)).toBe(true);
    expect(verifyBachsSignature(rawBody + " ", sig)).toBe(false);
    expect(verifyBachsSignature(rawBody, undefined)).toBe(false);
  });

  it("recognizes only provider event uniqueness conflicts", () => {
    expect(
      isProviderEventConflict({
        code: "23505",
        constraint: "uniq_payments_provider_event",
      }),
    ).toBe(true);
    expect(
      isProviderEventConflict({
        code: "23505",
        constraint: "payments_pkey",
      }),
    ).toBe(false);
    expect(isProviderEventConflict(new Error("not a database error"))).toBe(
      false,
    );
  });
});
