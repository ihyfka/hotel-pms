"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  CircleHelp,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  GuestFooter,
  NotchedGuestNavbar,
} from "@/components/layouts/GuestHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { pmsService } from "@/lib/pmsService";
import {
  addDaysString,
  formatCurrency,
  formatDate,
  getErrorMessage,
  todayDateString,
} from "@/lib/utils";
import type { Reservation, RoomTier, TierAvailability } from "@/types";

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1690314754158-7287f2022d9d";
const ROOM_IMAGES: Record<string, string> = {
  standard:
    "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=80",
  deluxe:
    "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80",
};

export default function GuestHomePage() {
  const router = useRouter();
  const today = todayDateString();
  const maxCheckInDate = addDaysString(today, 21);

  const [checkInDate, setCheckInDate] = useState(today);
  const [checkOutDate, setCheckOutDate] = useState(addDaysString(today, 2));
  const [tierFilter, setTierFilter] = useState("all");
  const [guestCount, setGuestCount] = useState(2);
  const [tiers, setTiers] = useState<RoomTier[]>([]);
  const [availability, setAvailability] = useState<TierAvailability[] | null>(
    null,
  );
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const [lookupRef, setLookupRef] = useState("");
  const [lookupContact, setLookupContact] = useState("");
  const [lookupResult, setLookupResult] = useState<Reservation | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      pmsService.getTiers(),
      pmsService.checkAvailability(today, addDaysString(today, 2)),
    ])
      .then(([tierList, availabilityList]) => {
        if (!mounted) return;
        setTiers(tierList);
        setAvailability(availabilityList);
      })
      .catch((err: unknown) => {
        if (mounted) {
          setSearchError(
            getErrorMessage(
              err,
              "Room availability is temporarily unavailable.",
            ),
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, [today]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);
    if (checkInDate < today || checkInDate > maxCheckInDate) {
      setSearchError(
        "Check-in date must be between today and 3 weeks from today.",
      );
      return;
    }

    setIsSearching(true);
    try {
      const results = await pmsService.checkAvailability(
        checkInDate,
        checkOutDate,
      );
      setAvailability(results);

      if (tierFilter !== "all") {
        const chosen = results.find(
          (tier) =>
            tier.roomTypeId === tierFilter && tier.capacity >= guestCount,
        );
        if (chosen && chosen.availableCount > 0) {
          router.push(
            `/guest/book?roomTypeId=${chosen.roomTypeId}&checkInDate=${checkInDate}&checkOutDate=${checkOutDate}&guests=${guestCount}`,
          );
          return;
        }
        if (chosen) {
          setSearchError(
            `${chosen.name} is fully booked for ${formatDate(checkInDate)} – ${formatDate(checkOutDate)}.`,
          );
        }
      }

      document.getElementById("rooms")?.scrollIntoView({ behavior: "smooth" });
    } catch (err: unknown) {
      setSearchError(
        getErrorMessage(err, "Unable to check availability for those dates."),
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleQuickLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(null);
    setIsLookingUp(true);
    try {
      const found = await pmsService.lookupGuestBooking(
        lookupRef,
        lookupContact,
      );
      setLookupResult(found);
    } catch (err: unknown) {
      setLookupError(getErrorMessage(err, "No matching booking found."));
    } finally {
      setIsLookingUp(false);
    }
  };

  const displayedTiers: TierAvailability[] = (
    availability ??
    tiers.map((tier) => ({
      roomTypeId: tier.id,
      code: tier.code,
      name: tier.name,
      description: tier.description,
      basePrice: tier.basePrice,
      capacity: tier.capacity,
      amenities: tier.amenities,
      physicalRoomCount: tier.physicalRoomCount,
      availableCount: tier.physicalRoomCount,
      nights: 2,
      totalAmount: tier.basePrice,
    }))
  ).filter((tier) => tierFilter === "all" || tier.roomTypeId === tierFilter);

  return (
    <div className="min-h-screen bg-(--pms-bg) text-(--pms-text-main)">
      <NotchedGuestNavbar />

      <main>
        <div className="mx-auto max-w-[1600px] px-3 pt-3 sm:px-6 sm:pt-6">
          <section
            aria-labelledby="welcome-heading"
            className="relative flex min-h-170 flex-col overflow-hidden rounded-[1.75rem] bg-[#9ab9cb] bg-cover bg-center text-white sm:rounded-4xl lg:min-h-172.5"
            style={{
              backgroundImage: `linear-gradient(90deg, rgb(29 53 67 / 0.62) 0%, rgb(29 53 67 / 0.28) 54%, rgb(29 53 67 / 0.04) 100%), linear-gradient(0deg, rgb(21 38 43 / 0.32), transparent 46%), url("${HERO_IMAGE}")`,
            }}
          >
            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-5 pb-5 pt-14 sm:px-10 sm:pt-20 lg:px-14">
              <div className="max-w-2xl">
                <p className="mb-4 text-xs font-semibold uppercase tracking-[0.22em] text-white/85 sm:text-sm">
                  A warm welcome awaits
                </p>
                <h1
                  id="welcome-heading"
                  className="max-w-xl font-serif text-5xl font-medium leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl"
                >
                  Find your
                  <br />
                  <span className="italic">place to pause.</span>
                </h1>
                <p className="mt-5 max-w-lg text-base leading-relaxed text-white/90 sm:text-lg">
                  Thoughtful rooms, a little more room to breathe, and a stay
                  that feels easy from the very beginning.
                </p>
              </div>

              <div className="mt-auto pt-12">
                <form
                  onSubmit={handleSearch}
                  className="grid gap-2 rounded-2xl bg-white p-3 text-(--pms-text-main) shadow-[0_20px_70px_rgba(27,38,33,0.2)] sm:p-4 lg:grid-cols-[1.05fr_1.7fr_0.85fr_auto] lg:items-center"
                >
                  <div className="flex min-h-14.5 items-center gap-3 rounded-xl px-3 py-2 lg:px-4">
                    <BedDouble
                      className="h-5 w-5 shrink-0 text-(--pms-text-muted)"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor="hero-tier"
                        className="block text-xs font-medium text-(--pms-text-muted)"
                      >
                        Room preference
                      </label>
                      <select
                        id="hero-tier"
                        value={tierFilter}
                        onChange={(e) => setTierFilter(e.target.value)}
                        className="mt-0.5 w-full truncate bg-transparent text-sm font-semibold outline-none"
                      >
                        <option value="all">Any room</option>
                        {tiers.map((tier) => (
                          <option key={tier.id} value={tier.id}>
                            {tier.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid min-h-14.5 grid-cols-2 divide-x divide-(--pms-border) rounded-xl border-y border-(--pms-border) sm:border lg:border-y-0">
                    <div className="flex items-center gap-2 px-3 py-2 lg:px-4">
                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor="hero-checkin"
                          className="flex items-center gap-1 text-xs font-medium text-(--pms-text-muted)"
                        >
                          <CalendarDays
                            className="h-3 w-3 shrink-0 text-(--pms-text-muted)"
                            aria-hidden="true"
                          />
                          Check-in
                        </label>
                        <input
                          id="hero-checkin"
                          type="date"
                          min={today}
                          max={maxCheckInDate}
                          value={checkInDate}
                          onChange={(e) => {
                            const nextDate = e.target.value;
                            setCheckInDate(nextDate);
                            if (checkOutDate <= nextDate) {
                              setCheckOutDate(addDaysString(nextDate, 1));
                            }
                          }}
                          required
                          className="mt-0.5 w-full bg-transparent text-sm font-semibold outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-2 lg:px-4">
                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor="hero-checkout"
                          className="flex items-center gap-1 text-xs font-medium text-(--pms-text-muted)"
                        >
                          <CalendarDays
                            className="h-3 w-3 shrink-0 text-(--pms-text-muted)"
                            aria-hidden="true"
                          />
                          Check-out
                        </label>
                        <input
                          id="hero-checkout"
                          type="date"
                          min={addDaysString(checkInDate, 1)}
                          value={checkOutDate}
                          onChange={(e) => setCheckOutDate(e.target.value)}
                          required
                          className="mt-0.5 w-full bg-transparent text-sm font-semibold outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex min-h-14.5 items-center gap-3 rounded-xl px-3 py-2 lg:px-4">
                    <Users
                      className="h-5 w-5 shrink-0 text-(--pms-text-muted)"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor="hero-guests"
                        className="block text-xs font-medium text-(--pms-text-muted)"
                      >
                        Guests
                      </label>
                      <select
                        id="hero-guests"
                        value={guestCount}
                        onChange={(e) => setGuestCount(Number(e.target.value))}
                        className="mt-0.5 w-full bg-transparent text-sm font-semibold outline-none"
                      >
                        <option value={1}>1 guest</option>
                        <option value={2}>2 guests</option>
                        <option value={3}>3 guests</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSearching}
                    className="cursor-pointer inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-(--pms-brand) px-7 text-sm font-semibold text-white transition-colors hover:bg-(--pms-brand-hover) disabled:cursor-wait disabled:opacity-70"
                  >
                    <Search className="h-4 w-4" aria-hidden="true" />
                    {isSearching ? "Checking..." : "Find a room"}
                  </button>
                </form>

                {searchError && (
                  <p
                    role="alert"
                    className="mt-3 max-w-xl rounded-xl bg-white/95 px-4 py-3 text-sm font-medium text-(--pms-status-danger) shadow-sm"
                  >
                    {searchError}
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>

        <section
          aria-label="What to expect"
          className="mx-auto grid max-w-6xl gap-5 px-5 py-9 text-sm text-(--pms-text-secondary) sm:grid-cols-3 sm:px-8 sm:py-12"
        >
          <div className="flex items-center gap-3 sm:justify-center">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#e9ede7] text-(--pms-brand)">
              <Check className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Clear, straightforward room rates</span>
          </div>
          <div className="flex items-center gap-3 sm:justify-center">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#e9ede7] text-(--pms-brand)">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Secure payment through BACHS</span>
          </div>
          <div className="flex items-center gap-3 sm:justify-center">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#e9ede7] text-(--pms-brand)">
              <CircleHelp className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Change or manage your stay at your pace</span>
          </div>
        </section>

        <section
          id="rooms"
          aria-labelledby="rooms-heading"
          className="mx-auto max-w-6xl scroll-mt-8 px-5 pb-16 pt-6 sm:px-8 sm:pb-20"
        >
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--pms-brand)">
                A room for your kind of stay
              </p>
              <h2
                id="rooms-heading"
                className="mt-2 font-serif text-3xl font-medium tracking-tight sm:text-4xl"
              >
                Settle in, your way.
              </h2>
              <p className="mt-2 text-sm text-(--pms-text-secondary)">
                Available {formatDate(checkInDate)} – {formatDate(checkOutDate)}{" "}
                <span aria-hidden="true">·</span> {guestCount}{" "}
                {guestCount === 1 ? "guest" : "guests"}
              </p>
            </div>
            <Link
              href={`/guest/book?checkInDate=${checkInDate}&checkOutDate=${checkOutDate}`}
              className="inline-flex items-center gap-2 rounded-full border border-(--pms-border) bg-white px-5 py-3 text-sm font-semibold text-(--pms-text-main) transition-colors hover:bg-(--pms-surface-subtle)"
            >
              Explore all options
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {displayedTiers.map((tier) => {
              const tooManyGuests = guestCount > tier.capacity;
              const canBook = tier.availableCount > 0 && !tooManyGuests;

              return (
                <article
                  key={tier.roomTypeId}
                  className="overflow-hidden rounded-3xl border border-(--pms-border) bg-white shadow-[0_8px_30px_rgba(42,53,45,0.05)] transition-shadow hover:shadow-[0_14px_38px_rgba(42,53,45,0.1)]"
                >
                  <div
                    role="img"
                    aria-label={`Illustrative photo of the ${tier.name} room tier`}
                    className="relative flex aspect-video flex-col justify-between bg-cover bg-center p-5 text-white sm:p-6"
                    style={{
                      backgroundImage: `linear-gradient(0deg, rgb(22 35 28 / 0.65), transparent 54%), url("${ROOM_IMAGES[tier.code] ?? HERO_IMAGE}")`,
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-(--pms-text-main) backdrop-blur">
                        <BedDouble className="h-4 w-4" aria-hidden="true" />
                        {tier.name}
                      </span>
                      <span className="rounded-full bg-black/25 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
                        Up to {tier.capacity} guests
                      </span>
                    </div>
                    <div className="flex items-end justify-between gap-4">
                      <span className="text-sm text-white/90">
                        {tier.availableCount}{" "}
                        {tier.availableCount === 1 ? "room" : "rooms"} available
                      </span>
                      <span className="text-right text-lg font-semibold">
                        {formatCurrency(tier.basePrice)}
                        <span className="block text-xs font-normal text-white/80">
                          per night
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="p-5 sm:p-7">
                    <p className="text-sm leading-relaxed text-(--pms-text-secondary)">
                      {tier.description}
                    </p>
                    <p className="mt-2 text-xs text-(--pms-text-muted)">
                      Photo is illustrative. Your specific room is assigned at
                      check-in.
                    </p>
                    <ul className="mt-5 flex flex-wrap gap-2">
                      {tier.amenities.map((amenity) => (
                        <li
                          key={amenity}
                          className="rounded-full bg-(--pms-surface-subtle) px-3 py-1.5 text-xs text-(--pms-text-secondary)"
                        >
                          {amenity}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-(--pms-border) pt-5">
                      <div>
                        <p className="text-xs text-(--pms-text-muted)">
                          {tier.nights} {tier.nights === 1 ? "night" : "nights"}
                        </p>
                        <p className="mt-0.5 text-lg font-semibold">
                          {formatCurrency(tier.totalAmount)}
                        </p>
                      </div>
                      {tooManyGuests ? (
                        <span className="text-sm text-(--pms-text-muted)">
                          This room accommodates up to {tier.capacity}
                        </span>
                      ) : canBook ? (
                        <Link
                          href={`/guest/book?roomTypeId=${tier.roomTypeId}&checkInDate=${checkInDate}&checkOutDate=${checkOutDate}&guests=${guestCount}`}
                          className="inline-flex items-center gap-2 rounded-full bg-(--pms-brand) px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-(--pms-brand-hover)"
                        >
                          Choose this tier
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      ) : (
                        <span className="rounded-full bg-(--pms-surface-subtle) px-4 py-2.5 text-sm text-(--pms-text-muted)">
                          No rooms for these dates
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section
          aria-labelledby="lookup-heading"
          className="mx-auto mb-16 max-w-6xl px-5 sm:px-8"
        >
          <div className="grid overflow-hidden rounded-3xl border border-(--pms-border) bg-[#eceee8] md:grid-cols-[0.9fr_1.1fr]">
            <div className="p-6 sm:p-9 lg:p-12">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--pms-brand)">
                Already booked?
              </p>
              <h2
                id="lookup-heading"
                className="mt-2 font-serif text-3xl font-medium tracking-tight"
              >
                We&apos;re here if plans change.
              </h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-(--pms-text-secondary)">
                Look up your stay with your booking reference and the email or
                phone number you used when booking.
              </p>
              <Link
                href="/guest/manage-booking"
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-(--pms-brand) hover:underline"
              >
                Visit booking support
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="bg-white p-6 sm:p-9 lg:p-12">
              <form onSubmit={handleQuickLookup} className="space-y-4">
                <div>
                  <label
                    htmlFor="lookup-reference"
                    className="mb-1.5 block text-sm font-medium"
                  >
                    Booking reference
                  </label>
                  <input
                    id="lookup-reference"
                    type="text"
                    required
                    value={lookupRef}
                    onChange={(e) => setLookupRef(e.target.value)}
                    placeholder="e.g. RSV-123456"
                    className="w-full rounded-xl border border-(--pms-border) bg-white px-4 py-3 text-sm outline-none transition focus:border-(--pms-brand)"
                  />
                </div>
                <div>
                  <label
                    htmlFor="lookup-contact"
                    className="mb-1.5 block text-sm font-medium"
                  >
                    Email or phone number
                  </label>
                  <input
                    id="lookup-contact"
                    type="text"
                    required
                    value={lookupContact}
                    onChange={(e) => setLookupContact(e.target.value)}
                    placeholder="The contact used for your booking"
                    className="w-full rounded-xl border border-(--pms-border) bg-white px-4 py-3 text-sm outline-none transition focus:border-(--pms-brand)"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLookingUp}
                  className="cursor-pointer inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-(--pms-brand) px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-(--pms-brand-hover) disabled:cursor-wait disabled:opacity-70"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  {isLookingUp ? "Looking up your stay..." : "Find my booking"}
                </button>
              </form>

              {lookupError && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-(--pms-status-danger-border) bg-(--pms-status-danger-bg) p-3 text-sm text-(--pms-status-danger)"
                >
                  {lookupError}
                </p>
              )}

              {lookupResult && (
                <div className="mt-4 rounded-2xl border border-(--pms-border) bg-(--pms-surface-subtle) p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">
                        {lookupResult.reservationNumber}
                      </span>
                      <StatusBadge status={lookupResult.status} />
                    </div>
                    <Link
                      href={`/guest/manage-booking?ref=${encodeURIComponent(
                        lookupResult.reservationNumber,
                      )}&contact=${encodeURIComponent(lookupContact)}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-(--pms-brand) hover:underline"
                    >
                      View booking
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                  <p className="mt-2 text-sm text-(--pms-text-secondary)">
                    {lookupResult.guestName} · {lookupResult.roomTypeName} ·{" "}
                    {formatDate(lookupResult.checkInDate)} –{" "}
                    {formatDate(lookupResult.checkOutDate)} ·{" "}
                    {formatCurrency(lookupResult.totalAmount)}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <GuestFooter />
    </div>
  );
}
