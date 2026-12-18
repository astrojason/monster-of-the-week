"use client";

import { useEffect, useState } from "react";
import { loadPlaybookOptionOverrides, type PlaybookOptionOverrides } from "@/lib/playbookOptionsStore";

/** Loads the keeper's playbook-option overrides once; `error` carries the full message if loading fails. */
export function usePlaybookOptionOverrides() {
  const [overrides, setOverrides] = useState<PlaybookOptionOverrides>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    loadPlaybookOptionOverrides()
      .then(setOverrides)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  }, []);
  return { overrides, setOverrides, error, loading };
}
