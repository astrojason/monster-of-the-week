"use client";

import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { Loader2, Save, Upload } from "lucide-react";
import { db } from "@/lib/firebase";
import { errorMessage } from "@/lib/errors";
import { sessionUpdates } from "@/lib/sessions";
import { showToast } from "@/lib/toast";
import type { Session } from "@/lib/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ErrorToast } from "@/components/ErrorToast";
import { MarkdownField } from "@/components/MarkdownField";
import { ModalShell } from "@/components/ModalShell";
import { SessionNumberDate } from "@/components/SessionNumberDate";
import { useDiscardGuard } from "@/components/useDiscardGuard";

function TranscriptPicker({
  session,
  file,
  onChange,
}: {
  session: Session;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  return (
    <div>
      <label className="block text-xs text-muted mb-1">Replace Transcript (.md file)</label>
      <label className="flex items-center gap-2 cursor-pointer bg-background border border-border rounded px-3 py-2 text-sm hover:border-border-light transition-colors">
        <Upload className="w-4 h-4 text-muted" />
        <span className="text-muted">{file?.name || session.transcriptName || "Choose file..."}</span>
        <input
          type="file"
          accept=".md,.markdown,.txt"
          onChange={(e) => onChange(e.target.files?.[0] || null)}
          className="hidden"
        />
      </label>
      {session.transcript && !file && (
        <p className="text-xs text-muted mt-1">Current transcript will be kept unless replaced.</p>
      )}
    </div>
  );
}

export function EditSessionModal({
  session,
  mysteryId,
  onClose,
  onSave,
}: {
  session: Session;
  mysteryId: string;
  onClose: () => void;
  onSave: (s: Session) => void;
}) {
  const [form, setForm] = useState({
    sessionNumber: session.sessionNumber,
    date: session.date,
    summary: session.summary,
  });
  const [transcriptFile, setTranscriptFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmingReplace, setConfirmingReplace] = useState(false);
  const dirty =
    !!transcriptFile ||
    form.summary !== session.summary ||
    form.date !== session.date ||
    form.sessionNumber !== session.sessionNumber;
  const { requestDiscard, discardDialog } = useDiscardGuard(dirty, onClose, "this session");

  const handleSave = async () => {
    setSaving(true);
    setSaveError("");
    try {
      const updates = await sessionUpdates(form, transcriptFile);
      await updateDoc(doc(db, "mysteries", mysteryId, "sessions", session.id), updates);
      onSave({ ...session, ...updates } as Session);
      showToast("Session saved");
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const replacesTranscript = !!transcriptFile && !!session.transcript;

  return (
    <ModalShell title="Edit Session" onClose={requestDiscard} scroll>
      <div className="space-y-3">
        <SessionNumberDate form={form} setForm={setForm} />
        <div>
          <label className="block text-xs text-muted mb-1">Summary / Recap</label>
          <MarkdownField multiline
            value={form.summary}
            onChange={(v) => setForm({ ...form, summary: v })}
            className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
            rows={6}
            placeholder="Session recap (supports markdown)"
          />
        </div>
        <TranscriptPicker session={session} file={transcriptFile} onChange={setTranscriptFile} />
      </div>
      <ErrorToast error={saveError} />
      {discardDialog}
      {confirmingReplace && (
        <ConfirmDialog
          title="Replace transcript"
          message={`${session.transcriptName || "The current transcript"} will be permanently replaced by ${transcriptFile?.name}.`}
          confirmLabel="Replace transcript"
          onClose={() => setConfirmingReplace(false)}
          onConfirm={handleSave}
        />
      )}
      <div className="flex gap-3 mt-6">
        <button
          onClick={requestDiscard}
          className="flex-1 border border-border text-sm rounded py-2 hover:bg-surface-hover transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={() => (replacesTranscript ? setConfirmingReplace(true) : handleSave())}
          disabled={saving}
          className="flex-1 flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-white text-sm rounded py-2 transition-colors disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </ModalShell>
  );
}
