# VertiGO UX study prototype

Browser-based usability prototype for VertiGO’s two-stage questionnaire. Participants can use it in German or English. The same fictional questions appear in a one-question layout and a two-question layout. The app fills the viewport on mobile and uses a centered, phone-width frame on desktop.

## Run locally

Use Node.js 22 or later.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). **Start practice** runs the full UX flow in memory. **Run a local telemetry test** asks for opt-in and offers a JSON download at completion. Leaving the session clears the in-memory data. The local test uses synthetic scenarios and has no study server connection.

The current UI uses a provisional control layout while the study team gathers the app screenshots. Assignment is independently randomized in the local preview. Balanced allocation across participants, server ingestion and researcher exports are planned for the hosted study.

```sh
npm test
npm run typecheck
npm run build
```

## Study references

- [Implementation plan](docs/superpowers/plans/2026-12-17-vertigo-prototype.md)
- [VertiGO_UX_Study_Roadmap_Updated(2).pdf](https://chatgpt.com/library?file_id=libfile_7f7afc3f1ec48191a43a20f2d57219d6&account_id=personal)

## Figma Make prototype

The standalone Vite prototype is in [`make-prototype/`](make-prototype/). The bilingual Next.js app remains at the repository root. The Figma Make preview runs the Vite prototype.

```sh
cd make-prototype
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL printed by Vite (by default, `http://localhost:8443`). Use Node.js 22.12 or newer in the 22.x series and pnpm 10. To work on the prototype in Codex, start Codex from `make-prototype/`.
