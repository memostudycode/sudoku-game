# Local-first persistence

## Database boundary

Review `supabase/migrations/202701010001_platform.sql` against a fresh development project. `profiles` contains only a unique lowercase handle and auth UUID; it is owner-readable until public discovery is approved. Email and password stay in Auth. Other tables have authenticated owner SELECT only. Composite primary keys index per-owner lookups and prevent duplicate immutable rows. `read_platform` runs under RLS. `write_platform` uses a locked per-owner revision, explicit auth.uid() check, qualified names and fixed empty search path. Restrict execution to authenticated users. Never use client records for rankings. Deleting an Auth user cascades through all tables; device backups are independent. `npm ci` then `node --test` runs PostgreSQL via PGlite with stand-in auth roles; repeat in staging with real JWTs before rollout.

Eight application keys (the seven-key count was a typo). `index.html` owns `sudokuLanguage` and `sudokuTheme` (plain strings), `sudokuStats` (aggregate JSON), `sudokuGameRecords` (JSON list) and `sudokuUnfinishedGame` (private JSON including solution and undo boards). `learning.js` owns `sudokuLearningProgress`, `sudokuTrainingProgress` and `sudoHistory` (schema-versioned JSON, validated by their repositories). Engines never access storage.

`SudokuStorage.create(driver, account)` accepts a synchronous string store with getItem/setItem/removeItem. Guests retain original names; accounts use `sudoku:<uuid>:`. `pending:<key>` timestamps track dirty values including deletes. A driver failure sets `status.error`; subsequent changes may be memory-only. Export before leaving. Run `node --test`.

## Portability

Account & data exports `{version:1,privateGame,data}` with parsed values, excluding auth and metadata. Protect the file like a password: optional private game includes the solution. Import validates before confirmation; merge prefers current settings and active board. Replace resets absent fields except an excluded private game. The previous snapshot is held at scoped `rollback` (recover via `SudokuBackup.restore(SudokuStorage.local,SudokuStorage.local.getItem('rollback'),'replace', msg=>confirm(msg))` then reload). Multi-key localStorage writes support best-effort rollback, not crash atomicity. Import limit: 10 MB. PNG export is unchanged.
