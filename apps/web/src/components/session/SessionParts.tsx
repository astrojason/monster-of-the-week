"use client";

import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { Calendar, ChevronLeft, ChevronRight, Download, Edit, FileText, ScrollText, Trash2 } from "lucide-react";
import { STRIPE } from "@/lib/styles";
import { searchTranscript } from "@/lib/sessions";
import type { Mystery, Session } from "@/lib/types";
import { Markdown } from "@/components/Markdown";
import { SearchInput } from "@/components/SearchInput";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ErrorToast } from "@/components/ErrorToast";
import { deleteSession } from "@/lib/campaign";
import { showToast } from "@/lib/toast";

export type Tab = "recap" | "transcript";

export function SessionHeader({
  mystery,
  session,
  isKeeper,
  onDownload,
  onDelete,
  onEdit,
}: {
  mystery: Mystery;
  session: Session;
  isKeeper: boolean;
  onDownload: () => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  return (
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
          <h1 className="text-2xl font-bold">Session {session.sessionNumber}</h1>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={onDownload}
            disabled={!session.summary && !session.transcript}
            title="Download recap and transcript as Markdown"
            className="flex items-center gap-1.5 text-sm text-muted hover:text-foreground transition-colors disabled:opacity-40"
          >
            <Download className="w-4 h-4" />
            Download
          </button>
          {isKeeper && (
            <>
              <button
                onClick={onDelete}
                className="flex items-center gap-1.5 text-sm text-muted hover:text-danger transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
              <button
                onClick={onEdit}
                className="flex items-center gap-1.5 text-sm text-muted hover:text-foreground transition-colors"
              >
                <Edit className="w-4 h-4" />
                Edit
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
        active ? "border-accent text-accent" : "border-transparent text-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

export function SessionTabs({
  active,
  hasTranscript,
  onChange,
}: {
  active: Tab;
  hasTranscript: boolean;
  onChange: (tab: Tab) => void;
}) {
  return (
    <div className="flex border-b border-border mb-6">
      <TabButton active={active === "recap"} onClick={() => onChange("recap")}>
        <ScrollText className="w-4 h-4" />
        Recap
      </TabButton>
      <TabButton active={active === "transcript"} onClick={() => onChange("transcript")}>
        <FileText className="w-4 h-4" />
        Transcript
        {!hasTranscript && <span className="text-xs text-muted">(none)</span>}
      </TabButton>
    </div>
  );
}

function EmptyPanel({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="text-center py-12 text-muted bg-surface border border-border rounded-lg">
      {icon}
      <p className="text-sm">{text}</p>
    </div>
  );
}

export function RecapPanel({ summary }: { summary: string }) {
  if (!summary) {
    return <EmptyPanel icon={<ScrollText className="w-10 h-10 mx-auto mb-2 text-border" />} text="No recap for this session yet." />;
  }
  return (
    <div className="bg-surface border border-border rounded-lg p-6">
      <Markdown text={summary} />
    </div>
  );
}

function TranscriptSearch({
  transcript,
  search,
  onSearch,
}: {
  transcript: string;
  search: string;
  onSearch: (search: string) => void;
}) {
  const matches = searchTranscript(transcript, search);
  return (
    <div className="mb-3">
      <SearchInput value={search} onChange={onSearch} placeholder="Search this transcript" label="Search transcript" />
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
  );
}

export function TranscriptPanel({
  session,
  search,
  onSearch,
}: {
  session: Session;
  search: string;
  onSearch: (search: string) => void;
}) {
  if (!session.transcript) {
    return <EmptyPanel icon={<FileText className="w-10 h-10 mx-auto mb-2 text-border" />} text="No transcript uploaded for this session." />;
  }
  return (
    <div>
      {session.transcriptName && <p className="text-xs text-muted mb-3">{session.transcriptName}</p>}
      <TranscriptSearch transcript={session.transcript} search={search} onSearch={onSearch} />
      <div className="bg-surface border border-border rounded-lg p-6 prose-dark">
        <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>{session.transcript}</ReactMarkdown>
      </div>
    </div>
  );
}

type Sibling = { id: string; sessionNumber: number };

export function SessionNav({ mysteryId, previous, next }: { mysteryId: string; previous?: Sibling | null; next?: Sibling | null }) {
  if (!previous && !next) return null;
  const link = "flex items-center gap-1 text-accent hover:text-accent-hover";
  return (
    <nav aria-label="Session navigation" className="flex items-center justify-between mt-8 text-sm">
      {previous ? (
        <Link href={`/mysteries/${mysteryId}/sessions/${previous.id}`} className={link}>
          <ChevronLeft className="w-4 h-4" />
          Session {previous.sessionNumber}
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link href={`/mysteries/${mysteryId}/sessions/${next.id}`} className={link}>
          Session {next.sessionNumber}
          <ChevronRight className="w-4 h-4" />
        </Link>
      )}
    </nav>
  );
}

/** What the page says when the session can't be shown: it failed to load, or it isn't there. */
export function SessionUnavailable({ error }: { error: string }) {
  return (
    <div className="text-center py-20 text-muted">
      <ErrorToast error={error} />
      <p>{error ? "Could not load this session." : "Session not found."}</p>
      <Link href="/mysteries" className="text-accent text-sm mt-2 inline-block">
        Back to Mysteries
      </Link>
    </div>
  );
}

/** Asks before permanently deleting a session, then returns to its mystery. */
export function DeleteSessionDialog({
  mystery,
  session,
  onClose,
  onDeleted,
}: {
  mystery: Mystery;
  session: Session;
  onClose: () => void;
  onDeleted: () => void;
}) {
  return (
    <ConfirmDialog
      title={`Delete session ${session.sessionNumber}`}
      message={`Session ${session.sessionNumber} of ${mystery.title} (${session.date}) will be permanently deleted${
        session.transcript ? ", including its transcript" : ""
      }, along with its recap and notes. This can't be undone.`}
      confirmLabel="Delete session"
      onClose={onClose}
      onConfirm={async () => {
        await deleteSession(mystery.id, session.id);
        showToast("Session deleted");
        onDeleted();
      }}
    />
  );
}
