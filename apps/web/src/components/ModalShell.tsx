"use client";

import { X } from "lucide-react";

/** The dimmed backdrop, card and titled header with a close button shared by the form dialogs. */
export function ModalShell({
  title,
  onClose,
  size = "md",
  scroll = false,
  children,
}: {
  title: string;
  onClose: () => void;
  size?: "md" | "lg";
  scroll?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div
        className={`bg-surface border border-border rounded-lg p-6 ${size === "lg" ? "max-w-lg" : "max-w-md"} w-full${scroll ? " max-h-[90vh] overflow-y-auto" : ""}`}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg">{title}</h3>
          <button onClick={onClose} className="text-muted hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
