"use client";

import { MarkdownField } from "./MarkdownField";
import { ErrorToast } from "@/components/ErrorToast";
import { useState } from "react";
import { addDoc, collection, doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import type { Hunter } from "@/lib/types";
import { summarizePlaybookOptions } from "@/lib/playbookOptions";
import { getEffectiveSections, type PlaybookOptionOverrides } from "@/lib/playbookOptionsStore";
import { TrackerBoxes } from "./TrackerBoxes";
import { ImageUpload } from "./ImageUpload";
import { HunterEditModal } from "./HunterEditModal";
import { DeadIcon, DoomedIcon, UnstableIcon } from "./ConditionIcons";
import { DiceRoller } from "./DiceRoller";
import { Markdown } from "./Markdown";
import { ConfirmDialog } from "./ConfirmDialog";
import { useDiscardGuard } from "./useDiscardGuard";
import { BusyOverlay } from "./BusyOverlay";
import { errorMessage } from "@/lib/errors";
import type { Roll } from "@/lib/dice";
import { STRIPE } from "@/lib/styles";
import { showToast } from "@/lib/toast";
import { saveKeeperNotes } from "@/lib/keeperNotes";
import { useKeeperNotes } from "@/lib/useKeeperNotes";
import { Sparkles, Edit, User, MessageSquare, Lock, Save, Loader2, Archive, ArchiveRestore, ExternalLink } from "lucide-react";

interface HunterCardProps {
  hunter: Hunter;
  optionOverrides?: PlaybookOptionOverrides;
  onUpdate: (hunter: Hunter) => void;
}

export function HunterCard({ hunter, optionOverrides = {}, onUpdate }: HunterCardProps) {
  const { role, user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [editingPlayerNotes, setEditingPlayerNotes] = useState(false);
  const [editingKeeperNotes, setEditingKeeperNotes] = useState(false);
  const [playerNotesDraft, setPlayerNotesDraft] = useState(hunter.playerNotes || "");
  const keeperNotes = useKeeperNotes(["hunters", hunter.id], role === "keeper");
  const [keeperNotesDraft, setKeeperNotesDraft] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [savingTracker, setSavingTracker] = useState(false);
  const [error, setError] = useState("");
  // `id` remounts the roller, so clicking a stat again throws again.
  const [rolling, setRolling] = useState<{ stat: keyof Hunter["stats"]; id: number } | null>(null);
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [confirmingLevelUp, setConfirmingLevelUp] = useState(false);

  const isDoomed = hunter.luck >= 7;
  const isDead = hunter.harm >= 7;
  const isUnstable = !isDead && hunter.harm >= 4;
  const conditions = [
    { active: isDoomed, label: "Doomed", Icon: DoomedIcon, color: "bg-danger/90 text-white" },
    { active: isUnstable, label: "Unstable", Icon: UnstableIcon, color: "bg-warning/90 text-black" },
    { active: isDead, label: "Dead", Icon: DeadIcon, color: "bg-black/90 text-white border border-border-light" },
  ].filter((c) => c.active);
  const canLevelUp = hunter.experience >= 5;

  const isOwnHunter =
    !!user?.email &&
    (hunter.playerEmails || []).some((email) => email.toLowerCase() === user.email!.toLowerCase());
  const canEditHunter = role === "keeper" || (role === "player" && isOwnHunter);
  const canEditTrackers = canEditHunter;
  const canUploadImage = canEditHunter;
  const canEditDetails = canEditHunter;

  const optionSummaries = summarizePlaybookOptions(
    getEffectiveSections(hunter.playbook, optionOverrides),
    hunter.playbookOptions
  );

  const playerGuard = useDiscardGuard(
    playerNotesDraft !== (hunter.playerNotes || ""),
    () => setEditingPlayerNotes(false),
    "the player notes"
  );
  const keeperGuard = useDiscardGuard(
    keeperNotesDraft !== keeperNotes.text,
    () => setEditingKeeperNotes(false),
    "the keeper notes"
  );

  const updateField = async (field: string, value: number) => {
    setSavingTracker(true);
    setError("");
    try {
      await updateDoc(doc(db, "hunters", hunter.id), { [field]: value });
      onUpdate({ ...hunter, [field]: value });
      showToast(`${hunter.name} saved`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingTracker(false);
    }
  };

  const saveNotes = async (field: "playerNotes" | "keeperNotes", value: string) => {
    setSavingNotes(true);
    setError("");
    try {
      if (field === "keeperNotes") {
        await saveKeeperNotes(["hunters", hunter.id], value);
        keeperNotes.setText(value);
        setEditingKeeperNotes(false);
      } else {
        await updateDoc(doc(db, "hunters", hunter.id), { playerNotes: value });
        onUpdate({ ...hunter, playerNotes: value });
        setEditingPlayerNotes(false);
      }
      showToast("Notes saved");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingNotes(false);
    }
  };

  const recordRoll = async (roll: Roll) => {
    await addDoc(collection(db, "rolls"), {
      ...roll,
      hunterId: hunter.id,
      hunterName: hunter.name,
      stat: rolling!.stat,
      rolledBy: user!.email!.toLowerCase(),
      rolledAt: Date.now(),
    });
    showToast("Roll sent to the Keeper");
  };

  const setArchived = async (archived: boolean) => {
    await updateDoc(doc(db, "hunters", hunter.id), { archived });
    onUpdate({ ...hunter, archived });
    showToast(`${hunter.name} ${archived ? "archived" : "restored"}`);
  };

  const levelUp = async () => {
    await updateDoc(doc(db, "hunters", hunter.id), { experience: 0 });
    onUpdate({ ...hunter, experience: 0 });
    showToast(`${hunter.name} levelled up`);
  };

  const handleTrackerToggle = (field: "luck" | "harm" | "experience", index: number) => {
    const current = hunter[field];
    const newValue = index === current ? current - 1 : index;
    updateField(field, Math.max(0, newValue));
  };

  let cardClass = "bg-surface border rounded-lg overflow-hidden transition-all ";
  if (isDead) {
    cardClass += "border-border-light";
  } else if (isDoomed) {
    cardClass += "border-danger doomed-card";
  } else if (canLevelUp) {
    cardClass += "border-success levelup-card";
  } else {
    cardClass += "border-border hover:border-border-light";
  }

  return (
    <>
      <div className={cardClass}>
        {/* Image */}
        <div className="relative aspect-square bg-background">
          {(hunter.imageData || hunter.imageUrl) ? (
            <img
              src={hunter.imageData || hunter.imageUrl}
              alt={hunter.name}
              className={`w-full h-full object-cover ${isDead ? "grayscale" : ""}`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <User className="w-16 h-16 text-border" />
            </div>
          )}
          {canUploadImage && (
            <ImageUpload
              hunterId={hunter.id}
              hasImage={!!(hunter.imageData || hunter.imageUrl)}
              onUploaded={(dataUrl) => onUpdate({ ...hunter, imageData: dataUrl })}
            />
          )}
          <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
            {conditions.map(({ label, Icon, color }) => (
              <div key={label} className={`text-xs font-bold px-2 py-1 rounded flex items-center gap-1 ${color}`}>
                <Icon role="img" aria-label={label} aria-hidden={false} className="w-4 h-4" />
                <span aria-hidden="true">{label.toUpperCase()}</span>
              </div>
            ))}
            {canLevelUp && !isDoomed && !isDead && (
              <div className="bg-success/90 text-white text-xs font-bold px-2 py-1 rounded flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                LEVEL UP
              </div>
            )}
          </div>
        </div>

        {/* Info */}
        <div className="p-4">
          <div className="flex items-start justify-between mb-1">
            <div>
              <h3 className="font-bold text-lg leading-tight"><Markdown inline links={false} text={hunter.name} /></h3>
              <p className="text-accent text-sm">{hunter.playbook}</p>
              <p className="text-muted text-xs">Played by <Markdown inline links={false} text={hunter.playedBy} /></p>
            </div>
            <div className="flex">
            {role === "keeper" && (
              <button
                onClick={() => setConfirmingArchive(true)}
                className="text-muted hover:text-foreground transition-colors p-1"
                title={hunter.archived ? "Restore hunter" : "Archive hunter"}
                aria-label={hunter.archived ? "Restore hunter" : "Archive hunter"}
              >
                {hunter.archived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
              </button>
            )}
            {canEditDetails && (
              <button
                onClick={() => setEditing(true)}
                className="text-muted hover:text-foreground transition-colors p-1"
                title="Edit hunter"
              >
                <Edit className="w-4 h-4" />
              </button>
            )}
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-5 gap-1 my-3">
            {(["charm", "cool", "sharp", "tough", "weird"] as const).map((stat) => {
              const content = (
                <>
                  <div className="text-xs text-muted uppercase">{stat.slice(0, 3)}</div>
                  <div className={`text-sm font-bold ${hunter.stats[stat] >= 0 ? "text-foreground" : "text-danger"}`}>
                    {hunter.stats[stat] >= 0 ? `+${hunter.stats[stat]}` : hunter.stats[stat]}
                  </div>
                </>
              );
              return canEditHunter ? (
                <button
                  key={stat}
                  type="button"
                  onClick={() => setRolling((previous) => ({ stat, id: (previous?.id ?? 0) + 1 }))}
                  aria-label={`Roll ${stat}`}
                  title={`Roll ${stat}`}
                  className="text-center rounded border border-border hover:border-accent hover:bg-surface-hover transition-colors py-1"
                >
                  {content}
                </button>
              ) : (
                <div key={stat} className="text-center py-1">{content}</div>
              );
            })}
          </div>

          {/* Moves */}
          {hunter.moves.length > 0 && (
            <div className="mb-3">
              <p className="text-xs text-muted uppercase tracking-wide mb-1">Moves</p>
              <div className="flex flex-wrap gap-1">
                {hunter.moves.map((move, i) => (
                  <span key={i} className="text-xs bg-background border border-border px-2 py-0.5 rounded">
                    <Markdown inline text={move} />
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Gear */}
          {hunter.gear.length > 0 && (
            <div className="mb-3">
              <p className="text-xs text-muted uppercase tracking-wide mb-1">Gear</p>
              <div className="flex flex-wrap gap-1">
                {hunter.gear.map((item, i) => (
                  <span key={i} className="text-xs bg-background border border-border px-2 py-0.5 rounded">
                    <Markdown inline text={item} />
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Character Options (playbook-specific, structured) */}
          {optionSummaries.length > 0 && (
            <div className="mb-3">
              <p className="text-xs text-muted uppercase tracking-wide mb-1">Character Options</p>
              <div className="flex flex-col border border-border rounded">
                {optionSummaries.map((summary, i) => (
                  <span
                    key={i}
                    className={`text-xs px-2 py-1 ${STRIPE}`}
                  >
                    <Markdown inline text={summary} />
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Other Options (freeform) */}
          {(hunter.options || []).length > 0 && (
            <div className="mb-3">
              <p className="text-xs text-muted uppercase tracking-wide mb-1">Other Options</p>
              <div className="flex flex-wrap gap-1">
                {hunter.options.map((option, i) => (
                  <span key={i} className="text-xs bg-background border border-border px-2 py-0.5 rounded">
                    <Markdown inline text={option} />
                  </span>
                ))}
              </div>
            </div>
          )}

          {hunter.notes && (
            <div className="mb-3">
              <p className="text-xs text-muted uppercase tracking-wide mb-1">Notes</p>
              <Markdown text={hunter.notes} className="text-xs" />
            </div>
          )}

          {(hunter.links || []).length > 0 && (
            <div className="mb-3">
              <p className="text-xs text-muted uppercase tracking-wide mb-1">Links</p>
              <ul className="border border-border rounded">
                {hunter.links!.map((link, i) => (
                  <li key={i} className={`text-xs ${STRIPE}`}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 px-2 py-1 text-accent hover:text-accent-hover break-all"
                    >
                      <Markdown inline links={false} text={link.name} />
                      <ExternalLink aria-hidden="true" className="w-3 h-3 shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Trackers */}
          <div className="relative space-y-2 mt-3">
            {savingTracker && <BusyOverlay label="Saving…" />}
            <TrackerBoxes
              label="Luck"
              current={hunter.luck}
              max={7}
              disabled={!canEditTrackers || savingTracker}
              variant="luck"
              onToggle={(i) => handleTrackerToggle("luck", i)}
            />
            <TrackerBoxes
              label="Harm"
              current={hunter.harm}
              max={7}
              disabled={!canEditTrackers || savingTracker}
              variant="harm"
              onToggle={(i) => handleTrackerToggle("harm", i)}
            />
            <TrackerBoxes
              label="Experience"
              current={hunter.experience}
              max={5}
              disabled={!canEditTrackers || savingTracker}
              variant="experience"
              onToggle={(i) => handleTrackerToggle("experience", i)}
            />
          </div>

          {canLevelUp && canEditTrackers && (
            <button
              onClick={() => setConfirmingLevelUp(true)}
              className="mt-2 w-full flex items-center justify-center gap-1 text-xs border border-success text-success hover:bg-success/10 rounded py-1 transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              Level up: take an advance
            </button>
          )}

          <ErrorToast error={error || keeperNotes.error} />

          {/* Player Notes */}
          <div className="mt-3 pt-3 border-t border-border">
            <div className="flex items-center justify-between mb-1">
              <span className="flex items-center gap-1 text-xs text-muted">
                <MessageSquare className="w-3 h-3" />
                Player Notes
              </span>
              {!editingPlayerNotes && canEditHunter && (
                <button
                  onClick={() => { setPlayerNotesDraft(hunter.playerNotes || ""); setEditingPlayerNotes(true); }}
                  aria-label="Edit player notes"
                  className="text-xs text-accent hover:text-accent-hover"
                >
                  Edit
                </button>
              )}
            </div>
            {editingPlayerNotes ? (
              <div>
                <MarkdownField multiline
                  value={playerNotesDraft}
                  onChange={(v) => setPlayerNotesDraft(v)}
                  className="w-full bg-background border border-border rounded px-2 py-1.5 text-xs focus:outline-none focus:border-accent resize-y min-h-[60px]"
                  placeholder="Notes visible to all players... (Markdown supported)"
                  autoFocus
                />
                <div className="flex gap-2 mt-1">
                  <button onClick={playerGuard.requestDiscard} className="text-xs text-muted hover:text-foreground">Cancel</button>
                  <button
                    onClick={() => saveNotes("playerNotes", playerNotesDraft)}
                    disabled={savingNotes}
                    className="flex items-center gap-1 text-xs bg-accent hover:bg-accent-hover text-white px-2 py-0.5 rounded disabled:opacity-50"
                  >
                    {savingNotes ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                    Save
                  </button>
                </div>
              </div>
            ) : (
              hunter.playerNotes ? (
                <Markdown text={hunter.playerNotes} className="text-xs" />
              ) : (
                <p className="text-xs text-muted italic">No notes yet.</p>
              )
            )}
          </div>

          {/* Keeper Notes */}
          {role === "keeper" && (
            <div className="mt-2 pt-2 border-t border-accent/20">
              <div className="flex items-center justify-between mb-1">
                <span className="flex items-center gap-1 text-xs text-accent">
                  <Lock className="w-3 h-3" />
                  Keeper Only
                </span>
                {!editingKeeperNotes && !keeperNotes.loading && !keeperNotes.failed && (
                  <button
                    onClick={() => { setKeeperNotesDraft(keeperNotes.text); setEditingKeeperNotes(true); }}
                    className="text-xs text-accent hover:text-accent-hover"
                  >
                    Edit
                  </button>
                )}
              </div>
              {editingKeeperNotes ? (
                <div>
                  <MarkdownField multiline
                    value={keeperNotesDraft}
                    onChange={(v) => setKeeperNotesDraft(v)}
                    className="w-full bg-background border border-accent/30 rounded px-2 py-1.5 text-xs focus:outline-none focus:border-accent resize-y min-h-[60px]"
                    placeholder="Private keeper notes... (Markdown supported)"
                    autoFocus
                  />
                  <div className="flex gap-2 mt-1">
                    <button onClick={keeperGuard.requestDiscard} className="text-xs text-muted hover:text-foreground">Cancel</button>
                    <button
                      onClick={() => saveNotes("keeperNotes", keeperNotesDraft)}
                      disabled={savingNotes}
                      className="flex items-center gap-1 text-xs bg-accent hover:bg-accent-hover text-white px-2 py-0.5 rounded disabled:opacity-50"
                    >
                      {savingNotes ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                keeperNotes.failed ? (
                  <p className="text-xs text-danger">Couldn&apos;t load the keeper notes.</p>
                ) : keeperNotes.loading ? (
                  <Loader2 role="status" aria-label="Loading keeper notes" className="w-3 h-3 animate-spin text-accent" />
                ) : keeperNotes.text ? (
                  <Markdown text={keeperNotes.text} className="text-xs" />
                ) : (
                  <p className="text-xs text-muted italic">No keeper notes.</p>
                )
              )}
            </div>
          )}
        </div>
      </div>

      {playerGuard.discardDialog}
      {keeperGuard.discardDialog}

      {rolling && (
        <DiceRoller
          hunterName={hunter.name}
          key={rolling.id}
          stat={rolling.stat}
          modifier={hunter.stats[rolling.stat]}
          onRoll={recordRoll}
          onClose={() => setRolling(null)}
        />
      )}

      {confirmingLevelUp && (
        <ConfirmDialog
          title={`Level up ${hunter.name}`}
          message={`${hunter.name} takes an advance and the ${hunter.experience} marked experience is cleared back to 0. Choose the advance on the hunter's sheet afterwards.`}
          confirmLabel="Level up"
          onClose={() => setConfirmingLevelUp(false)}
          onConfirm={levelUp}
        />
      )}

      {confirmingArchive && (
        <ConfirmDialog
          title={`${hunter.archived ? "Restore" : "Archive"} ${hunter.name}`}
          message={
            hunter.archived
              ? `${hunter.name} will return to the main view.`
              : `${hunter.name} will be hidden from the main view. You can restore them from "Show archived".`
          }
          confirmLabel={hunter.archived ? "Restore" : "Archive"}
          onClose={() => setConfirmingArchive(false)}
          onConfirm={() => setArchived(!hunter.archived)}
        />
      )}

      {editing && (
        <HunterEditModal
          hunter={hunter}
          onClose={() => setEditing(false)}
          onSave={(updated) => {
            onUpdate(updated);
            setEditing(false);
          }}
        />
      )}
    </>
  );
}
