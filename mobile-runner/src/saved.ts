// What the app remembers on the phone between visits: the theme, and the run
// options. One small file in the app's own folder; nothing secret is in it (the
// session is the cookie, kept by the phone).

// The phone's files.
import { File, Paths } from "expo-file-system";
// What is kept.
import type { Options, ThemeChoice } from "./store";

export type Saved = { theme?: ThemeChoice; options?: Partial<Options> };

// The file.
const file = () => new File(Paths.document, "settings.json");

// What was kept last time. A missing or damaged file is a first visit.
export function readSaved(): Saved {
  try {
    const kept = file();
    return kept.exists ? (JSON.parse(kept.textSync()) as Saved) : {};
  } catch {
    return {};
  }
}

// Keep it. A phone with no room left only forgets the choice next time.
export function writeSaved(saved: Saved): void {
  try {
    const kept = file();
    if (!kept.exists) kept.create();
    kept.write(JSON.stringify(saved));
  } catch {
    // Nothing to tell the user: the choice still works now.
  }
}
