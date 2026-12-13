// Who is signed in, for every screen: the customer, and a way to change it
// (sign-in, sign-up and sign-out all go through here).

// React's context.
import { createContext, useContext } from "react";
// The signed-in customer's type.
import type { BankAccount } from "./api";

// The customer, and what to call when they sign in or out.
export type Session = {
  account: BankAccount;
  setAccount: (account: BankAccount | null) => void;
};

// Set by App.tsx around the signed-in screens.
export const SessionContext = createContext<Session | null>(null);

// The session, inside a signed-in screen.
export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession outside the signed-in screens");
  return session;
}
