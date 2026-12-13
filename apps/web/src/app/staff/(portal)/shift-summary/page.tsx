"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ClipboardCheck, Send } from "lucide-react";
import { pmsService } from "@/lib/pmsService";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  todayDateString,
} from "@/lib/utils";
import type { ShiftSummaryReport } from "@/types";

export default function ShiftSummaryPage() {
  const [date, setDate] = useState(todayDateString());
  const [shiftName, setShiftName] = useState("Day Shift");
  const [summary, setSummary] = useState<ShiftSummaryReport | null>(null);
  const [noteText, setNoteText] = useState("");

  const loadSummary = useCallback(async () => {
    const data = await pmsService.getShiftSummary(date, shiftName);
    setSummary(data);
  }, [date, shiftName]);

  useEffect(() => {
    void Promise.resolve()
      .then(() => loadSummary())
      .catch(() => {});
  }, [loadSummary]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    await pmsService.addHandoverNote(noteText.trim(), shiftName);
    setNoteText("");
    await loadSummary();
  };

  if (!summary) {
    return (
      <p className="text-sm text-(--pms-text-muted)">
        Loading shift summary...
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-(--pms-text-main)">
            Shift Handover Summary
          </h1>
          <p className="text-xs text-(--pms-text-muted)">
            Scoped operational handover for {summary.staffName} (
            {summary.staffWorkerId}) &bull; {formatDate(summary.date)} &bull;{" "}
            {summary.shiftName}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="Shift date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-(--pms-border) bg-white px-3 py-2 text-xs"
          />
          <select
            aria-label="Shift name"
            value={shiftName}
            onChange={(e) => setShiftName(e.target.value)}
            className="rounded-lg border border-(--pms-border) bg-white px-3 py-2 text-xs"
          >
            <option value="Day Shift">Day Shift</option>
            <option value="Evening Shift">Evening Shift</option>
            <option value="Night Shift">Night Shift</option>
          </select>
        </div>
      </div>

      {/* scoped operational counters */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <div className="pms-card p-4">
          <span className="text-[11px] font-semibold text-(--pms-text-muted)">
            Check-Ins Done
          </span>
          <p className="mt-1 text-2xl font-extrabold">
            {summary.checkInsCompleted}
          </p>
        </div>
        <div className="pms-card p-4">
          <span className="text-[11px] font-semibold text-(--pms-text-muted)">
            Check-Outs Done
          </span>
          <p className="mt-1 text-2xl font-extrabold">
            {summary.checkOutsCompleted}
          </p>
        </div>
        <div className="pms-card p-4">
          <span className="text-[11px] font-semibold text-(--pms-text-muted)">
            In-House Snapshot
          </span>
          <p className="mt-1 text-2xl font-extrabold text-blue-700">
            {summary.inHouseCount}
          </p>
        </div>
        <div className="pms-card p-4">
          <span className="text-[11px] font-semibold text-(--pms-text-muted)">
            Pending Arrivals
          </span>
          <p className="mt-1 text-2xl font-extrabold">
            {summary.pendingArrivalsCount}
          </p>
        </div>
        <div className="pms-card p-4">
          <span className="text-[11px] font-semibold text-(--pms-text-muted)">
            Pending Departures
          </span>
          <p className="mt-1 text-2xl font-extrabold">
            {summary.pendingDeparturesCount}
          </p>
        </div>
        <div className="pms-card p-4">
          <span className="text-[11px] font-semibold text-(--pms-text-muted)">
            Open High Issues
          </span>
          <p className="mt-1 text-2xl font-extrabold text-red-700">
            {summary.openHighSeverityIssuesCount}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* shift-only payments by method */}
        <section className="pms-card p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <ClipboardCheck
              className="h-4 w-4 text-(--pms-brand)"
              aria-hidden="true"
            />
            Shift Collections by Payment Method
          </h2>
          <div className="mt-4 space-y-2 text-xs">
            {summary.shiftPaymentsByMethod.length === 0 ? (
              <p className="text-(--pms-text-muted)">
                No payments collected in this shift window.
              </p>
            ) : (
              summary.shiftPaymentsByMethod.map((item) => (
                <div
                  key={item.method}
                  className="flex items-center justify-between rounded-lg bg-(--pms-surface-subtle) px-3 py-2"
                >
                  <span className="font-semibold uppercase">
                    {item.method} ({item.count})
                  </span>
                  <span className="font-bold">
                    {formatCurrency(item.total)}
                  </span>
                </div>
              ))
            )}
            <div className="flex items-center justify-between border-t border-(--pms-border) pt-3 text-sm font-extrabold">
              <span>Shift Total Collected</span>
              <span className="text-(--pms-brand)">
                {formatCurrency(summary.shiftTotalCollected)}
              </span>
            </div>
          </div>
        </section>

        {/* handover notes */}
        <section className="pms-card space-y-4 p-5">
          <h2 className="text-sm font-bold">Shift Handover Notes</h2>
          <form onSubmit={handleAddNote} className="space-y-2">
            <label htmlFor="handover-note" className="visually-hidden">
              Add handover note
            </label>
            <textarea
              id="handover-note"
              rows={2}
              required
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Note pending arrivals, room maintenance updates, or guest requests..."
              className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-xs"
            />
            <button type="submit" className="pms-btn pms-btn-primary text-xs">
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Post Handover Note
            </button>
          </form>

          <div className="space-y-2">
            {summary.handoverNotes.map((n) => (
              <div
                key={n.id}
                className="rounded-lg border border-(--pms-border) p-3 text-xs"
              >
                <p className="text-(--pms-text-main)">{n.notes}</p>
                <p className="mt-1 text-[11px] text-(--pms-text-muted)">
                  {n.submittedByName ?? "Staff"} &bull; {n.shiftName} &bull;{" "}
                  {formatDateTime(n.createdAt)}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
