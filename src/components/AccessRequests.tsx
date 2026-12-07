"use client";

import { ErrorToast } from "@/components/ErrorToast";
import { useState } from "react";
import { deleteDoc, doc, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { AccessRequest, Grant } from "@/lib/types";
import { errorMessage } from "@/lib/errors";
import { showToast } from "@/lib/toast";
import { STRIPE } from "@/lib/styles";
import { Check, X } from "lucide-react";
import { BusyOverlay } from "./BusyOverlay";
import { ConfirmDialog } from "./ConfirmDialog";

interface AccessRequestsProps {
  requests: AccessRequest[];
  addedBy: string;
  onApproved: (grant: Grant) => void;
  onDismissed: (email: string) => void;
}

export function AccessRequests({ requests, addedBy, onApproved, onDismissed }: AccessRequestsProps) {
  const [roles, setRoles] = useState<Record<string, Grant["role"]>>({});
  const [approving, setApproving] = useState<string[]>([]);
  const [dismissing, setDismissing] = useState<AccessRequest | null>(null);
  const [error, setError] = useState("");

  const approve = async (request: AccessRequest) => {
    setApproving((prev) => [...prev, request.email]);
    setError("");
    try {
      const grant: Grant = {
        email: request.email,
        role: roles[request.email] ?? "player",
        addedAt: Date.now(),
        addedBy,
        name: request.name,
        nameSetByKeeper: false,
      };
      const batch = writeBatch(db);
      batch.set(doc(db, "grants", request.email), grant);
      batch.delete(doc(db, "accessRequests", request.email));
      await batch.commit();
      onApproved(grant);
      showToast(`Access granted to ${request.name || request.email}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setApproving((prev) => prev.filter((email) => email !== request.email));
    }
  };

  if (requests.length === 0) {
    return <p className="text-sm text-muted">Nobody is waiting. People appear here after they sign in.</p>;
  }

  return (
    <>
      <ul>
        {requests.map((request) => (
          <li key={request.email} className={`relative flex flex-wrap items-center gap-2 rounded px-3 py-2 ${STRIPE}`}>
            <div className="flex-1 text-sm min-w-0">
              <p className="break-words">{request.name || request.email}</p>
              {request.name && <p className="text-xs text-muted break-words">{request.email}</p>}
            </div>
            <select
              aria-label={`Role for ${request.email}`}
              value={roles[request.email] ?? "player"}
              onChange={(e) => setRoles({ ...roles, [request.email]: e.target.value as Grant["role"] })}
              className="bg-background border border-border rounded px-2 py-1 text-sm"
            >
              <option value="player">Player</option>
              <option value="keeper">Keeper</option>
            </select>
            <button
              onClick={() => approve(request)}
              disabled={approving.includes(request.email)}
              aria-label={`Approve ${request.email}`}
              className="flex items-center gap-1 text-xs bg-accent hover:bg-accent-hover text-white px-3 py-1.5 rounded disabled:opacity-50"
            >
              <Check className="w-3 h-3" />
              Approve
            </button>
            <button
              onClick={() => setDismissing(request)}
              disabled={approving.includes(request.email)}
              aria-label={`Dismiss request from ${request.email}`}
              className="text-muted hover:text-danger p-1"
            >
              <X className="w-4 h-4" />
            </button>
            {approving.includes(request.email) && <BusyOverlay label="Approving…" />}
          </li>
        ))}
      </ul>
      <ErrorToast error={error} />
      {dismissing && (
        <ConfirmDialog
          title="Dismiss request"
          message={`Remove the request from ${dismissing.email}? It will reappear if they sign in again.`}
          confirmLabel="Dismiss request"
          onClose={() => setDismissing(null)}
          onConfirm={async () => {
            await deleteDoc(doc(db, "accessRequests", dismissing.email));
            onDismissed(dismissing.email);
            showToast("Request dismissed");
          }}
        />
      )}
    </>
  );
}
