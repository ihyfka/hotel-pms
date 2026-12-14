"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BedDouble,
  Building2,
  Calendar,
  ClipboardCheck,
  Home,
  LogOut,
  Menu,
  Shield,
  Users,
  UserCog,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { HOTEL_INFO } from "@/lib/constants";
import type { StaffRole } from "@/types";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: StaffRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/staff/dashboard",
    icon: Home,
    roles: ["frontdesk", "manager", "superadmin"],
  },
  {
    label: "Reservations",
    href: "/staff/reservations",
    icon: Calendar,
    roles: ["frontdesk", "manager", "superadmin"],
  },
  {
    label: "Guests",
    href: "/staff/guests",
    icon: Users,
    roles: ["frontdesk", "manager", "superadmin"],
  },
  {
    label: "Room Issues",
    href: "/staff/issues",
    icon: AlertTriangle,
    roles: ["frontdesk", "manager", "superadmin"],
  },
  {
    label: "Shift Summary",
    href: "/staff/shift-summary",
    icon: ClipboardCheck,
    roles: ["frontdesk", "manager"],
  },
  {
    label: "Rooms & Tiers",
    href: "/staff/rooms",
    icon: BedDouble,
    roles: ["manager", "superadmin"],
  },
  {
    label: "Reports & Audit",
    href: "/staff/reports",
    icon: BarChart3,
    roles: ["manager"],
  },
  {
    label: "Workers",
    href: "/staff/workers",
    icon: UserCog,
    roles: ["superadmin"],
  },
];

const ROLE_LABELS: Record<StaffRole, string> = {
  frontdesk: "Front Desk",
  manager: "Manager",
  superadmin: "Superadmin",
};

export function StaffShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, isLoading, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/staff/login");
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !user) {
    return (
      <div className="grid min-h-screen place-items-center bg-(--pms-bg) p-6">
        <p className="text-sm font-medium text-(--pms-text-muted)">
          Loading staff workspace...
        </p>
      </div>
    );
  }

  const visibleLinks = NAV_ITEMS.filter((item) =>
    role ? item.roles.includes(role) : false,
  );

  const renderNav = (onSelect?: () => void) => (
    <nav aria-label="Staff navigation" className="space-y-1">
      {visibleLinks.map((item) => {
        const Icon = item.icon;
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onSelect}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              active
                ? "bg-(--pms-brand) text-white"
                : "text-(--pms-text-secondary) hover:bg-(--pms-surface-subtle) hover:text-(--pms-text-main)"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-(--pms-bg)">
      {/* sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-(--pms-border) bg-(--pms-surface) p-4 lg:flex">
        <div>
          <Link
            href="/staff/dashboard"
            className="mb-6 flex items-center gap-2.5 border-b border-(--pms-border) pb-4"
          >
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-(--pms-brand) text-white">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-sm font-bold text-(--pms-text-main)">
                {HOTEL_INFO.SHORT_NAME}
              </span>
              <span className="block text-[11px] text-(--pms-text-muted)">
                Staff Operations
              </span>
            </div>
          </Link>
          {renderNav()}
        </div>

        <div className="space-y-2 border-t border-(--pms-border) pt-4">
          <div className="rounded-lg bg-(--pms-surface-subtle) p-2.5">
            <p className="text-xs font-bold text-(--pms-text-main)">
              {user.name}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-(--pms-text-muted)">
              <Shield
                className="h-3 w-3 text-(--pms-brand)"
                aria-hidden="true"
              />
              {ROLE_LABELS[user.role]} &bull; {user.workerId}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="pms-btn pms-btn-secondary w-full justify-start text-xs text-(--pms-status-danger)"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-slate-950/45"
          />
          <aside className="relative flex h-full w-72 flex-col justify-between bg-(--pms-surface) p-4 shadow-xl">
            <div>
              <div className="mb-4 flex items-center justify-between border-b border-(--pms-border) pb-3">
                <span className="text-sm font-bold">
                  {HOTEL_INFO.SHORT_NAME}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="rounded p-1 hover:bg-(--pms-surface-subtle)"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              {renderNav(() => setMobileOpen(false))}
            </div>
            <div className="space-y-2 border-t border-(--pms-border) pt-3">
              <button
                type="button"
                onClick={logout}
                className="pms-btn pms-btn-secondary w-full justify-start text-xs text-(--pms-status-danger)"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-(--pms-border) bg-(--pms-surface) px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="text-xs font-medium text-(--pms-text-muted)">
              {HOTEL_INFO.NAME}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/guest"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-(--pms-brand) hover:underline"
            >
              Preview Guest Portal
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
