/**
 * Exact major-unit NGN decimal math backed by integer kobo (100 kobo = 1 NGN)
 * to eliminate IEEE-754 floating-point drift across balances and ledgers.
 */

export type MoneyString = string;

export function toKobo(value: string | number): number {
  const normalized =
    typeof value === "number" ? value.toFixed(2) : String(value).trim();
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match) {
    throw new Error(`Invalid monetary amount: "${value}"`);
  }
  const sign = match[1] === "-" ? -1 : 1;
  const naira = parseInt(match[2], 10);
  const kobo = parseInt((match[3] ?? "").padEnd(2, "0"), 10);
  return sign * (naira * 100 + kobo);
}

export function fromKobo(kobo: number): MoneyString {
  const safe = Math.round(kobo);
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);
  const naira = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}${naira}.${String(rem).padStart(2, "0")}`;
}

export function formatMoney(value: string | number): MoneyString {
  return fromKobo(toKobo(value));
}

export function addMoney(a: string | number, b: string | number): MoneyString {
  return fromKobo(toKobo(a) + toKobo(b));
}

export function subtractMoney(
  a: string | number,
  b: string | number,
): MoneyString {
  return fromKobo(toKobo(a) - toKobo(b));
}

export function multiplyMoney(
  unitPrice: string | number,
  factor: number,
): MoneyString {
  return fromKobo(Math.round(toKobo(unitPrice) * factor));
}

export function compareMoney(a: string | number, b: string | number): number {
  const diff = toKobo(a) - toKobo(b);
  return diff === 0 ? 0 : diff > 0 ? 1 : -1;
}
