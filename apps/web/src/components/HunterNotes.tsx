"use client";

import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { Loader2, Lock, MessageSquare } from "lucide-react";
import { db } from "@/lib/firebase";
import { errorMessage } from "@/lib/errors";
import { saveKeeperNotes } from "@/lib/keeperNotes";
import { useKeeperNotes } from "@/lib/useKeeperNotes";
import { showToast } from "@/lib/toast";
import type { Hunter } from "@/lib/types";
import { ErrorToast } from "@/components/ErrorToast";
import { Markdown } from "./Markdown";
import { NoteEditor } from "./HunterCardParts";
import { useDiscardGuard } from "./useDiscardGuard";

/** Notes every player on the hunter can read; editable by whoever can edit the hunter. */
export function PlayerNotes({
  hunter,
  canEdit,
  onUpdate,
}: {
  hunter: Hunter;
  canEdit: boolean;
  onUpdate: (hunter: Hunter) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(hunter.playerNotes || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const guard = useDiscardGuard(draft !== (hunter.playerNotes || ""), () => setEditing(false), "the player notes");

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await updateDoc(doc(db, "hunters", hunter.id), { playerNotes: draft });
      onUpdate({ ...hunter, playerNotes: draft });
      setEditing(false);
      showToast("Notes saved");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-3 pt-3 border-t border-border">
      <div className="flex items-center justify-between mb-1">
        <span className="flex items-center gap-1 text-xs text-muted">
          <MessageSquare className="w-3 h-3" />
          Player Notes
        </span>
        {!editing && canEdit && (
          <button
            onClick={() => { setDraft(hunter.playerNotes || ""); setEditing(true); }}
            aria-label="Edit player notes"
            className="text-xs text-accent hover:text-accent-hover"
          >
            Edit
          </button>
        )}
      </div>
      {editing ? (
        <NoteEditor
          value={draft}
          onChange={setDraft}
          onCancel={guard.requestDiscard}
          onSave={save}
          saving={saving}
          placeholder="Notes visible to all players... (Markdown supported)"
          borderClass="border-border"
        />
      ) : hunter.playerNotes ? (
        <Markdown text={hunter.playerNotes} className="text-xs" />
      ) : (
        <p className="text-xs text-muted italic">No notes yet.</p>
      )}
      <ErrorToast error={error} />
      {guard.discardDialog}
    </div>
  );
}

function KeeperNotesBody({ notes }: { notes: ReturnType<typeof useKeeperNotes> }) {
  if (notes.failed) return <p className="text-xs text-danger">Couldn&apos;t load the keeper notes.</p>;
  if (notes.loading) {
    return <Loader2 role="status" aria-label="Loading keeper notes" className="w-3 h-3 animate-spin text-accent" />;
  }
  if (notes.text) return <Markdown text={notes.text} className="text-xs" />;
  return <p className="text-xs text-muted italic">No keeper notes.</p>;
}

/** The keeper's private notes, stored apart from the hunter. Mount only for the keeper. */
export function KeeperNotes({ hunterId }: { hunterId: string }) {
  const notes = useKeeperNotes(["hunters", hunterId], true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const guard = useDiscardGuard(draft !== notes.text, () => setEditing(false), "the keeper notes");

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await saveKeeperNotes(["hunters", hunterId], draft);
      notes.setText(draft);
      setEditing(false);
      showToast("Notes saved");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-2 pt-2 border-t border-accent/20">
      <div className="flex items-center justify-between mb-1">
        <span className="flex items-center gap-1 text-xs text-accent">
          <Lock className="w-3 h-3" />
          Keeper Only
        </span>
        {!editing && !notes.loading && !notes.failed && (
          <button
            onClick={() => { setDraft(notes.text); setEditing(true); }}
            className="text-xs text-accent hover:text-accent-hover"
          >
            Edit
          </button>
        )}
      </div>
      {editing ? (
        <NoteEditor
          value={draft}
          onChange={setDraft}
          onCancel={guard.requestDiscard}
          onSave={save}
          saving={saving}
          placeholder="Private keeper notes... (Markdown supported)"
          borderClass="border-accent/30"
        />
      ) : (
        <KeeperNotesBody notes={notes} />
      )}
      <ErrorToast error={error || notes.error} />
      {guard.discardDialog}
    </div>
  );
}
