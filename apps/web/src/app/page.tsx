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
import { HunterCard } from "@/components/HunterCard";
import { CreateHunterModal } from "@/components/CreateHunterModal";
import { filterHunters } from "@/lib/hunterSearch";
import { Plus, Loader2, Search } from "lucide-react";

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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-accent" />
      </div>
    );
  }

  const updateHunter = (updated: Hunter) => {
    setHunters((prev) => prev.map((h) => (h.id === updated.id ? updated : h)));
  };

  const archivedCount = hunters.filter((h) => h.archived).length;
  const visibleHunters = filterHunters(hunters.filter((h) => !!h.archived === showArchived), search);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold">{showArchived ? "Archived Hunters" : "Hunters"}</h1>
          {(archivedCount > 0 || showArchived) && (
            <button onClick={() => setShowArchived(!showArchived)} className="text-xs text-accent hover:text-accent-hover">
              {showArchived ? "Back to active" : `Show archived (${archivedCount})`}
            </button>
          )}
        </div>
        {role === "keeper" && (
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 bg-accent hover:bg-accent-hover text-white text-sm px-4 py-2 rounded-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Hunter
          </button>
        )}
      </div>

      <CurrentMystery />

      {role === "keeper" ? <RollFeed /> : user?.email && <RollFeed mine={user.email.toLowerCase()} />}

      {loadError && (
        <ErrorToast error={loadError} />
      )}

      {hunters.length > 1 && (
        <div className="relative mb-4 max-w-sm">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search hunters by name, playbook or player"
            aria-label="Search hunters"
            className="w-full bg-background border border-border rounded pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-accent"
          />
        </div>
      )}

      {visibleHunters.length === 0 ? (
        <div className="text-center py-20 text-muted">
          <p>{loadError ? "Could not load hunters." : search.trim() ? `No hunters match "${search.trim()}".` : showArchived ? "No archived hunters." : "No active hunters."}</p>
          {role === "keeper" && !loadError && hunters.length === 0 && (
            <p className="text-sm mt-1">Create your first hunter or run the seed script.</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {visibleHunters.map((hunter) => (
            <HunterCard key={hunter.id} hunter={hunter} optionOverrides={optionOverrides} onUpdate={updateHunter} />
          ))}
        </div>
      )}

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
