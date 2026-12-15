import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";

/**
 * Keeper-only notes live in `<parent>/private/keeper`, not on the parent document, because Firestore
 * reads whole documents: a field on a hunter, mystery or session would be readable by every player.
 * `parent` is the parent document's path, e.g. ["hunters", id] or ["mysteries", mid, "sessions", sid].
 */
const ref = (parent: string[]) => doc(db, parent[0], ...parent.slice(1), "private", "keeper");

export async function loadKeeperNotes(parent: string[]): Promise<string> {
  const snap = await getDoc(ref(parent));
  return snap.exists() ? ((snap.data().text as string) ?? "") : "";
}

export async function saveKeeperNotes(parent: string[], text: string): Promise<void> {
  await setDoc(ref(parent), { text });
}
