"use client";

import { PageSpinner } from "@/components/PageSpinner";
import {
  DeleteSessionDialog,
  RecapPanel,
  SessionHeader,
  SessionNav,
  SessionTabs,
  SessionUnavailable,
  TranscriptPanel,
  type Tab,
} from "@/components/session/SessionParts";
import { EditSessionModal } from "@/components/session/EditSessionModal";
import { errorMessage } from "@/lib/errors";
import { showToast } from "@/lib/toast";
import { ErrorToast } from "@/components/ErrorToast";
import { useState, use } from "react";
import { adjacentSessions, downloadText, sessionFilename, sessionMarkdown } from "@/lib/sessions";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";
import { NotesSection } from "@/components/NotesSection";
import { Markdown } from "@/components/Markdown";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveKeeperNotes } from "@/lib/keeperNotes";
import { useKeeperNotes } from "@/lib/useKeeperNotes";
import { useSessionData } from "@/lib/useSessionData";
import { ArrowLeft } from "lucide-react";

export default function SessionDetailPage({
  params,
}: {
  params: Promise<{ mysteryId: string; sessionId: string }>;
}) {
  const { mysteryId, sessionId } = use(params);
  const { role, status } = useAuth();
  const { mystery, session, setSession, siblings, loading, error, setError } = useSessionData(
    mysteryId,
    sessionId,
    status === "authorized"
  );
  const [activeTab, setActiveTab] = useState<Tab>("recap");
  const [editingSession, setEditingSession] = useState(false);
  const [search, setSearch] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const router = useRouter();
  const notesPath = ["mysteries", mysteryId, "sessions", sessionId];
  const keeperNotes = useKeeperNotes(notesPath, role === "keeper");

  if (status !== "authorized") return <LoginForm />;
  if (loading) return <PageSpinner />;
  if (!session || !mystery) return <SessionUnavailable error={error} />;

  const { previous, next } = adjacentSessions(siblings, sessionId);

  const downloadSession = () => {
    try {
      downloadText(sessionFilename(mystery.title, session), sessionMarkdown(mystery.title, session));
      showToast("Session downloaded");
    } catch (err) {
      setError(errorMessage(err));
    }
  };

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

      <div className="mt-6">
        <NotesSection
          playerNotes={session.playerNotes || ""}
          keeperNotes={keeperNotes.text}
          keeperNotesLoading={keeperNotes.loading}
          keeperNotesFailed={keeperNotes.failed}
          onSavePlayerNotes={async (notes) => {
            await updateDoc(doc(db, "mysteries", mysteryId, "sessions", sessionId), { playerNotes: notes });
            setSession({ ...session, playerNotes: notes });
          }}
          onSaveKeeperNotes={async (notes) => {
            await saveKeeperNotes(notesPath, notes);
            keeperNotes.setText(notes);
          }}
        />
      </div>

      <SessionNav mysteryId={mysteryId} previous={previous} next={next} />

      {confirmingDelete && (
        <DeleteSessionDialog
          mystery={mystery}
          session={session}
          onClose={() => setConfirmingDelete(false)}
          onDeleted={() => router.push(`/mysteries/${mysteryId}`)}
        />
      )}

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
