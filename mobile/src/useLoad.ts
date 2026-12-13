// Loads a screen's data from the bank each time the screen comes into view
// (so balances are fresh after a transfer), and again on pull-to-refresh.

// React's state, the latest-value ref, and the screen-in-view hook.
import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
// The bank's error, for its message.
import { BankError } from "./api";

// The data (null until the first answer), the bank's message when it failed,
// whether a pull-to-refresh is running, and the two ways to load again.
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Always the newest load function, so the screen can pass a fresh one.
  const loadRef = useRef(load);
  loadRef.current = load;

  // Load once; a pull shows the spinner at the top while it runs.
  const reload = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    try {
      setData(await loadRef.current());
      setError(null);
    } catch (caught) {
      setError(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Each time the screen comes into view.
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return {
    data,
    setData,
    error,
    refreshing,
    reload,
    pull: () => reload(true),
  };
}
