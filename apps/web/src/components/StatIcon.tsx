import { Eye, Ghost, Heart, Shield, Snowflake, type LucideIcon } from "lucide-react";

export const STAT_ICONS = { charm: Heart, cool: Snowflake, sharp: Eye, tough: Shield, weird: Ghost } satisfies Record<string, LucideIcon>;

export type StatKey = keyof typeof STAT_ICONS;

export const statLabel = (stat: StatKey) => stat[0].toUpperCase() + stat.slice(1);

/** The icon for a stat, named by its full name for hover and screen readers. */
export function StatIcon({ stat, className = "w-4 h-4" }: { stat: StatKey; className?: string }) {
  const Icon = STAT_ICONS[stat];
  return (
    <span title={statLabel(stat)} className="inline-flex">
      <Icon aria-hidden className={className} />
      <span className="sr-only">{statLabel(stat)}</span>
    </span>
  );
}

/** Key to the stat icons: each icon beside its full name. */
export function StatLegend() {
  return (
    <ul aria-label="Stats" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      {(Object.keys(STAT_ICONS) as StatKey[]).map((stat) => (
        <li key={stat} className="flex items-center gap-1">
          {(() => {
            const Icon = STAT_ICONS[stat];
            return <Icon aria-hidden className="w-3.5 h-3.5" />;
          })()}
          {statLabel(stat)}
        </li>
      ))}
    </ul>
  );
}
