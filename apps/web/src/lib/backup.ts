import { collection, collectionGroup, getDocs } from "firebase/firestore";
import { db } from "./firebase";

export interface Backup {
  exportedAt: string;
  hunters: unknown[];
  mysteries: unknown[];
  playbookOptionOverrides: unknown[];
  grants: unknown[];
  /** Keeper-only notes, keyed by the path of the hunter, mystery or session they belong to. */
  keeperNotes: { parent: string; text: string }[];
}

const rows = async (...path: string[]) => {
  const snap = await getDocs(collection(db, path[0], ...path.slice(1)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

/** Everything in the campaign (not the dice log) as plain data, sessions nested under their mystery. */
export async function buildBackup(now: Date = new Date()): Promise<Backup> {
  const [hunters, mysteries, playbookOptionOverrides, grants, notesSnap] = await Promise.all([
    rows("hunters"),
    rows("mysteries"),
    rows("playbookOptionOverrides"),
    rows("grants"),
    getDocs(collectionGroup(db, "private")),
  ]);
  const withSessions = await Promise.all(
    mysteries.map(async (m) => ({ ...m, sessions: await rows("mysteries", m.id, "sessions") }))
  );
  return { exportedAt: now.toISOString(), hunters, mysteries: withSessions, playbookOptionOverrides,
    grants,
    keeperNotes: notesSnap.docs.map((d) => ({
      // ".../private/keeper" belongs to the document two segments up.
      parent: d.ref.path.split("/").slice(0, -2).join("/"),
      text: (d.data().text as string) ?? "",
    })),
  };
}
