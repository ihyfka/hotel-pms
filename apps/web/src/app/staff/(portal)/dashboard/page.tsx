"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Ban,
  BedDouble,
  LogIn,
  LogOut,
  Plus,
  Sparkles,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { pmsService } from "@/lib/pmsService";
import {
  addDaysString,
  formatCurrency,
  getErrorMessage,
  todayDateString,
} from "@/lib/utils";
import type {
  HousekeepingStatus,
  PaymentMethod,
  Reservation,
  Room,
  RoomTier,
} from "@/types";

export default function StaffDashboardPage() {
  const { role } = useAuth();
  const today = todayDateString();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [tiers, setTiers] = useState<RoomTier[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [walkInOpen, setWalkInOpen] = useState(false);

  // walk-in form state
  const [walkInTierId, setWalkInTierId] = useState("");
  const [walkInRoomId, setWalkInRoomId] = useState("");
  const [walkInCheckIn, setWalkInCheckIn] = useState(today);
  const [walkInCheckOut, setWalkInCheckOut] = useState(addDaysString(today, 1));
  const [walkInName, setWalkInName] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [walkInEmail, setWalkInEmail] = useState("");
  const [walkInMethod, setWalkInMethod] = useState<
    "cash" | "card" | "transfer" | "other"
  >("cash");
  const [walkInPaid, setWalkInPaid] = useState("");

  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    const [rList, tList, resList] = await Promise.all([
      pmsService.listRooms(),
      pmsService.getTiers(),
      pmsService.listReservations(),
    ]);
    setRooms(rList);
    setTiers(tList);
    setReservations(resList);
    if (!walkInTierId && tList[0]) setWalkInTierId(tList[0].id);
  }, [walkInTierId]);

  useEffect(() => {
    void Promise.resolve()
      .then(() => loadData())
      .catch(() => {});
  }, [loadData]);

  const showToast = (type: "ok" | "err", text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  const handleHousekeeping = async (
    roomId: string,
    housekeeping: HousekeepingStatus,
  ) => {
    try {
      const updated = await pmsService.updateHousekeeping(roomId, housekeeping);
      setSelectedRoom(updated);
      await loadData();
      showToast(
        "ok",
        `Room ${updated.roomNumber} marked ${housekeeping.replace("_", " ")}.`,
      );
    } catch (err: unknown) {
      showToast("err", getErrorMessage(err, "Update failed"));
    }
  };

  const handleQuickCheckIn = async (reservationId: string) => {
    try {
      await pmsService.checkIn(reservationId);
      setSelectedRoom(null);
      await loadData();
      showToast("ok", "Guest checked in.");
    } catch (err: unknown) {
      showToast("err", getErrorMessage(err, "Check-in blocked by guard"));
    }
  };

  const handleQuickCheckOut = async (reservationId: string) => {
    try {
      await pmsService.checkOut(reservationId);
      setSelectedRoom(null);
      await loadData();
      showToast("ok", "Guest checked out. Room marked vacant & dirty.");
    } catch (err: unknown) {
      showToast("err", getErrorMessage(err, "Check-out failed"));
    }
  };

  const handleCreateWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await pmsService.createWalkIn({
        roomTypeId: walkInTierId,
        roomId: walkInRoomId || undefined,
        checkInDate: walkInCheckIn,
        checkOutDate: walkInCheckOut,
        guestName: walkInName,
        guestPhone: walkInPhone || undefined,
        guestEmail: walkInEmail || undefined,
        paymentMethod: walkInMethod,
        amountPaid: walkInPaid ? Number(walkInPaid) : undefined,
      });
      setWalkInOpen(false);
      setWalkInName("");
      setWalkInPhone("");
      setWalkInEmail("");
      setWalkInPaid("");
      await loadData();
      showToast("ok", "Walk-in reservation created.");
    } catch (err: unknown) {
      showToast("err", getErrorMessage(err, "Walk-in failed"));
    }
  };

  const occupiedCount = rooms.filter((r) => r.occupancy === "occupied").length;
  const cleanVacantCount = rooms.filter(
    (r) =>
      r.occupancy === "vacant" &&
      r.housekeeping === "clean" &&
      !r.isBlocked &&
      !r.outOfOrder,
  ).length;
  const dirtyCount = rooms.filter((r) => r.housekeeping === "dirty").length;
  const outOfOrderCount = rooms.filter(
    (r) => r.outOfOrder || r.isBlocked,
  ).length;
  const pendingArrivals = reservations.filter((r) => r.status === "confirmed");

  const tileColor = (r: Room) => {
    if (r.outOfOrder) return "border-red-500 bg-red-50 text-red-950";
    if (r.isBlocked) return "border-slate-700 bg-slate-800 text-white";
    if (r.occupancy === "occupied")
      return "border-blue-300 bg-blue-50 text-blue-950";
    if (r.housekeeping === "dirty")
      return "border-amber-300 bg-amber-50 text-amber-950";
    if (r.housekeeping === "in_progress")
      return "border-sky-300 bg-sky-50 text-sky-950";
    return "border-emerald-300 bg-emerald-50 text-emerald-950";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-(--pms-text-main)">
            Live 30-Room Floor Grid
          </h1>
          <p className="text-xs text-(--pms-text-muted)">
            Standard (A101-A305) & Deluxe (B101-B305) &bull; Orthogonal Status
            Model
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {role !== "superadmin" && (
            <button
              type="button"
              onClick={() => setWalkInOpen(true)}
              className="pms-btn pms-btn-primary text-xs"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Walk-In
            </button>
          )}
          <Link
            href="/staff/reservations"
            className="pms-btn pms-btn-secondary text-xs"
          >
            All Reservations ({reservations.length})
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === "err" ? "alert" : "status"}
          className={`flex items-center gap-2 rounded-lg border p-3 text-xs font-semibold ${
            feedback.type === "err"
              ? "border-(--pms-status-danger-border) bg-(--pms-status-danger-bg) text-(--pms-status-danger)"
              : "border-(--pms-status-success-border) bg-(--pms-status-success-bg) text-(--pms-status-success)"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="pms-card p-4">
          <span className="text-xs font-semibold text-(--pms-text-muted)">
            Occupied
          </span>
          <p className="mt-1 text-2xl font-extrabold text-blue-700">
            {occupiedCount} / 30
          </p>
        </div>
        <div className="pms-card p-4">
          <span className="text-xs font-semibold text-(--pms-text-muted)">
            Ready (Clean/Vacant)
          </span>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">
            {cleanVacantCount}
          </p>
        </div>
        <div className="pms-card p-4">
          <span className="text-xs font-semibold text-(--pms-text-muted)">
            Dirty Housekeeping
          </span>
          <p className="mt-1 text-2xl font-extrabold text-amber-700">
            {dirtyCount}
          </p>
        </div>
        <div className="pms-card p-4">
          <span className="text-xs font-semibold text-(--pms-text-muted)">
            Out of Order / Blocked
          </span>
          <p className="mt-1 text-2xl font-extrabold text-red-700">
            {outOfOrderCount}
          </p>
        </div>
      </div>

      {/* floor-by-floor grid */}
      <div className="space-y-4">
        {[1, 2, 3].map((floor) => {
          const wingA = rooms.filter(
            (r) => r.floor === floor && r.roomTypeCode === "standard",
          );
          const wingB = rooms.filter(
            (r) => r.floor === floor && r.roomTypeCode === "deluxe",
          );

          return (
            <section key={floor} className="pms-card p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-(--pms-text-main)">
                  Floor {floor}
                </h2>
                <span className="text-xs text-(--pms-text-muted)">
                  Standard A{floor}01-A{floor}05 &bull; Deluxe B{floor}01-B
                  {floor}05
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-(--pms-text-muted)">
                    Standard Tier
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    {wingA.map((room) => (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => setSelectedRoom(room)}
                        className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition-shadow hover:shadow-md cursor-pointer ${tileColor(
                          room,
                        )}`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="text-sm font-extrabold">
                            {room.roomNumber}
                          </span>
                          {room.outOfOrder && (
                            <AlertTriangle
                              className="h-3.5 w-3.5 text-red-600"
                              aria-label="Out of order"
                            />
                          )}
                          {room.isBlocked && !room.outOfOrder && (
                            <Ban className="h-3.5 w-3.5" aria-label="Blocked" />
                          )}
                        </div>
                        <span className="mt-1 text-[10px] font-semibold uppercase">
                          {room.occupancy} &bull;{" "}
                          {room.housekeeping.replace("_", " ")}
                        </span>
                        {room.activeReservation && (
                          <span className="mt-1 w-full truncate text-[10px] opacity-85">
                            {room.activeReservation.guestName}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-(--pms-text-muted)">
                    Deluxe Tier
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    {wingB.map((room) => (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => setSelectedRoom(room)}
                        className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition-shadow hover:shadow-md cursor-pointer ${tileColor(
                          room,
                        )}`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="text-sm font-extrabold">
                            {room.roomNumber}
                          </span>
                          {room.outOfOrder && (
                            <AlertTriangle
                              className="h-3.5 w-3.5 text-red-600"
                              aria-label="Out of order"
                            />
                          )}
                          {room.isBlocked && !room.outOfOrder && (
                            <Ban className="h-3.5 w-3.5" aria-label="Blocked" />
                          )}
                        </div>
                        <span className="mt-1 text-[10px] font-semibold uppercase">
                          {room.occupancy} &bull;{" "}
                          {room.housekeeping.replace("_", " ")}
                        </span>
                        {room.activeReservation && (
                          <span className="mt-1 w-full truncate text-[10px] opacity-85">
                            {room.activeReservation.guestName}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* confirmed arrivals snapshot */}
      <section className="pms-card p-5">
        <h2 className="text-sm font-bold text-(--pms-text-main)">
          Confirmed Reservations Ready for Check-In ({pendingArrivals.length})
        </h2>
        {pendingArrivals.length === 0 ? (
          <p className="mt-2 text-xs text-(--pms-text-muted)">
            No pending confirmed arrivals right now.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pendingArrivals.map((res) => (
              <div
                key={res.id}
                className="flex items-center justify-between rounded-lg border border-(--pms-border) p-3 text-xs"
              >
                <div>
                  <p className="font-bold">{res.guestName}</p>
                  <p className="text-(--pms-text-muted)">
                    {res.reservationNumber} &bull; {res.roomTypeName}{" "}
                    {res.activeAllocation
                      ? `(${res.activeAllocation.roomNumber})`
                      : "(Unassigned)"}
                  </p>
                </div>
                {role !== "superadmin" && (
                  <button
                    type="button"
                    onClick={() => handleQuickCheckIn(res.id)}
                    className="pms-btn pms-btn-primary text-xs"
                  >
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    Check In
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* room detail modal */}
      <Modal
        isOpen={Boolean(selectedRoom)}
        onClose={() => setSelectedRoom(null)}
        title={
          selectedRoom
            ? `Room ${selectedRoom.roomNumber} (${selectedRoom.roomTypeName})`
            : "Room"
        }
      >
        {selectedRoom && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap gap-2">
              <StatusBadge status={selectedRoom.occupancy} />
              <StatusBadge status={selectedRoom.housekeeping} />
              {selectedRoom.isBlocked && (
                <StatusBadge status="blocked" label="Blocked" />
              )}
              {selectedRoom.outOfOrder && (
                <StatusBadge
                  status="out_of_order"
                  label="Out of Order (High Issue)"
                />
              )}
            </div>

            {selectedRoom.activeReservation && (
              <div className="rounded-lg border border-(--pms-border) bg-(--pms-surface-subtle) p-3">
                <p className="font-bold">
                  Assigned Guest: {selectedRoom.activeReservation.guestName}
                </p>
                <p className="mt-0.5 text-(--pms-text-muted)">
                  {selectedRoom.activeReservation.reservationNumber} &bull;
                  Status: {selectedRoom.activeReservation.status}
                </p>
                {role !== "superadmin" && (
                  <div className="mt-3 flex gap-2">
                    {selectedRoom.activeReservation.status === "confirmed" && (
                      <button
                        type="button"
                        onClick={() =>
                          handleQuickCheckIn(
                            selectedRoom.activeReservation!.reservationId,
                          )
                        }
                        className="pms-btn pms-btn-primary text-xs"
                      >
                        <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                        Check In Guest
                      </button>
                    )}
                    {selectedRoom.activeReservation.status === "checked_in" && (
                      <button
                        type="button"
                        onClick={() =>
                          handleQuickCheckOut(
                            selectedRoom.activeReservation!.reservationId,
                          )
                        }
                        className="pms-btn pms-btn-danger text-xs"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        Check Out Guest
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {role !== "superadmin" && (
              <div className="space-y-2 border-t border-(--pms-border) pt-3">
                <p className="font-bold text-(--pms-text-main)">
                  Update Housekeeping Status
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    ["clean", "in_progress", "dirty"] as HousekeepingStatus[]
                  ).map((hk) => (
                    <button
                      key={hk}
                      type="button"
                      disabled={selectedRoom.housekeeping === hk}
                      onClick={() => handleHousekeeping(selectedRoom.id, hk)}
                      className={`pms-btn text-xs ${
                        selectedRoom.housekeeping === hk
                          ? "pms-btn-primary"
                          : "pms-btn-secondary"
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      {hk.replace("_", " ")}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* walk-in modal */}
      <Modal
        isOpen={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        title="New Walk-In Reservation"
      >
        <form onSubmit={handleCreateWalkIn} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="wi-tier" className="mb-1 block font-semibold">
                Room Tier
              </label>
              <select
                id="wi-tier"
                value={walkInTierId}
                onChange={(e) => {
                  setWalkInTierId(e.target.value);
                  setWalkInRoomId("");
                }}
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-xs"
              >
                {tiers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({formatCurrency(t.basePrice)}/night)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="wi-room" className="mb-1 block font-semibold">
                Pre-Assign Room (Optional)
              </label>
              <select
                id="wi-room"
                value={walkInRoomId}
                onChange={(e) => setWalkInRoomId(e.target.value)}
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-xs"
              >
                <option value="">Auto / Assign at check-in</option>
                {rooms
                  .filter(
                    (r) =>
                      r.roomTypeId === walkInTierId &&
                      r.occupancy === "vacant" &&
                      !r.isBlocked &&
                      !r.outOfOrder,
                  )
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roomNumber} ({r.housekeeping})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="wi-in" className="mb-1 block font-semibold">
                Check-in
              </label>
              <input
                id="wi-in"
                type="date"
                value={walkInCheckIn}
                onChange={(e) => setWalkInCheckIn(e.target.value)}
                required
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="wi-out" className="mb-1 block font-semibold">
                Check-out
              </label>
              <input
                id="wi-out"
                type="date"
                value={walkInCheckOut}
                onChange={(e) => setWalkInCheckOut(e.target.value)}
                required
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label htmlFor="wi-name" className="mb-1 block font-semibold">
              Guest Name
            </label>
            <input
              id="wi-name"
              type="text"
              required
              value={walkInName}
              onChange={(e) => setWalkInName(e.target.value)}
              className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="wi-phone" className="mb-1 block font-semibold">
                Phone
              </label>
              <input
                id="wi-phone"
                type="tel"
                value={walkInPhone}
                onChange={(e) => setWalkInPhone(e.target.value)}
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="wi-email" className="mb-1 block font-semibold">
                Email
              </label>
              <input
                id="wi-email"
                type="email"
                value={walkInEmail}
                onChange={(e) => setWalkInEmail(e.target.value)}
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="wi-method" className="mb-1 block font-semibold">
                Payment Method
              </label>
              <select
                id="wi-method"
                value={walkInMethod}
                onChange={(e) =>
                  setWalkInMethod(
                    e.target.value as Exclude<PaymentMethod, "bachs">,
                  )
                }
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-xs"
              >
                <option value="cash">Cash</option>
                <option value="card">POS Card</option>
                <option value="transfer">Bank Transfer</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="wi-paid" className="mb-1 block font-semibold">
                Amount Paid Now (NGN)
              </label>
              <input
                id="wi-paid"
                type="number"
                min="0"
                step="0.01"
                value={walkInPaid}
                onChange={(e) => setWalkInPaid(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setWalkInOpen(false)}
              className="pms-btn pms-btn-secondary text-xs"
            >
              Cancel
            </button>
            <button type="submit" className="pms-btn pms-btn-primary text-xs">
              <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
              Create Walk-In
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
