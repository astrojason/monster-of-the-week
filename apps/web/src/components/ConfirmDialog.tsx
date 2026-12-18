"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { errorMessage } from "@/lib/errors";
import { ErrorBlock } from "./ErrorBlock";

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onClose }: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[60] p-4">
      <div role="alertdialog" aria-label={title} className="bg-surface border border-border rounded-lg p-6 max-w-sm w-full">
        <h3 className="font-bold mb-2">{title}</h3>
        <p className="text-sm text-muted">{message}</p>
        <ErrorBlock error={error} className="mt-3" />
        <div className="flex gap-3 mt-5">
          <button
            onClick={onClose}
            disabled={busy}
            className="flex-1 border border-border text-sm rounded py-2 hover:bg-surface-hover disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={confirm}
            disabled={busy}
            aria-label={confirmLabel}
            className="flex-1 flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-white text-sm rounded py-2 disabled:opacity-50"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
