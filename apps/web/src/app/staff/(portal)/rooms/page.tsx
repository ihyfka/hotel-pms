"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Ban, CheckCircle2, Edit3 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { pmsService } from "@/lib/pmsService";
import { formatCurrency } from "@/lib/utils";
import type { Room, RoomTier } from "@/types";

export default function StaffRoomsAndTiersPage() {
  const { role } = useAuth();
  const isManager = role === "manager";

  const [tiers, setTiers] = useState<RoomTier[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [editingTier, setEditingTier] = useState<RoomTier | null>(null);
  const [tierPrice, setTierPrice] = useState("");
  const [tierDesc, setTierDesc] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [tList, rList] = await Promise.all([
      pmsService.getTiers(),
      pmsService.listRooms(),
    ]);
    setTiers(tList);
    setRooms(rList);
  }, []);

  useEffect(() => {
    void Promise.resolve()
      .then(() => loadData())
      .catch(() => {});
  }, [loadData]);

  const handleSaveTier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTier) return;
    await pmsService.updateTier(editingTier.id, {
      basePrice: Number(tierPrice),
      description: tierDesc,
    });
    setEditingTier(null);
    await loadData();
    setFeedback(`Updated ${editingTier.name} basePrice.`);
  };

  const handleToggleBlock = async (room: Room) => {
    const next = !room.isBlocked;
    await pmsService.updateBlock(
      room.id,
      next,
      next ? "Manager administrative hold" : "Administrative hold lifted",
    );
    await loadData();
    setFeedback(`Room ${room.roomNumber} ${next ? "blocked" : "unblocked"}.`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-(--pms-text-main)">
          Room Tiers & Administrative Holds
        </h1>
        <p className="text-xs text-(--pms-text-muted)">
          Configure flat nightly tier base prices and toggle administrative
          holds across all 30 rooms.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {feedback}
        </div>
      )}

      {/* tier pricing cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {tiers.map((tier) => (
          <section
            key={tier.id}
            className="pms-card flex flex-col justify-between p-5"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase text-(--pms-text-muted)">
                    Code: {tier.code}
                  </span>
                  <h2 className="text-lg font-extrabold">{tier.name} Tier</h2>
                </div>
                <span className="text-xl font-extrabold text-(--pms-brand)">
                  {formatCurrency(tier.basePrice)}
                </span>
              </div>
              <p className="mt-2 text-xs text-(--pms-text-secondary)">
                {tier.description}
              </p>
              <p className="mt-2 text-xs font-semibold text-(--pms-text-muted)">
                Physical Rooms: {tier.physicalRoomCount} &bull; Overbooking
                Allowance: {tier.overbookingAllowance}
              </p>
            </div>

            {isManager && (
              <div className="mt-4 border-t border-(--pms-border) pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setEditingTier(tier);
                    setTierPrice(tier.basePrice);
                    setTierDesc(tier.description);
                  }}
                  className="pms-btn pms-btn-secondary text-xs"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit Tier Base Price
                </button>
              </div>
            )}
          </section>
        ))}
      </div>

      {/* room block controls table */}
      <div className="pms-card overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="rooms-admin-caption"
          className="pms-table-wrapper"
        >
          <table className="w-full border-collapse text-left text-xs">
            <caption id="rooms-admin-caption" className="visually-hidden">
              30-Room inventory and administrative block controls
            </caption>
            <thead className="border-b border-(--pms-border) bg-(--pms-surface-subtle) text-[11px] uppercase tracking-wider text-(--pms-text-muted)">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Room
                </th>
                <th scope="col" className="px-4 py-3">
                  Tier
                </th>
                <th scope="col" className="px-4 py-3">
                  Floor
                </th>
                <th scope="col" className="px-4 py-3">
                  Occupancy
                </th>
                <th scope="col" className="px-4 py-3">
                  Housekeeping
                </th>
                <th scope="col" className="px-4 py-3">
                  Flags
                </th>
                {isManager && (
                  <th scope="col" className="px-4 py-3 text-right">
                    Hold Control
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-(--pms-border)">
              {rooms.map((r) => (
                <tr key={r.id} className="hover:bg-(--pms-bg)">
                  <th scope="row" className="px-4 py-2.5 font-extrabold">
                    {r.roomNumber}
                  </th>
                  <td className="px-4 py-2.5">{r.roomTypeName}</td>
                  <td className="px-4 py-2.5">Floor {r.floor}</td>
                  <td className="px-4 py-2.5">
                    <StatusBadge status={r.occupancy} />
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusBadge status={r.housekeeping} />
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex gap-1">
                      {r.isBlocked && (
                        <StatusBadge status="blocked" label="Blocked" />
                      )}
                      {r.outOfOrder && (
                        <StatusBadge
                          status="out_of_order"
                          label="Out of Order"
                        />
                      )}
                      {!r.isBlocked && !r.outOfOrder && (
                        <span className="text-(--pms-text-muted)">
                          Operational
                        </span>
                      )}
                    </div>
                  </td>
                  {isManager && (
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleBlock(r)}
                        className={`pms-btn px-2.5 py-1 text-[11px] ${
                          r.isBlocked ? "pms-btn-secondary" : "pms-btn-danger"
                        }`}
                      >
                        <Ban className="h-3 w-3" aria-hidden="true" />
                        {r.isBlocked ? "Unblock" : "Block Room"}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={Boolean(editingTier)}
        onClose={() => setEditingTier(null)}
        title={`Edit ${editingTier?.name ?? ""} Tier`}
      >
        <form onSubmit={handleSaveTier} className="space-y-3 text-xs">
          <div>
            <label htmlFor="tier-price" className="mb-1 block font-semibold">
              Base Price (NGN / night)
            </label>
            <input
              id="tier-price"
              type="number"
              min="1"
              step="0.01"
              required
              value={tierPrice}
              onChange={(e) => setTierPrice(e.target.value)}
              className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="tier-desc" className="mb-1 block font-semibold">
              Description
            </label>
            <textarea
              id="tier-desc"
              rows={3}
              value={tierDesc}
              onChange={(e) => setTierDesc(e.target.value)}
              className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingTier(null)}
              className="pms-btn pms-btn-secondary text-xs"
            >
              Cancel
            </button>
            <button type="submit" className="pms-btn pms-btn-primary text-xs">
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
