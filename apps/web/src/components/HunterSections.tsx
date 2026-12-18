"use client";

import { Archive, ArchiveRestore, Edit, ExternalLink, Sparkles, User } from "lucide-react";
import type { Hunter } from "@/lib/types";
import { STRIPE } from "@/lib/styles";
import { BusyOverlay } from "./BusyOverlay";
import { DeadIcon, DoomedIcon, UnstableIcon } from "./ConditionIcons";
import { ImageUpload } from "./ImageUpload";
import { Markdown } from "./Markdown";
import { TrackerBoxes } from "./TrackerBoxes";

export const LEVEL_UP_EXPERIENCE = 5;

export function hunterStatus(hunter: Hunter) {
  const isDoomed = hunter.luck >= 7;
  const isDead = hunter.harm >= 7;
  return {
    isDoomed,
    isDead,
    isUnstable: !isDead && hunter.harm >= 4,
    canLevelUp: hunter.experience >= LEVEL_UP_EXPERIENCE,
  };
}

/** The hunter's picture with condition and level-up badges over it. */
export function HunterPortrait({
  hunter,
  canUpload,
  onUpdate,
}: {
  hunter: Hunter;
  canUpload: boolean;
  onUpdate: (hunter: Hunter) => void;
}) {
  const { isDoomed, isDead, isUnstable, canLevelUp } = hunterStatus(hunter);
  const image = hunter.imageData || hunter.imageUrl;
  const conditions = [
    { active: isDoomed, label: "Doomed", Icon: DoomedIcon, color: "bg-danger/90 text-white" },
    { active: isUnstable, label: "Unstable", Icon: UnstableIcon, color: "bg-warning/90 text-black" },
    { active: isDead, label: "Dead", Icon: DeadIcon, color: "bg-black/90 text-white border border-border-light" },
  ].filter((c) => c.active);

  return (
    <div className="relative aspect-square bg-background">
      {image ? (
        <img src={image} alt={hunter.name} className={`w-full h-full object-cover ${isDead ? "grayscale" : ""}`} />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <User className="w-16 h-16 text-border" />
        </div>
      )}
      {canUpload && (
        <ImageUpload
          hunterId={hunter.id}
          hasImage={!!image}
          onUploaded={(dataUrl) => onUpdate({ ...hunter, imageData: dataUrl })}
        />
      )}
      <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
        {conditions.map(({ label, Icon, color }) => (
          <div key={label} className={`text-xs font-bold px-2 py-1 rounded flex items-center gap-1 ${color}`}>
            <Icon role="img" aria-label={label} aria-hidden={false} className="w-4 h-4" />
            <span aria-hidden="true">{label.toUpperCase()}</span>
          </div>
        ))}
        {canLevelUp && !isDoomed && !isDead && (
          <div className="bg-success/90 text-white text-xs font-bold px-2 py-1 rounded flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            LEVEL UP
          </div>
        )}
      </div>
    </div>
  );
}

/** A striped, bordered list of rows under a small heading. */
export function StripedList({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <p className="text-xs text-muted uppercase tracking-wide mb-1">{label}</p>
      {children}
    </div>
  );
}

export function CharacterOptions({ summaries }: { summaries: string[] }) {
  if (summaries.length === 0) return null;
  return (
    <StripedList label="Character Options">
      <div className="flex flex-col border border-border rounded">
        {summaries.map((summary, i) => (
          <span key={i} className={`text-xs px-2 py-1 ${STRIPE}`}>
            <Markdown inline text={summary} />
          </span>
        ))}
      </div>
    </StripedList>
  );
}

export function HunterLinks({ links }: { links: NonNullable<Hunter["links"]> }) {
  if (links.length === 0) return null;
  return (
    <StripedList label="Links">
      <ul className="border border-border rounded">
        {links.map((link, i) => (
          <li key={i} className={`text-xs ${STRIPE}`}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 px-2 py-1 text-accent hover:text-accent-hover break-all"
            >
              <Markdown inline links={false} text={link.name} />
              <ExternalLink aria-hidden="true" className="w-3 h-3 shrink-0" />
            </a>
          </li>
        ))}
      </ul>
    </StripedList>
  );
}

type TrackerField = "luck" | "harm" | "experience";

export function HunterTrackers({
  hunter,
  disabled,
  saving,
  onToggle,
}: {
  hunter: Hunter;
  disabled: boolean;
  saving: boolean;
  onToggle: (field: TrackerField, index: number) => void;
}) {
  const rows: { field: TrackerField; label: string; max: number }[] = [
    { field: "luck", label: "Luck", max: 7 },
    { field: "harm", label: "Harm", max: 7 },
    { field: "experience", label: "Experience", max: 5 },
  ];
  return (
    <div className="relative space-y-2 mt-3">
      {saving && <BusyOverlay label="Saving…" />}
      {rows.map(({ field, label, max }) => (
        <TrackerBoxes
          key={field}
          label={label}
          current={hunter[field]}
          max={max}
          disabled={disabled || saving}
          variant={field}
          onToggle={(i) => onToggle(field, i)}
        />
      ))}
    </div>
  );
}

/** Name, playbook and player, with the archive (keeper) and edit buttons. */
export function HunterHeader({
  hunter,
  canArchive,
  canEdit,
  onArchive,
  onEdit,
}: {
  hunter: Hunter;
  canArchive: boolean;
  canEdit: boolean;
  onArchive: () => void;
  onEdit: () => void;
}) {
  const archiveLabel = hunter.archived ? "Restore hunter" : "Archive hunter";
  return (
    <div className="flex items-start justify-between mb-1">
      <div>
        <h3 className="font-bold text-lg leading-tight"><Markdown inline links={false} text={hunter.name} /></h3>
        <p className="text-accent text-sm">{hunter.playbook}</p>
        <p className="text-muted text-xs">Played by <Markdown inline links={false} text={hunter.playedBy} /></p>
      </div>
      <div className="flex">
        {canArchive && (
          <button
            onClick={onArchive}
            className="text-muted hover:text-foreground transition-colors p-1"
            title={archiveLabel}
            aria-label={archiveLabel}
          >
            {hunter.archived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
          </button>
        )}
        {canEdit && (
          <button
            onClick={onEdit}
            className="text-muted hover:text-foreground transition-colors p-1"
            title="Edit hunter"
          >
            <Edit className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Border and glow of the card: dead, doomed and ready-to-level hunters stand out. */
export function hunterCardClass(hunter: Hunter) {
  const { isDead, isDoomed, canLevelUp } = hunterStatus(hunter);
  const base = "bg-surface border rounded-lg overflow-hidden transition-all ";
  if (isDead) return base + "border-border-light";
  if (isDoomed) return base + "border-danger doomed-card";
  if (canLevelUp) return base + "border-success levelup-card";
  return base + "border-border hover:border-border-light";
}

/** Keepers edit any hunter; players edit only hunters their email is listed on. */
export function canEditHunter(hunter: Hunter, role: string | null | undefined, email: string | null | undefined) {
  if (role === "keeper") return true;
  const mine = !!email && (hunter.playerEmails || []).some((e) => e.toLowerCase() === email.toLowerCase());
  return role === "player" && mine;
}
