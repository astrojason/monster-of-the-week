"use client";

import { useState } from "react";

/** Busy flag for auth actions. Their errors are published by the auth context, which shows them. */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = async (action: () => unknown) => {
    setBusy(true);
    try {
      await action();
    } catch {
      // signIn/logout already put the full message in the auth context's `error`, then rethrow.
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}
