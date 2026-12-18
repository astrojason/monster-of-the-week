"use client";

import { MarkdownField } from "./MarkdownField";
import { ErrorToast } from "@/components/ErrorToast";
import { useEffect, useMemo, useState } from "react";
import { doc, updateDoc, collection, getDocs, orderBy, query } from "firebase/firestore";
import { splitCommaList } from "@/lib/commaList";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import type { Grant, Hunter, HunterLink } from "@/lib/types";
import type { PlaybookOptionValues } from "@/lib/playbookOptions";
import { PLAYBOOK_LIST } from "@/lib/playbooks";
import { getEffectiveSections, loadPlaybookOptionOverrides, type PlaybookOptionOverrides } from "@/lib/playbookOptionsStore";
import { errorMessage } from "@/lib/errors";
import { showToast } from "@/lib/toast";
import { useDiscardGuard } from "./useDiscardGuard";
import { LinksField } from "./LinksField";
import { cleanLinks } from "@/lib/links";
import { clampStat } from "@/lib/stats";
import { PlayerEmailsField } from "./PlayerEmailsField";
import { PlaybookOptionsFields } from "./PlaybookOptionsFields";
import { X, Loader2, Save } from "lucide-react";

interface HunterEditModalProps {
  hunter: Hunter;
  onClose: () => void;
  onSave: (hunter: Hunter) => void;
}

export function HunterEditModal({ hunter, onClose, onSave }: HunterEditModalProps) {
  const { role } = useAuth();
  const [form, setForm] = useState({
    name: hunter.name,
    playbook: hunter.playbook,
    playedBy: hunter.playedBy,
    playerEmails: hunter.playerEmails || [],
    charm: hunter.stats.charm,
    cool: hunter.stats.cool,
    sharp: hunter.stats.sharp,
    tough: hunter.stats.tough,
    weird: hunter.stats.weird,
    moves: hunter.moves.join(", "),
    gear: hunter.gear.join(", "),
    options: (hunter.options || []).join(", "),
    notes: hunter.notes,
  });
  const [playbookOptions, setPlaybookOptions] = useState<PlaybookOptionValues>(hunter.playbookOptions || {});
  const [links, setLinks] = useState<HunterLink[]>(hunter.links || []);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [playerGrants, setPlayerGrants] = useState<Grant[]>([]);
  const [grantsError, setGrantsError] = useState("");
  const [optionOverrides, setOptionOverrides] = useState<PlaybookOptionOverrides>({});
  const [optionOverridesError, setOptionOverridesError] = useState("");
  const [loadingOptions, setLoadingOptions] = useState(true);

  useEffect(() => {
    if (role !== "keeper") return;
    getDocs(query(collection(db, "grants"), orderBy("email")))
      .then((snap) => {
        const grants = snap.docs.map((d) => d.data() as Grant);
        setPlayerGrants(grants.filter((g) => g.role === "player"));
      })
      .catch((err) => setGrantsError(err instanceof Error ? err.message : String(err)));
  }, [role]);

  useEffect(() => {
    loadPlaybookOptionOverrides()
      .then(setOptionOverrides)
      .catch((err) => setOptionOverridesError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoadingOptions(false));
  }, []);

  const snapshot = JSON.stringify([form, playbookOptions, links]);
  const [initialSnapshot] = useState(snapshot);
  const { requestDiscard, discardDialog } = useDiscardGuard(snapshot !== initialSnapshot, onClose, "this hunter");

  const playbookSections = useMemo(
    () => getEffectiveSections(form.playbook, optionOverrides),
    [form.playbook, optionOverrides]
  );

  const handleSave = async () => {
    setSaveError("");
    if (!form.name.trim()) {
      setSaveError("Name is required.");
      return;
    }
    setSaving(true);
    try {
      const updated: Partial<Hunter> = {
        name: form.name.trim(),
        playbook: form.playbook,
        playedBy: form.playedBy,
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
        notes: form.notes,
        links: cleanLinks(links),
      };
      if (role === "keeper") {
        updated.playerEmails = form.playerEmails;
      }
      await updateDoc(doc(db, "hunters", hunter.id), updated);
      onSave({ ...hunter, ...updated } as Hunter);
      showToast("Hunter saved");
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
          <h3 className="font-bold text-lg">Edit {hunter.name}</h3>
          <button onClick={requestDiscard} className="text-muted hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs text-muted mb-1">Name</label>
            <MarkdownField
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
              className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="hunter-edit-playbook" className="block text-xs text-muted mb-1">Playbook</label>
              <select
                id="hunter-edit-playbook"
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
              <label className="block text-xs text-muted mb-1">Played By</label>
              <MarkdownField
                value={form.playedBy}
                onChange={(v) => setForm({ ...form, playedBy: v })}
                className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          {role === "keeper" && (
            <PlayerEmailsField
              emails={form.playerEmails}
              onChange={(playerEmails) => setForm({ ...form, playerEmails })}
              playerGrants={playerGrants}
              grantsError={grantsError}
            />
          )}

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
            />
          </div>

          <div>
            <label className="block text-xs text-muted mb-1">Gear (comma-separated)</label>
            <MarkdownField multiline commaList
              value={form.gear}
              onChange={(v) => setForm({ ...form, gear: v })}
              className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
              rows={2}
            />
          </div>

          {optionOverridesError && (
            <ErrorToast error={optionOverridesError} />
          )}

          <LinksField links={links} onChange={setLinks} />

          <PlaybookOptionsFields sections={playbookSections} values={playbookOptions} onChange={setPlaybookOptions} />

          <div>
            <label htmlFor="hunter-edit-options" className="block text-xs text-muted mb-1">Other options (comma-separated)</label>
            <MarkdownField multiline commaList
              id="hunter-edit-options"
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
              rows={3}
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
            onClick={handleSave}
            disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-white text-sm rounded py-2 transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
