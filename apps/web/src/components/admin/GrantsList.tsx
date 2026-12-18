"use client";

import { useState } from "react";
import { deleteDoc, doc, updateDoc } from "firebase/firestore";
import { Loader2, Pencil, Save, Shield, Trash2, User, X } from "lucide-react";
import { db } from "@/lib/firebase";
import { cannotRemoveReason } from "@/lib/grants";
import { STRIPE } from "@/lib/styles";
import { showToast } from "@/lib/toast";
import type { Grant, Hunter } from "@/lib/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ErrorToast } from "@/components/ErrorToast";
import { HunterAssignments } from "@/components/HunterAssignments";
import { Markdown } from "@/components/Markdown";
import { MarkdownField } from "@/components/MarkdownField";
import { useDiscardGuard } from "@/components/useDiscardGuard";

interface RowProps {
  grant: Grant;
  grants: Grant[];
  currentEmail: string;
  hunters: Hunter[];
  onGrantChange: (email: string, update: Partial<Grant>) => void;
  onRemove: (grant: Grant) => void;
  onAssignmentChange: (hunterId: string, email: string, assigned: boolean) => void;
}

function NameEditor({ grant, onSaved, onClose }: { grant: Grant; onSaved: (update: Partial<Grant>) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(grant.name || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const guard = useDiscardGuard(draft !== (grant.name || ""), onClose, "this name");

  const save = async () => {
    const name = draft.trim();
    setSaving(true);
    setError("");
    try {
      const update = { name, nameSetByKeeper: !!name };
      await updateDoc(doc(db, "grants", grant.email), update);
      onSaved(update);
      onClose();
      showToast("Name saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center gap-2 flex-1">
      <label htmlFor={`edit-name-${grant.email}`} className="sr-only">
        Edit name
      </label>
      <MarkdownField
        id={`edit-name-${grant.email}`}
        value={draft}
        onChange={setDraft}
        className="flex-1 bg-background border border-border rounded px-2 py-1 text-sm focus:outline-none focus:border-accent"
        placeholder={grant.email}
        autoFocus
      />
      <button
        onClick={save}
        disabled={saving}
        className="flex items-center gap-1 text-xs bg-accent hover:bg-accent-hover text-white px-2 py-1 rounded disabled:opacity-50"
      >
        {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
        Save
      </button>
      <button
        onClick={guard.requestDiscard}
        className="text-muted hover:text-foreground p-1"
        aria-label="Cancel editing name"
      >
        <X className="w-4 h-4" />
      </button>
      <ErrorToast error={error} />
      {guard.discardDialog}
    </div>
  );
}

function GrantSummary({ grant, grants, currentEmail, onEdit, onRemove }: Pick<RowProps, "grant" | "grants" | "currentEmail"> & { onEdit: () => void; onRemove: () => void }) {
  const blocked = cannotRemoveReason(grant, grants, currentEmail);
  return (
    <>
      <div className="flex items-center gap-2 text-sm">
        {grant.role === "keeper" ? (
          <Shield className="w-4 h-4 text-accent" />
        ) : (
          <User className="w-4 h-4 text-success" />
        )}
        <span>{grant.name ? <Markdown inline links={false} text={grant.name} /> : grant.email}</span>
        <span className="text-xs text-muted uppercase">{grant.role}</span>
      </div>
      <div className="flex items-center gap-1">
        <button
          onClick={onEdit}
          className="text-muted hover:text-foreground transition-colors p-1"
          aria-label={`Edit name for ${grant.email}`}
        >
          <Pencil className="w-4 h-4" />
        </button>
        <button
          onClick={onRemove}
          disabled={!!blocked}
          aria-label={`Remove access for ${grant.email}`}
          className="text-muted hover:text-danger transition-colors p-1 disabled:opacity-30 disabled:hover:text-muted"
          title={blocked ?? "Remove access"}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </>
  );
}

function GrantRow({ grant, grants, currentEmail, hunters, onGrantChange, onRemove, onAssignmentChange }: RowProps) {
  const [editing, setEditing] = useState(false);
  return (
    <div className={`px-4 py-3 ${STRIPE}`}>
      <div className="flex items-center justify-between">
        {editing ? (
          <NameEditor grant={grant} onSaved={(update) => onGrantChange(grant.email, update)} onClose={() => setEditing(false)} />
        ) : (
          <GrantSummary
            grant={grant}
            grants={grants}
            currentEmail={currentEmail}
            onEdit={() => setEditing(true)}
            onRemove={() => onRemove(grant)}
          />
        )}
      </div>
      <HunterAssignments email={grant.email} hunters={hunters} onChange={onAssignmentChange} />
    </div>
  );
}

/** Every grant with inline name editing, hunter assignment and a confirmed remove. */
export function GrantsList({
  grants,
  currentEmail,
  hunters,
  onGrantChange,
  onGrantRemoved,
  onAssignmentChange,
}: {
  grants: Grant[];
  currentEmail: string;
  hunters: Hunter[];
  onGrantChange: (email: string, update: Partial<Grant>) => void;
  onGrantRemoved: (email: string) => void;
  onAssignmentChange: (hunterId: string, email: string, assigned: boolean) => void;
}) {
  const [removing, setRemoving] = useState<Grant | null>(null);

  const remove = async (email: string) => {
    await deleteDoc(doc(db, "grants", email));
    onGrantRemoved(email);
    showToast("Access removed");
  };

  return (
    <>
      <div className="border border-border rounded-lg overflow-hidden">
        {grants.map((grant) => (
          <GrantRow
            key={grant.email}
            grant={grant}
            grants={grants}
            currentEmail={currentEmail}
            hunters={hunters}
            onGrantChange={onGrantChange}
            onRemove={setRemoving}
            onAssignmentChange={onAssignmentChange}
          />
        ))}
      </div>
      {removing && (
        <ConfirmDialog
          title="Remove access"
          message={`${removing.name || removing.email} will no longer be able to use the app.`}
          confirmLabel="Remove access"
          onClose={() => setRemoving(null)}
          onConfirm={() => remove(removing.email)}
        />
      )}
    </>
  );
}
