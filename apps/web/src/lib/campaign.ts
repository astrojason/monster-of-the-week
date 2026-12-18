import { collection, deleteDoc, doc, getDocs, writeBatch, type DocumentReference } from "firebase/firestore";
import { db } from "./firebase";

const BATCH_LIMIT = 500;

const privateNotes = (...parent: string[]) => doc(db, parent[0], ...parent.slice(1), "private", "keeper");

async function deleteAll(refs: DocumentReference[]) {
  for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    refs.slice(i, i + BATCH_LIMIT).forEach((r) => batch.delete(r));
    await batch.commit();
  }
}

/** Deletes a session and its keeper notes, which live in a subcollection Firestore wouldn't delete itself. */
export async function deleteSession(mysteryId: string, sessionId: string): Promise<void> {
  await deleteAll([
    privateNotes("mysteries", mysteryId, "sessions", sessionId),
    doc(db, "mysteries", mysteryId, "sessions", sessionId),
  ]);
}

/**
 * Deletes a mystery with all its sessions and keeper notes (Firestore doesn't delete subcollections itself).
 * The mystery goes last, so a failure leaves something that can be retried rather than orphaned sessions.
 */
export async function deleteMystery(mysteryId: string): Promise<void> {
  const { docs } = await getDocs(collection(db, "mysteries", mysteryId, "sessions"));
  await deleteAll(docs.flatMap((d) => [privateNotes("mysteries", mysteryId, "sessions", d.id), d.ref]));
  await deleteAll([privateNotes("mysteries", mysteryId)]);
  await deleteDoc(doc(db, "mysteries", mysteryId));
}
