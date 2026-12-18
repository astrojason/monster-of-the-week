"use client";

import { ErrorToast } from "@/components/ErrorToast";
import { useEffect, useState } from "react";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import type { Hunter } from "@/lib/types";
import { loadPlaybookOptionOverrides, type PlaybookOptionOverrides } from "@/lib/playbookOptionsStore";
import { LoginForm } from "@/components/LoginForm";
import { CurrentMystery } from "@/components/CurrentMystery";
import { RollFeed } from "@/components/RollFeed";
import { HunterGrid, emptyHuntersMessage } from "@/components/HunterGrid";
import { HunterListHeader } from "@/components/HunterListHeader";
import { PageSpinner } from "@/components/PageSpinner";
import { SearchInput } from "@/components/SearchInput";
import { CreateHunterModal } from "@/components/CreateHunterModal";
import { filterHunters } from "@/lib/hunterSearch";

export default function HomePage() {
  const { role, status, user } = useAuth();
  const [hunters, setHunters] = useState<Hunter[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [optionOverrides, setOptionOverrides] = useState<PlaybookOptionOverrides>({});
  const [loadError, setLoadError] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (status !== "authorized") return;
    loadHunters();
  }, [status]);

  const loadHunters = async () => {
    try {
      const q = query(collection(db, "hunters"), orderBy("name"));
      const [snap, overrides] = await Promise.all([getDocs(q), loadPlaybookOptionOverrides()]);
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Hunter));
      setHunters(data);
      setOptionOverrides(overrides);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  if (status !== "authorized") return <LoginForm />;

  if (loading) return <PageSpinner />;

  const updateHunter = (updated: Hunter) => {
    setHunters((prev) => prev.map((h) => (h.id === updated.id ? updated : h)));
  };

  const archivedCount = hunters.filter((h) => h.archived).length;
  const visibleHunters = filterHunters(hunters.filter((h) => !!h.archived === showArchived), search);

  return (
    <div>
      <HunterListHeader
        showArchived={showArchived}
        archivedCount={archivedCount}
        isKeeper={role === "keeper"}
        onToggleArchived={() => setShowArchived(!showArchived)}
        onNew={() => setShowCreate(true)}
      />

      <CurrentMystery />

      {role === "keeper" ? <RollFeed /> : user?.email && <RollFeed mine={user.email.toLowerCase()} />}

      <ErrorToast error={loadError} />

      {hunters.length > 1 && (
        <div className="mb-4 max-w-sm">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search hunters by name, playbook or player"
            label="Search hunters"
          />
        </div>
      )}

      <HunterGrid
        hunters={visibleHunters}
        optionOverrides={optionOverrides}
        onUpdate={updateHunter}
        emptyMessage={emptyHuntersMessage({ loadError: !!loadError, search, showArchived })}
        emptyHint={
          role === "keeper" && !loadError && hunters.length === 0
            ? "Create your first hunter or run the seed script."
            : undefined
        }
      />

      {showCreate && (
        <CreateHunterModal
          onClose={() => setShowCreate(false)}
          onCreate={(h) => {
            setHunters((prev) => [...prev, h].sort((a, b) => a.name.localeCompare(b.name)));
          }}
        />
      )}
    </div>
  );
}
