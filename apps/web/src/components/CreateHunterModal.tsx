"use client";

import { MarkdownField } from "./MarkdownField";
import { clampStat } from "@/lib/stats";
import { ErrorToast } from "@/components/ErrorToast";
import { useEffect, useMemo, useState } from "react";
import { collection, addDoc, getDocs, orderBy, query } from "firebase/firestore";
import { splitCommaList } from "@/lib/commaList";
import { db } from "@/lib/firebase";
import type { Grant, Hunter, HunterLink } from "@/lib/types";
import type { PlaybookOptionValues } from "@/lib/playbookOptions";
import { PLAYBOOK_LIST } from "@/lib/playbooks";
import { getEffectiveSections, loadPlaybookOptionOverrides, type PlaybookOptionOverrides } from "@/lib/playbookOptionsStore";
import { errorMessage } from "@/lib/errors";
import { showToast } from "@/lib/toast";
import { useDiscardGuard } from "./useDiscardGuard";
import { LinksField } from "./LinksField";
import { cleanLinks } from "@/lib/links";
import { PlayerEmailsField } from "./PlayerEmailsField";
import { PlaybookOptionsFields } from "./PlaybookOptionsFields";
import { X, Loader2, Plus } from "lucide-react";

interface CreateHunterModalProps {
  onClose: () => void;
  onCreate: (hunter: Hunter) => void;
}

