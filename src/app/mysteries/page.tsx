"use client";

import { MarkdownField } from "@/components/MarkdownField";
import { errorMessage } from "@/lib/errors";
import { showToast } from "@/lib/toast";
import { STRIPE } from "@/lib/styles";
import { ErrorToast } from "@/components/ErrorToast";
import { useDiscardGuard } from "@/components/useDiscardGuard";
import { useEffect, useState } from "react";
import { collection, getDocs, addDoc, updateDoc, doc, orderBy, query, getCountFromServer, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";
import type { Mystery } from "@/lib/types";
import { Markdown } from "@/components/Markdown";
import { firstSession, sundayOnOrBefore } from "@/lib/sessions";
import Link from "next/link";
import { BookOpen, Plus, Loader2, CheckCircle, Clock, X, Save, Edit } from "lucide-react";

export default function MysteriesPage() {
  const { role, status } = useAuth();
  const [mysteries, setMysteries] = useState<(Mystery & { sessionCount: number })[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "completed">("all");

  useEffect(() => {
    if (status !== "authorized") return;
    loadMysteries();
  }, [status]);

  const loadMysteries = async () => {
    try {
      const q = query(collection(db, "mysteries"), orderBy("createdAt", "desc"));
      const snap = await getDocs(q);
      const data = await Promise.all(
        snap.docs.map(async (d) => {
          const sessionsRef = collection(db, "mysteries", d.id, "sessions");
          const countSnap = await getCountFromServer(sessionsRef);
          return {
            id: d.id,
            ...d.data(),
            sessionCount: countSnap.data().count,
          } as Mystery & { sessionCount: number };
        })
      );
      setMysteries(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (status !== "authorized") return <LoginForm />;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-accent" />
      </div>
    );
  }

  const counts = {
    all: mysteries.length,
    active: mysteries.filter((m) => m.status === "active").length,
    completed: mysteries.filter((m) => m.status === "completed").length,
  };
  const visible = mysteries.filter((m) => filter === "all" || m.status === filter);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Mysteries</h1>
        {role === "keeper" && (
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 bg-accent hover:bg-accent-hover text-white text-sm px-4 py-2 rounded-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Mystery
          </button>
        )}
      </div>

      <ErrorToast error={error} />

      {mysteries.length > 0 && (
        <div role="tablist" aria-label="Filter mysteries" className="flex gap-1 mb-4">
          {(["all", "active", "completed"] as const).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`text-sm px-3 py-1 rounded-md transition-colors ${
                filter === f ? "bg-accent/15 text-accent font-medium" : "text-muted hover:text-foreground hover:bg-surface-hover"
              }`}
            >
              {f[0].toUpperCase() + f.slice(1)} ({counts[f]})
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="text-center py-20 text-muted">
          <BookOpen className="w-12 h-12 mx-auto mb-3 text-border" />
          <p>
            {error ? "Could not load mysteries." : mysteries.length ? `No ${filter} mysteries.` : "No mysteries yet."}
          </p>
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          {visible.map((mystery) => (
            <MysteryRow
              key={mystery.id}
              mystery={mystery}
              isKeeper={role === "keeper"}
              isEditing={editingId === mystery.id}
              onEdit={() => setEditingId(mystery.id)}
              onCancelEdit={() => setEditingId(null)}
              onSessionAdded={() =>
                setMysteries((prev) => prev.map((m) => (m.id === mystery.id ? { ...m, sessionCount: 1 } : m)))
              }
              onUpdate={(updated) => {
                setMysteries((prev) =>
                  prev.map((m) => (m.id === updated.id ? { ...updated, sessionCount: mystery.sessionCount } : m))
                );
                setEditingId(null);
              }}
            />
          ))}
        </div>
      )}

      {showCreate && (
        <CreateMysteryModal
          onClose={() => setShowCreate(false)}
          onCreate={(m) => {
            setMysteries((prev) => [{ ...m, sessionCount: 1 }, ...prev]);
          }}
        />
      )}
    </div>
  );
}

function MysteryRow({
  mystery,
  isKeeper,
  isEditing,
  onEdit,
  onCancelEdit,
  onUpdate,
  onSessionAdded,
}: {
  mystery: Mystery & { sessionCount: number };
  isKeeper: boolean;
  isEditing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onUpdate: (m: Mystery) => void;
  onSessionAdded: () => void;
}) {
  const [form, setForm] = useState({
    title: mystery.title,
    description: mystery.description,
    status: mystery.status,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const original = { title: mystery.title, description: mystery.description, status: mystery.status };
  const { requestDiscard, discardDialog } = useDiscardGuard(
    JSON.stringify(form) !== JSON.stringify(original),
    () => {
      setForm(original);
      onCancelEdit();
    },
    mystery.title
  );

  const [addingSession, setAddingSession] = useState(false);

  // Mysteries created before the first session was automatic may have none.
  const handleAddSession = async () => {
    setAddingSession(true);
    setError("");
    try {
      const date = sundayOnOrBefore(new Date(mystery.createdAt));
      await addDoc(collection(db, "mysteries", mystery.id, "sessions"), firstSession(date));
      onSessionAdded();
      showToast(`Session 1 added (${date})`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setAddingSession(false);
    }
  };

  const handleSave = async () => {
    setError("");
    if (!form.title.trim()) {
      setError("Title is required.");
      return;
    }
    setSaving(true);
    try {
      const data = { ...form, title: form.title.trim() };
      await updateDoc(doc(db, "mysteries", mystery.id), data);
      onUpdate({ ...mystery, ...data });
      showToast("Mystery saved");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (isEditing) {
    return (
      <div className="bg-surface border border-accent rounded-lg p-4">
        <div className="space-y-3">
          <ErrorToast error={error} />
          {discardDialog}
          <MarkdownField
            value={form.title}
            onChange={(v) => setForm({ ...form, title: v })}
            className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
          />
          <MarkdownField multiline
            value={form.description}
            onChange={(v) => setForm({ ...form, description: v })}
            className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
            rows={2}
          />
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as "active" | "completed" })}
            className="bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
          >
            <option value="active">Active</option>
            <option value="completed">Completed</option>
          </select>
          <div className="flex gap-2">
            <button onClick={requestDiscard} className="text-sm text-muted hover:text-foreground">Cancel</button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1 bg-accent hover:bg-accent-hover text-white text-sm px-3 py-1 rounded transition-colors disabled:opacity-50"
            >
              <Save className="w-3 h-3" />
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
    {/* Outside the link: clicks in the toast would otherwise bubble to it and navigate. */}
    <ErrorToast error={error} />
    <Link
      href={`/mysteries/${mystery.id}`}
      className={`block p-4 ${STRIPE}`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold"><Markdown inline links={false} text={mystery.title} /></h3>
            <span
              className={`text-xs px-2 py-0.5 rounded-full ${
                mystery.status === "active"
                  ? "bg-success/20 text-success"
                  : "bg-muted/20 text-muted"
              }`}
            >
              {mystery.status === "active" ? (
                <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Active</span>
              ) : (
                <span className="flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Completed</span>
              )}
            </span>
          </div>
          {mystery.description && (
            <Markdown links={false} text={mystery.description} className="prose-muted text-sm mb-1" />
          )}
          <p className="text-xs text-muted">{mystery.sessionCount} session{mystery.sessionCount !== 1 ? "s" : ""}</p>
          {isKeeper && mystery.sessionCount === 0 && (
            <button
              onClick={(e) => {
                e.preventDefault();
                handleAddSession();
              }}
              disabled={addingSession}
              className="flex items-center gap-1 mt-2 text-xs border border-border rounded px-2 py-1 hover:bg-surface-hover transition-colors disabled:opacity-50"
            >
              {addingSession ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
              {addingSession ? "Adding..." : "Add Session 1"}
            </button>
          )}
        </div>
        {isKeeper && (
          <button
            onClick={(e) => {
              e.preventDefault();
              onEdit();
            }}
            className="text-muted hover:text-foreground transition-colors p-1 ml-2"
          >
            <Edit className="w-4 h-4" />
          </button>
        )}
      </div>
    </Link>
    </>
  );
}

function CreateMysteryModal({ onClose, onCreate }: { onClose: () => void; onCreate: (m: Mystery) => void }) {
  const [form, setForm] = useState({ title: "", description: "", status: "active" as const });
  const [sessionDate, setSessionDate] = useState(() => sundayOnOrBefore(new Date()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { requestDiscard, discardDialog } = useDiscardGuard(!!(form.title || form.description), onClose, "the new mystery");

  const handleCreate = async () => {
    if (!form.title.trim()) {
      setError("Title is required.");
      return;
    }
    if (!sessionDate) {
      setError("First session date is required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const data = { ...form, playerNotes: "", createdAt: Date.now() };
      // One batch, so a mystery can't be saved without its first session.
      const batch = writeBatch(db);
      const docRef = doc(collection(db, "mysteries"));
      batch.set(docRef, data);
      batch.set(doc(collection(db, "mysteries", docRef.id, "sessions")), firstSession(sessionDate));
      await batch.commit();
      onCreate({ id: docRef.id, ...data });
      onClose();
      showToast("Mystery created");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-surface border border-border rounded-lg p-6 max-w-md w-full">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg">New Mystery</h3>
          <button onClick={requestDiscard} className="text-muted hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="block text-xs text-muted mb-1">Title *</label>
            <MarkdownField
              value={form.title}
              onChange={(v) => setForm({ ...form, title: v })}
              className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
              placeholder="Mystery title"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-xs text-muted mb-1">Description</label>
            <MarkdownField multiline
              value={form.description}
              onChange={(v) => setForm({ ...form, description: v })}
              className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
              rows={3}
              placeholder="Brief description of the mystery"
            />
          </div>
          <div>
            <label htmlFor="first-session-date" className="block text-xs text-muted mb-1">First session date</label>
            <input
              id="first-session-date"
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
            />
          </div>
        </div>
        <ErrorToast error={error} />
        {discardDialog}
        <div className="flex gap-3 mt-6">
          <button onClick={requestDiscard} className="flex-1 border border-border text-sm rounded py-2 hover:bg-surface-hover transition-colors">
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-white text-sm rounded py-2 transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {saving ? "Creating..." : "Create"}
          </button>
        </div>
      </div>
    </div>
  );
}
