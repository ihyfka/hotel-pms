"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { pmsService } from "@/lib/pmsService";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  todayDateString,
} from "@/lib/utils";
import type { AuditLogEntry, ExecutiveReport } from "@/types";

export default function StaffReportsAndAuditPage() {
  const { role } = useAuth();
  const [date, setDate] = useState(todayDateString());
  const [report, setReport] = useState<ExecutiveReport | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  useEffect(() => {
    if (role !== "manager") return;
    Promise.all([
      pmsService.getExecutiveReport(date),
      pmsService.listAuditLogs(),
    ])
      .then(([rep, logs]) => {
        setReport(rep);
        setAuditLogs(logs);
      })
      .catch(() => {});
  }, [date, role]);

  if (role !== "manager") {
    return (
      <div className="pms-card p-6 text-sm text-(--pms-status-danger)">
        Access restricted: full financial reports and audit logs are only
        available to managers.
      </div>
    );
  }

  if (!report) {
    return (
      <p className="text-sm text-(--pms-text-muted)">
        Loading executive reports...
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-(--pms-text-main)">
            Manager Reports & Audit Logs
          </h1>
          <p className="text-xs text-(--pms-text-muted)">
            Full property revenue, ADR, RevPAR, occupancy trends, and immutable
            audit trail.
          </p>
        </div>

        <input
          type="date"
          aria-label="Report date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-lg border border-(--pms-border) bg-white px-3 py-2 text-xs"
        />
      </div>

      {/* executive KPI cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="pms-card p-4">
          <span className="text-xs font-semibold text-(--pms-text-muted)">
            Total Revenue
          </span>
          <p className="mt-1 text-2xl font-extrabold text-(--pms-brand)">
            {formatCurrency(report.totalRevenue)}
          </p>
        </div>
        <div className="pms-card p-4">
          <span className="text-xs font-semibold text-(--pms-text-muted)">
            ADR
          </span>
          <p className="mt-1 text-2xl font-extrabold">
            {formatCurrency(report.adr)}
          </p>
        </div>
        <div className="pms-card p-4">
          <span className="text-xs font-semibold text-(--pms-text-muted)">
            RevPAR
          </span>
          <p className="mt-1 text-2xl font-extrabold">
            {formatCurrency(report.revPar)}
          </p>
        </div>
        <div className="pms-card p-4">
          <span className="text-xs font-semibold text-(--pms-text-muted)">
            Occupancy Rate
          </span>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">
            {report.occupancyRate}% ({report.occupiedRooms}/{report.totalRooms})
          </p>
        </div>
      </div>

      {report.unresolvedPaymentIssuesCount > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-900">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {report.unresolvedPaymentIssuesCount} late-webhook{" "}
          <span className="font-bold">payment received (no room)</span>{" "}
          reservation(s) require manager refund or rebook.
        </div>
      )}

      {/* revenue by tier & 7-Day occupancy trend */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="pms-card p-5">
          <h2 className="text-sm font-bold">Revenue by Tier</h2>
          <div className="mt-3 space-y-2 text-xs">
            {report.revenueByTier.map((t) => (
              <div
                key={t.code}
                className="flex items-center justify-between rounded-lg bg-(--pms-surface-subtle) px-3 py-2.5"
              >
                <div>
                  <span className="font-bold">{t.name}</span>
                  <span className="ml-2 text-(--pms-text-muted)">
                    ({t.reservationsCount} reservations)
                  </span>
                </div>
                <span className="font-extrabold">
                  {formatCurrency(t.revenue)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="pms-card p-5">
          <h2 className="text-sm font-bold">7-Day Occupancy & Revenue Trend</h2>
          <div className="pms-table-wrapper mt-3">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-(--pms-border) text-(--pms-text-muted)">
                  <th scope="col" className="py-2">
                    Date
                  </th>
                  <th scope="col" className="py-2">
                    Occupied
                  </th>
                  <th scope="col" className="py-2">
                    Occ %
                  </th>
                  <th scope="col" className="py-2 text-right">
                    Revenue
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-(--pms-border)">
                {report.dailyOccupancyTrend.map((d) => (
                  <tr key={d.date}>
                    <td className="py-2 font-medium">{formatDate(d.date)}</td>
                    <td className="py-2">{d.occupiedRooms}</td>
                    <td className="py-2">{d.occupancyRate}%</td>
                    <td className="py-2 text-right font-semibold">
                      {formatCurrency(d.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* audit logs */}
      <section className="pms-card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-(--pms-border) px-5 py-3.5">
          <ShieldCheck
            className="h-4 w-4 text-(--pms-brand)"
            aria-hidden="true"
          />
          <h2 className="text-sm font-bold">Immutable Audit Logs</h2>
        </div>
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="audit-caption"
          className="pms-table-wrapper"
        >
          <table className="w-full border-collapse text-left text-xs">
            <caption id="audit-caption" className="visually-hidden">
              Property security and operational audit trail
            </caption>
            <thead className="border-b border-(--pms-border) bg-(--pms-surface-subtle) text-[11px] uppercase tracking-wider text-(--pms-text-muted)">
              <tr>
                <th scope="col" className="px-4 py-2.5">
                  Timestamp
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Actor Role
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Action
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Entity
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--pms-border)">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-(--pms-bg)">
                  <td className="px-4 py-2.5 whitespace-nowrap text-(--pms-text-muted)">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="px-4 py-2.5 font-semibold">{log.actorRole}</td>
                  <td className="px-4 py-2.5 text-[11px] font-bold">
                    {log.action}
                  </td>
                  <td className="px-4 py-2.5">{log.entityType}</td>
                  <td className="px-4 py-2.5 text-[11px] text-(--pms-text-secondary)">
                    {JSON.stringify(log.metadata)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
