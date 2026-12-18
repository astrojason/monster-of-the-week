"use client";

import { MarkdownField } from "@/components/MarkdownField";
import { errorMessage } from "@/lib/errors";
import { showToast } from "@/lib/toast";
import { STRIPE } from "@/lib/styles";
import { ErrorToast } from "@/components/ErrorToast";
import { useDiscardGuard } from "@/components/useDiscardGuard";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useEffect, useState, use } from "react";
import { adjacentSessions, downloadText, searchTranscript, readTranscript, sessionFilename, sessionMarkdown } from "@/lib/sessions";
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
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import {
  ArrowLeft,
  ChevronLeft,
  Download,
  Search,
  Trash2,
  ChevronRight,
  Calendar,
  FileText,
  Loader2,
  ScrollText,
  Edit,
  X,
  Save,
  Upload,
} from "lucide-react";

type Tab = "recap" | "transcript";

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
  const matches = searchTranscript(session?.transcript ?? "", search);
  const sessionDocRef = doc(db, "mysteries", mysteryId, "sessions", sessionId);

  if (status !== "authorized") return <LoginForm />;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-accent" />
      </div>
    );
  }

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

      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-muted mb-1">
              <span><Markdown inline links={false} text={mystery.title} /></span>
              <span>&middot;</span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {session.date}
              </span>
            </div>
            <h1 className="text-2xl font-bold">
              Session {session.sessionNumber}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                try {
                  downloadText(sessionFilename(mystery.title, session), sessionMarkdown(mystery.title, session));
                  showToast("Session downloaded");
                } catch (err) {
                  setError(errorMessage(err));
                }
              }}
              disabled={!session.summary && !session.transcript}
              title="Download recap and transcript as Markdown"
              className="flex items-center gap-1.5 text-sm text-muted hover:text-foreground transition-colors disabled:opacity-40"
            >
              <Download className="w-4 h-4" />
              Download
            </button>
            {role === "keeper" && (
              <button
                onClick={() => setConfirmingDelete(true)}
                className="flex items-center gap-1.5 text-sm text-muted hover:text-danger transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            )}
            {role === "keeper" && (
              <button
                onClick={() => setEditingSession(true)}
                className="flex items-center gap-1.5 text-sm text-muted hover:text-foreground transition-colors"
              >
                <Edit className="w-4 h-4" />
                Edit
              </button>
            )}
          </div>
        </div>
      </div>

      <ErrorToast error={error || keeperNotes.error} />

      {/* Tabs */}
      <div className="flex border-b border-border mb-6">
        <button
          onClick={() => setActiveTab("recap")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
            activeTab === "recap"
              ? "border-accent text-accent"
              : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          <ScrollText className="w-4 h-4" />
          Recap
        </button>
        <button
          onClick={() => setActiveTab("transcript")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
            activeTab === "transcript"
              ? "border-accent text-accent"
              : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          <FileText className="w-4 h-4" />
          Transcript
          {!session.transcript && (
            <span className="text-xs text-muted">(none)</span>
          )}
        </button>
      </div>

      {/* Recap Tab */}
      {activeTab === "recap" && (
        <div>
          {session.summary ? (
            <div className="bg-surface border border-border rounded-lg p-6">
              <Markdown text={session.summary} />
            </div>
          ) : (
            <div className="text-center py-12 text-muted bg-surface border border-border rounded-lg">
              <ScrollText className="w-10 h-10 mx-auto mb-2 text-border" />
              <p className="text-sm">No recap for this session yet.</p>
            </div>
          )}
        </div>
      )}

      {/* Transcript Tab */}
      {activeTab === "transcript" && (
        <div>
          {session.transcript ? (
            <div>
              {session.transcriptName && (
                <p className="text-xs text-muted mb-3">
                  {session.transcriptName}
                </p>
              )}
              <div className="mb-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search this transcript"
                    aria-label="Search transcript"
                    className="w-full bg-background border border-border rounded pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-accent"
                  />
                </div>
                {search.trim() && (
                  <div className="mt-2 border border-border rounded-lg overflow-hidden" aria-live="polite">
                    <p className="text-xs text-muted px-3 py-1.5 border-b border-border">
                      {matches.length} {matches.length === 1 ? "match" : "matches"}
                    </p>
                    <ul className="max-h-60 overflow-y-auto">
                      {matches.map((m) => (
                        <li key={m.line} className={`flex gap-3 px-3 py-1.5 text-sm ${STRIPE}`}>
                          <span className="text-xs text-muted w-10 shrink-0 text-right">{m.line}</span>
                          <span className="break-words"><Markdown inline links={false} text={m.text} /></span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <div className="bg-surface border border-border rounded-lg p-6 prose-dark">
                <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>
                  {session.transcript}
                </ReactMarkdown>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-muted bg-surface border border-border rounded-lg">
              <FileText className="w-10 h-10 mx-auto mb-2 text-border" />
              <p className="text-sm">No transcript uploaded for this session.</p>
            </div>
          )}
        </div>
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

      {(previous || next) && (
        <nav aria-label="Session navigation" className="flex items-center justify-between mt-8 text-sm">
          {previous ? (
            <Link
              href={`/mysteries/${mysteryId}/sessions/${previous.id}`}
              className="flex items-center gap-1 text-accent hover:text-accent-hover"
            >
              <ChevronLeft className="w-4 h-4" />
              Session {previous.sessionNumber}
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link
              href={`/mysteries/${mysteryId}/sessions/${next.id}`}
              className="flex items-center gap-1 text-accent hover:text-accent-hover"
            >
              Session {next.sessionNumber}
              <ChevronRight className="w-4 h-4" />
            </Link>
          )}
        </nav>
      )}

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
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-surface border border-border rounded-lg p-6 max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg">Edit Session</h3>
          <button onClick={requestDiscard} className="text-muted hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-muted mb-1">Session #</label>
              <input
                type="number"
                value={form.sessionNumber}
                onChange={(e) =>
                  setForm({ ...form, sessionNumber: parseInt(e.target.value) || 1 })
                }
                className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
                min={1}
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1">Date</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent"
              />
            </div>
          </div>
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
      </div>
    </div>
  );
}
