"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, X } from "lucide-react";
import { dismissToast, getToasts, subscribeToasts } from "@/lib/toast";
import { toastStack } from "@/lib/toastStack";

const NONE: ReturnType<typeof getToasts> = [];

export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts, () => NONE);
  if (toasts.length === 0) return null;

  return createPortal(
    toasts.map((t) => (
      <div key={t.id} role="status" className="flex items-center gap-2 bg-surface border border-success rounded-md px-3 py-2 text-sm shadow-lg">
        <CheckCircle2 className="w-4 h-4 text-success" />
        {t.message}
        <button onClick={() => dismissToast(t.id)} aria-label="Dismiss" className="text-muted hover:text-foreground">
          <X className="w-4 h-4" />
        </button>
      </div>
    )),
    toastStack()
  );
}
