"use client";

import { Markdown } from "./Markdown";
import { useEffect, useState } from "react";
import Link from "next/link";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { BookOpen, Loader2 } from "lucide-react";
import { db } from "@/lib/firebase";
import { errorMessage } from "@/lib/errors";
import type { Mystery, Session } from "@/lib/types";
import { ErrorToast } from "./ErrorToast";

/** The newest active mystery and its latest session, so a game night starts one click from the recap. */
export function CurrentMystery() {
  const [state, setState] = useState<"loading" | "none" | { mystery: Mystery; session: Session | null }>("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const snap = await getDocs(query(collection(db, "mysteries"), orderBy("createdAt", "desc"), limit(10)));
        const doc = snap.docs.find((d) => d.data().status === "active");
        if (!doc) return setState("none");
        const mystery = { id: doc.id, ...doc.data() } as Mystery;
        const sessions = await getDocs(
          query(collection(db, "mysteries", doc.id, "sessions"), orderBy("sessionNumber", "desc"), limit(1))
        );
        const s = sessions.docs[0];
        setState({ mystery, session: s ? ({ id: s.id, ...s.data() } as Session) : null });
      } catch (err) {
        setError(errorMessage(err));
        setState("none");
      }
    })();
  }, []);

  if (state === "loading") {
    return (
      <div role="status" aria-label="Loading current mystery" className="mb-6">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
      </div>
    );
  }
  if (state === "none") return <ErrorToast error={error} />;

  const { mystery, session } = state;
  return (
    <section aria-label="Current mystery" className="bg-surface border border-border rounded-lg px-4 py-3 mb-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <BookOpen className="w-5 h-5 text-accent shrink-0" />
        <div className="min-w-0">
          <p className="text-xs text-muted uppercase tracking-wide">Current mystery</p>
          <Link href={`/mysteries/${mystery.id}`} className="font-semibold hover:text-accent truncate block">
            <Markdown inline links={false} text={mystery.title} />
          </Link>
        </div>
      </div>
      {session && (
        <Link
          href={`/mysteries/${mystery.id}/sessions/${session.id}`}
          className="text-sm text-accent hover:text-accent-hover whitespace-nowrap"
        >
          Latest: Session {session.sessionNumber} ({session.date})
        </Link>
      )}
    </section>
  );
}
