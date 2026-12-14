# Handoff to Claude Code — Emmaus (14 Dec 2026)

Paste into `claude` at the repo root. Read `CLAUDE.md` and `AGENTS.md` first;
their guardrails apply (never modify `raw/`, never invent citations, preserve
archaic Amharic forms, show a diff before committing). This file replaces the
September handoff, whose tasks are all done.

## State

- `main` is pushed and **live** on Vercel project
  `fana-catholic-bible` (https://fana-catholic-bible.vercel.app). Pushing
  does not deploy: run `vercel --prod` from `web/`.
- `2d25af8` (branch `close-ai-gaps`, merged): `/api/ai/proofread`, `/ocr`,
  `/chat` need the admin passphrase; the readings AI fallback only runs for
  dates from 3 days before today to 14 days after.
- The whole API is one Express app (`web/server/app.ts`) served on Vercel by
  the single function `web/api/router.ts`; `web/vercel.json` rewrites
  `/api/*` to it with the original path in `?__path=`.
- Writes need `ADMIN_TOKEN` (`web/server/auth.ts`, default-deny).
- The phone-width home reads Scripture from the database; the AI writes only a
  labelled reflection.

## Done 14 Dec (no action needed)

- **New Gemini key** (AI Studio, "fana-catholic-bible (server)") set as
  `GEMINI_API_KEY` in Vercel (all envs, sensitive) and `web/.env`; AI verified
  working in production. Old keys deleted; `VITE_GEMINI_API_KEY` removed from
  Vercel.

## Blocked on Yosef (do not work around)

1. **`ADMIN_TOKEN` is NOT set in Vercel** (checked 14 Dec). Editing and the
   editor's AI tools are therefore refused (503) in production — by design.
   Set it only when online editing is wanted.

## Tasks, in priority order

1. ~~Rate-limit the public AI routes~~ — **DONE 14 Dec.** Vercel Firewall
   project rule "Rate-limit AI routes" (Hobby, no code): `/api/ai/generate`,
   `/api/ai/chat-stream`, `/api/ai/daily-reflection` → 20 req / 60 s per IP,
   fixed window, then 429. `/api/ai/tts` is deliberately not limited (Edge
   TTS, no Gemini; a chapter read-aloud makes many calls). Verified live:
   requests 1–20 pass, 21+ get 429. New Gemini-backed routes must be added
   to the rule in the dashboard (Firewall → Rules). The Vercel MCP connector
   lacks firewall permission and CLI 49 has no firewall command — use the
   dashboard or upgrade the CLI.
2. ~~Mobile Library fake data~~ — **DONE 14 Dec** (`ff14ac3`). Verses saved by long-press in
   the reader, articles by the header bookmark; stored on the device.
   Original note: **Mobile Library tab shows fake data.** `mobile/app/(tabs)/library.tsx`
   renders a hardcoded `BOOKMARKS` array as if it were the user's. Either
   back it with AsyncStorage (and a bookmark action in the reader) or hide
   the tab. Must not ship to a store as-is.
3. ~~Tailwind from the CDN~~ — **DONE 14 Dec** (`4f742d4`). Tailwind v3 via
   PostCSS; theme moved unchanged to `web/tailwind.config.js`. The build only
   emits classes written out in full in the `content` files — never build
   class names at runtime (`bg-${x}`). No plugins, so `prose` classes have no
   effect (as on the CDN). The home Teaching-card overlap at ~1200 px (wrapped
   titles running under the "sources · READ →" line) is fixed: that line is
   now in normal flow, so the card grows with its title.
4. ~~iOS arbitrary loads~~ — **DONE 14 Dec** (`ff14ac3`). Confirm in task 7 that a dev
   build still reaches the Mac's http API. Original note: **iOS `NSAllowsArbitraryLoads: true`** in `mobile/app.json`. Remove it;
   `NSAllowsLocalNetworking` alone covers dev against the Mac. App Review
   questions arbitrary loads.
5. ~~PWA manifest~~ — **DONE 14 Dec** (`c1bf618`). Manifest linked; icons in
   `web/public/icons/` (192/512 any + maskable, 180 apple-touch) from the
   favicon cross; parchment background, oxblood theme. Broken `?view=`
   shortcuts removed. Chrome reports the live site installable.
6. ~~Prune dead server code~~ — **DONE 14 Dec.** Deleted
   `web/server/routes/{bookmarks,books,chapters,users}.ts` (unimported,
   unmounted; their paths are served by `server/middleware.ts`).
7. **Real-device pass on mobile** (EAS dev build): Bible reader, offline
   retry states, article Listen/Stop, background audio. None of this has
   run on a phone since the November changes.
8. ~~Housekeeping~~ — **DONE 14 Dec.** `AGENTS.md` committed; no stale
   `.git/*.lock` files found.

## Needs a person, not code

- ~~Native-speaker read of the Amharic UI strings~~ — **DONE 14 Dec.** Yosef
  approved all six (offline message, "Try again · እንደገና ሞክር", passphrase
  prompt and error, "ተቀምጧል", "ገና ምንም አላስቀመጡም።"); keep the wording.
- ግጻዌ (Geʽez lectionary) is paused at Day 8 pending a fluent reader.
- The priest's review packet (8,387 items) — build the decision applier
  (docs/admin/improvement-tasks.md, Task 5) only once marked files return.

## Constraints — each one has already cost a broken deploy or a bug

1. Vercel compiles to ESM: **every relative import under `web/server` and
   `web/api` must end in `.js`.** `tsc` will not catch a missing one.
2. **Do not add files under `web/api/`.** Hobby allows 12 functions and each
   file is one. New endpoints go into the Express app.
3. `guardWrites` is default-deny. A new route that writes is protected
   automatically; a new **read-only POST** must be added to `PUBLIC_POST` in
   `server/auth.ts` or it will 401.
4. Gemini model names get retired (it happened twice in November). Check the
   model exists before relying on it.
5. The reflection must never quote Scripture or speech; the server and client
   both reject answers with quotation marks. Keep both checks.
6. Do not rename the `mekra_*` localStorage keys — that would wipe users'
   saved bookmarks, chats and profiles.
7. No API key in client code or in `vite.config.ts` `define` — that is how
   the last key leaked.
