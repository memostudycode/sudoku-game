# Local-first persistence

Eight application keys (the seven-key count was a typo). `index.html` owns `sudokuLanguage` and `sudokuTheme` (plain strings), `sudokuStats` (aggregate JSON), `sudokuGameRecords` (JSON list) and `sudokuUnfinishedGame` (private JSON including solution and undo boards). `learning.js` owns `sudokuLearningProgress`, `sudokuTrainingProgress` and `sudoHistory` (schema-versioned JSON, validated by their repositories). Engines never access storage.

`SudokuStorage.create(driver, account)` accepts a synchronous string store with getItem/setItem/removeItem. Guests retain original names; accounts use `sudoku:<uuid>:`. `pending:<key>` timestamps track dirty values including deletes. A driver failure sets `status.error`; subsequent changes may be memory-only. Export before leaving. Run `node --test`.
