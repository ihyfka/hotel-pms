"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye } from "lucide-react";
import { pmsService } from "@/lib/pmsService";
import type { StaffUser } from "@/types";

/**
 * Renders a slim return bar when an authenticated staff member previews
 * the guest-facing booking add-on. Hidden for unauthenticated guests.
 */
export function StaffPreviewBanner() {
  const [staffUser, setStaffUser] = useState<StaffUser | null>(null);

  useEffect(() => {
    let active = true;
    pmsService
      .getMe()
      .then((me) => {
        if (active) setStaffUser(me);
      })
      .catch(() => {
        // Guests are unauthenticated; keep banner hidden.
      });
    return () => {
      active = false;
    };
  }, []);

  if (!staffUser) return null;

  return (
    <div className="relative z-30 border-b border-(--pms-border) bg-(--pms-surface) px-4 py-2 text-xs text-(--pms-text-main) sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-medium text-(--pms-text-secondary)">
          <Eye className="h-3.5 w-3.5 text-(--pms-brand)" aria-hidden="true" />
          Staff Preview Mode &middot; Signed in as{" "}
          <strong className="font-semibold text-(--pms-text-main)">
            {staffUser.name}
          </strong>
        </span>
        <Link
          href="/staff/dashboard"
          className="inline-flex items-center gap-1.5 font-semibold text-(--pms-brand) hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Staff Dashboard
        </Link>
      </div>
    </div>
  );
}
