import { collection, deleteDoc, doc, getDocs, writeBatch } from "firebase/firestore";
import { db } from "./firebase";

const BATCH_LIMIT = 500;

export async function deleteSession(mysteryId: string, sessionId: string): Promise<void> {
  await deleteDoc(doc(db, "mysteries", mysteryId, "sessions", sessionId));
}

/** Deletes a mystery with all its sessions (Firestore doesn't delete subcollections itself). Sessions go first, so a failure leaves a mystery that can be retried rather than orphaned sessions. */
export async function deleteMystery(mysteryId: string): Promise<void> {
  const { docs } = await getDocs(collection(db, "mysteries", mysteryId, "sessions"));
  for (let i = 0; i < docs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    docs.slice(i, i + BATCH_LIMIT).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  await deleteDoc(doc(db, "mysteries", mysteryId));
}
