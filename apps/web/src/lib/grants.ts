import type { Grant } from "./types";

/** Why a grant can't be removed, or null when it can. Stops a Keeper locking everyone out of the app. */
export function cannotRemoveReason(grant: Grant, grants: Grant[], selfEmail: string): string | null {
  if (grant.email.toLowerCase() === selfEmail.toLowerCase()) return "You can't remove your own access.";
  if (grant.role === "keeper" && grants.filter((g) => g.role === "keeper").length <= 1) {
    return "The only Keeper can't be removed.";
  }
  return null;
}
