import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function toKobo(value: string | number): number {
  const normalized =
    typeof value === "number" ? value.toFixed(2) : String(value || "0").trim();
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match) return 0;
  const sign = match[1] === "-" ? -1 : 1;
  const naira = parseInt(match[2], 10);
  const kobo = parseInt((match[3] ?? "").padEnd(2, "0"), 10);
  return sign * (naira * 100 + kobo);
}

export function fromKobo(kobo: number): string {
  const safe = Math.round(kobo);
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);
  const naira = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}${naira}.${String(rem).padStart(2, "0")}`;
}

export function addMoney(a: string | number, b: string | number): string {
  return fromKobo(toKobo(a) + toKobo(b));
}

export function subtractMoney(a: string | number, b: string | number): string {
  return fromKobo(toKobo(a) - toKobo(b));
}

export function multiplyMoney(
  unitPrice: string | number,
  factor: number,
): string {
  return fromKobo(Math.round(toKobo(unitPrice) * factor));
}

export function compareMoney(a: string | number, b: string | number): number {
  const diff = toKobo(a) - toKobo(b);
  return diff === 0 ? 0 : diff > 0 ? 1 : -1;
}

const ngnFormatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 2,
});

export function formatCurrency(amount: string | number): string {
  const num = typeof amount === "number" ? amount : Number(amount);
  return ngnFormatter.format(Number.isFinite(num) ? num : 0);
}

export function formatDate(dateString: string | Date): string {
  if (!dateString) return "";
  const date =
    typeof dateString === "string"
      ? new Date(
          dateString.length === 10 ? `${dateString}T00:00:00` : dateString,
        )
      : dateString;
  return new Intl.DateTimeFormat("en-NG", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("en-NG", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatStatusLabel(status: string): string {
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export function todayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysString(baseDate: string, days: number): string {
  const d = new Date(`${baseDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err.trim()) return err;
  return fallback;
}

export function countNights(checkInDate: string, checkOutDate: string): number {
  const dIn = new Date(`${checkInDate}T00:00:00Z`);
  const dOut = new Date(`${checkOutDate}T00:00:00Z`);
  const diff = Math.round(
    (dOut.getTime() - dIn.getTime()) / (1000 * 60 * 60 * 24),
  );
  return Math.max(0, diff);
}
