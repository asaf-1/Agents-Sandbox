// The app's screens, and what each one is opened with. Six tabs at the
// bottom; the other screens open over them, with Back at the top left.

// Navigation's types, and a way to move from outside a screen (the "Run this?"
// sheet opens the new run's screen).
import {
  createNavigationContainerRef,
  type NavigatorScreenParams,
} from "@react-navigation/native";

// The six tabs, the most that fit well. A new feature later brings a More tab
// back as the last one, with the less used screens behind it (Asaf,
// 2026-12-19).
export type Tabs = {
  Dashboard: undefined;
  Run: undefined;
  History: { filter?: string } | undefined;
  Reports: undefined;
  Triage: undefined;
  Settings: undefined;
};

// Everything that opens over the tabs.
export type Root = {
  Tabs: NavigatorScreenParams<Tabs> | undefined;
  RunView: { id: number };
  Log: { id: number };
  Options: undefined;
  Users: undefined;
};

export const navigationRef = createNavigationContainerRef<Root>();
