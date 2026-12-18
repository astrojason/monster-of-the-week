"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Pencil, Save } from "lucide-react";
import { cleanSections, parseSections } from "@/lib/parseSections";
import { PLAYBOOK_LIST, playbookSlug } from "@/lib/playbooks";
import type { PlaybookOptionSection } from "@/lib/playbookOptions";
import {
  getDefaultSections,
  getEffectiveSections,
  resetPlaybookOptionOverride,
  savePlaybookOptionOverride,
} from "@/lib/playbookOptionsStore";
import { showToast } from "@/lib/toast";
import { usePlaybookOptionOverrides } from "@/lib/usePlaybookOptionOverrides";
import { BusyOverlay } from "@/components/BusyOverlay";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ErrorToast } from "@/components/ErrorToast";
import { PlaybookPreview } from "@/components/PlaybookPreview";
import { PlaybookSectionsEditor } from "@/components/PlaybookSectionsEditor";

type View = "ui" | "form" | "json";
const VIEW_LABELS: Record<View, string> = { ui: "View UI", form: "Edit UI", json: "Edit JSON" };

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));
const pretty = (sections: unknown) => JSON.stringify(sections, null, 2);

function ViewTabs({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  return (
    <div className="flex gap-1 mb-3">
      {(Object.keys(VIEW_LABELS) as View[]).map((v) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          aria-pressed={view === v}
          className={`text-sm px-3 py-1.5 rounded-md transition-colors ${
            view === v
              ? "bg-accent/15 text-accent font-medium"
              : "text-muted hover:text-foreground hover:bg-surface-hover"
          }`}
        >
          {VIEW_LABELS[v]}
        </button>
      ))}
    </div>
  );
}

function SectionsBody({
  view,
  playbook,
  json,
  loading,
  onChange,
}: {
  view: View;
  playbook: string;
  json: string;
  loading: boolean;
  onChange: (json: string) => void;
}) {
  if (view === "json") {
    return (
      <>
        <label htmlFor="options-sections-json" className="block text-xs text-muted mb-1">
          Sections JSON
        </label>
        <div className="relative">
          {loading && <BusyOverlay label="Loading…" />}
          <textarea
            id="options-sections-json"
            value={json}
            onChange={(e) => onChange(e.target.value)}
            className="w-full bg-background border border-border rounded px-3 py-2 text-xs font-mono focus:outline-none focus:border-accent"
            rows={16}
            spellCheck={false}
          />
        </div>
      </>
    );
  }
  return (
    <div className="relative min-h-16">
      {loading && <BusyOverlay label="Loading…" />}
      {view === "ui" ? (
        <PlaybookPreview key={playbook} json={json} />
      ) : (
        <PlaybookSectionsEditor key={playbook} json={json} onChange={onChange} />
      )}
    </div>
  );
}

/** The keeper's editor for each playbook's character-creation option sections. */
export function PlaybookOptionsAdmin() {
  const { overrides, setOverrides, error: loadError, loading } = usePlaybookOptionOverrides();
  const [selected, setSelected] = useState(PLAYBOOK_LIST[0]);
  const [view, setView] = useState<View>("ui");
  const [json, setJson] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState<"reset" | "overwrite" | null>(null);
  const [switchingTo, setSwitchingTo] = useState<string | null>(null);

  const effective = useMemo(() => getEffectiveSections(selected, overrides), [selected, overrides]);
  useEffect(() => setJson(pretty(effective)), [effective]);

  const isOverridden = !!overrides[playbookSlug(selected)];
  const dirty = json !== "" && json !== pretty(effective);

  const save = async () => {
    setSaveError("");
    let parsed: PlaybookOptionSection[];
    try {
      parsed = cleanSections(parseSections(json));
    } catch (err) {
      setSaveError(message(err));
      return;
    }
    setSaving(true);
    try {
      await savePlaybookOptionOverride(selected, parsed);
      setOverrides((prev) => ({ ...prev, [playbookSlug(selected)]: parsed }));
      showToast("Sections saved");
    } catch (err) {
      setSaveError(message(err));
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    setSaveError("");
    await resetPlaybookOptionOverride(selected);
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[playbookSlug(selected)];
      return next;
    });
    setJson(pretty(getDefaultSections(selected)));
    showToast("Sections reset to default");
  };

  return (
    <>
      <div className="flex items-center gap-2 mt-10 mb-6">
        <Pencil className="w-5 h-5 text-accent" />
        <h1 className="text-2xl font-bold">Playbook Options</h1>
      </div>
      <p className="text-sm text-muted mb-3">
        Each playbook&apos;s character-creation options are transcribed from its rulebook PDF and may contain
        mistakes. Pick a playbook to review or correct its sections here; saving creates an override that takes
        precedence over the built-in default everywhere in the app.
      </p>

      <div className="bg-surface border border-border rounded-lg p-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex-1">
            <label htmlFor="options-playbook" className="block text-xs text-muted mb-1">
              Playbook
            </label>
            <select
              id="options-playbook"
              value={selected}
              onChange={(e) => (dirty ? setSwitchingTo(e.target.value) : setSelected(e.target.value))}
              className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
            >
              {PLAYBOOK_LIST.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          {isOverridden && (
            <span className="text-xs text-accent border border-accent rounded px-2 py-1 whitespace-nowrap">
              Overridden
            </span>
          )}
        </div>

        <ViewTabs view={view} onChange={setView} />
        <SectionsBody view={view} playbook={selected} json={json} loading={loading} onChange={setJson} />

        <ErrorToast error={saveError || loadError} />

        <div className="flex gap-3 mt-3">
          {(view !== "ui" || dirty) && (
            <button
              onClick={() => (isOverridden ? setConfirming("overwrite") : save())}
              disabled={saving || loading}
              className="flex items-center gap-2 bg-accent hover:bg-accent-hover text-white text-sm px-4 py-2 rounded-md transition-colors disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Sections
            </button>
          )}
          <button
            onClick={() => setConfirming("reset")}
            disabled={saving || !isOverridden}
            className="flex items-center gap-2 border border-border text-sm px-4 py-2 rounded-md hover:bg-surface-hover transition-colors disabled:opacity-50"
          >
            Reset to Default
          </button>
        </div>
      </div>

      {confirming === "overwrite" && (
        <ConfirmDialog
          title="Overwrite playbook options"
          message={`The previously saved sections for ${selected} will be replaced.`}
          confirmLabel="Overwrite"
          onClose={() => setConfirming(null)}
          onConfirm={save}
        />
      )}
      {confirming === "reset" && (
        <ConfirmDialog
          title="Reset playbook options"
          message={`Your edited sections for ${selected} will be permanently lost.`}
          confirmLabel="Reset sections"
          onClose={() => setConfirming(null)}
          onConfirm={reset}
        />
      )}
      {switchingTo && (
        <ConfirmDialog
          title="Discard changes"
          message={`Your unsaved edits to ${selected} will be lost.`}
          confirmLabel="Discard"
          onClose={() => setSwitchingTo(null)}
          onConfirm={async () => setSelected(switchingTo)}
        />
      )}
    </>
  );
}
