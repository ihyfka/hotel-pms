"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { HOTEL_INFO } from "@/lib/constants";

const CLIENT_NAV_LINKS = [
  { label: "Rooms", href: "/guest#rooms" },
  { label: "Manage Booking", href: "/guest/manage-booking" },
  { label: "Terms", href: "/guest/terms" },
  { label: "Privacy", href: "/guest/privacy" },
];

/**
 * Shared guest navigation for the landing page and booking flows.
 */
export function NotchedGuestNavbar({
  transparent = false,
}: {
  transparent?: boolean;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header
      className={
        transparent
          ? "relative z-20 w-full border-b border-white/50 text-white"
          : "relative z-20 w-full border-b border-(--pms-border)/50 bg-inherit text-(--pms-text-main)"
      }
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
        <Link
          href="/guest"
          className={`${
            transparent
              ? "text-white focus-visible:outline-white"
              : "text-(--pms-text-main)"
          }`}
        >
          <Image
            alt="Mofe Hotels"
            src="/assets/media/mofe_hotels_logo.svg"
            width={268}
            height={95}
            className="h-10 w-auto"
          />
        </Link>

        <nav
          aria-label="Guest navigation"
          className={`hidden items-center gap-8 text-sm font-medium lg:flex ${
            transparent ? "text-white/80" : "text-(--pms-text-secondary)"
          }`}
        >
          {CLIENT_NAV_LINKS.map((item) => {
            const isActive =
              item.href === pathname ||
              (item.href === "/guest#rooms" && pathname === "/guest");
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`transition-colors ${
                  isActive
                    ? transparent
                      ? "font-semibold text-white"
                      : "font-semibold text-(--pms-brand)"
                    : transparent
                      ? "text-white/80 hover:text-white"
                      : "text-(--pms-text-secondary) hover:text-(--pms-text-main)"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/guest/book"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition-colors sm:px-5 sm:py-2.5 sm:text-sm ${
              transparent
                ? "border border-white/40 bg-white/10 text-white backdrop-blur-xs hover:bg-white/20"
                : "bg-(--pms-brand) text-white hover:bg-(--pms-brand-hover)"
            }`}
          >
            <span>Create Reservation</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            className={`inline-flex cursor-pointer items-center justify-center p-2 lg:hidden ${
              transparent
                ? "border-white/30 text-white"
                : "border-(--pms-border) text-(--pms-text-main)"
            }`}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile guest navigation"
          className="mx-5 mb-4 rounded-2xl border border-(--pms-border) bg-white p-4 text-sm font-semibold text-(--pms-text-main) shadow-lg lg:hidden"
        >
          <ul className="space-y-2">
            {CLIENT_NAV_LINKS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-lg px-3 py-2 hover:bg-(--pms-surface-subtle)"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

export function GuestHeader() {
  return <NotchedGuestNavbar transparent={false} />;
}

export function GuestFooter() {
  return (
    <footer className="border-t border-(--pms-border)/50 bg-inherit text-sm text-(--pms-text-secondary)">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
          <div className="space-y-3">
            <Link
              href="/guest"
              aria-label="Mofe Hotels home"
              className="inline-flex"
            >
              <Image
                alt="Mofe Hotels"
                src="/assets/media/mofe_hotels_logo.svg"
                width={268}
                height={95}
                className="h-12 w-auto"
              />
            </Link>
          </div>

          <nav aria-label="Guest services">
            <h2 className="mb-4 font-semibold text-(--pms-text-main)">
              Guest services
            </h2>
            <ul className="space-y-3">
              <li>
                <Link
                  href="/guest/book"
                  className="text-(--pms-brand) hover:underline"
                >
                  Get Reservation
                </Link>
              </li>
              <li>
                <Link
                  href="/guest/manage-booking"
                  className="hover:text-(--pms-text-main) hover:underline"
                >
                  Manage Booking
                </Link>
              </li>
              <li>
                <Link
                  href="/guest#rooms"
                  className="hover:text-(--pms-text-main) hover:underline"
                >
                  Explore Rooms
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Policies">
            <h2 className="mb-4 font-semibold text-(--pms-text-main)">
              Policies
            </h2>
            <ul className="space-y-3">
              <li>
                <Link
                  href="/guest/terms"
                  className="hover:text-(--pms-text-main) hover:underline"
                >
                  Terms
                </Link>
              </li>
              <li>
                <Link
                  href="/guest/privacy"
                  className="hover:text-(--pms-text-main) hover:underline"
                >
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-10 border-t border-(--pms-border) pt-5 text-xs">
          <p>
            &copy; {new Date().getFullYear()} {HOTEL_INFO.NAME}. All rights
            reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
