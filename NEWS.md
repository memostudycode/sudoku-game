# Sudoku Game | Update Record

## Latest: Phase 6 Multiple Puzzle Engines Complete
- Added a shared puzzle-engine registry with separate Sudoku and Nonogram catalogs and answer validators.
- Added three authored 5×5 Nonogram puzzles; initialization verifies that each clue set has exactly one solution.
- Added a Nonogram learning introduction, interactive fill/empty board, clue display, validated feedback, and progressive engine-backed hints.
- Integrated Nonogram problems into the Learning Mode training library and private learning history.
- Kept both puzzle engines client-side with no model downloads, backend, or network services.

## Phase 5: Rule-Based Tutor (In Progress)
- Added an optional local tutor with technique explanations, progressive hints, answer diagnosis, progress review, and recommendations for another exercise.
- Tutor hints are grounded in the verified Sudoku deduction engine and reveal progressively from a technique pattern to a specific move.
- Tutor context includes the current puzzle, candidates, selection, technique, lesson, and prior attempts, while excluding solution data.
- No AI provider, API key, account, or network request is required. Optional external AI integration remains future work.

## Phase 4: Personal Development Complete
- Added an event-driven achievement engine for lessons, correct deductions, challenges, solved puzzles, technique mastery, and learning milestones.
- Added first-time, exploration, performance, mastery, and milestone badges, plus a hidden challenge achievement that stays undisclosed until earned.
- Added private local `sudo-history` with meaningful learning events, recent activity, and a 12-week contribution calendar.
- Kept history and achievements entirely in browser storage; no accounts, public profiles, or synchronization.
- Expanded the dependency-free test suite to cover achievement unlocks, hidden badges, milestones, history validation, and local persistence.

## Phase 3: Training Engine (In Progress)
- Added a reusable Sudoku training catalog with six uniquely identified problems, difficulty, objectives, expected techniques, puzzle data, and verified deduction rules.
- Added a date-stable daily challenge that rotates through the local problem library.
- Added local challenge scoring based on correctness, difficulty, mistakes, and elapsed time.
- Added browser-local challenge records and a personal-best ranking. No accounts, backend, or network calls are required.
- Expanded the dependency-free test suite to cover the training catalog, daily selection, scoring, ranking, and local storage.

This is the first Phase 3 milestone. Weekly and special challenges, larger training sets, and community contests remain future work.

## Phase 2: Learning Mode Complete
- Added the Learning Hub and the seven-lesson Sudoku Fundamentals path across three chapters.
- Added guided exercises for candidate analysis, Naked Singles, Hidden Singles, Naked Pairs, Pointing Pairs, and Box-Line Reduction.
- Added technique-aware feedback that distinguishes a legal Sudoku move from a logically justified deduction.
- Added locally saved lesson and exercise progress, next-lesson recommendations, and recent completions.
- Added a structured tutor-context interface without an AI provider, backend, or network dependency.
- Kept learning progress private and browser-local; clearing browser storage removes it.
- Added six dependency-free tests for learning content, deduction feedback, storage, and tutor context. Run with `node --test learning.test.js`.

The existing Sudoku game remains the foundation. Learning Mode is a new part of the same application, not a replacement game mode.

## Roadmap
- **Phase 3 - Training and local competition:** Continue with weekly and special challenges, more Sudoku problems, and later community contests. Global leaderboards and multiplayer require backend infrastructure.
- **Phase 4 - Personal development (complete):** Event-driven achievements and private local `sudo-history` are available. Portable export/import remains a possible future enhancement.
- **Phase 5 - AI tutoring (in progress):** The rule-based tutor is the working foundation. Explore optional structured AI integration later while keeping core learning functional without a paid provider.
- **Phase 6 - Expansion (complete):** The shared registry now supports Sudoku and Nonogram. Further puzzle categories can be added as independent engines.
