"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  CalendarClock,
  CreditCard,
  LogIn,
  LogOut,
  Play,
  ShieldAlert,
  UserX,
  XCircle,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { pmsService } from "@/lib/pmsService";
import {
  addDaysString,
  compareMoney,
  formatCurrency,
  formatDate,
  getErrorMessage,
  todayDateString,
} from "@/lib/utils";
import type {
  CheckInOverrideFlags,
  PaymentMethod,
  Reservation,
  Room,
  RoomTier,
} from "@/types";

export default function StaffReservationsPage() {
  const { role } = useAuth();
  const isManager = role === "manager";
  const today = todayDateString();

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tiers, setTiers] = useState<RoomTier[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // modals
  const [allocTarget, setAllocTarget] = useState<Reservation | null>(null);
  const [allocRoomId, setAllocRoomId] = useState("");

  const [payTarget, setPayTarget] = useState<Reservation | null>(null);
  const [payMethod, setPayMethod] =
    useState<Exclude<PaymentMethod, "bachs">>("cash");
  const [payAmount, setPayAmount] = useState("");
  const [payNotes, setPayNotes] = useState("");

  const [overrideTarget, setOverrideTarget] = useState<Reservation | null>(
    null,
  );
  const [overrides, setOverrides] = useState<CheckInOverrideFlags>({
    allowDirtyRoom: false,
    allowOutOfOrderRoom: false,
    allowBlockedRoom: false,
    allowUnpaidBalance: false,
    overrideReason: "",
  });

  const [rescheduleTarget, setRescheduleTarget] = useState<Reservation | null>(
    null,
  );
  const [reschedIn, setReschedIn] = useState(today);
  const [reschedOut, setReschedOut] = useState(addDaysString(today, 2));
  const [reschedTierId, setReschedTierId] = useState("");

  const [noRoomTarget, setNoRoomTarget] = useState<Reservation | null>(null);
  const [noRoomAction, setNoRoomAction] = useState<"refund" | "rebook">(
    "rebook",
  );
  const [noRoomReason, setNoRoomReason] = useState(
    "Sold out after checkout hold expiry",
  );
  const [noRoomTierId, setNoRoomTierId] = useState("");
  const [noRoomIn, setNoRoomIn] = useState(addDaysString(today, 1));
  const [noRoomOut, setNoRoomOut] = useState(addDaysString(today, 3));

  const loadData = useCallback(async () => {
    const [resList, rList, tList] = await Promise.all([
      pmsService.listReservations(),
      pmsService.listRooms(),
      pmsService.getTiers(),
    ]);
    setReservations(resList);
    setRooms(rList);
    setTiers(tList);
  }, []);

  useEffect(() => {
    void Promise.resolve()
      .then(() => loadData())
      .catch(() => {});
  }, [loadData]);

  const toast = (type: "ok" | "err", text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleAction = async (
    fn: () => Promise<unknown>,
    okMessage: string,
  ) => {
    try {
      await fn();
      await loadData();
      toast("ok", okMessage);
    } catch (err: unknown) {
      toast("err", getErrorMessage(err, "Action failed"));
    }
  };

  const filtered = reservations.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        r.reservationNumber.toLowerCase().includes(q) ||
        (r.guestName ?? "").toLowerCase().includes(q) ||
        (r.guestEmail ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-(--pms-text-main)">
            Reservations & Allocations
          </h1>
          <p className="text-xs text-(--pms-text-muted)">
            Manage tier bookings, room allocations/reassignments, check-in
            guards, and late-webhook exceptions.
          </p>
        </div>

        {role !== "superadmin" && (
          <button
            type="button"
            onClick={() =>
              handleAction(async () => {
                const res = await pmsService.processNoShows();
                toast(
                  "ok",
                  `2:00 AM No-Show sweep completed (${res.processedCount} marked).`,
                );
              }, "No-show sweep finished.")
            }
            className="pms-btn pms-btn-secondary text-xs"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            Run 2:00 AM No-Show Sweep
          </button>
        )}
      </div>

      {feedback && (
        <div
          role={feedback.type === "err" ? "alert" : "status"}
          className={`rounded-lg border p-3 text-xs font-semibold ${
            feedback.type === "err"
              ? "border-(--pms-status-danger-border) bg-(--pms-status-danger-bg) text-(--pms-status-danger)"
              : "border-(--pms-status-success-border) bg-(--pms-status-success-bg) text-(--pms-status-success)"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* search & status filters */}
      <div className="pms-card flex flex-wrap items-center justify-between gap-3 p-4">
        <search className="w-full sm:w-72">
          <label htmlFor="res-search" className="visually-hidden">
            Search reservations
          </label>
          <input
            id="res-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, guest name, email..."
            className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-xs"
          />
        </search>

        <div className="flex flex-wrap gap-1.5">
          {[
            "all",
            "confirmed",
            "checked_in",
            "pending_payment",
            "payment_received_no_room",
            "checked_out",
            "cancelled",
            "no_show",
          ].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                statusFilter === st
                  ? "bg-(--pms-brand) text-white"
                  : "bg-(--pms-surface-subtle) text-(--pms-text-secondary) hover:bg-(--pms-surface-hover)"
              }`}
            >
              {st === "all" ? "All" : st.replaceAll("_", " ")}
            </button>
          ))}
        </div>
      </div>

      {/* reservations table */}
      <div className="pms-card overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="res-table-caption"
          className="pms-table-wrapper"
        >
          <table className="w-full border-collapse text-left text-xs">
            <caption id="res-table-caption" className="visually-hidden">
              Property reservations list with allocations and actions
            </caption>
            <thead className="border-b border-(--pms-border) bg-(--pms-surface-subtle) text-[11px] uppercase tracking-wider text-(--pms-text-muted)">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Ref & Guest
                </th>
                <th scope="col" className="px-4 py-3">
                  Tier & Dates
                </th>
                <th scope="col" className="px-4 py-3">
                  Room
                </th>
                <th scope="col" className="px-4 py-3">
                  Financials
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--pms-border)">
              {filtered.map((res) => (
                <tr key={res.id} className="hover:bg-(--pms-bg)">
                  <th scope="row" className="px-4 py-3 font-normal">
                    <p className="font-bold text-(--pms-text-main)">
                      {res.reservationNumber}
                    </p>
                    <p className="text-(--pms-text-secondary)">
                      {res.guestName}
                    </p>
                    <p className="text-[11px] text-(--pms-text-muted)">
                      {res.source.replace("_", " ")}
                    </p>
                  </th>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{res.roomTypeName}</p>
                    <p className="text-(--pms-text-muted)">
                      {formatDate(res.checkInDate)}{" "}
                      <ArrowRight
                        className="inline h-3 w-3"
                        aria-hidden="true"
                      />{" "}
                      {formatDate(res.checkOutDate)}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {res.activeAllocation ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 font-bold text-blue-800">
                        <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
                        {res.activeAllocation.roomNumber}
                      </span>
                    ) : (
                      <span className="text-(--pms-text-muted)">
                        Unassigned
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p>Total: {formatCurrency(res.totalAmount)}</p>
                    <p className="text-emerald-700">
                      Paid: {formatCurrency(res.amountPaid)}
                    </p>
                    {compareMoney(res.balanceDue, "0.00") > 0 && (
                      <p className="font-bold text-rose-700">
                        Due: {formatCurrency(res.balanceDue)}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={res.status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {role !== "superadmin" &&
                        (res.status === "confirmed" ||
                          res.status === "checked_in") && (
                          <button
                            type="button"
                            onClick={() => {
                              setAllocTarget(res);
                              setAllocRoomId(
                                res.activeAllocation?.roomId ?? "",
                              );
                            }}
                            className="pms-btn pms-btn-secondary px-2 py-1 text-[11px]"
                          >
                            {res.activeAllocation ? "Reassign" : "Allocate"}
                          </button>
                        )}

                      {role !== "superadmin" &&
                        compareMoney(res.balanceDue, "0.00") > 0 &&
                        ![
                          "cancelled",
                          "expired",
                          "no_show",
                          "checked_out",
                        ].includes(res.status) && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayTarget(res);
                              setPayAmount(res.balanceDue);
                            }}
                            className="pms-btn pms-btn-secondary px-2 py-1 text-[11px]"
                          >
                            <CreditCard
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            Pay
                          </button>
                        )}

                      {role !== "superadmin" && res.status === "confirmed" && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              handleAction(
                                () => pmsService.checkIn(res.id),
                                `Checked in ${res.reservationNumber}.`,
                              )
                            }
                            className="pms-btn pms-btn-primary px-2 py-1 text-[11px]"
                          >
                            <LogIn className="h-3 w-3" aria-hidden="true" />
                            Check In
                          </button>
                          {isManager && (
                            <button
                              type="button"
                              onClick={() => setOverrideTarget(res)}
                              className="pms-btn pms-btn-secondary px-2 py-1 text-[11px]"
                              title="Manager Check-In Override"
                            >
                              <ShieldAlert
                                className="h-3 w-3 text-amber-700"
                                aria-hidden="true"
                              />
                              Override
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleTarget(res);
                              setReschedIn(res.checkInDate);
                              setReschedOut(res.checkOutDate);
                              setReschedTierId(res.roomTypeId);
                            }}
                            className="pms-btn pms-btn-secondary px-2 py-1 text-[11px]"
                          >
                            <CalendarClock
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleAction(
                                () => pmsService.markNoShow(res.id),
                                `Marked ${res.reservationNumber} as no-show.`,
                              )
                            }
                            className="pms-btn pms-btn-secondary px-2 py-1 text-[11px]"
                          >
                            <UserX className="h-3 w-3" aria-hidden="true" />
                            No-Show
                          </button>
                        </>
                      )}

                      {role !== "superadmin" && res.status === "checked_in" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(
                              () => pmsService.checkOut(res.id),
                              `Checked out ${res.reservationNumber}.`,
                            )
                          }
                          className="pms-btn pms-btn-danger px-2 py-1 text-[11px]"
                        >
                          <LogOut className="h-3 w-3" aria-hidden="true" />
                          Check Out
                        </button>
                      )}

                      {isManager &&
                        res.status === "payment_received_no_room" && (
                          <button
                            type="button"
                            onClick={() => {
                              setNoRoomTarget(res);
                              setNoRoomTierId(res.roomTypeId);
                              setNoRoomIn(res.checkInDate);
                              setNoRoomOut(res.checkOutDate);
                            }}
                            className="pms-btn pms-btn-danger px-2 py-1 text-[11px]"
                          >
                            <AlertTriangle
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            Resolve No-Room
                          </button>
                        )}

                      {role !== "superadmin" &&
                        (res.status === "pending_payment" ||
                          res.status === "confirmed") && (
                          <button
                            type="button"
                            onClick={() =>
                              handleAction(
                                () =>
                                  pmsService.cancelReservation(
                                    res.id,
                                    "Cancelled by staff",
                                  ),
                                `Cancelled ${res.reservationNumber}.`,
                              )
                            }
                            className="pms-btn pms-btn-secondary px-2 py-1 text-[11px] text-red-700"
                          >
                            <XCircle className="h-3 w-3" aria-hidden="true" />
                            Cancel
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* allocate / reassign modal */}
      <Modal
        isOpen={Boolean(allocTarget)}
        onClose={() => setAllocTarget(null)}
        title={
          allocTarget
            ? `${allocTarget.activeAllocation ? "Reassign" : "Allocate"} Room — ${allocTarget.reservationNumber}`
            : "Allocate Room"
        }
      >
        {allocTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await pmsService.allocateRoom(
                  allocTarget.id,
                  allocRoomId,
                  Boolean(allocTarget.activeAllocation),
                );
                setAllocTarget(null);
              }, "Room allocation updated.");
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label htmlFor="alloc-room" className="mb-1 block font-semibold">
                Select {allocTarget.roomTypeName} Room
              </label>
              <select
                id="alloc-room"
                required
                value={allocRoomId}
                onChange={(e) => setAllocRoomId(e.target.value)}
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-xs"
              >
                <option value="">Choose room...</option>
                {rooms
                  .filter((r) => r.roomTypeId === allocTarget.roomTypeId)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roomNumber} &bull; {r.occupancy} &bull;{" "}
                      {r.housekeeping}
                      {r.isBlocked ? " (BLOCKED)" : ""}
                      {r.outOfOrder ? " (OUT OF ORDER)" : ""}
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAllocTarget(null)}
                className="pms-btn pms-btn-secondary text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="pms-btn pms-btn-primary text-xs">
                Save Allocation
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* manual payment modal */}
      <Modal
        isOpen={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={
          payTarget
            ? `Record Manual Payment — ${payTarget.reservationNumber}`
            : "Payment"
        }
      >
        {payTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await pmsService.recordManualPayment({
                  reservationId: payTarget.id,
                  method: payMethod,
                  amount: Number(payAmount),
                  notes: payNotes || undefined,
                });
                setPayTarget(null);
              }, "Payment recorded.");
            }}
            className="space-y-3 text-xs"
          >
            <p className="text-(--pms-text-muted)">
              Balance Due:{" "}
              <strong>{formatCurrency(payTarget.balanceDue)}</strong>
            </p>
            <div>
              <label htmlFor="pay-method" className="mb-1 block font-semibold">
                Method
              </label>
              <select
                id="pay-method"
                value={payMethod}
                onChange={(e) =>
                  setPayMethod(
                    e.target.value as Exclude<PaymentMethod, "bachs">,
                  )
                }
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
              >
                <option value="cash">Cash</option>
                <option value="card">POS Card</option>
                <option value="transfer">Bank Transfer</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="pay-amount" className="mb-1 block font-semibold">
                Amount (NGN)
              </label>
              <input
                id="pay-amount"
                type="number"
                step="0.01"
                min="1"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="pay-notes" className="mb-1 block font-semibold">
                Notes
              </label>
              <input
                id="pay-notes"
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="pms-btn pms-btn-secondary text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="pms-btn pms-btn-primary text-xs">
                Record Payment
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* manager check-in override modal */}
      <Modal
        isOpen={Boolean(overrideTarget)}
        onClose={() => setOverrideTarget(null)}
        title={`Manager Check-In Override — ${overrideTarget?.reservationNumber ?? ""}`}
      >
        {overrideTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await pmsService.checkIn(overrideTarget.id, { overrides });
                setOverrideTarget(null);
              }, `Checked in ${overrideTarget.reservationNumber} with manager override.`);
            }}
            className="space-y-3 text-xs"
          >
            <p className="text-(--pms-text-secondary)">
              All overrides are permanently recorded in the audit log.
            </p>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(overrides.allowDirtyRoom)}
                onChange={(e) =>
                  setOverrides((o) => ({
                    ...o,
                    allowDirtyRoom: e.target.checked,
                  }))
                }
              />
              Allow dirty / in-progress room
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(overrides.allowBlockedRoom)}
                onChange={(e) =>
                  setOverrides((o) => ({
                    ...o,
                    allowBlockedRoom: e.target.checked,
                  }))
                }
              />
              Allow administratively blocked room
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(overrides.allowOutOfOrderRoom)}
                onChange={(e) =>
                  setOverrides((o) => ({
                    ...o,
                    allowOutOfOrderRoom: e.target.checked,
                  }))
                }
              />
              Allow out-of-order room (high-severity issue)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(overrides.allowUnpaidBalance)}
                onChange={(e) =>
                  setOverrides((o) => ({
                    ...o,
                    allowUnpaidBalance: e.target.checked,
                  }))
                }
              />
              Allow unpaid balance
            </label>
            <div>
              <label htmlFor="ovr-reason" className="mb-1 block font-semibold">
                Mandatory Audit Reason (min 5 chars)
              </label>
              <textarea
                id="ovr-reason"
                required
                minLength={5}
                value={overrides.overrideReason ?? ""}
                onChange={(e) =>
                  setOverrides((o) => ({
                    ...o,
                    overrideReason: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="pms-btn pms-btn-secondary text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="pms-btn pms-btn-danger text-xs">
                Override & Check In
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* staff reschedule modal */}
      <Modal
        isOpen={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title={`Reschedule — ${rescheduleTarget?.reservationNumber ?? ""}`}
      >
        {rescheduleTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await pmsService.rescheduleReservation(rescheduleTarget.id, {
                  newCheckInDate: reschedIn,
                  newCheckOutDate: reschedOut,
                  newRoomTypeId: reschedTierId,
                });
                setRescheduleTarget(null);
              }, "Reservation rescheduled (original closed, linked replacement created).");
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label htmlFor="rs-tier" className="mb-1 block font-semibold">
                Room Tier
              </label>
              <select
                id="rs-tier"
                value={reschedTierId}
                onChange={(e) => setReschedTierId(e.target.value)}
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
              >
                {tiers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({formatCurrency(t.basePrice)}/night)
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rs-in" className="mb-1 block font-semibold">
                  New Check-in
                </label>
                <input
                  id="rs-in"
                  type="date"
                  value={reschedIn}
                  onChange={(e) => setReschedIn(e.target.value)}
                  required
                  className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="rs-out" className="mb-1 block font-semibold">
                  New Check-out
                </label>
                <input
                  id="rs-out"
                  type="date"
                  value={reschedOut}
                  onChange={(e) => setReschedOut(e.target.value)}
                  required
                  className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="pms-btn pms-btn-secondary text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="pms-btn pms-btn-primary text-xs">
                Confirm Reschedule
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* manager resolve payment_received_no_room modal */}
      <Modal
        isOpen={Boolean(noRoomTarget)}
        onClose={() => setNoRoomTarget(null)}
        title={`Resolve Late-Webhook Exception — ${noRoomTarget?.reservationNumber ?? ""}`}
      >
        {noRoomTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                if (noRoomAction === "refund") {
                  await pmsService.resolveNoRoom(noRoomTarget.id, {
                    action: "refund",
                    reason: noRoomReason,
                  });
                } else {
                  await pmsService.resolveNoRoom(noRoomTarget.id, {
                    action: "rebook",
                    newRoomTypeId: noRoomTierId,
                    newCheckInDate: noRoomIn,
                    newCheckOutDate: noRoomOut,
                  });
                }
                setNoRoomTarget(null);
              }, "Exception resolved.");
            }}
            className="space-y-3 text-xs"
          >
            <p className="text-(--pms-text-secondary)">
              Paid via Bachs:{" "}
              <strong>{formatCurrency(noRoomTarget.amountPaid)}</strong>
            </p>
            <div className="flex gap-4">
              <label className="flex items-center gap-1.5 font-semibold">
                <input
                  type="radio"
                  name="nr-action"
                  checked={noRoomAction === "rebook"}
                  onChange={() => setNoRoomAction("rebook")}
                />
                Rebook to Available Dates/Tier
              </label>
              <label className="flex items-center gap-1.5 font-semibold">
                <input
                  type="radio"
                  name="nr-action"
                  checked={noRoomAction === "refund"}
                  onChange={() => setNoRoomAction("refund")}
                />
                Issue Manual Refund & Cancel
              </label>
            </div>

            {noRoomAction === "refund" ? (
              <div>
                <label htmlFor="nr-reason" className="mb-1 block font-semibold">
                  Refund Reason
                </label>
                <input
                  id="nr-reason"
                  type="text"
                  required
                  value={noRoomReason}
                  onChange={(e) => setNoRoomReason(e.target.value)}
                  className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label htmlFor="nr-tier" className="mb-1 block font-semibold">
                    Tier
                  </label>
                  <select
                    id="nr-tier"
                    value={noRoomTierId}
                    onChange={(e) => setNoRoomTierId(e.target.value)}
                    className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
                  >
                    {tiers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="nr-in" className="mb-1 block font-semibold">
                      Check-in
                    </label>
                    <input
                      id="nr-in"
                      type="date"
                      value={noRoomIn}
                      onChange={(e) => setNoRoomIn(e.target.value)}
                      required
                      className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="nr-out"
                      className="mb-1 block font-semibold"
                    >
                      Check-out
                    </label>
                    <input
                      id="nr-out"
                      type="date"
                      value={noRoomOut}
                      onChange={(e) => setNoRoomOut(e.target.value)}
                      required
                      className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNoRoomTarget(null)}
                className="pms-btn pms-btn-secondary text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="pms-btn pms-btn-primary text-xs">
                Confirm Resolution
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
