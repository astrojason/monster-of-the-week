"use client";

import { useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";

/** Asks before throwing away unsaved edits; closes straight away when nothing changed. */
export function useDiscardGuard(dirty: boolean, discard: () => void, what: string) {
  const [asking, setAsking] = useState(false);
  return {
    requestDiscard: () => (dirty ? setAsking(true) : discard()),
    discardDialog: asking ? (
      <ConfirmDialog
        title="Discard changes"
        message={`Your unsaved changes to ${what} will be lost.`}
        confirmLabel="Discard"
        onClose={() => setAsking(false)}
        onConfirm={async () => discard()}
      />
    ) : null,
  };
}
