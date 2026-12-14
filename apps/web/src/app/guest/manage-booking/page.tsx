"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Search,
  XCircle,
} from "lucide-react";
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
import type { Reservation } from "@/types";

function ManageBookingContent() {
  const searchParams = useSearchParams();
  const initialRef = searchParams.get("ref") || "";
  const initialContact = searchParams.get("contact") || "";

  const today = todayDateString();
  const maxCheckInDate = addDaysString(today, 21);
  const [reservationNumber, setReservationNumber] = useState(initialRef);
  const [contact, setContact] = useState(initialContact);
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [newCheckIn, setNewCheckIn] = useState(addDaysString(today, 2));
  const [newCheckOut, setNewCheckOut] = useState(addDaysString(today, 4));
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialRef || !initialContact) return;
    let active = true;
    pmsService
      .lookupGuestBooking(initialRef, initialContact)
      .then((found) => {
        if (!active) return;
        setReservation(found);
        setNewCheckIn(found.checkInDate);
        setNewCheckOut(found.checkOutDate);
      })
      .catch((err: unknown) => {
        if (active) setError(getErrorMessage(err, "Booking not found"));
      });
    return () => {
      active = false;
    };
  }, [initialRef, initialContact]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newCheckIn < today || newCheckIn > maxCheckInDate) {
      setError("Check-in date must be between today and 3 weeks from today.");
      return;
    }
    setMessage(null);
    try {
      const found = await pmsService.lookupGuestBooking(
        reservationNumber,
        contact,
      );
      setReservation(found);
      setNewCheckIn(found.checkInDate);
      setNewCheckOut(found.checkOutDate);
    } catch (err: unknown) {
      setReservation(null);
      setError(getErrorMessage(err, "Booking not found"));
    }
  };

  const handleCancel = async () => {
    if (!reservation) return;
    setError(null);
    if (newCheckIn < today || newCheckIn > maxCheckInDate) {
      setError("Check-in date must be between today and 3 weeks from today.");
      return;
    }
    try {
      const updated = await pmsService.guestCancelBooking(
        reservation.reservationNumber,
        contact,
        "Cancelled via guest self-service portal",
      );
      setReservation(updated);
      setMessage("Your reservation has been cancelled.");
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to cancel reservation"));
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reservation) return;
    setError(null);
    if (newCheckIn < today || newCheckIn > maxCheckInDate) {
      setError("Check-in date must be between today and 3 weeks from today.");
      return;
    }
    try {
      const res = await pmsService.guestRescheduleBooking({
        reservationNumber: reservation.reservationNumber,
        contact,
        newCheckInDate: newCheckIn,
        newCheckOutDate: newCheckOut,
      });
      setReservation(res.replacement);
      setMessage(
        `Rescheduled! Original booking ${res.original.reservationNumber} closed and replaced with ${res.replacement.reservationNumber}.`,
      );
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to reschedule"));
    }
  };

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      <h1 className="font-serif text-3xl font-medium tracking-tight text-(--pms-text-main)">
        Manage Your Booking
      </h1>
      <p className="mt-1 text-sm text-stone-600">
        Look up your reservation using your booking reference and the email or
        phone number used at checkout.
      </p>

      <section className="pms-card mt-6 p-5">
        <form
          onSubmit={handleLookup}
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <div>
            <label
              htmlFor="lookup-ref"
              className="mb-1 block text-xs font-semibold"
            >
              Booking Reference
            </label>
            <input
              id="lookup-ref"
              type="text"
              required
              value={reservationNumber}
              onChange={(e) => setReservationNumber(e.target.value)}
              placeholder="Booking Reference"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm uppercase"
            />
          </div>
          <div>
            <label
              htmlFor="lookup-contact"
              className="mb-1 block text-xs font-semibold"
            >
              Email or Phone
            </label>
            <input
              id="lookup-contact"
              type="text"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Email or phone number"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-(--pms-brand) px-4 text-sm font-semibold text-white transition-colors hover:bg-(--pms-brand-hover) cursor-pointer"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              Find Booking
            </button>
          </div>
        </form>
      </section>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-lg border border-(--pms-status-danger-border) bg-[var(--pms-status-danger-bg)] p-3 text-xs font-semibold text-[var(--pms-status-danger)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-lg border border-[var(--pms-status-success-border)] bg-[var(--pms-status-success-bg)] p-3 text-xs font-semibold text-[var(--pms-status-success)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {message}
        </div>
      )}

      {reservation && (
        <section className="pms-card mt-6 space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-stone-900">
                {reservation.reservationNumber}
              </h2>
              <p className="text-xs text-stone-500">
                Guest: {reservation.guestName} &bull; Tier:{" "}
                {reservation.roomTypeName}
              </p>
            </div>
            <StatusBadge status={reservation.status} />
          </div>

          <dl className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-stone-500">Check-in</dt>
              <dd className="font-semibold text-stone-900">
                {formatDate(reservation.checkInDate)}
              </dd>
            </div>
            <div>
              <dt className="text-stone-500">Check-out</dt>
              <dd className="font-semibold text-stone-900">
                {formatDate(reservation.checkOutDate)}
              </dd>
            </div>
            <div>
              <dt className="text-stone-500">Amount Paid</dt>
              <dd className="font-semibold text-stone-900">
                {formatCurrency(reservation.amountPaid)}
              </dd>
            </div>
            <div>
              <dt className="text-stone-500">Balance Due</dt>
              <dd className="font-bold text-stone-900">
                {formatCurrency(reservation.balanceDue)}
              </dd>
            </div>
          </dl>

          {reservation.status === "confirmed" && (
            <div className="space-y-4 border-t border-stone-200 pt-4">
              <form
                onSubmit={handleReschedule}
                className="grid grid-cols-1 items-end gap-3 rounded-xl bg-stone-100 p-4 sm:grid-cols-3"
              >
                <div>
                  <label
                    htmlFor="resched-in"
                    className="mb-1 block text-xs font-semibold"
                  >
                    New Check-in
                  </label>
                  <input
                    id="resched-in"
                    type="date"
                    min={today}
                    max={maxCheckInDate}
                    value={newCheckIn}
                    onChange={(e) => setNewCheckIn(e.target.value)}
                    required
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label
                    htmlFor="resched-out"
                    className="mb-1 block text-xs font-semibold"
                  >
                    New Check-out
                  </label>
                  <input
                    id="resched-out"
                    type="date"
                    min={addDaysString(newCheckIn, 1)}
                    value={newCheckOut}
                    onChange={(e) => setNewCheckOut(e.target.value)}
                    required
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-4 text-xs font-bold text-white hover:bg-stone-800 cursor-pointer"
                >
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  Reschedule Stay
                </button>
              </form>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="pms-btn pms-btn-danger text-xs"
                >
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Cancel Reservation
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </main>
  );
}

export default function ManageBookingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-(--pms-bg)">
      <GuestHeader />
      <Suspense
        fallback={
          <div className="p-8 text-center text-sm">
            Loading booking lookup...
          </div>
        }
      >
        <ManageBookingContent />
      </Suspense>
      <GuestFooter />
    </div>
  );
}
