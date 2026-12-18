"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDoc, getDocs, orderBy, query } from "firebase/firestore";
import { db } from "./firebase";
import { errorMessage } from "./errors";
import type { Mystery, Session } from "./types";

/** Loads a session, its mystery and the mystery's other sessions once `enabled`. */
export function useSessionData(mysteryId: string, sessionId: string, enabled: boolean) {
  const [mystery, setMystery] = useState<Mystery | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [siblings, setSiblings] = useState<{ id: string; sessionNumber: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled) return;
    (async () => {
      try {
        const [mysteryDoc, sessionDoc, siblingsSnap] = await Promise.all([
          getDoc(doc(db, "mysteries", mysteryId)),
          getDoc(doc(db, "mysteries", mysteryId, "sessions", sessionId)),
          getDocs(query(collection(db, "mysteries", mysteryId, "sessions"), orderBy("sessionNumber", "asc"))),
        ]);
        setSiblings(siblingsSnap.docs.map((d) => ({ id: d.id, sessionNumber: d.data().sessionNumber as number })));
        if (mysteryDoc.exists()) setMystery({ id: mysteryDoc.id, ...mysteryDoc.data() } as Mystery);
        if (sessionDoc.exists()) setSession({ id: sessionDoc.id, ...sessionDoc.data() } as Session);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [enabled, mysteryId, sessionId]);

  return { mystery, session, setSession, siblings, loading, error, setError };
}
