// The screens a link can open: sandboxbank://open?screen=cards (a test adds
// its run key too: …?runKey=…&screen=cards). Signed in, the app goes straight
// there; signed out, it asks for the sign-in first and goes there after.

// The five tabs' names.
import type { Tabs } from "./navigation";

// Where a link's screen is: its tab, and the screen inside that tab when the
// tab has screens behind it.
export type LinkTarget = { tab: keyof Tabs; screen?: string };

// Each name a link may use. Anything else is ignored.
export const LINK_SCREENS: Record<string, LinkTarget> = {
  home: { tab: "HomeTab", screen: "Home" },
  notifications: { tab: "HomeTab", screen: "Notifications" },
  pay: { tab: "PayTab", screen: "PayHome" },
  transfer: { tab: "PayTab", screen: "Transfer" },
  cards: { tab: "Cards" },
  practice: { tab: "Practice" },
  more: { tab: "MoreTab", screen: "More" },
  profile: { tab: "MoreTab", screen: "Profile" },
  settings: { tab: "MoreTab", screen: "Settings" },
  markets: { tab: "MoreTab", screen: "Markets" },
};

// The screen named in a link, when it is one of the above; null otherwise.
// Read by hand, like the run key: the phone's URL support is partial.
export function linkScreenFrom(url: string | null | undefined): string | null {
  const match = url ? /[?&]screen=([^&#]+)/.exec(url) : null;
  const name = match ? decodeURIComponent(match[1]).toLowerCase() : null;
  return name && name in LINK_SCREENS ? name : null;
}
