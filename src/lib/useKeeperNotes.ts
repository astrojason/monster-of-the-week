"use client";

import { useEffect, useState } from "react";
import { loadKeeperNotes } from "./keeperNotes";
import { errorMessage } from "./errors";

/**
 * Loads a document's keeper-only notes when `enabled` (Keepers only; players aren't allowed to read them).
 * `failed` means the notes exist but couldn't be read: callers must not offer editing then, because saving
 * would replace notes that were never loaded.
 */
export function useKeeperNotes(parent: string[], enabled: boolean) {
  const key = parent.join("/");
  const [state, setState] = useState<{ key: string; text: string; error: string } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    loadKeeperNotes(key.split("/"))
      .then((text) => current && setState({ key, text, error: "" }))
      .catch((err) => current && setState({ key, text: "", error: errorMessage(err) }));
    return () => {
      current = false;
    };
  }, [key, enabled]);

  const ready = state?.key === key ? state : null;
  return {
    text: ready?.text ?? "",
    setText: (text: string) => setState({ key, text, error: "" }),
    loading: enabled && !ready,
    failed: !!ready?.error,
    error: ready?.error ?? "",
  };
}
