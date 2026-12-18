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

export function NotesSection({
  playerNotes,
  keeperNotes,
  keeperNotesLoading = false,
  keeperNotesFailed = false,
  onSavePlayerNotes,
  onSaveKeeperNotes,
}: NotesSectionProps) {
  const { role } = useAuth();
  const [editingPlayer, setEditingPlayer] = useState(false);
  const [editingKeeper, setEditingKeeper] = useState(false);
  const [playerDraft, setPlayerDraft] = useState(playerNotes);
  const [keeperDraft, setKeeperDraft] = useState(keeperNotes);
  const [savingPlayer, setSavingPlayer] = useState(false);
  const [savingKeeper, setSavingKeeper] = useState(false);

  const [error, setError] = useState("");
  const playerGuard = useDiscardGuard(playerDraft !== playerNotes, () => setEditingPlayer(false), "the player notes");
  const keeperGuard = useDiscardGuard(keeperDraft !== keeperNotes, () => setEditingKeeper(false), "the keeper notes");

  const handleSavePlayer = async () => {
    setSavingPlayer(true);
    setError("");
    try {
      await onSavePlayerNotes(playerDraft);
      setEditingPlayer(false);
      showToast("Notes saved");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingPlayer(false);
    }
  };

  const handleSaveKeeper = async () => {
    setSavingKeeper(true);
    setError("");
    try {
      await onSaveKeeperNotes(keeperDraft);
      setEditingKeeper(false);
      showToast("Notes saved");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingKeeper(false);
    }
  };

  return (
    <div className="space-y-3">
      <ErrorToast error={error} />
      {playerGuard.discardDialog}
      {keeperGuard.discardDialog}
      {/* Player Notes */}
      <div className="bg-surface border border-border rounded-lg p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-xs text-muted uppercase tracking-wide">
            <MessageSquare className="w-3 h-3" />
            Player Notes
          </div>
          {!editingPlayer && (
            <button
              onClick={() => {
                setPlayerDraft(playerNotes);
                setEditingPlayer(true);
              }}
              className="text-xs text-accent hover:text-accent-hover transition-colors"
            >
              Edit
            </button>
          )}
        </div>
        {editingPlayer ? (
          <div>
            <MarkdownField multiline
              value={playerDraft}
              onChange={(v) => setPlayerDraft(v)}
              className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent resize-y min-h-[80px]"
              placeholder="Add notes visible to all players... (Markdown supported)"
              autoFocus
            />
            <div className="flex gap-2 mt-2">
              <button
                onClick={playerGuard.requestDiscard}
                className="text-xs text-muted hover:text-foreground transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSavePlayer}
                disabled={savingPlayer}
                className="flex items-center gap-1 text-xs bg-accent hover:bg-accent-hover text-white px-3 py-1 rounded transition-colors disabled:opacity-50"
              >
                {savingPlayer ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Save className="w-3 h-3" />
                )}
                Save
              </button>
            </div>
          </div>
        ) : (
          playerNotes ? (
            <Markdown text={playerNotes} className="text-sm" />
          ) : (
            <p className="text-sm text-muted italic">No player notes yet.</p>
          )
        )}
      </div>

      {/* Keeper Notes - only visible to keeper */}
      {role === "keeper" && (
        <div className="bg-surface border border-accent/30 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5 text-xs text-accent uppercase tracking-wide">
              <Lock className="w-3 h-3" />
              Keeper Notes
              <span className="text-muted normal-case tracking-normal">(only you can see this)</span>
            </div>
            {!editingKeeper && !keeperNotesLoading && !keeperNotesFailed && (
              <button
                onClick={() => {
                  setKeeperDraft(keeperNotes);
                  setEditingKeeper(true);
                }}
                className="text-xs text-accent hover:text-accent-hover transition-colors"
              >
                Edit
              </button>
            )}
          </div>
          {editingKeeper ? (
            <div>
              <MarkdownField multiline
                value={keeperDraft}
                onChange={(v) => setKeeperDraft(v)}
                className="w-full bg-background border border-accent/30 rounded px-3 py-2 text-sm focus:outline-none focus:border-accent resize-y min-h-[80px]"
                placeholder="Add private keeper notes... (Markdown supported)"
                autoFocus
              />
              <div className="flex gap-2 mt-2">
                <button
                  onClick={keeperGuard.requestDiscard}
                  className="text-xs text-muted hover:text-foreground transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveKeeper}
                  disabled={savingKeeper}
                  className="flex items-center gap-1 text-xs bg-accent hover:bg-accent-hover text-white px-3 py-1 rounded transition-colors disabled:opacity-50"
                >
                  {savingKeeper ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Save className="w-3 h-3" />
                  )}
                  Save
                </button>
              </div>
            </div>
          ) : keeperNotesFailed ? (
            <p className="text-sm text-danger">Couldn&apos;t load the keeper notes, so they can&apos;t be edited right now.</p>
          ) : keeperNotesLoading ? (
            <Loader2 role="status" aria-label="Loading keeper notes" className="w-4 h-4 animate-spin text-accent" />
          ) : (
            keeperNotes ? (
              <Markdown text={keeperNotes} className="text-sm" />
            ) : (
              <p className="text-sm text-muted italic">No keeper notes yet.</p>
            )
          )}
        </div>
      )}
    </div>
  );
}
