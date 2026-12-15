## Project

Firebase project ID: `monster-of-the-week-bdb4f` (from `NEXT_PUBLIC_FIREBASE_PROJECT_ID` in `.env.local`). Always give the user real commands with it, never a `<project-id>` placeholder:

- Deploy Firestore rules: `firebase deploy --only firestore:rules --project monster-of-the-week-bdb4f`

## Bugs

## Features

## Enhancements

- Add Firestore emulator-based security rules tests (`@firebase/rules-unit-testing`) once basic emulator infra exists.
- Move existing keeper notes into the new `private/keeper` documents and delete the old `keeperNotes` field from hunters, mysteries and sessions. Until this is done, players can still read the old field through the Firestore client, and the Keeper sees empty notes in the app. Run once from an empty folder outside the repo, then remove this item. It is safe to re-run: each note is written before its old field is deleted.

  ```bash
  mkdir ~/motw-move && cd ~/motw-move && npm init -y && npm i firebase-admin
  gcloud auth application-default login
  cat > move.js <<'EOF'
  const { initializeApp, applicationDefault } = require("firebase-admin/app");
  const { getFirestore, FieldValue } = require("firebase-admin/firestore");
  initializeApp({ credential: applicationDefault(), projectId: "monster-of-the-week-bdb4f" });
  const db = getFirestore();
  async function move(ref) {
    const text = (await ref.get()).data().keeperNotes;
    if (text === undefined) return 0;
    if (text) await ref.collection("private").doc("keeper").set({ text });
    await ref.update({ keeperNotes: FieldValue.delete() });
    return 1;
  }
  (async () => {
    let n = 0;
    for (const h of (await db.collection("hunters").get()).docs) n += await move(h.ref);
    for (const m of (await db.collection("mysteries").get()).docs) {
      n += await move(m.ref);
      for (const s of (await m.ref.collection("sessions").get()).docs) n += await move(s.ref);
    }
    console.log("documents moved:", n);
  })().catch((e) => { console.error(e); process.exit(1); });
  EOF
  node move.js
  ```
