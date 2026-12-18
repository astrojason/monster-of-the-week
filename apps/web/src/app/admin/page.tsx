"use client";

import { MarkdownField } from "@/components/MarkdownField";
import { Markdown } from "@/components/Markdown";
import { ErrorToast } from "@/components/ErrorToast";
import { BusyOverlay } from "@/components/BusyOverlay";
import { useDiscardGuard } from "@/components/useDiscardGuard";
import { useEffect, useMemo, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";
import { AccessRequests } from "@/components/AccessRequests";
import { HunterAssignments } from "@/components/HunterAssignments";
import { PlaybookPreview } from "@/components/PlaybookPreview";
import { PlaybookSectionsEditor } from "@/components/PlaybookSectionsEditor";
import { cleanSections, parseSections } from "@/lib/parseSections";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { showToast } from "@/lib/toast";
import { buildBackup } from "@/lib/backup";
import { downloadText } from "@/lib/sessions";
import { cannotRemoveReason } from "@/lib/grants";
import { STRIPE } from "@/lib/styles";
import type { AccessRequest, Hunter, Grant } from "@/lib/types";
import { PLAYBOOK_LIST, playbookSlug } from "@/lib/playbooks";
import type { PlaybookOptionSection } from "@/lib/playbookOptions";
import {
  getDefaultSections,
  getEffectiveSections,
  loadPlaybookOptionOverrides,
  resetPlaybookOptionOverride,
  savePlaybookOptionOverride,
  type PlaybookOptionOverrides,
} from "@/lib/playbookOptionsStore";
import { Download, Loader2, Pencil, Save, Shield, Trash2, User, Users, X } from "lucide-react";

export default function AdminPage() {
  const { status, role, user } = useAuth();
  const [grants, setGrants] = useState<Grant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [hunters, setHunters] = useState<Hunter[]>([]);
  const [removingGrant, setRemovingGrant] = useState<Grant | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [confirmingOverwrite, setConfirmingOverwrite] = useState(false);
  const [switchingTo, setSwitchingTo] = useState<string | null>(null);
  const [optionsView, setOptionsView] = useState<"ui" | "form" | "json">("ui");
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [editingEmail, setEditingEmail] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  const [optionOverrides, setOptionOverrides] = useState<PlaybookOptionOverrides>({});
  const [selectedPlaybook, setSelectedPlaybook] = useState(PLAYBOOK_LIST[0]);
  const [sectionsJson, setSectionsJson] = useState("");
  const [optionsError, setOptionsError] = useState("");
  const [savingSections, setSavingSections] = useState(false);

  useEffect(() => {
    if (status !== "authorized" || role !== "keeper") return;
    loadGrants();
    loadPlaybookOptionOverrides()
      .then(setOptionOverrides)
      .catch((err) => setOptionsError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoadingOptions(false));
  }, [status, role]);

  const effectiveSections = useMemo(
    () => getEffectiveSections(selectedPlaybook, optionOverrides),
    [selectedPlaybook, optionOverrides]
  );

  useEffect(() => {
    setSectionsJson(JSON.stringify(effectiveSections, null, 2));
  }, [effectiveSections]);

  const isOverridden = !!optionOverrides[playbookSlug(selectedPlaybook)];
  const sectionsDirty = sectionsJson !== "" && sectionsJson !== JSON.stringify(effectiveSections, null, 2);
  const nameGuard = useDiscardGuard(
    nameDraft !== (grants.find((g) => g.email === editingEmail)?.name || ""),
    () => setEditingEmail(null),
    "this name"
  );

  const saveSections = async () => {
    setOptionsError("");
    let parsed: PlaybookOptionSection[];
    try {
      parsed = cleanSections(parseSections(sectionsJson));
    } catch (err) {
      setOptionsError(err instanceof Error ? err.message : String(err));
      return;
    }
    setSavingSections(true);
    try {
      await savePlaybookOptionOverride(selectedPlaybook, parsed);
      setOptionOverrides((prev) => ({
        ...prev,
        [playbookSlug(selectedPlaybook)]: parsed,
      }));
      showToast("Sections saved");
    } catch (err) {
      setOptionsError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingSections(false);
    }
  };

  const resetSections = async () => {
    setOptionsError("");
    await resetPlaybookOptionOverride(selectedPlaybook);
    setOptionOverrides((prev) => {
      const next = { ...prev };
      delete next[playbookSlug(selectedPlaybook)];
      return next;
    });
    setSectionsJson(JSON.stringify(getDefaultSections(selectedPlaybook), null, 2));
    showToast("Sections reset to default");
  };

  const loadGrants = async () => {
    setError("");
    try {
      const [grantSnap, requestSnap, hunterSnap] = await Promise.all([
        getDocs(query(collection(db, "grants"), orderBy("email"))),
        getDocs(query(collection(db, "accessRequests"), orderBy("requestedAt"))),
        getDocs(query(collection(db, "hunters"), orderBy("name"))),
      ]);
      setGrants(grantSnap.docs.map((d) => d.data() as Grant));
      setRequests(requestSnap.docs.map((d) => d.data() as AccessRequest));
      setHunters(hunterSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Hunter));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const downloadBackup = async () => {
    setBackingUp(true);
    setError("");
    try {
      const backup = await buildBackup();
      downloadText(`motw-backup-${backup.exportedAt.slice(0, 10)}.json`, JSON.stringify(backup, null, 2), "application/json");
      showToast("Backup downloaded");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBackingUp(false);
    }
  };

  const removeGrant = async (grantEmail: string) => {
    await deleteDoc(doc(db, "grants", grantEmail));
    setGrants((prev) => prev.filter((g) => g.email !== grantEmail));
    showToast("Access removed");
  };

  const assignmentChanged = (hunterId: string, email: string, assigned: boolean) => {
    setHunters((prev) =>
      prev.map((h) => {
        if (h.id !== hunterId) return h;
        const others = (h.playerEmails || []).filter((e) => e !== email);
        return { ...h, playerEmails: assigned ? [...others, email] : others };
      })
    );
  };

  const startEditingName = (grant: Grant) => {
    setEditingEmail(grant.email);
    setNameDraft(grant.name || "");
  };

  const saveGrantName = async (grantEmail: string) => {
    const trimmedName = nameDraft.trim();
    setSavingName(true);
    setError("");
    try {
      const update = { name: trimmedName, nameSetByKeeper: !!trimmedName };
      await updateDoc(doc(db, "grants", grantEmail), update);
      setGrants((prev) => prev.map((g) => (g.email === grantEmail ? { ...g, ...update } : g)));
      setEditingEmail(null);
      showToast("Name saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingName(false);
    }
  };

  if (status !== "authorized") return <LoginForm />;

  if (role !== "keeper") {
    return (
      <div className="text-center py-20 text-muted">
        <p>Only the Keeper can manage access.</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-2 mb-6">
        <Users className="w-5 h-5 text-accent" />
        <h1 className="text-2xl font-bold">Access</h1>
      </div>

      <div className="bg-surface border border-border rounded-lg p-4 mb-6">
        <h2 className="text-sm font-medium mb-3">Waiting for access</h2>
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-accent" />
        ) : error && requests.length === 0 ? (
          <p className="text-sm text-muted">Could not load requests.</p>
        ) : (
          <AccessRequests
            requests={requests.filter((r) => !grants.some((g) => g.email === r.email))}
            addedBy={user?.email ?? ""}
            onApproved={(grant) => {
              setGrants((prev) => [...prev, grant].sort((a, b) => a.email.localeCompare(b.email)));
              setRequests((prev) => prev.filter((r) => r.email !== grant.email));
            }}
            onDismissed={(email) => setRequests((prev) => prev.filter((r) => r.email !== email))}
          />
        )}
      </div>

      {error && (
        <ErrorToast error={error} />
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-accent" />
        </div>
      ) : grants.length === 0 ? (
        <p className="text-center text-muted py-12">{error ? "Could not load access." : "No grants yet."}</p>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          {grants.map((grant) => (
            <div
              key={grant.email}
              className={`px-4 py-3 ${STRIPE}`}
            >
              <div className="flex items-center justify-between">
              {editingEmail === grant.email ? (
                <div className="flex items-center gap-2 flex-1">
                  <label htmlFor={`edit-name-${grant.email}`} className="sr-only">
                    Edit name
                  </label>
                  <MarkdownField
                    id={`edit-name-${grant.email}`}
                    value={nameDraft}
                    onChange={(v) => setNameDraft(v)}
                    className="flex-1 bg-background border border-border rounded px-2 py-1 text-sm focus:outline-none focus:border-accent"
                    placeholder={grant.email}
                    autoFocus
                  />
                  <button
                    onClick={() => saveGrantName(grant.email)}
                    disabled={savingName}
                    className="flex items-center gap-1 text-xs bg-accent hover:bg-accent-hover text-white px-2 py-1 rounded disabled:opacity-50"
                  >
                    {savingName ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                    Save
                  </button>
                  <button
                    onClick={nameGuard.requestDiscard}
                    className="text-muted hover:text-foreground p-1"
                    aria-label="Cancel editing name"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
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
                      onClick={() => startEditingName(grant)}
                      className="text-muted hover:text-foreground transition-colors p-1"
                      aria-label={`Edit name for ${grant.email}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setRemovingGrant(grant)}
                      disabled={!!cannotRemoveReason(grant, grants, user?.email ?? "")}
                      aria-label={`Remove access for ${grant.email}`}
                      className="text-muted hover:text-danger transition-colors p-1 disabled:opacity-30 disabled:hover:text-muted"
                      title={cannotRemoveReason(grant, grants, user?.email ?? "") ?? "Remove access"}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </>
              )}
              </div>
              <HunterAssignments email={grant.email} hunters={hunters} onChange={assignmentChanged} />
            </div>
          ))}
        </div>
      )}

      {removingGrant && (
        <ConfirmDialog
          title="Remove access"
          message={`${removingGrant.name || removingGrant.email} will no longer be able to use the app.`}
          confirmLabel="Remove access"
          onClose={() => setRemovingGrant(null)}
          onConfirm={() => removeGrant(removingGrant.email)}
        />
      )}
      {nameGuard.discardDialog}
      {confirmingOverwrite && (
        <ConfirmDialog
          title="Overwrite playbook options"
          message={`The previously saved sections for ${selectedPlaybook} will be replaced.`}
          confirmLabel="Overwrite"
          onClose={() => setConfirmingOverwrite(false)}
          onConfirm={saveSections}
        />
      )}
      {switchingTo && (
        <ConfirmDialog
          title="Discard changes"
          message={`Your unsaved edits to ${selectedPlaybook} will be lost.`}
          confirmLabel="Discard"
          onClose={() => setSwitchingTo(null)}
          onConfirm={async () => setSelectedPlaybook(switchingTo)}
        />
      )}
      {confirmingReset && (
        <ConfirmDialog
          title="Reset playbook options"
          message={`Your edited sections for ${selectedPlaybook} will be permanently lost.`}
          confirmLabel="Reset sections"
          onClose={() => setConfirmingReset(false)}
          onConfirm={resetSections}
        />
      )}

      <div className="flex items-center gap-2 mt-10 mb-3">
        <Download className="w-5 h-5 text-accent" />
        <h1 className="text-2xl font-bold">Backup</h1>
      </div>
      <p className="text-sm text-muted mb-3">
        Download every hunter, mystery, session, grant and playbook override as one JSON file.
      </p>
      <button
        onClick={downloadBackup}
        disabled={backingUp}
        className="flex items-center gap-2 border border-border text-sm px-4 py-2 rounded-md hover:bg-surface-hover transition-colors disabled:opacity-50"
      >
        {backingUp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
        {backingUp ? "Preparing backup…" : "Download backup"}
      </button>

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
              value={selectedPlaybook}
              onChange={(e) => (sectionsDirty ? setSwitchingTo(e.target.value) : setSelectedPlaybook(e.target.value))}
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

        <div className="flex gap-1 mb-3">
          {(["ui", "form", "json"] as const).map((view) => (
            <button
              key={view}
              onClick={() => setOptionsView(view)}
              aria-pressed={optionsView === view}
              className={`text-sm px-3 py-1.5 rounded-md transition-colors ${
                optionsView === view
                  ? "bg-accent/15 text-accent font-medium"
                  : "text-muted hover:text-foreground hover:bg-surface-hover"
              }`}
            >
              {{ ui: "View UI", form: "Edit UI", json: "Edit JSON" }[view]}
            </button>
          ))}
        </div>

        {optionsView === "ui" ? (
          <div className="relative min-h-16">
            {loadingOptions && <BusyOverlay label="Loading…" />}
            <PlaybookPreview key={selectedPlaybook} json={sectionsJson} />
          </div>
        ) : optionsView === "form" ? (
          <div className="relative min-h-16">
            {loadingOptions && <BusyOverlay label="Loading…" />}
            <PlaybookSectionsEditor key={selectedPlaybook} json={sectionsJson} onChange={setSectionsJson} />
          </div>
        ) : (
          <>
        <label htmlFor="options-sections-json" className="block text-xs text-muted mb-1">
          Sections JSON
        </label>
        <div className="relative">
        {loadingOptions && <BusyOverlay label="Loading…" />}
        <textarea
          id="options-sections-json"
          value={sectionsJson}
          onChange={(e) => setSectionsJson(e.target.value)}
          className="w-full bg-background border border-border rounded px-3 py-2 text-xs font-mono focus:outline-none focus:border-accent"
          rows={16}
          spellCheck={false}
        />
        </div>
          </>
        )}

        <ErrorToast error={optionsError} />

        <div className="flex gap-3 mt-3">
          {(optionsView !== "ui" || sectionsDirty) && (
          <button
            onClick={() => (isOverridden ? setConfirmingOverwrite(true) : saveSections())}
            disabled={savingSections || loadingOptions}
            className="flex items-center gap-2 bg-accent hover:bg-accent-hover text-white text-sm px-4 py-2 rounded-md transition-colors disabled:opacity-50"
          >
            {savingSections ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Sections
          </button>
          )}
          <button
            onClick={() => setConfirmingReset(true)}
            disabled={savingSections || !isOverridden}
            className="flex items-center gap-2 border border-border text-sm px-4 py-2 rounded-md hover:bg-surface-hover transition-colors disabled:opacity-50"
          >
            Reset to Default
          </button>
        </div>
      </div>
    </div>
  );
}
