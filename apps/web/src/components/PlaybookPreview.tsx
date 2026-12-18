"use client";

import { useState } from "react";
import type { PlaybookOptionValues } from "@/lib/playbookOptions";
import { parseSections } from "@/lib/parseSections";
import { errorMessage } from "@/lib/errors";
import { PlaybookOptionsFields } from "./PlaybookOptionsFields";
import { ErrorToast } from "./ErrorToast";

/** The options as a player sees them. Choices made here are never saved. */
export function PlaybookPreview({ json }: { json: string }) {
  const [values, setValues] = useState<PlaybookOptionValues>({});
  if (!json) return null;

  let sections;
  try {
    sections = parseSections(json);
  } catch (err) {
    return (
      <>
        <p className="text-sm text-muted">These sections can&apos;t be shown. Fix them in Edit JSON.</p>
        <ErrorToast error={errorMessage(err)} />
      </>
    );
  }

  if (sections.length === 0) return <p className="text-sm text-muted">This playbook has no extra options.</p>;
  return <PlaybookOptionsFields sections={sections} values={values} onChange={setValues} />;
}
