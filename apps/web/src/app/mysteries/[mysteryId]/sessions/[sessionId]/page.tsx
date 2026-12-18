"use client";

import { PageSpinner } from "@/components/PageSpinner";
import { RecapPanel, SessionHeader, SessionNav, SessionTabs, TranscriptPanel, type Tab } from "@/components/session/SessionParts";
import { SessionNumberDate } from "@/components/SessionNumberDate";
import { ModalShell } from "@/components/ModalShell";
import { MarkdownField } from "@/components/MarkdownField";
import { errorMessage } from "@/lib/errors";
import { showToast } from "@/lib/toast";
import { ErrorToast } from "@/components/ErrorToast";
import { useDiscardGuard } from "@/components/useDiscardGuard";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useEffect, useState, use } from "react";
import { adjacentSessions, downloadText, readTranscript, sessionFilename, sessionMarkdown } from "@/lib/sessions";
import { collection, doc, getDoc, getDocs, orderBy, query, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";
import { NotesSection } from "@/components/NotesSection";
import { Markdown } from "@/components/Markdown";
import type { Mystery, Session } from "@/lib/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteSession } from "@/lib/campaign";
import { saveKeeperNotes } from "@/lib/keeperNotes";
import { useKeeperNotes } from "@/lib/useKeeperNotes";
import {
  ArrowLeft,
  Loader2,
  Save,
  Upload,
} from "lucide-react";

export default function SessionDetailPage({
  params,
}: {
  params: Promise<{ mysteryId: string; sessionId: string }>;
}) {
  const { mysteryId, sessionId } = use(params);
  const { role, status } = useAuth();
  const [mystery, setMystery] = useState<Mystery | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [siblings, setSiblings] = useState<{ id: string; sessionNumber: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("recap");
  const [editingSession, setEditingSession] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const router = useRouter();
  const keeperNotes = useKeeperNotes(["mysteries", mysteryId, "sessions", sessionId], role === "keeper");

  useEffect(() => {
    if (status !== "authorized") return;
    loadData();
  }, [status, mysteryId, sessionId]);

  const loadData = async () => {
    try {
      const [mysteryDoc, sessionDoc, siblingsSnap] = await Promise.all([
        getDoc(doc(db, "mysteries", mysteryId)),
        getDoc(doc(db, "mysteries", mysteryId, "sessions", sessionId)),
        getDocs(query(collection(db, "mysteries", mysteryId, "sessions"), orderBy("sessionNumber", "asc"))),
      ]);
      setSiblings(siblingsSnap.docs.map((d) => ({ id: d.id, sessionNumber: d.data().sessionNumber as number })));

      if (mysteryDoc.exists()) {
        setMystery({ id: mysteryDoc.id, ...mysteryDoc.data() } as Mystery);
      }
      if (sessionDoc.exists()) {
        setSession({
          id: sessionDoc.id,
          ...sessionDoc.data(),
        } as Session);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const { previous, next } = adjacentSessions(siblings, sessionId);
  const sessionDocRef = doc(db, "mysteries", mysteryId, "sessions", sessionId);

  const downloadSession = () => {
    if (!session || !mystery) return;
    try {
      downloadText(sessionFilename(mystery.title, session), sessionMarkdown(mystery.title, session));
      showToast("Session downloaded");
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (status !== "authorized") return <LoginForm />;

  if (loading) return <PageSpinner />;

  if (!session || !mystery) {
    return (
      <div className="text-center py-20 text-muted">
        <ErrorToast error={error} />
        <p>{error ? "Could not load this session." : "Session not found."}</p>
        <Link
          href="/mysteries"
          className="text-accent text-sm mt-2 inline-block"
        >
          Back to Mysteries
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <Link
        href={`/mysteries/${mysteryId}`}
        className="flex items-center gap-1 text-sm text-muted hover:text-foreground mb-4 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to <Markdown inline links={false} text={mystery.title} />
      </Link>

      <SessionHeader
        mystery={mystery}
        session={session}
        isKeeper={role === "keeper"}
        onDownload={downloadSession}
        onDelete={() => setConfirmingDelete(true)}
        onEdit={() => setEditingSession(true)}
      />

      <ErrorToast error={error || keeperNotes.error} />

      <SessionTabs active={activeTab} hasTranscript={!!session.transcript} onChange={setActiveTab} />

      {activeTab === "recap" ? (
        <RecapPanel summary={session.summary} />
      ) : (
        <TranscriptPanel session={session} search={search} onSearch={setSearch} />
      )}

      {/* Notes */}
      <div className="mt-6">
        <NotesSection
          playerNotes={session.playerNotes || ""}
          keeperNotes={keeperNotes.text}
          keeperNotesLoading={keeperNotes.loading}
          keeperNotesFailed={keeperNotes.failed}
          onSavePlayerNotes={async (notes) => {
            await updateDoc(sessionDocRef, { playerNotes: notes });
            setSession({ ...session, playerNotes: notes });
          }}
          onSaveKeeperNotes={async (notes) => {
            await saveKeeperNotes(["mysteries", mysteryId, "sessions", sessionId], notes);
            keeperNotes.setText(notes);
          }}
        />
      </div>

      <SessionNav mysteryId={mysteryId} previous={previous} next={next} />

      {confirmingDelete && (
        <ConfirmDialog
          title={`Delete session ${session.sessionNumber}`}
          message={`Session ${session.sessionNumber} of ${mystery.title} (${session.date}) will be permanently deleted${
            session.transcript ? ", including its transcript" : ""
          }, along with its recap and notes. This can't be undone.`}
          confirmLabel="Delete session"
          onClose={() => setConfirmingDelete(false)}
          onConfirm={async () => {
            await deleteSession(mysteryId, sessionId);
            showToast("Session deleted");
            router.push(`/mysteries/${mysteryId}`);
          }}
        />
      )}

      {/* Edit Session Modal (Keeper only) */}
      {editingSession && (
        <EditSessionModal
          session={session}
          mysteryId={mysteryId}
          onClose={() => setEditingSession(false)}
          onSave={(updated) => {
            setSession(updated);
            setEditingSession(false);
          }}
        />
      )}
    </div>
  );
}

function EditSessionModal({
  session,
  mysteryId,
  onClose,
  onSave,
}: {
  session: Session;
  mysteryId: string;
  onClose: () => void;
  onSave: (s: Session) => void;
}) {
  const [form, setForm] = useState({
    sessionNumber: session.sessionNumber,
    date: session.date,
    summary: session.summary,
  });
  const [transcriptFile, setTranscriptFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmingReplace, setConfirmingReplace] = useState(false);
  const dirty =
    !!transcriptFile ||
    form.summary !== session.summary ||
    form.date !== session.date ||
    form.sessionNumber !== session.sessionNumber;
  const { requestDiscard, discardDialog } = useDiscardGuard(dirty, onClose, "this session");

  const handleSave = async () => {
    setSaving(true);
    setSaveError("");
    try {
      const updates: Record<string, unknown> = {
        sessionNumber: Number(form.sessionNumber),
        date: form.date,
        summary: form.summary,
      };

      if (transcriptFile) {
        updates.transcript = await readTranscript(transcriptFile);
        updates.transcriptName = transcriptFile.name;
      }

      await updateDoc(
        doc(db, "mysteries", mysteryId, "sessions", session.id),
        updates
      );
      onSave({
        ...session,
        ...updates,
      } as Session);
      showToast("Session saved");
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title="Edit Session" onClose={requestDiscard} scroll>
      <div className="space-y-3">
        <SessionNumberDate form={form} setForm={setForm} />
        <div>
          <label className="block text-xs text-muted mb-1">Summary / Recap</label>
          <MarkdownField multiline
            value={form.summary}
            onChange={(v) => setForm({ ...form, summary: v })}
            className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
            rows={6}
            placeholder="Session recap (supports markdown)"
          />
        </div>
        <div>
          <label className="block text-xs text-muted mb-1">
            Replace Transcript (.md file)
          </label>
          <label className="flex items-center gap-2 cursor-pointer bg-background border border-border rounded px-3 py-2 text-sm hover:border-border-light transition-colors">
            <Upload className="w-4 h-4 text-muted" />
            <span className="text-muted">
              {transcriptFile?.name || session.transcriptName || "Choose file..."}
            </span>
            <input
              type="file"
              accept=".md,.markdown,.txt"
              onChange={(e) => setTranscriptFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>
          {session.transcript && !transcriptFile && (
            <p className="text-xs text-muted mt-1">Current transcript will be kept unless replaced.</p>
          )}
        </div>
      </div>
      <ErrorToast error={saveError} />
      {discardDialog}
      {confirmingReplace && (
        <ConfirmDialog
          title="Replace transcript"
          message={`${session.transcriptName || "The current transcript"} will be permanently replaced by ${transcriptFile?.name}.`}
          confirmLabel="Replace transcript"
          onClose={() => setConfirmingReplace(false)}
          onConfirm={async () => {
            // Failures surface from handleSave as an error toast.
            await handleSave();
          }}
        />
      )}
      <div className="flex gap-3 mt-6">
        <button
          onClick={requestDiscard}
          className="flex-1 border border-border text-sm rounded py-2 hover:bg-surface-hover transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={() => (transcriptFile && session.transcript ? setConfirmingReplace(true) : handleSave())}
          disabled={saving}
          className="flex-1 flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-white text-sm rounded py-2 transition-colors disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </ModalShell>
  );
}
