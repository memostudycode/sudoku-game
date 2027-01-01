# Sudoku‑Web
> Pure‑frontend infinite‑generation Sudoku puzzle web app. Zero backend, static files, deployable on GitHub Pages.

[📰 Latest Project Updates](./NEWS.md)

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)](#)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)](#)
[![JavaScript‑ES6+](https://img.shields.io/badge/JavaScript‑ES6%2B-F7DF1E?logo=javascript&logoColor=black)](#)

## 📖 About
A fully‑featured browser‑based Sudoku game built with vanilla HTML / CSS / JavaScript.
Designed for open‑source release and supports GitHub Pages static deployment.

Instead of static pre‑stored puzzle banks, this project implements a native Sudoku generation algorithm:
generate a valid full solution board, then perform hole‑digging with uniqueness verification to guarantee every puzzle has **exactly one valid solution**. Unlimited fresh puzzles are computed locally inside browser with no network requests.

Two gameplay modes:
- **Practice Mode**: casual play without timer pressure.
- **Time Mode**: speed‑challenge mode. Timer **does not auto‑start**, manually control via Start / Pause buttons.

Game progress, fastest record, total plays and unfinished game state persist via browser `localStorage`. Re‑opening the page triggers a modal to either continue previous game or restart.

### Core Features
- 6 difficulty levels: `Easy` / `Medium` / `Hard` / `Expert` / `Master` / `Extreme`
- Infinite unique‑solution puzzles (client‑side algorithm, no API calls)
- Dual game modes: Practice & Time Mode with manual Start / Pause timer
- Auto‑save unfinished game; resume / restart popup on launch
- Pencil note mode for candidate digits
- Undo stack (max 50 steps)
- Limited hint system
- In‑board conflict check & final submit validation
- Mistake counter (max 5 mistakes)
- Local statistics: fastest time, total play count, solved records
- Separate game and records panels; the page opens in an unstarted state, without generating a puzzle
- Completion history, duration, mode, and score saved persistently in browser `localStorage` without an automatic record limit
- Theme-matched PNG export of the records panel (no PDF or server-side features)
- Sudoku and Learning Mode controls available in English, Simplified Chinese, Japanese, and Korean; the first lesson collection is currently in English
- Persistent light and dark themes
- Learning Mode with a structured Sudoku Fundamentals path and seven lessons
- Nonogram Fundamentals and a separate clue-based Nonogram puzzle engine in the shared training library
- Guided practice for candidates, singles, Naked Pairs, Pointing Pairs, and Box-Line Reduction
- Technique-aware feedback that distinguishes a legal move from a logically proven move
- Local learning progress, exercise attempts, recommendations, and recent completions
- A local rule-based Sudoku tutor with explanations, progressive hints, diagnosis, and review; no AI provider or network call is required
- Responsive, high-contrast Sudoku grid with clearer 3×3 box separators
- Accessible quick guide available from the `?` help button
- Keyboard navigation and number entry on the Sudoku grid
- Row / column / 3×3 box cell highlight
- Fully responsive layout (desktop & mobile)
- Zero runtime dependencies; static files are ready for GitHub Pages

## Roadmap Status: Phases 1–6 Complete
The current roadmap has been delivered: the Sudoku foundation, Learning Mode and lessons, local training and daily challenges, achievements and private learning history, a rule-based tutor, and a second puzzle engine for Nonograms. The roadmap is complete without accounts, paid AI, or backend services. Cloud sync, global competition, optional AI-provider integration, and additional puzzle engines remain possible future expansions.

## Learning Mode (Phase 2)
Phase 2 is complete. Learning Mode builds on the existing Sudoku game with a structured learning path, guided practice, and locally saved progress.

- **Sudoku Fundamentals** has seven lessons across three chapters, from Sudoku rules and candidate notation through foundational solving techniques.
- Lessons introduce the concept and reasoning, show examples, and connect to guided practice where available.
- Exercises cover candidate analysis, Naked Singles, Hidden Singles, Naked Pairs, Pointing Pairs, and Box-Line Reduction.
- Feedback checks whether a move follows from the current logical deduction, not only whether it can fit in a completed Sudoku solution.
- The Learning Hub shows path progress, recently completed activities, and a recommended next lesson.
- Completed lessons and exercise attempts are stored in this browser under `sudokuLearningProgress`. There are no accounts or sync; clearing browser storage removes this local progress.
- The local rule-based tutor uses verified puzzle logic for explanations, hints, diagnosis, and review without AI or network requests.

## Training & Challenges (Phase 3 complete)
Phase 3 delivers a reusable local Sudoku training library and a date-stable daily challenge.

- The library currently contains six Sudoku problems with unique IDs, difficulty, learning objectives, expected techniques, puzzle data, and deduction-based validation.
- The daily challenge selects a library problem deterministically for the local calendar date, so it remains the same throughout that day.
- Correct deductions earn a local score based on difficulty, mistakes, and elapsed time: 100/150/200 base points for beginner/intermediate/advanced, minus 10 per mistake and 5 per 30 seconds, with a minimum of zero.
- Daily scores and the top five personal bests are saved in this browser under `sudokuTrainingProgress`. There is no global leaderboard or network service.

Weekly and special challenges, a broader catalog, and community competition are potential future enhancements. Global leaderboards and multiplayer would require backend infrastructure.

## Personal Development (Phase 4 complete)
Achievements and `sudo-history` are event-driven and private to this browser.

- Achievements unlock from meaningful events such as completing a lesson, making a correct deduction, finishing a challenge, solving a puzzle, or completing a learning milestone.
- Three correct applications of a technique record a mastery event. Hidden achievements show only a generic placeholder until unlocked.
- `sudo-history` records lessons, practice attempts, challenges, solved puzzles, mastery, milestones, and achievement unlocks. Its contribution calendar counts these activities, not page visits.
- History and unlocks are stored locally under `sudoHistory`; there are no accounts, public profiles, or synchronization. Clearing browser storage removes this local record.
- Portable export/import remains a possible future enhancement; history is currently local to this browser.

## Rule-Based Tutor (Phase 5 complete)
Phase 5 delivers a local tutor backed by verified Sudoku logic. No AI provider, API key, account, or network request is needed.

- Explain the active technique using the lesson's verified reasoning.
- Give up to three progressive hints: technique pattern, relevant cell, then a solver-verified move.
- Diagnose the most recently submitted answer by checking it against the current puzzle and technique.
- Review attempts and correct/incorrect practice history, or open another verified training exercise.
- Tutor context includes the active puzzle, candidate lists, current selection, lesson, technique, and prior attempts. It deliberately excludes a completed solution.

An external AI provider remains a possible opt-in extension, not a dependency for tutoring or core learning.

## Multiple Puzzle Engines (Phase 6 complete)
Learning Mode now hosts Sudoku and Nonogram exercises through a shared puzzle-engine registry. Each engine supplies its own problem catalog and answer validation; puzzle-specific boards and hints stay with that engine.

- Sudoku gameplay and technique-aware deduction validation remain unchanged.
- The Nonogram engine provides three authored 5×5 puzzles with row and column clues. Each puzzle is checked at load time to have exactly one solution.
- Nonogram exercises use line-clue rules, interactive filled/empty/unknown marks, engine-validated answers, and three progressive hints.
- Both categories appear in the shared Learning Mode training library and write meaningful attempts to private local `sudo-history`.
- Everything runs client-side with no backend, model download, or network dependency. The engine registry is ready for future puzzle categories.

The learning and training logic and local progress storage have focused tests. Run them with Node.js:
```sh
node --test learning.test.js
```

## 🚀 Quick Start
### Local run
1. Download or clone the repository, keeping `index.html`, `puzzle-engines.js`, `nonogram-engine.js`, and `learning.js` together.
2. Open `index.html` with any modern browser.
> No npm, build tools, or server are required for normal use.

### GitHub Pages Deployment
1. Create repository on GitHub.
2. Put `index.html`, `puzzle-engines.js`, `nonogram-engine.js`, and `learning.js` in the repository root.
3. Go to repo → **Settings → Pages**
4. Source: `Deploy from a branch`; select `main` branch, folder `/ (root)`
5. Save, wait for deployment, your Sudoku website is live.
6. please visit https://memostudycode.github.io/sudoku-game/ .
> Because everything runs client‑side, Pages works perfectly without backend.

## 🎮 Usage Guide
### Difficulty Switch
Click difficulty label on top bar, new puzzle will generate instantly.

### Language & Theme
Use the language selector to switch the interface between English, Simplified Chinese, Japanese, and Korean. Use the theme switch to toggle light or dark mode. Both settings are saved in browser `localStorage` and restored on your next visit.

### Game Modes
1. **Practice Mode**: default, timer disabled.
2. **Time Mode**: switch mode, then click `▶ Start` to begin timing. Use `⏸ Pause` to freeze timer. Timer will **not auto‑run after mode switch**.

### Operations
- Click cell for selection; related row / column / box gets highlighted.
- Use the arrow keys to move between cells; press `1`–`9` to enter a number, or `Backspace` / `Delete` to clear.
- Number panel for input; `⨯` clears cell content.
- `✏️ Pencil`: toggle note mode for candidate numbers.
- `↩ Undo`: revert last operation.
- `💡 Hint`: fill correct value for selected cell (limited count).
- `✅ Check`: scan board and mark conflict cells.
- `🚀 Submit`: final validation, requires full board filled.
- Click `?` / **How to play** for a translated guide to the controls and game rules. Press `Escape` to close it.

### Persistent Behaviour
- Unfinished games, game records, settings, and learning progress are saved in this browser's `localStorage`.
- Learning Mode records completed lessons and exercise attempts locally. No account or backend is required.
- Exit a game at any time; it is saved and can be resumed from the start screen.
- Re-open page starts at the unstarted screen; continue a saved game or start a new one.
- Every completed game is appended to browser-local history with its mode, difficulty, duration, mistakes, hints, completion date, and score.
- Scores start from difficulty points (`Easy` 100 through `Extreme` 350), then subtract one point per elapsed minute, 10 per mistake, and 15 per hint used (minimum 0).
- Click **Export game records (PNG)** to download a themed image of the history panel. The export is generated entirely in the browser.
- Exiting pauses and saves the current game; choose **Continue saved game** from the start screen to resume it. Completed games return to the start screen and are added to history.
- Clearing browser storage wipes all local progress.

> There is no account, backend, or database. Game saves, settings, and records never leave this browser.

## ⚙️ Algorithm Brief
1. **Full board generation**: DFS backtracking with random shuffle to build complete valid 9×9 solution.
2. **Hole‑digging**: randomly remove cells. After each removal run solution counting check.
3. **Uniqueness guarantee**: accept hole only when puzzle keeps exactly one solution; restore cell if multiple solutions appear.
4. Different difficulty maps to different hole quantity.

> Higher difficulty (Master / Extreme) brings heavier computation; tiny browser freeze during generation is expected.

## 📂 Project Structure
```text
sudoku-game/
├── index.html        # Sudoku game and Learning Mode interface
├── learning.js       # Learning content model, progress storage, and deduction engine
├── puzzle-engines.js # Shared registry for puzzle-specific catalogs and validation
├── nonogram-engine.js # Nonogram clues, unique-solution solver, hints, and validation
├── learning.test.js  # Dependency-free tests for learning logic and persistence
├── LICENSE
├── NEWS.md
└── README.md
```

### Learning engine tests
With Node.js installed, run the focused logic and storage tests:
```sh
node --test learning.test.js
```
