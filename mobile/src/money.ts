// Money, coins and dates the way the app shows them, and a new key for one
// payment. Amounts follow the customer's Settings (currency and number style),
// like the website's formatMoney (web/src/bankApi.ts): the app sets them when
// the customer signs in and when Settings are saved.

// The customer's currency and number style; US dollars until they sign in.
let currency = "USD";
let locale = "en-US";

// Use the customer's Settings for every amount and date from now on.
export function setMoneyFormat(settings?: {
  currency: string;
  locale: string;
}): void {
  currency = settings?.currency ?? "USD";
  locale = settings?.locale ?? "en-US";
}

// Cents in the customer's currency and style: 550589 -> "$5,505.89", or
// "5.505,89 €" for EUR in German.
export function money(cents: number): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(
    cents / 100,
  );
}

// Cents with a sign, for history lines: "+$500.00" or "−$500.00"; nothing
// is "$0.00", with no sign.
export function signed(cents: number): string {
  const sign = cents > 0 ? "+" : cents < 0 ? "−" : "";
  return `${sign}${money(Math.abs(cents))}`;
}

// A short date in the customer's style: "Dec 13" or "13. Dez.".
export function shortDay(iso: string): string {
  return new Date(iso).toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
  });
}

// A whole date: "Dec 13, 2026".
export function longDay(iso: string): string {
  return new Date(iso).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// A month the bank sends as "2026-12", in words: "December 2026" (or
// "Dezember 2026" in German). Anything else is shown as sent.
export function monthName(yearMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return yearMonth;
  // The middle of the month, in UTC, so no time zone moves it to another month.
  const day = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 15));
  return day.toLocaleDateString(locale, {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

// A coin price, sent in millionths of a dollar: 6512345678901 -> "$6,512,345.68".
export function price(micros: number): string {
  return money(Math.round(micros / 10_000));
}

// A share in basis points: 250 -> "+2.50%".
export function percent(basisPoints: number, withSign = true): string {
  const sign = withSign && basisPoints > 0 ? "+" : "";
  return `${sign}${(basisPoints / 100).toFixed(2)}%`;
}

// How many atoms make one coin (hundred-millionths, like the website's
// ATOMS_PER_COIN).
export const ATOMS_PER_COIN = 100_000_000;

// Atoms as a coin amount: 5419477 -> "0.05419477".
export function coins(atoms: number): string {
  const whole = Math.trunc(atoms / ATOMS_PER_COIN);
  const rest = String(Math.abs(atoms) % ATOMS_PER_COIN).padStart(8, "0");
  return `${whole}.${rest}`.replace(/\.?0+$/, "") || "0";
}

// What a person typed as an amount, in cents, or null when it isn't one
// ("12", "12.5" and "1,250.00" are amounts; "abc" and "1.234" are not).
export function parseAmount(text: string): number | null {
  const clean = text.replace(/,/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(parseFloat(clean) * 100);
}

// A new Idempotency-Key for one payment: pressing the button again with the
// same key is a replay at the bank, never a second payment. The bank takes any
// text under 100 characters.
export function newPaymentKey(): string {
  return `app-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

// Today as YYYY-MM-DD.
export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
