## Bugs

## Features

## Enhancements

- Add Firestore emulator-based security rules tests (`@firebase/rules-unit-testing`) once basic emulator infra exists.
- Deploy the updated `rolls` rules (shape validation, and players may read their own rolls) in `firestore.rules` (`firebase deploy --only firestore:rules --project <project-id>`); the project ID isn't recorded in this repo.
- Keeper-only notes (`keeperNotes` on hunters, mysteries and sessions) are hidden in the UI only: Firestore rules let every granted player read those documents, so a player using the client SDK could read them. Move them to a keeper-only document (e.g. `hunters/{id}/private/notes`) with a matching rule; needs a data move the user must run.
