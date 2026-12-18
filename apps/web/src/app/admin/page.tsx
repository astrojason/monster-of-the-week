"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { Loader2, Users } from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import type { AccessRequest, Grant, Hunter } from "@/lib/types";
import { AccessRequests } from "@/components/AccessRequests";
import { BackupSection } from "@/components/admin/BackupSection";
import { ErrorToast } from "@/components/ErrorToast";
import { GrantsList } from "@/components/admin/GrantsList";
import { LoginForm } from "@/components/LoginForm";
import { PlaybookOptionsAdmin } from "@/components/admin/PlaybookOptionsAdmin";

function assignHunter(hunters: Hunter[], hunterId: string, email: string, assigned: boolean) {
  return hunters.map((h) => {
    if (h.id !== hunterId) return h;
    const others = (h.playerEmails || []).filter((e) => e !== email);
    return { ...h, playerEmails: assigned ? [...others, email] : others };
  });
}

export default function AdminPage() {
  const { status, role, user } = useAuth();
  const [grants, setGrants] = useState<Grant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [hunters, setHunters] = useState<Hunter[]>([]);

  useEffect(() => {
    if (status !== "authorized" || role !== "keeper") return;
    loadGrants();
  }, [status, role]);

  const loadGrants = async () => {
    setError("");
    try {
      const [grantSnap, requestSnap, hunterSnap] = await Promise.all([
        getDocs(query(collection(db, "grants"), orderBy("email"))),
        getDocs(query(collection(db, "accessRequests"), orderBy("requestedAt"))),
        getDocs(query(collection(db, "hunters"), orderBy("name"))),
      ]);
      setGrants(grantSnap.docs.map((d) => d.data() as Grant));
      setRequests(requestSnap.docs.map((d) => d.data() as AccessRequest));
      setHunters(hunterSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Hunter));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  if (status !== "authorized") return <LoginForm />;

  if (role !== "keeper") {
    return (
      <div className="text-center py-20 text-muted">
        <p>Only the Keeper can manage access.</p>
      </div>
    );
  }

  const email = user?.email ?? "";

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-2 mb-6">
        <Users className="w-5 h-5 text-accent" />
        <h1 className="text-2xl font-bold">Access</h1>
      </div>

      <div className="bg-surface border border-border rounded-lg p-4 mb-6">
        <h2 className="text-sm font-medium mb-3">Waiting for access</h2>
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-accent" />
        ) : error && requests.length === 0 ? (
          <p className="text-sm text-muted">Could not load requests.</p>
        ) : (
          <AccessRequests
            requests={requests.filter((r) => !grants.some((g) => g.email === r.email))}
            addedBy={email}
            onApproved={(grant) => {
              setGrants((prev) => [...prev, grant].sort((a, b) => a.email.localeCompare(b.email)));
              setRequests((prev) => prev.filter((r) => r.email !== grant.email));
            }}
            onDismissed={(dismissed) => setRequests((prev) => prev.filter((r) => r.email !== dismissed))}
          />
        )}
      </div>

      <ErrorToast error={error} />

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-accent" />
        </div>
      ) : grants.length === 0 ? (
        <p className="text-center text-muted py-12">{error ? "Could not load access." : "No grants yet."}</p>
      ) : (
        <GrantsList
          grants={grants}
          currentEmail={email}
          hunters={hunters}
          onGrantChange={(grantEmail, update) =>
            setGrants((prev) => prev.map((g) => (g.email === grantEmail ? { ...g, ...update } : g)))
          }
          onGrantRemoved={(grantEmail) => setGrants((prev) => prev.filter((g) => g.email !== grantEmail))}
          onAssignmentChange={(hunterId, grantEmail, assigned) =>
            setHunters((prev) => assignHunter(prev, hunterId, grantEmail, assigned))
          }
        />
      )}

      <BackupSection />
      <PlaybookOptionsAdmin />
    </div>
  );
}
