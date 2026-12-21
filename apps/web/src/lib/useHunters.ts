"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "./firebase";
import { errorMessage } from "./errors";
import { loadPlaybookOptionOverrides, type PlaybookOptionOverrides } from "./playbookOptionsStore";
import { showToast } from "./toast";
import type { Hunter } from "./types";

/** Listens live to every hunter, by name, and loads the playbook option overrides once `enabled`. */
export function useHunters(enabled: boolean) {
  const [hunters, setHunters] = useState<Hunter[]>([]);
  const [optionOverrides, setOptionOverrides] = useState<PlaybookOptionOverrides>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled) return;
    loadPlaybookOptionOverrides()
      .then(setOptionOverrides)
      .catch((err) => setError(errorMessage(err)));

    let first = true;
    return onSnapshot(
      query(collection(db, "hunters"), orderBy("name")),
      (snap) => {
        setHunters(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Hunter)));
        setLoading(false);
        // Changes other people make land live; say so rather than swapping silently.
        if (!first && !snap.metadata.hasPendingWrites) {
          snap.docChanges().forEach((c) => {
            if (c.type === "modified") showToast(`${c.doc.data().name} updated`);
          });
        }
        first = false;
      },
      (err) => {
        setError(errorMessage(err));
        setLoading(false);
      }
    );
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
