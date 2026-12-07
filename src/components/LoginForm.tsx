"use client";

import { useBusy } from "@/lib/useBusy";
import { ErrorToast } from "@/components/ErrorToast";
import { useAuth } from "@/lib/auth";
import { Skull, LogIn, LogOut, Loader2 } from "lucide-react";

export function LoginForm() {
  const { status, user, error, signIn, logout } = useAuth();
  const { busy, run } = useBusy();

  if (status === "loading") {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-accent" />
      </div>
    );
  }

  if (status === "unauthorized") {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="w-full max-w-sm text-center">
          <Skull className="w-16 h-16 mx-auto mb-4 text-accent" />
          <h1 className="text-xl font-bold mb-2">Access Pending</h1>
          <p className="text-muted text-sm mb-1">
            Signed in as {user?.email}
          </p>
          <p className="text-muted text-sm mb-6">
            {error
              ? "Your account doesn't have access, and something went wrong (details below)."
              : "Your account doesn't have access yet. The Keeper can see that you're waiting; reload once approved."}
          </p>
          <button
            onClick={() => run(logout)}
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 border border-border hover:bg-surface-hover rounded-md py-2 text-sm font-medium transition-colors"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
            {busy ? "Signing out…" : "Sign out"}
          </button>
          <ErrorToast error={error} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center">
      <div className="w-full max-w-sm text-center">
        <Skull className="w-16 h-16 mx-auto mb-4 text-accent" />
        <h1 className="text-3xl font-bold mb-2">Monster of the Week</h1>
        <p className="text-muted text-sm mb-8">Campaign Tracker</p>
        <button
          onClick={() => run(signIn)}
          disabled={busy}
          className="w-full flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-white rounded-md py-2.5 text-sm font-medium transition-colors"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
          {busy ? "Signing in…" : "Sign in with Google"}
        </button>
        <ErrorToast error={error} />
      </div>
    </div>
  );
}
