// The app's calls for the customer's own pages: edit profile, settings,
// devices (the places they are signed in), and practice progress. The same
// addresses the website uses (web/src/bankApi.ts, web/src/practiceApi.ts).

// The shared call helper, and the customer's types.
import {
  request,
  type BankAccount,
  type BankProfile,
  type BankSettings,
} from "./api";

// The currencies and number styles Settings offers, as the website lists them.
export const CURRENCIES = ["USD", "EUR", "GBP", "ILS"] as const;
export const LOCALES = [
  { value: "en-US", label: "English (United States)" },
  { value: "en-GB", label: "English (United Kingdom)" },
  { value: "de-DE", label: "Deutsch (Deutschland)" },
] as const;

// Save the profile; the answer is the customer with it.
export function updateProfile(
  fields: Partial<Omit<BankProfile, "updatedAt"> & { fullName: string }>,
): Promise<BankAccount> {
  return request("/api/bank/me/profile", "PATCH", fields);
}

// Save the settings; the answer is the customer with them.
export function updateSettings(settings: BankSettings): Promise<BankAccount> {
  return request("/api/bank/me/settings", "PUT", settings);
}

// One place the customer is signed in.
export interface BankSession {
  id: string;
  device: string;
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
}

// Every place the customer is signed in.
export function listSessions(): Promise<{ sessions: BankSession[] }> {
  return request("/api/bank/sessions");
}

// Sign one of them out, or every one but this phone.
export function endSession(id: string): Promise<{ current: boolean }> {
  return request(`/api/bank/sessions/${encodeURIComponent(id)}`, "DELETE");
}
export function endOtherSessions(): Promise<{ ended: number }> {
  return request("/api/bank/sessions/end-others", "POST", {});
}

// The planted bugs the customer marked found, out of how many, and whether
// it is kept (not for a shared demo account).
export interface PracticeProgress {
  found: { flag: string; foundAt: string }[];
  total: number;
  saved: boolean;
}

// What the customer found; mark one; take a mark off; start over.
export function getProgress(): Promise<PracticeProgress> {
  return request("/api/bank/practice/progress");
}
export function markFound(flag: string): Promise<PracticeProgress> {
  return request(
    `/api/bank/practice/progress/${encodeURIComponent(flag)}`,
    "PUT",
  );
}
export function unmarkFound(flag: string): Promise<PracticeProgress> {
  return request(
    `/api/bank/practice/progress/${encodeURIComponent(flag)}`,
    "DELETE",
  );
}
export function clearProgress(): Promise<PracticeProgress> {
  return request("/api/bank/practice/progress", "DELETE");
}
