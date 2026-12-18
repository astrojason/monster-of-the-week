"use client";

import Link from "next/link";
import { Calendar, CheckCircle, FileText, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { STRIPE } from "@/lib/styles";
import type { Mystery, Session } from "@/lib/types";
import { Markdown } from "./Markdown";

export function MysteryHeader({
  mystery,
  isKeeper,
  toggling,
  onDelete,
  onToggleStatus,
}: {
  mystery: Mystery;
  isKeeper: boolean;
  toggling: boolean;
  onDelete: () => void;
  onToggleStatus: () => void;
}) {
  const active = mystery.status === "active";
  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold"><Markdown inline links={false} text={mystery.title} /></h1>
          <span className={`text-xs px-2 py-0.5 rounded-full ${active ? "bg-success/20 text-success" : "bg-muted/20 text-muted"}`}>
            {mystery.status}
          </span>
        </div>
        {isKeeper && (
          <div className="flex items-center gap-2">
            <button
              onClick={onDelete}
              aria-label="Delete mystery"
              title="Delete mystery"
              className="text-muted hover:text-danger transition-colors p-1.5"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleStatus}
              disabled={toggling}
              className={`flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-md transition-colors disabled:opacity-50 ${
                active
                  ? "bg-success/20 text-success hover:bg-success/30"
                  : "bg-accent/20 text-accent hover:bg-accent/30"
              }`}
            >
              {toggling && <Loader2 className="w-4 h-4 animate-spin" />}
              {active ? <CheckCircle className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
              {active ? "Mark Complete" : "Reopen"}
            </button>
          </div>
        )}
      </div>
      {mystery.description && <Markdown text={mystery.description} className="prose-muted text-sm" />}
    </div>
  );
}

function SessionRow({ mysteryId, session }: { mysteryId: string; session: Session }) {
  return (
    <Link
      href={`/mysteries/${mysteryId}/sessions/${session.id}`}
      className={`flex items-center justify-between p-4 ${STRIPE}`}
    >
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 bg-accent/20 text-accent rounded flex items-center justify-center text-sm font-bold">
          {session.sessionNumber}
        </div>
        <div>
          <p className="font-medium text-sm">Session {session.sessionNumber}</p>
          <div className="flex items-center gap-2 text-xs text-muted">
            <Calendar className="w-3 h-3" />
            {session.date}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {session.summary && (
          <span className="text-xs text-muted max-w-xs truncate hidden sm:block">
            <Markdown inline links={false} text={session.summary} />
          </span>
        )}
        {session.transcript && <FileText className="w-4 h-4 text-accent" />}
      </div>
    </Link>
  );
}

export function SessionList({ mysteryId, sessions, failed }: { mysteryId: string; sessions: Session[]; failed: boolean }) {
  if (sessions.length === 0) {
    return (
      <div className="text-center py-12 text-muted bg-surface border border-border rounded-lg">
        <FileText className="w-10 h-10 mx-auto mb-2 text-border" />
        <p>{failed ? "Could not load sessions." : "No sessions yet."}</p>
      </div>
    );
  }
  return (
    <div className="border border-border rounded-lg overflow-hidden">
      {sessions.map((session) => (
        <SessionRow key={session.id} mysteryId={mysteryId} session={session} />
      ))}
    </div>
  );
}
