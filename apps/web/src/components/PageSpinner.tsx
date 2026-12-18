"use client";

import { Loader2 } from "lucide-react";

/** Fills the page content area while a screen's data loads. */
export function PageSpinner() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Loader2 className="w-6 h-6 animate-spin text-accent" />
    </div>
  );
}
