"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { buildBackup } from "@/lib/backup";
import { downloadText } from "@/lib/sessions";
import { showToast } from "@/lib/toast";
import { ErrorToast } from "@/components/ErrorToast";

export function BackupSection() {
  const [backingUp, setBackingUp] = useState(false);
  const [error, setError] = useState("");

  const downloadBackup = async () => {
    setBackingUp(true);
    setError("");
    try {
      const backup = await buildBackup();
      downloadText(`motw-backup-${backup.exportedAt.slice(0, 10)}.json`, JSON.stringify(backup, null, 2), "application/json");
      showToast("Backup downloaded");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBackingUp(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2 mt-10 mb-3">
        <Download className="w-5 h-5 text-accent" />
        <h1 className="text-2xl font-bold">Backup</h1>
      </div>
      <p className="text-sm text-muted mb-3">
        Download every hunter, mystery, session, grant and playbook override as one JSON file.
      </p>
      <button
        onClick={downloadBackup}
        disabled={backingUp}
        className="flex items-center gap-2 border border-border text-sm px-4 py-2 rounded-md hover:bg-surface-hover transition-colors disabled:opacity-50"
      >
        {backingUp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
        {backingUp ? "Preparing backup…" : "Download backup"}
      </button>
      <ErrorToast error={error} />
    </>
  );
}
