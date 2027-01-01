# Local-first persistence

## Cloud build (Node 24)

Unbuilt checkout works as a guest. Run `npm ci`, copy `.env.example` to `.env` with the development URL and **publishable** key only, then `npm run build`. Deploy only `dist/` via HTTPS, serving index.html at `/app` and scripts alongside it. Enable email/password and Confirm Email in Supabase, configure Site URL and allow the exact `/app` callback for confirmation and recovery. Configure SMTP for delivery. The bundled SDK handles email callbacks, refresh, session persistence and local-scope sign-out. A first successful session creates a default username; rename from Account & data (3–32 lowercase letters, digits or underscores). `platformAccount` selects the offline namespace; `passwordRecovery` is a one-shot UI flag. Signing out switches to guest and retains private local copies for offline recovery. Use a trusted device: same-origin JS and anyone with browser storage access can read these copies. Never publish `.env`, admin tokens or database URLs.

## Database boundary

Review `supabase/migrations/202701010001_platform.sql` against a fresh development project. `profiles` contains only a unique lowercase handle and auth UUID; it is owner-readable until public discovery is approved. Email and password stay in Auth. Other tables have authenticated owner SELECT only. Composite primary keys index per-owner lookups and prevent duplicate immutable rows. `read_platform` runs under RLS. `write_platform` uses a locked per-owner revision, explicit auth.uid() check, qualified names and fixed empty search path. Restrict execution to authenticated users. Never use client records for rankings. Deleting an Auth user cascades through all tables; device backups are independent. `npm ci` then `node --test` runs PostgreSQL via PGlite with stand-in auth roles; repeat in staging with real JWTs before rollout.

Eight application keys (the seven-key count was a typo). `index.html` owns `sudokuLanguage` and `sudokuTheme` (plain strings), `sudokuStats` (aggregate JSON), `sudokuGameRecords` (JSON list) and `sudokuUnfinishedGame` (private JSON including solution and undo boards). `learning.js` owns `sudokuLearningProgress`, `sudokuTrainingProgress` and `sudoHistory` (schema-versioned JSON, validated by their repositories). Engines never access storage.

`SudokuStorage.create(driver, account)` accepts a synchronous string store with getItem/setItem/removeItem. Guests retain original names; accounts use `sudoku:<uuid>:`. `pending:<key>` timestamps track dirty values including deletes. A driver failure sets `status.error`; subsequent changes may be memory-only. Export before leaving. Run `node --test`.

## Portability

Account & data exports `{version:1,privateGame,data}` with parsed values, excluding auth and metadata. Protect the file like a password: optional private game includes the solution. Import validates before confirmation; merge prefers current settings and active board. Replace resets absent fields except an excluded private game. The previous snapshot is held at scoped `rollback` (recover via `SudokuBackup.restore(SudokuStorage.local,SudokuStorage.local.getItem('rollback'),'replace', msg=>confirm(msg))` then reload). Multi-key localStorage writes support best-effort rollback, not crash atomicity. Import limit: 10 MB. PNG export is unchanged.
