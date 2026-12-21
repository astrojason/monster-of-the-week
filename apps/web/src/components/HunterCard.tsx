"use client";

import { ChipList, StatsGrid } from "./HunterCardParts";
import { KeeperNotes, PlayerNotes } from "./HunterNotes";
import { CharacterOptions, HunterLinks, HunterPortrait, HunterTrackers, hunterCardClass, hunterStatus, canEditHunter as canEditHunterCard, HunterHeader } from "./HunterSections";
import { ErrorToast } from "@/components/ErrorToast";
import { useState } from "react";
import { addDoc, collection, doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import type { Hunter } from "@/lib/types";
import { summarizePlaybookOptions } from "@/lib/playbookOptions";
import { getEffectiveSections, type PlaybookOptionOverrides } from "@/lib/playbookOptionsStore";
import { HunterEditModal } from "./HunterEditModal";
import { DiceRoller } from "./DiceRoller";
import { Markdown } from "./Markdown";
import { ConfirmDialog } from "./ConfirmDialog";
import { errorMessage } from "@/lib/errors";
import type { Roll } from "@/lib/dice";
import { showToast } from "@/lib/toast";
import { Sparkles } from "lucide-react";

interface HunterCardProps {
  hunter: Hunter;
  optionOverrides?: PlaybookOptionOverrides;
  onUpdate: (hunter: Hunter) => void;
}

export function HunterCard({ hunter, optionOverrides = {}, onUpdate }: HunterCardProps) {
  const { role, user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [savingTracker, setSavingTracker] = useState(false);
  const [error, setError] = useState("");
  // `id` remounts the roller, so clicking a stat again throws again.
  const [rolling, setRolling] = useState<{ stat: keyof Hunter["stats"]; id: number } | null>(null);
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [confirmingLevelUp, setConfirmingLevelUp] = useState(false);

  const { canLevelUp } = hunterStatus(hunter);

  const canEditHunter = canEditHunterCard(hunter, role, user?.email);
  const canEditTrackers = canEditHunter;

  const optionSummaries = summarizePlaybookOptions(
    getEffectiveSections(hunter.playbook, optionOverrides),
    hunter.playbookOptions
  );

  const updateField = async (field: string, value: number) => {
    setSavingTracker(true);
    setError("");
    // Show the change at once; put the old value back if the save fails.
    onUpdate({ ...hunter, [field]: value });
    try {
      await updateDoc(doc(db, "hunters", hunter.id), { [field]: value });
      showToast(`${hunter.name} saved`);
    } catch (err) {
      onUpdate(hunter);
      setError(errorMessage(err));
    } finally {
      setSavingTracker(false);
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

  return (
    <>
      <div className={hunterCardClass(hunter)}>
        <HunterPortrait hunter={hunter} canUpload={canEditHunter} onUpdate={onUpdate} />

        {/* Info */}
        <div className="p-4">
          <HunterHeader
            hunter={hunter}
            canArchive={role === "keeper"}
            canEdit={canEditHunter}
            onArchive={() => setConfirmingArchive(true)}
            onEdit={() => setEditing(true)}
          />

          {/* Stats */}
          <StatsGrid
            stats={hunter.stats}
            canRoll={canEditHunter}
            onRoll={(stat) => setRolling((previous) => ({ stat, id: (previous?.id ?? 0) + 1 }))}
          />

          {/* Moves */}
          <ChipList label="Moves" items={hunter.moves} />

          {/* Gear */}
          <ChipList label="Gear" items={hunter.gear} />

          <CharacterOptions summaries={optionSummaries} />

          {/* Other Options (freeform) */}
          <ChipList label="Other Options" items={hunter.options || []} />

          {hunter.notes && (
            <div className="mb-3">
              <p className="text-xs text-muted uppercase tracking-wide mb-1">Notes</p>
              <Markdown text={hunter.notes} className="text-xs" />
            </div>
          )}

          <HunterLinks links={hunter.links || []} />

          <HunterTrackers
            hunter={hunter}
            disabled={!canEditTrackers}
            saving={savingTracker}
            onToggle={handleTrackerToggle}
          />

          {canLevelUp && canEditTrackers && (
            <button
              onClick={() => setConfirmingLevelUp(true)}
              className="mt-2 w-full flex items-center justify-center gap-1 text-xs border border-success text-success hover:bg-success/10 rounded py-1 transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              Level up: take an advance
            </button>
          )}

          <ErrorToast error={error} />

          <PlayerNotes hunter={hunter} canEdit={canEditHunter} onUpdate={onUpdate} />

          {role === "keeper" && <KeeperNotes hunterId={hunter.id} />}
        </div>
      </div>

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
