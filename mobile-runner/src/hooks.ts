// Two small helpers every screen uses: loading when it comes into view, and a
// clock for the times that count up.

import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
// Says what went wrong, in the runner's words.
import { wentWrong } from "./store";

// Loads a screen's data each time it comes into view, and again when the user
// asks (the round arrow, or a pull). `refreshing` is true only for the second.
export function useLoad(load: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  // Always the newest load function, so a screen can pass a fresh one.
  const latest = useRef(load);
  latest.current = load;
  useFocusEffect(
    useCallback(() => {
      latest.current().catch(wentWrong);
    }, []),
  );
  const refresh = useCallback(async () => {
    setRefreshing(true);
    await latest.current().catch(wentWrong);
    setRefreshing(false);
  }, []);
  return { refreshing, refresh };
}

// Draws the screen again every second while `on`, for a run that is going.
export function useTick(on: boolean): void {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [on]);
}
