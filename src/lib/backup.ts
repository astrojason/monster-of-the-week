import { collection, getDocs } from "firebase/firestore";
import { db } from "./firebase";

export interface Backup {
  exportedAt: string;
  hunters: unknown[];
  mysteries: unknown[];
  playbookOptionOverrides: unknown[];
  grants: unknown[];
}

const rows = async (...path: string[]) => {
  const snap = await getDocs(collection(db, path[0], ...path.slice(1)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

/** Everything in the campaign (not the dice log) as plain data, sessions nested under their mystery. */
export async function buildBackup(now: Date = new Date()): Promise<Backup> {
  const [hunters, mysteries, playbookOptionOverrides, grants] = await Promise.all([
    rows("hunters"),
    rows("mysteries"),
    rows("playbookOptionOverrides"),
    rows("grants"),
  ]);
  const withSessions = await Promise.all(
    mysteries.map(async (m) => ({ ...m, sessions: await rows("mysteries", m.id, "sessions") }))
  );
  return { exportedAt: now.toISOString(), hunters, mysteries: withSessions, playbookOptionOverrides, grants };
}
