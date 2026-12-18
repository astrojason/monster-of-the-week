"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { db } from "./firebase";
import { errorMessage } from "./errors";
import { loadPlaybookOptionOverrides, type PlaybookOptionOverrides } from "./playbookOptionsStore";
import type { Hunter } from "./types";

/** Loads every hunter, by name, with the playbook option overrides once `enabled`. */
export function useHunters(enabled: boolean) {
  const [hunters, setHunters] = useState<Hunter[]>([]);
  const [optionOverrides, setOptionOverrides] = useState<PlaybookOptionOverrides>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled) return;
    (async () => {
      try {
        const [snap, overrides] = await Promise.all([
          getDocs(query(collection(db, "hunters"), orderBy("name"))),
          loadPlaybookOptionOverrides(),
        ]);
        setHunters(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Hunter)));
        setOptionOverrides(overrides);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [enabled]);

  return {
    hunters,
    optionOverrides,
    loading,
    error,
    replace: (updated: Hunter) => setHunters((prev) => prev.map((h) => (h.id === updated.id ? updated : h))),
    add: (created: Hunter) => setHunters((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name))),
  };
}
