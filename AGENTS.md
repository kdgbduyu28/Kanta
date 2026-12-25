# Kanta — notes for agents

Android music hub (Expo SDK 57 + local Kotlin module). Read first:
- Spec: `docs/superpowers/specs/2026-11-20-kanta-design.md`
- Plan: `docs/superpowers/plans/2026-11-20-kanta.md`
- Visual reference: `docs/design/MixPlay-reference.pdf`

Rules that matter day to day:
- Kanta controls installed apps (media sessions + song links). Never: Spotify Web API in the core,
  embed players, unofficial YouTube APIs, user-agent spoofing, extracting audio.
- Source ids: `spotify | ytmusic | applemusic | local`.
- Every user-facing string goes through `t()`; add Filipino to `src/i18n/fil.ts`.
- `kanta.db` is shared: JS owns the schema (`src/db/schema.ts`); Kotlin (`KantaDb.kt`) writes only
  `plays`, `queue`, `queue_state`. Change those tables on both sides together.
- Title/artist matching rules exist twice: `src/lib/normalize.ts` and `QueueRules.kt`. Keep in step.
- Inside `db.tx(async (d) => …)` use only `d`. The outer `db` waits for the transaction, so using it there hangs.
- `src/db/expoDb.web.ts` keeps expo-sqlite out of the web preview. Web shows sample data only.
- `QueueEngine`, `SessionWatcher` and the players belong to the main thread; JS reads their `published` copy.
- State for screen readers goes in `aria-*` props (`src/lib/a11y.ts`); the web ignores `accessibilityState`.
  No Pressable inside a Pressable. Small purple text uses `primaryText`, white-on-purple `primaryFill`.
- The user prefers no builds/tests mid-development; verify when asked. Installing on their phone is their step.
- Phase 0 (`../kanta-spike`) results should tune `Starter.kt`, `endWindowMs` and `linkFromMediaId`.
