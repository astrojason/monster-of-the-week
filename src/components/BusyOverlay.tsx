import { Loader2 } from "lucide-react";

/** Covers the nearest `relative` parent while it updates, without shifting layout. */
export function BusyOverlay({ label }: { label: string }) {
  return (
    <div role="status" className="absolute inset-0 z-10 flex items-center justify-center gap-2 rounded bg-black/60 text-xs">
      <Loader2 className="w-4 h-4 animate-spin text-accent" />
      {label}
    </div>
  );
}
