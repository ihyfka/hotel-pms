"use client";

import React from "react";
import { cn, formatStatusLabel } from "@/lib/utils";

const BADGE_VARIANTS: Record<string, string> = {
  // reservation statuses
  confirmed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  checked_in: "bg-blue-50 text-blue-800 border-blue-200",
  checked_out: "bg-slate-100 text-slate-700 border-slate-200",
  pending_payment: "bg-amber-50 text-amber-800 border-amber-200",
  payment_received_no_room: "bg-rose-100 text-rose-900 border-rose-300 font-bold",
  cancelled: "bg-slate-100 text-slate-500 border-slate-200",
  expired: "bg-slate-100 text-slate-500 border-slate-200",
  no_show: "bg-red-50 text-red-700 border-red-200",

  // orthogonal room statuses
  clean: "bg-emerald-50 text-emerald-800 border-emerald-200",
  dirty: "bg-amber-50 text-amber-800 border-amber-200",
  in_progress: "bg-sky-50 text-sky-800 border-sky-200",
  vacant: "bg-slate-50 text-slate-700 border-slate-200",
  occupied: "bg-blue-50 text-blue-800 border-blue-200",
  blocked: "bg-slate-800 text-white border-slate-900",
  out_of_order: "bg-red-600 text-white border-red-700",

  // issue severities & statuses
  low: "bg-slate-100 text-slate-700 border-slate-200",
  medium: "bg-amber-50 text-amber-800 border-amber-200",
  high: "bg-red-50 text-red-800 border-red-200",
  open: "bg-amber-50 text-amber-800 border-amber-200",
  resolved: "bg-emerald-50 text-emerald-800 border-emerald-200",

  // account statuses
  active: "bg-emerald-50 text-emerald-800 border-emerald-200",
  invited: "bg-indigo-50 text-indigo-800 border-indigo-200",
  pending_activation: "bg-amber-50 text-amber-800 border-amber-200",
  suspended: "bg-orange-50 text-orange-800 border-orange-200",
  deactivated: "bg-slate-200 text-slate-700 border-slate-300",
};

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  const style =
    BADGE_VARIANTS[status] ?? "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        style,
        className,
      )}
    >
      {label ?? formatStatusLabel(status)}
    </span>
  );
}