export function CreateHunterModal({ onClose, onCreate }: CreateHunterModalProps) {
  const [form, setForm] = useState({
    name: "",
    playbook: PLAYBOOK_LIST[0],
    playedBy: "",
    playerEmails: [] as string[],
    charm: 0,
    cool: 0,
    sharp: 0,
    tough: 0,
    weird: 0,
    moves: "",
    gear: "",
    options: "",
    notes: "",
  });
  const [playbookOptions, setPlaybookOptions] = useState<PlaybookOptionValues>({});
  const [links, setLinks] = useState<HunterLink[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [playerGrants, setPlayerGrants] = useState<Grant[]>([]);
  const [grantsError, setGrantsError] = useState("");
  const [optionOverrides, setOptionOverrides] = useState<PlaybookOptionOverrides>({});
  const [optionOverridesError, setOptionOverridesError] = useState("");
  const [loadingOptions, setLoadingOptions] = useState(true);

  useEffect(() => {
    getDocs(query(collection(db, "grants"), orderBy("email")))
      .then((snap) => {
        const grants = snap.docs.map((d) => d.data() as Grant);
        setPlayerGrants(grants.filter((g) => g.role === "player"));
      })
      .catch((err) => setGrantsError(err instanceof Error ? err.message : String(err)));
    loadPlaybookOptionOverrides()
      .then(setOptionOverrides)
      .catch((err) => setOptionOverridesError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoadingOptions(false));
  }, []);

  const snapshot = JSON.stringify([form, playbookOptions, links]);
  const [initialSnapshot] = useState(snapshot);
  const { requestDiscard, discardDialog } = useDiscardGuard(snapshot !== initialSnapshot, onClose, "the new hunter");

  const playbookSections = useMemo(
    () => getEffectiveSections(form.playbook, optionOverrides),
    [form.playbook, optionOverrides]
  );

  const handleCreate = async () => {
    if (!form.name.trim() || !form.playedBy.trim()) {
      setSaveError("Name and Played By are required.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const hunterData = {
        name: form.name.trim(),
        playbook: form.playbook,
        playedBy: form.playedBy.trim(),
        stats: {
          charm: clampStat(form.charm),
          cool: clampStat(form.cool),
          sharp: clampStat(form.sharp),
          tough: clampStat(form.tough),
          weird: clampStat(form.weird),
        },
        moves: splitCommaList(form.moves),
        gear: splitCommaList(form.gear),
        options: splitCommaList(form.options),
        playbookOptions,
        luck: 0,
        harm: 0,
        experience: 0,
        notes: form.notes,
        links: cleanLinks(links),
        playerNotes: "",
        imageUrl: "",
        imageData: "",
        playerEmails: form.playerEmails,
      };
      const docRef = await addDoc(collection(db, "hunters"), hunterData);
      onCreate({ id: docRef.id, ...hunterData });
      onClose();
      showToast("Hunter created");
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-surface border border-border rounded-lg p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg">Create New Hunter</h3>
          <button onClick={requestDiscard} className="text-muted hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="hunter-name" className="block text-xs text-muted mb-1">Name *</label>
            <MarkdownField
              id="hunter-name"
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
              className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
              placeholder="Hunter name"
              autoFocus
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="hunter-playbook" className="block text-xs text-muted mb-1">Playbook</label>
              <select
                id="hunter-playbook"
                value={form.playbook}
                onChange={(e) => setForm({ ...form, playbook: e.target.value })}
                className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
              >
                {PLAYBOOK_LIST.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="hunter-played-by" className="block text-xs text-muted mb-1">Played By *</label>
              <MarkdownField
                id="hunter-played-by"
                value={form.playedBy}
                onChange={(v) => setForm({ ...form, playedBy: v })}
                className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
                placeholder="Player name"
              />
            </div>
          </div>

          <PlayerEmailsField
            emails={form.playerEmails}
            onChange={(playerEmails) => setForm({ ...form, playerEmails })}
            playerGrants={playerGrants}
            grantsError={grantsError}
          />

          <div>
            <label className="block text-xs text-muted mb-1">Stats</label>
            <div className="grid grid-cols-5 gap-2">
              {(["charm", "cool", "sharp", "tough", "weird"] as const).map((stat) => (
                <div key={stat}>
                  <label className="block text-xs text-center text-muted capitalize">{stat}</label>
                  <input
                    type="number"
                    value={form[stat]}
                    onChange={(e) => setForm({ ...form, [stat]: parseInt(e.target.value) || 0 })}
                    className="w-full bg-background border border-border rounded px-2 py-1 text-sm text-center focus:outline-none focus:border-accent"
                    min={-3}
                    max={3}
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-muted mb-1">Moves (comma-separated)</label>
            <MarkdownField multiline commaList
              value={form.moves}
              onChange={(v) => setForm({ ...form, moves: v })}
              className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
              rows={2}
              placeholder="Move 1, Move 2"
            />
          </div>

          <div>
            <label className="block text-xs text-muted mb-1">Gear (comma-separated)</label>
            <MarkdownField multiline commaList
              value={form.gear}
              onChange={(v) => setForm({ ...form, gear: v })}
              className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
              rows={2}
              placeholder="Item 1, Item 2"
            />
          </div>

          {optionOverridesError && (
            <ErrorToast error={optionOverridesError} />
          )}

          <LinksField links={links} onChange={setLinks} />

          <PlaybookOptionsFields sections={playbookSections} values={playbookOptions} onChange={setPlaybookOptions} />

          <div>
            <label htmlFor="hunter-options" className="block text-xs text-muted mb-1">Other options (comma-separated)</label>
            <MarkdownField multiline commaList
              id="hunter-options"
              value={form.options}
              onChange={(v) => setForm({ ...form, options: v })}
              className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
              rows={2}
              placeholder="Anything not covered above"
            />
          </div>

          <div>
            <label className="block text-xs text-muted mb-1">Notes</label>
            <MarkdownField multiline
              value={form.notes}
              onChange={(v) => setForm({ ...form, notes: v })}
              className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
              rows={2}
            />
          </div>
        </div>

        <ErrorToast error={saveError} />

        {loadingOptions && (
          <p role="status" className="flex items-center gap-2 text-xs text-muted mt-3">
            <Loader2 className="w-3 h-3 animate-spin" /> Loading options…
          </p>
        )}
        {discardDialog}

        <div className="flex gap-3 mt-6">
          <button
            onClick={requestDiscard}
            className="flex-1 border border-border text-sm rounded py-2 hover:bg-surface-hover transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-white text-sm rounded py-2 transition-colors disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {saving ? "Creating..." : "Create Hunter"}
          </button>
        </div>
      </div>
    </div>
  );
}
