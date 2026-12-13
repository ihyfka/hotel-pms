import { describe, it, expect } from "vitest";
import { assertReservationTransition } from "../../src/modules/reservations/reservations.service.js";
import { guestBookingSchema } from "../../src/shared/validations/reservations.js";

describe("Reservations Forward-Only Lifecycle", () => {
  it("accepts a room tier and ignores specific room selection on guest booking", () => {
    const booking = guestBookingSchema.parse({
      roomTypeId: "00000000-0000-4000-8000-000000000201",
      roomId: "00000000-0000-4000-8000-000000000301",
      checkInDate: "2026-12-20",
      checkOutDate: "2026-12-22",
      guestName: "Demo Guest",
      guestEmail: "guest@example.com",
    });

    expect(booking.roomTypeId).toBe("00000000-0000-4000-8000-000000000201");
    expect(booking).not.toHaveProperty("roomId");
  });

  it("permits valid forward transitions", () => {
    expect(() =>
      assertReservationTransition("pending_payment", "confirmed"),
    ).not.toThrow();
    expect(() =>
      assertReservationTransition("pending_payment", "payment_received_no_room"),
    ).not.toThrow();
    expect(() =>
      assertReservationTransition("confirmed", "checked_in"),
    ).not.toThrow();
    expect(() =>
      assertReservationTransition("checked_in", "checked_out"),
    ).not.toThrow();
    expect(() =>
      assertReservationTransition("payment_received_no_room", "confirmed"),
    ).not.toThrow();
  });

  it("rejects backward or terminal transitions", () => {
    expect(() =>
      assertReservationTransition("checked_out", "checked_in"),
    ).toThrow();
    expect(() =>
      assertReservationTransition("cancelled", "confirmed"),
    ).toThrow();
    expect(() =>
      assertReservationTransition("expired", "pending_payment"),
    ).toThrow();
    expect(() =>
      assertReservationTransition("no_show", "confirmed"),
    ).toThrow();
  });
});
