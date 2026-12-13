"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Plus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { pmsService } from "@/lib/pmsService";
import { formatDateTime } from "@/lib/utils";
import type {
  Room,
  RoomIssue,
  RoomIssueSeverity,
  RoomIssueType,
} from "@/types";

export default function StaffIssuesPage() {
  const { role } = useAuth();
  const [issues, setIssues] = useState<RoomIssue[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [statusFilter, setStatusFilter] = useState<
    "all" | "open" | "resolved" | "cancelled"
  >("all");

  const [createOpen, setCreateOpen] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [type, setType] = useState<RoomIssueType>("maintenance");
  const [severity, setSeverity] = useState<RoomIssueSeverity>("medium");
  const [description, setDescription] = useState("");

  const [resolveTarget, setResolveTarget] = useState<RoomIssue | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");

  const loadData = useCallback(async () => {
    const [iss, rms] = await Promise.all([
      pmsService.listIssues(),
      pmsService.listRooms(),
    ]);
    setIssues(iss);
    setRooms(rms);
    if (!roomId && rms[0]) setRoomId(rms[0].id);
  }, [roomId]);

  useEffect(() => {
    void Promise.resolve()
      .then(() => loadData())
      .catch(() => {});
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await pmsService.createIssue({ roomId, type, severity, description });
    setCreateOpen(false);
    setDescription("");
    await loadData();
  };

  const handleResolve = async (status: "resolved" | "cancelled") => {
    if (!resolveTarget) return;
    await pmsService.resolveIssue(
      resolveTarget.id,
      status,
      resolutionNotes || undefined,
    );
    setResolveTarget(null);
    setResolutionNotes("");
    await loadData();
  };

  const filtered = issues.filter(
    (i) => statusFilter === "all" || i.status === statusFilter,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-(--pms-text-main)">
            Room Issues Log
          </h1>
          <p className="text-xs text-(--pms-text-muted)">
            Maintenance & housekeeping channel. Open <strong>high</strong>
            -severity issues automatically mark the room{" "}
            <span className="font-semibold">out of order</span>.
          </p>
        </div>

        {role !== "superadmin" && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="pms-btn pms-btn-primary text-xs"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Report Room Issue
          </button>
        )}
      </div>

      <div className="flex gap-2">
        {(["all", "open", "resolved", "cancelled"] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
              statusFilter === st
                ? "bg-(--pms-brand) text-white"
                : "bg-white border border-(--pms-border) text-(--pms-text-secondary)"
            }`}
          >
            {st.charAt(0).toUpperCase() + st.slice(1)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3">
        {filtered.map((issue) => (
          <article
            key={issue.id}
            className="pms-card flex flex-wrap items-start justify-between gap-4 p-4"
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold text-(--pms-text-main)">
                  Room {issue.roomNumber}
                </span>
                <StatusBadge status={issue.severity} />
                <StatusBadge status={issue.status} />
                <span className="rounded bg-(--pms-surface-subtle) px-2 py-0.5 text-[11px] font-medium uppercase">
                  {issue.type}
                </span>
                {issue.status === "open" && issue.severity === "high" && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Derives outOfOrder
                  </span>
                )}
              </div>
              <p className="text-sm text-(--pms-text-main)">
                {issue.description}
              </p>
              <p className="text-[11px] text-(--pms-text-muted)">
                Reported by {issue.reportedByName ?? "Staff"} on{" "}
                {formatDateTime(issue.reportedAt)}
              </p>
              {issue.resolutionNotes && (
                <p className="text-xs text-emerald-800">
                  <strong>Resolution:</strong> {issue.resolutionNotes}
                </p>
              )}
            </div>

            {role !== "superadmin" && issue.status === "open" && (
              <button
                type="button"
                onClick={() => setResolveTarget(issue)}
                className="pms-btn pms-btn-secondary text-xs"
              >
                <CheckCircle2
                  className="h-3.5 w-3.5 text-emerald-700"
                  aria-hidden="true"
                />
                Resolve / Close
              </button>
            )}
          </article>
        ))}
      </div>

      {/* create issue modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Report Room Issue"
      >
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div>
            <label htmlFor="iss-room" className="mb-1 block font-semibold">
              Room
            </label>
            <select
              id="iss-room"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.roomNumber} ({r.roomTypeName})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="iss-type" className="mb-1 block font-semibold">
                Type
              </label>
              <select
                id="iss-type"
                value={type}
                onChange={(e) => setType(e.target.value as RoomIssueType)}
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
              >
                <option value="maintenance">Maintenance</option>
                <option value="housekeeping">Housekeeping</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="iss-sev" className="mb-1 block font-semibold">
                Severity
              </label>
              <select
                id="iss-sev"
                value={severity}
                onChange={(e) =>
                  setSeverity(e.target.value as RoomIssueSeverity)
                }
                className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High (Marks Room Out-of-Order)</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="iss-desc" className="mb-1 block font-semibold">
              Description
            </label>
            <textarea
              id="iss-desc"
              required
              minLength={3}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="pms-btn pms-btn-secondary text-xs"
            >
              Cancel
            </button>
            <button type="submit" className="pms-btn pms-btn-primary text-xs">
              Log Issue
            </button>
          </div>
        </form>
      </Modal>

      {/* resolve issue modal */}
      <Modal
        isOpen={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        title={`Close Issue — Room ${resolveTarget?.roomNumber ?? ""}`}
      >
        <div className="space-y-3 text-xs">
          <p className="text-(--pms-text-secondary)">
            {resolveTarget?.description}
          </p>
          <div>
            <label htmlFor="iss-notes" className="mb-1 block font-semibold">
              Resolution Notes
            </label>
            <textarea
              id="iss-notes"
              rows={3}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="Describe repair or inspection completed..."
              className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => handleResolve("cancelled")}
              className="pms-btn pms-btn-secondary text-xs"
            >
              Cancel Issue
            </button>
            <button
              type="button"
              onClick={() => handleResolve("resolved")}
              className="pms-btn pms-btn-primary text-xs"
            >
              Mark Resolved
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
