"use client";

import { Markdown } from "./Markdown";
import { ErrorToast } from "@/components/ErrorToast";
import { useState } from "react";
import { arrayRemove, arrayUnion, doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Hunter } from "@/lib/types";
import { errorMessage } from "@/lib/errors";
import { showToast } from "@/lib/toast";
import { X } from "lucide-react";
import { BusyOverlay } from "./BusyOverlay";
import { ConfirmDialog } from "./ConfirmDialog";

interface HunterAssignmentsProps {
  email: string;
  hunters: Hunter[];
  onChange: (hunterId: string, email: string, assigned: boolean) => void;
}

export function HunterAssignments({ email, hunters, onChange }: HunterAssignmentsProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<Hunter | null>(null);

  const isAssigned = (h: Hunter) => (h.playerEmails || []).includes(email);
  const assigned = hunters.filter(isAssigned);
  const available = hunters.filter((h) => !isAssigned(h) && !h.archived);

  const assign = async (hunterId: string) => {
    setBusy(true);
    setError("");
    try {
      await updateDoc(doc(db, "hunters", hunterId), { playerEmails: arrayUnion(email) });
      onChange(hunterId, email, true);
      showToast("Hunter assigned");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative mt-2">
      <div className="flex flex-wrap items-center gap-1">
        {assigned.map((h) => (
          <span key={h.id} className="flex items-center gap-1 text-xs bg-background border border-border rounded-full px-2 py-0.5">
            <Markdown inline links={false} text={h.name} />
            {h.archived && <span className="text-muted">(archived)</span>}
            <button
              onClick={() => setRemoving(h)}
              aria-label={`Unassign ${h.name} from ${email}`}
              className="text-muted hover:text-danger"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <select
          aria-label={`Assign a hunter to ${email}`}
          value=""
          disabled={busy || available.length === 0}
          onChange={(e) => assign(e.target.value)}
          className="text-xs bg-background border border-border rounded px-2 py-1 disabled:opacity-50"
        >
          <option value="">Assign hunter…</option>
          {available.map((h) => (
            <option key={h.id} value={h.id}>{h.name}</option>
          ))}
        </select>
      </div>
      {busy && <BusyOverlay label="Assigning…" />}
      <ErrorToast error={error} />
      {removing && (
        <ConfirmDialog
          title="Unassign hunter"
          message={`${email} will no longer be able to edit ${removing.name}.`}
          confirmLabel="Unassign"
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await updateDoc(doc(db, "hunters", removing.id), { playerEmails: arrayRemove(email) });
            onChange(removing.id, email, false);
            showToast("Hunter unassigned");
          }}
        />
      )}
    </div>
  );
}
