"use client";

import { MarkdownField } from "./MarkdownField";
import { useState } from "react";
import { MessageSquare, Lock, Save, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/errors";
import { showToast } from "@/lib/toast";
import { ErrorToast } from "./ErrorToast";
import { Markdown } from "./Markdown";
import { useDiscardGuard } from "./useDiscardGuard";

interface NotesSectionProps {
  playerNotes: string;
  keeperNotes: string;
  /** True while the Keeper-only notes are still being fetched. */
  keeperNotesLoading?: boolean;
  /** The Keeper notes couldn't be read, so they can't be edited (saving would replace them). */
  keeperNotesFailed?: boolean;
  onSavePlayerNotes: (notes: string) => Promise<void>;
  onSaveKeeperNotes: (notes: string) => Promise<void>;
}

interface NoteCardProps {
  notes: string;
  onSave: (notes: string) => Promise<void>;
  heading: React.ReactNode;
  /** What to show instead of the notes (loading or failed); editing is unavailable while set. */
  unavailable?: React.ReactNode;
  empty: string;
  placeholder: string;
  discardLabel: string;
  tone: "player" | "keeper";
}

const TONES = {
  player: { card: "border-border", heading: "text-muted", field: "border-border" },
  keeper: { card: "border-accent/30", heading: "text-accent", field: "border-accent/30" },
};

function NoteCard({ notes, onSave, heading, unavailable, empty, placeholder, discardLabel, tone }: NoteCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(notes);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const guard = useDiscardGuard(draft !== notes, () => setEditing(false), discardLabel);
  const colors = TONES[tone];

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await onSave(draft);
      setEditing(false);
      showToast("Notes saved");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  let body: React.ReactNode;
  if (unavailable) body = unavailable;
  else if (notes) body = <Markdown text={notes} className="text-sm" />;
  else body = <p className="text-sm text-muted italic">{empty}</p>;

  return (
    <div className={`bg-surface border ${colors.card} rounded-lg p-4`}>
      <ErrorToast error={error} />
      {guard.discardDialog}
      <div className="flex items-center justify-between mb-2">
        <div className={`flex items-center gap-1.5 text-xs ${colors.heading} uppercase tracking-wide`}>{heading}</div>
        {!editing && !unavailable && (
          <button
            onClick={() => {
              setDraft(notes);
              setEditing(true);
            }}
            className="text-xs text-accent hover:text-accent-hover transition-colors"
          >
            Edit
          </button>
        )}
      </div>
      {editing ? (
        <div>
          <MarkdownField multiline
            value={draft}
            onChange={setDraft}
            className={`w-full bg-background border ${colors.field} rounded px-3 py-2 text-sm focus:outline-none focus:border-accent resize-y min-h-[80px]`}
            placeholder={placeholder}
            autoFocus
          />
          <div className="flex gap-2 mt-2">
            <button onClick={guard.requestDiscard} className="text-xs text-muted hover:text-foreground transition-colors">
              Cancel
            </button>
            <button
              onClick={save}
              disabled={saving}
              className="flex items-center gap-1 text-xs bg-accent hover:bg-accent-hover text-white px-3 py-1 rounded transition-colors disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
              Save
            </button>
          </div>
        </div>
      ) : (
        body
      )}
    </div>
  );
}

export function NotesSection({
  playerNotes,
  keeperNotes,
  keeperNotesLoading = false,
  keeperNotesFailed = false,
  onSavePlayerNotes,
  onSaveKeeperNotes,
}: NotesSectionProps) {
  const { role } = useAuth();

  let keeperUnavailable: React.ReactNode = null;
  if (keeperNotesFailed) {
    keeperUnavailable = (
      <p className="text-sm text-danger">Couldn&apos;t load the keeper notes, so they can&apos;t be edited right now.</p>
    );
  } else if (keeperNotesLoading) {
    keeperUnavailable = (
      <Loader2 role="status" aria-label="Loading keeper notes" className="w-4 h-4 animate-spin text-accent" />
    );
  }

  return (
    <div className="space-y-3">
      <NoteCard
        tone="player"
        notes={playerNotes}
        onSave={onSavePlayerNotes}
        heading={
          <>
            <MessageSquare className="w-3 h-3" />
            Player Notes
          </>
        }
        empty="No player notes yet."
        placeholder="Add notes visible to all players... (Markdown supported)"
        discardLabel="the player notes"
      />
      {role === "keeper" && (
        <NoteCard
          tone="keeper"
          notes={keeperNotes}
          onSave={onSaveKeeperNotes}
          unavailable={keeperUnavailable}
          heading={
            <>
              <Lock className="w-3 h-3" />
              Keeper Notes
              <span className="text-muted normal-case tracking-normal">(only you can see this)</span>
            </>
          }
          empty="No keeper notes yet."
          placeholder="Add private keeper notes... (Markdown supported)"
          discardLabel="the keeper notes"
        />
      )}
    </div>
  );
}
