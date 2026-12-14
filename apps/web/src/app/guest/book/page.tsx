"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Clock, CreditCard } from "lucide-react";
import { GuestFooter, GuestHeader } from "@/components/layouts/GuestHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { pmsService } from "@/lib/pmsService";
import {
  addDaysString,
  formatCurrency,
  formatDate,
  getErrorMessage,
  todayDateString,
} from "@/lib/utils";
import type {
  BachsCheckoutSession,
  Reservation,
  TierAvailability,
} from "@/types";

function BookPageContent() {
  const searchParams = useSearchParams();
  const today = todayDateString();
  const maxCheckInDate = addDaysString(today, 21);

  const [checkInDate, setCheckInDate] = useState(
    searchParams.get("checkInDate") || today,
  );
  const [checkOutDate, setCheckOutDate] = useState(
    searchParams.get("checkOutDate") || addDaysString(today, 2),
  );
  const [availability, setAvailability] = useState<TierAvailability[]>([]);
  const [selectedTierId, setSelectedTierId] = useState(
    searchParams.get("roomTypeId") || "",
  );

  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");

  const [booking, setBooking] = useState<{
    reservation: Reservation;
    checkout: BachsCheckoutSession;
  } | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (checkOutDate <= checkInDate) return;
    pmsService
      .checkAvailability(checkInDate, checkOutDate)
      .then((list) => {
        setAvailability(list);
        if (!selectedTierId && list[0]) {
          setSelectedTierId(list[0].roomTypeId);
        }
      })
      .catch((err: unknown) =>
        setError(getErrorMessage(err, "Failed to load availability")),
      );
  }, [checkInDate, checkOutDate, selectedTierId]);

  useEffect(() => {
    if (
      !booking?.reservation.expiresAt ||
      booking.reservation.status !== "pending_payment"
    ) {
      return;
    }
    const tick = () => {
      const diff = Math.max(
        0,
        Math.floor(
          (new Date(booking.reservation.expiresAt!).getTime() - Date.now()) /
            1000,
        ),
      );
      setRemainingSeconds(diff);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [booking]);

  const selectedTier = availability.find(
    (t) => t.roomTypeId === selectedTierId,
  );

  const handleCreateHold = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (checkInDate < today || checkInDate > maxCheckInDate) {
      setError("Check-in date must be between today and 3 weeks from today.");
      return;
    }
    if (!selectedTierId) {
      setError("Please select a room tier.");
      return;
    }
    setIsSubmitting(true);
    try {
      const result = await pmsService.createGuestBooking({
        roomTypeId: selectedTierId,
        checkInDate,
        checkOutDate,
        guestName,
        guestEmail: guestEmail || undefined,
        guestPhone: guestPhone || undefined,
        specialRequests: specialRequests || undefined,
      });
      setBooking(result);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to create checkout hold"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="font-serif text-3xl font-medium tracking-tight text-(--pms-text-main)">
          Reserve Your Stay
        </h1>
        <p className="mt-1 text-sm text-(--pms-text-secondary)">
          Accountless reservation with a 15-minute checkout hold and payment
          settlement (powered by Bachs).
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-center gap-2 rounded-lg border border-(--pms-status-danger-border) bg-(--pms-status-danger-bg) p-3 text-xs font-semibold text-(--pms-status-danger)"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      )}

      {!booking ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleCreateHold}
            className="pms-card space-y-5 p-6 lg:col-span-2"
          >
            <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <legend className="mb-2 text-sm font-bold text-(--pms-text-main)">
                1. Stay Dates & Tier
              </legend>
              <div>
                <label
                  htmlFor="book-checkin"
                  className="mb-1 block text-xs font-semibold"
                >
                  Check-in Date
                </label>
                <input
                  id="book-checkin"
                  type="date"
                  value={checkInDate}
                  min={today}
                  max={maxCheckInDate}
                  onChange={(e) => {
                    const nextIn = e.target.value;
                    setCheckInDate(nextIn);
                    if (checkOutDate <= nextIn) {
                      setCheckOutDate(addDaysString(nextIn, 1));
                    }
                  }}
                  required
                  className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="book-checkout"
                  className="mb-1 block text-xs font-semibold"
                >
                  Check-out Date
                </label>
                <input
                  id="book-checkout"
                  type="date"
                  value={checkOutDate}
                  min={addDaysString(checkInDate, 1)}
                  onChange={(e) => setCheckOutDate(e.target.value)}
                  required
                  className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-sm"
                />
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-xs font-bold uppercase tracking-wide text-(--pms-text-muted)">
                Select Room Tier
              </legend>
              <p className="text-xs text-(--pms-text-muted)">
                Choose a room tier only; your specific room is assigned at
                check-in.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {availability.map((tier) => (
                  <label
                    key={tier.roomTypeId}
                    className={`flex cursor-pointer flex-col justify-between rounded-lg border p-3.5 transition-colors ${
                      selectedTierId === tier.roomTypeId
                        ? "border-(--pms-brand) bg-(--pms-brand-subtle)"
                        : "border-(--pms-border) bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="roomTypeId"
                          value={tier.roomTypeId}
                          checked={selectedTierId === tier.roomTypeId}
                          onChange={() => setSelectedTierId(tier.roomTypeId)}
                          disabled={tier.availableCount === 0}
                        />
                        <span className="text-sm font-bold">{tier.name}</span>
                      </div>
                      <span className="text-sm font-bold text-(--pms-brand)">
                        {formatCurrency(tier.basePrice)}/night
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-(--pms-text-muted)">
                      {tier.availableCount} rooms available &bull; Total{" "}
                      {formatCurrency(tier.totalAmount)}
                    </p>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="space-y-3 border-t border-(--pms-border) pt-4">
              <legend className="text-sm font-bold text-(--pms-text-main)">
                2. Guest Contact Details
              </legend>
              <div>
                <label
                  htmlFor="guest-name"
                  className="mb-1 block text-xs font-semibold"
                >
                  Full Name <span aria-hidden="true">*</span>
                </label>
                <input
                  id="guest-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="guest-email"
                    className="mb-1 block text-xs font-semibold"
                  >
                    Email Address
                  </label>
                  <input
                    id="guest-email"
                    type="email"
                    autoComplete="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="guest-phone"
                    className="mb-1 block text-xs font-semibold"
                  >
                    Phone Number
                  </label>
                  <input
                    id="guest-phone"
                    type="tel"
                    autoComplete="tel"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="Phone number"
                    className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <p className="text-xs text-(--pms-text-muted)">
                Provide email or phone — used with your booking reference to
                manage your stay.
              </p>

              <div>
                <label
                  htmlFor="guest-requests"
                  className="mb-1 block text-xs font-semibold"
                >
                  Special Requests (Optional)
                </label>
                <textarea
                  id="guest-requests"
                  rows={2}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-sm"
                />
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={
                isSubmitting ||
                !selectedTier ||
                selectedTier.availableCount === 0
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-(--pms-brand) px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-(--pms-brand-hover) disabled:opacity-50 cursor-pointer"
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              {selectedTier
                ? `Hold Room & Pay ${formatCurrency(selectedTier.totalAmount)}`
                : "Hold Room & Proceed to Bachs"}
            </button>
          </form>

          {/* summary sidebar */}
          <aside className="pms-card h-fit p-5">
            <h2 className="text-sm font-bold text-(--pms-text-main)">
              Booking Summary
            </h2>
            {selectedTier ? (
              <dl className="mt-4 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-(--pms-text-muted)">Tier</dt>
                  <dd className="font-semibold">{selectedTier.name}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-(--pms-text-muted)">Check-in</dt>
                  <dd className="font-semibold">{formatDate(checkInDate)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-(--pms-text-muted)">Check-out</dt>
                  <dd className="font-semibold">{formatDate(checkOutDate)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-(--pms-text-muted)">Nights</dt>
                  <dd className="font-semibold">{selectedTier.nights}</dd>
                </div>
                <div className="flex justify-between border-t border-(--pms-border) pt-2.5 text-sm">
                  <dt className="font-bold">Total Amount</dt>
                  <dd className="font-extrabold text-(--pms-brand)">
                    {formatCurrency(selectedTier.totalAmount)}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-3 text-xs text-(--pms-text-muted)">
                Select valid dates and a room tier.
              </p>
            )}
          </aside>
        </div>
      ) : (
        <section className="pms-card mx-auto max-w-2xl space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--pms-border) pb-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-(--pms-text-muted)">
                Booking Reference
              </span>
              <h2 className="text-xl font-extrabold text-(--pms-text-main)">
                {booking.reservation.reservationNumber}
              </h2>
            </div>
            <StatusBadge status={booking.reservation.status} />
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-(--pms-text-muted)">Guest</dt>
              <dd className="font-semibold">{booking.reservation.guestName}</dd>
            </div>
            <div>
              <dt className="text-(--pms-text-muted)">Room Tier</dt>
              <dd className="font-semibold">
                {booking.reservation.roomTypeName}
              </dd>
            </div>
            <div>
              <dt className="text-(--pms-text-muted)">Total</dt>
              <dd className="font-semibold">
                {formatCurrency(booking.reservation.totalAmount)}
              </dd>
            </div>
            <div>
              <dt className="text-(--pms-text-muted)">Balance Due</dt>
              <dd className="font-bold text-(--pms-brand)">
                {formatCurrency(booking.reservation.balanceDue)}
              </dd>
            </div>
          </dl>

          {booking.reservation.status === "pending_payment" && (
            <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-amber-900">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  <span className="text-xs font-bold">
                    15-Minute Checkout Hold Active
                  </span>
                </div>
                <span className="tabular-nums text-sm font-bold text-amber-900">
                  {String(mins).padStart(2, "0")}:
                  {String(secs).padStart(2, "0")}
                </span>
              </div>

              <p className="text-xs text-amber-900/90">
                Bachs Checkout Reference:{" "}
                <span className="font-bold tracking-wide">
                  {booking.checkout.payment.providerReference}
                </span>
              </p>
            </div>
          )}

          {booking.reservation.status === "confirmed" && (
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <div>
                <p className="font-bold">Reservation Confirmed!</p>
                <p className="mt-1">
                  Your room tier is guaranteed. A physical room will be assigned
                  at check-in.
                </p>
              </div>
            </div>
          )}

          {booking.reservation.status === "payment_received_no_room" && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900">
              <p className="font-bold">
                Payment Received — Capacity Sold Out After Hold Expiry
              </p>
              <p className="mt-1">
                Our duty manager has been flagged to either rebook your stay
                into available dates/tier or issue a full refund.
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Link
              href="/guest/manage-booking"
              className="pms-btn pms-btn-secondary text-xs"
            >
              Manage This Booking
            </Link>
            <button
              type="button"
              onClick={() => setBooking(null)}
              className="pms-btn pms-btn-secondary text-xs"
            >
              Book Another Stay
            </button>
          </div>
        </section>
      )}
    </main>
  );
}

export default function BookPage() {
  return (
    <div className="flex min-h-screen flex-col bg-(--pms-bg)">
      <GuestHeader />
      <Suspense
        fallback={
          <div className="p-8 text-center text-sm">Loading booking form...</div>
        }
      >
        <BookPageContent />
      </Suspense>
      <GuestFooter />
    </div>
  );
}
