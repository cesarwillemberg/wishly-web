"use client";

import { useCallback, useState } from "react";

/**
 * Keeps something on screen after it is asked to close, so it can animate out. `present` turns true
 * with `open` and stays true until the exit calls `done`. Reopening during the exit keeps it mounted.
 */
export function usePresence(open: boolean): [present: boolean, done: () => void] {
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);
  const done = useCallback(() => setPresent(false), []);
  return [present, done];
}

/**
 * For dialogs that their parent mounts only while open (`{item ? <Dialog item={item} /> : null}`):
 * keeps the last value until the dialog has animated out. Render the dialog while `value` is set,
 * pass `open` to it and call `onExited` when its exit ends.
 */
export function useLingering<T>(current: T | null): {
  value: T | null;
  open: boolean;
  onExited: () => void;
} {
  const [kept, setKept] = useState<T | null>(current);
  if (current != null && current !== kept) setKept(current);
  const onExited = useCallback(() => setKept(null), []);
  return { value: current ?? kept, open: current != null, onExited };
}
