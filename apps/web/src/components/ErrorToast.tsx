"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { toastStack } from "@/lib/toastStack";

function Toast({ error }: { error: string }) {
  const [dismissed, setDismissed] = useState("");
  if (dismissed === error) return null;
  return createPortal(
    <div role="alert" className="flex items-start gap-2 w-80 bg-surface border border-danger rounded-md p-3 shadow-lg">
      <pre className="flex-1 text-danger text-xs whitespace-pre-wrap break-words select-all">{error}</pre>
      <button onClick={() => setDismissed(error)} aria-label="Dismiss error" className="text-muted hover:text-foreground">
        <X className="w-4 h-4" />
      </button>
    </div>,
    toastStack()
  );
}

/** A copyable error toast that stays until dismissed. */
export function ErrorToast({ error }: { error: string }) {
  return error ? <Toast error={error} /> : null;
}
