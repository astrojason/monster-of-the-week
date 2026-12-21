"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useHunters } from "@/lib/useHunters";
import { mineFirst, visibleHunters } from "@/lib/hunterSearch";
import { ErrorToast } from "@/components/ErrorToast";
import { LoginForm } from "@/components/LoginForm";
import { CurrentMystery } from "@/components/CurrentMystery";
import { RollFeed } from "@/components/RollFeed";
import { StatLegend } from "@/components/StatIcon";
import { HunterGrid, emptyHuntersMessage } from "@/components/HunterGrid";
import { HunterListHeader } from "@/components/HunterListHeader";
import { PageSpinner } from "@/components/PageSpinner";
import { SearchInput } from "@/components/SearchInput";
import { CreateHunterModal } from "@/components/CreateHunterModal";

export default function HomePage() {
  const { role, status, user } = useAuth();
  const { hunters, optionOverrides, loading, error, replace, add } = useHunters(status === "authorized");
  const [showCreate, setShowCreate] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState("");

  if (status !== "authorized") return <LoginForm />;
  if (loading) return <PageSpinner />;

  const isKeeper = role === "keeper";
  const archivedCount = hunters.filter((h) => h.archived).length;

  return (
    <div>
      <HunterListHeader
        showArchived={showArchived}
        archivedCount={archivedCount}
        isKeeper={isKeeper}
        onToggleArchived={() => setShowArchived(!showArchived)}
        onNew={() => setShowCreate(true)}
      />

      <CurrentMystery />

      {isKeeper ? <RollFeed /> : user?.email && <RollFeed mine={user.email.toLowerCase()} />}

      <ErrorToast error={error} />

      {hunters.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2">
          {hunters.length > 1 && (
            <div className="w-full max-w-sm">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search hunters by name, playbook or player"
                label="Search hunters"
              />
            </div>
          )}
          <StatLegend />
        </div>
      )}

      <HunterGrid
        hunters={mineFirst(visibleHunters(hunters, showArchived, search), user?.email)}
        optionOverrides={optionOverrides}
        onUpdate={replace}
        emptyMessage={emptyHuntersMessage({ loadError: !!error, search, showArchived })}
        emptyHint={isKeeper && !error && hunters.length === 0 ? "Create your first hunter or run the seed script." : undefined}
      />

      {showCreate && <CreateHunterModal onClose={() => setShowCreate(false)} onCreate={add} />}
    </div>
  );
}
