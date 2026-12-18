# CLAUDE.md (apps/web)

Guidance for the Monster of the Week campaign tracker web app. Repo-wide rules are in the root `CLAUDE.md`; run these commands from `apps/web`.

## Stack

Next.js (App Router) + React + TypeScript + Tailwind CSS + Firebase (Firestore + Auth). Deployed to Vercel on push to `main` (the Vercel project's Root Directory is `apps/web`).

## Commands

```bash
npm run dev    # start dev server
npm run build  # production build
npm run lint   # ESLint
npm test       # Vitest
npm run seed   # seed Firestore with initial data
```

Work is not complete until `npm test` passes and `npm run build` exits without errors.

## Versioning

The version lives in `package.json` and is displayed in the UI footer as a clickable link to `/changelog`. The changelog page renders the git log for this app (`git log --pretty=format:"%h %s" -n 50 -- apps/web`), implemented as a Next.js API route.
