"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Users } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { pmsService } from "@/lib/pmsService";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Guest, Reservation } from "@/types";

export default function StaffGuestsPage() {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [search, setSearch] = useState("");
  const [selectedHistory, setSelectedHistory] = useState<{
    guest: Guest;
    reservations: Reservation[];
  } | null>(null);

  useEffect(() => {
    pmsService
      .listGuests()
      .then(setGuests)
      .catch(() => {});
  }, []);

  const filtered = guests.filter((g) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      g.name.toLowerCase().includes(q) ||
      (g.email ?? "").toLowerCase().includes(q) ||
      (g.phone ?? "").toLowerCase().includes(q)
    );
  });

  const handleOpenHistory = async (guestId: string) => {
    const history = await pmsService.getGuestHistory(guestId);
    setSelectedHistory(history);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-(--pms-text-main)">
            Guests Directory
          </h1>
          <p className="text-xs text-(--pms-text-muted)">
            Reusable guest profiles matched by email or phone across website and
            walk-in stays.
          </p>
        </div>

        <search className="w-full sm:w-72">
          <label htmlFor="guest-search" className="visually-hidden">
            Search guests
          </label>
          <input
            id="guest-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone..."
            className="w-full rounded-lg border border-(--pms-border) bg-white px-3 py-2 text-xs"
          />
        </search>
      </div>

      <div className="pms-card overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="guests-caption"
          className="pms-table-wrapper"
        >
          <table className="w-full border-collapse text-left text-xs">
            <caption id="guests-caption" className="visually-hidden">
              Property guests and stay counts
            </caption>
            <thead className="border-b border-(--pms-border) bg-(--pms-surface-subtle) text-[11px] uppercase tracking-wider text-(--pms-text-muted)">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Guest Name
                </th>
                <th scope="col" className="px-4 py-3">
                  Email
                </th>
                <th scope="col" className="px-4 py-3">
                  Phone
                </th>
                <th scope="col" className="px-4 py-3">
                  Stays
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  History
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--pms-border)">
              {filtered.map((g) => (
                <tr key={g.id} className="hover:bg-(--pms-bg)">
                  <th scope="row" className="px-4 py-3 font-bold">
                    <span className="inline-flex items-center gap-2">
                      <Users
                        className="h-3.5 w-3.5 text-(--pms-brand)"
                        aria-hidden="true"
                      />
                      {g.name}
                    </span>
                  </th>
                  <td className="px-4 py-3">{g.email ?? "—"}</td>
                  <td className="px-4 py-3">{g.phone ?? "—"}</td>
                  <td className="px-4 py-3 font-semibold">
                    {g.stayCount ?? 0}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleOpenHistory(g.id)}
                      className="pms-btn pms-btn-secondary px-2.5 py-1 text-[11px]"
                    >
                      View Stay History
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={Boolean(selectedHistory)}
        onClose={() => setSelectedHistory(null)}
        title={
          selectedHistory
            ? `Stay History — ${selectedHistory.guest.name}`
            : "Guest History"
        }
        maxWidth="xl"
      >
        {selectedHistory && (
          <div className="space-y-3 text-xs">
            <p className="text-(--pms-text-muted)">
              {selectedHistory.guest.email ?? "No email"} &bull;{" "}
              {selectedHistory.guest.phone ?? "No phone"}
            </p>
            {selectedHistory.reservations.length === 0 ? (
              <p>No reservations found.</p>
            ) : (
              <div className="space-y-2">
                {selectedHistory.reservations.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-(--pms-border) p-3"
                  >
                    <div>
                      <p className="font-bold">
                        {r.reservationNumber} &bull; {r.roomTypeName}
                        {r.activeAllocation
                          ? ` (Room ${r.activeAllocation.roomNumber})`
                          : ""}
                      </p>
                      <p className="text-(--pms-text-muted)">
                        {formatDate(r.checkInDate)}{" "}
                        <ArrowRight
                          className="inline h-3 w-3"
                          aria-hidden="true"
                        />{" "}
                        {formatDate(r.checkOutDate)} &bull;{" "}
                        {formatCurrency(r.totalAmount)}
                      </p>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
