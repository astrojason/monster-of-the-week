"use client";

import { Markdown } from "./Markdown";
import { useEffect, useState } from "react";
import { collection, getDocs, limit, onSnapshot, orderBy, query, where, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { RollRecord } from "@/lib/types";
import { STRIPE } from "@/lib/styles";
import { Loader2, Trash2 } from "lucide-react";
import { showToast } from "@/lib/toast";
import { ConfirmDialog } from "./ConfirmDialog";
import { ErrorToast } from "./ErrorToast";

const COLORS = { success: "text-success", mixed: "text-warning", miss: "text-danger" };
const OUTCOMES = { success: "Success", mixed: "Partial success", miss: "Failure" };
const BATCH_LIMIT = 500;

/** Deletes every saved roll, not only the ones the feed shows. */
async function clearRolls() {
  const { docs } = await getDocs(collection(db, "rolls"));
  for (let i = 0; i < docs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    docs.slice(i, i + BATCH_LIMIT).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  showToast("Dice log cleared");
}

/** Live view of the latest rolls: everyone's for the Keeper, or just `mine`'s (an email) for a Player, read-only. */
export function RollFeed({ mine }: { mine?: string } = {}) {
  const [rolls, setRolls] = useState<RollRecord[] | null>(null);
  const [error, setError] = useState("");
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [names, setNames] = useState<Record<string, string>>({});

  // The Keeper sees who rolled by name, so look the names up from the grants.
  useEffect(() => {
    if (mine) return;
    getDocs(collection(db, "grants"))
      .then((snap) =>
        setNames(Object.fromEntries(snap.docs.map((d) => [d.id, (d.data().name as string | undefined) ?? ""]).filter(([, n]) => n)))
      )
      .catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, [mine]);

  useEffect(
    () =>
      onSnapshot(
        // A player's query filters on their own email only (no composite index), so newest-first is done here.
        mine
          ? query(collection(db, "rolls"), where("rolledBy", "==", mine))
          : query(collection(db, "rolls"), orderBy("rolledAt", "desc"), limit(20)),
        (snap) =>
          setRolls(
            snap.docs
              .map((d) => ({ ...d.data(), id: d.id }) as RollRecord)
              .sort((a, b) => b.rolledAt - a.rolledAt)
              .slice(0, 20)
          ),
        (err) => setError(err.message)
      ),
    [mine]
  );

  return (
    <section aria-label={mine ? "My recent rolls" : "Recent rolls"} className="bg-surface border border-border rounded-lg mb-6">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border">
        <h2 className="text-sm font-medium">{mine ? "My recent rolls" : "Recent rolls"}</h2>
        {!mine && !!rolls?.length && (
          <button
            onClick={() => setConfirmingClear(true)}
            className="flex items-center gap-1 text-xs text-muted hover:text-danger transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            Clear log
          </button>
        )}
      </div>
      {confirmingClear && (
        <ConfirmDialog
          title="Clear the dice log"
          message="Every saved roll from every hunter will be permanently deleted, including older ones not shown here. This can't be undone."
          confirmLabel="Delete all rolls"
          onConfirm={clearRolls}
          onClose={() => setConfirmingClear(false)}
        />
      )}
      <ErrorToast error={error} />
      {error ? (
        <p className="text-sm text-muted px-3 py-3">Could not load rolls.</p>
      ) : rolls === null ? (
        <div role="status" aria-label="Loading rolls" className="px-3 py-3">
          <Loader2 className="w-4 h-4 animate-spin text-accent" />
        </div>
      ) : rolls.length === 0 ? (
        <p className="text-sm text-muted px-3 py-3">No rolls yet.</p>
      ) : (
        <ul className="max-h-48 overflow-y-auto">
          {rolls.map((r) => (
            <li key={r.id} className={`flex items-center gap-3 px-3 py-1.5 text-sm ${STRIPE}`}>
              <span className={`w-8 font-bold ${COLORS[r.outcome]}`}>{r.total}</span>
              <span className="flex-1">
                <Markdown inline links={false} text={r.hunterName} /> rolled <span className="capitalize">{r.stat}</span>
                <span className="text-xs text-muted ml-2">
                  ({r.dice.join(" + ")} {r.modifier >= 0 ? "+" : "-"} {Math.abs(r.modifier)}){mine ? "" : ` by ${names[r.rolledBy] ?? r.rolledBy}`}
                </span>
              </span>
              {!mine && <span className={`text-xs font-medium ${COLORS[r.outcome]}`}>{OUTCOMES[r.outcome]}</span>}
              <time className="text-xs text-muted">{new Date(r.rolledAt).toLocaleString()}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
