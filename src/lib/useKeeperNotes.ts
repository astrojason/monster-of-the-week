"use client";

import { useEffect, useState } from "react";
import { loadKeeperNotes } from "./keeperNotes";
import { errorMessage } from "./errors";

/** Loads a document's keeper-only notes when `enabled` (Keepers only; players aren't allowed to read them). */
export function useKeeperNotes(parent: string[], enabled: boolean) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState("");
  const key = parent.join("/");

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    setLoading(true);
    loadKeeperNotes(key.split("/"))
      .then((t) => current && setText(t))
      .catch((err) => current && setError(errorMessage(err)))
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [key, enabled]);

  return { text, setText, loading, error };
}
