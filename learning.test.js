"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

require("./puzzle-engines.js");
require("./nonogram-engine.js");
require("./learning.js");
const learning = globalThis.SudokuLearning;

test("the Sudoku Fundamentals path has seven valid, ordered lessons", () => {
  const course = learning.getCourse("sudoku-fundamentals");
  assert.equal(learning.validateCourse(course), true);
  assert.equal(course.chapters.flatMap(chapter => chapter.lessons).length, 7);
  assert.equal(course.chapters[2].lessons[0].prerequisites[0], "hidden-singles");
  assert.equal(learning.getLesson("missing-lesson"), null);
});

test("the Sudoku training library provides validated problems and a date-stable daily challenge", () => {
  const problems = learning.getTrainingProblems();
  const sudokuProblems = problems.filter(problem => problem.category === "sudoku");
  assert.equal(sudokuProblems.length, 6);
  assert.equal(problems.length, 9);
  assert.equal(new Set(problems.map(problem => problem.id)).size, problems.length);
  for (const problem of sudokuProblems) {
    const fullProblem = learning.getTrainingProblem(problem.id);
    assert.equal(fullProblem.exercise.grid.length, 9);
    assert.equal(fullProblem.validationRule.techniqueId, problem.expectedTechniques[0]);
    assert.ok(fullProblem.solution.moves.length > 0);
    assert.ok(fullProblem.explanation.length > 0);
  }

  const today = learning.getDailyChallenge("2027-01-01");
  assert.equal(learning.getDailyChallenge("2027-01-01").problem.id, today.problem.id);
  assert.notEqual(learning.getDailyChallenge("2027-01-02").problem.id, today.problem.id);
  assert.throws(() => learning.getDailyChallenge("2027-02-30"), /invalid/);
});

test("puzzle engines share a registry and Nonograms validate against unique line-clue solutions", () => {
  const registry = globalThis.SudokuPuzzleEngines;
  const engine = globalThis.SudokuNonogramEngine;
  assert.deepEqual(registry.list().map(item => item.id).sort(), ["nonogram", "sudoku"]);
  const problems = engine.getProblems();
  assert.equal(problems.length, 3);
  for (const problem of problems) {
    const sharedProblem = learning.getTrainingProblem(problem.id);
    assert.equal(sharedProblem.category, "nonogram");
    assert.equal(sharedProblem.exercise.id, problem.id);
    assert.equal(sharedProblem.exercise.type, "nonogram");
    assert.equal(Object.hasOwn(sharedProblem, "solution"), false);
    assert.equal(engine.validateAnswer(problem.id,
      Array.from({ length: 5 }, () => Array(5).fill(0))).complete, false);
  }

  const sailboat = [
    [0, 1, 1, 0, 0],
    [1, 1, 1, 0, 0],
    [0, 1, 0, 1, 1],
    [0, 0, 1, 1, 1],
    [0, 0, 0, 1, 1]
  ];
  const marks = sailboat.map(row => row.map(value => value ? 1 : 2));
  assert.deepEqual(engine.validateAnswer("nonogram-sailboat", marks), {
    correct: true, complete: true, unknownCells: 0
  });
  const incorrectMarks = marks.map(row => [...row]);
  incorrectMarks[0][0] = 1;
  assert.deepEqual(engine.validateAnswer("nonogram-sailboat", incorrectMarks), {
    correct: false, complete: true, unknownCells: 0
  });
  assert.deepEqual(engine.getLineClues(sailboat[0]), [2]);
  assert.equal(engine.evaluateMark("nonogram-sailboat",
    Array.from({ length: 5 }, () => Array(5).fill(0)), 0, 0, 2).correct, true);
  assert.equal(engine.evaluateMark("nonogram-sailboat",
    Array.from({ length: 5 }, () => Array(5).fill(0)), 0, 0, 1).correct, false);
  assert.equal(engine.getHint("nonogram-sailboat",
    Array.from({ length: 5 }, () => Array(5).fill(0)), 1).available, true);
  assert.throws(() => engine.validateAnswer("nonogram-sailboat", [[3]]), /grid of marks/);
});

test("candidate analysis accepts legal candidates without claiming they are deductions", () => {
  const exercise = learning.getExercise("candidate-analysis");
  assert.deepEqual(learning.candidateDigits(exercise.grid, 0, 3), [1, 2, 4]);
  assert.equal(learning.evaluateGuess(exercise.grid, "candidate-calculation", {
    row: 0, col: 3, digit: 1
  }).correct, true);
  assert.equal(learning.evaluateGuess(exercise.grid, "candidate-calculation", {
    row: 0, col: 3, digit: 9
  }).correct, false);

  const hiddenSingle = learning.getExercise("hidden-single-practice");
  assert.deepEqual(learning.candidateDigits(hiddenSingle.grid, 0, 0), [1, 4]);
  assert.equal(learning.evaluateGuess(hiddenSingle.grid, "hidden-single", {
    row: 0, col: 0, digit: 4
  }).correct, false);
});

test("each strategy exercise validates its intended logical move", () => {
  const cases = [
    ["naked-single-practice", "naked-single", 0, 0, 1, "placement"],
    ["hidden-single-practice", "hidden-single", 0, 0, 1, "placement"],
    ["naked-pair-practice", "naked-pair", 0, 3, 1, "elimination"],
    ["pointing-pairs-practice", "pointing-pair", 0, 3, 1, "elimination"],
    ["box-line-reduction-practice", "box-line-reduction", 1, 1, 1, "elimination"]
  ];

  for (const [id, technique, row, col, digit, kind] of cases) {
    const exercise = learning.getExercise(id);
    const deduction = learning.findDeductions(exercise.grid, technique)
      .find(action => action.row === row && action.col === col
        && action.digit === digit && action.kind === kind);
    assert.ok(deduction, `${technique} should find the authored target`);
    assert.equal(learning.evaluateGuess(exercise.grid, technique, { row, col, digit }).correct, true);
  }

  const pairExercise = learning.getExercise("naked-pair-practice");
  assert.equal(learning.candidateDigits(pairExercise.grid, 0, 3).includes(4), true);
  assert.equal(learning.evaluateGuess(pairExercise.grid, "naked-pair", {
    row: 0, col: 3, digit: 4
  }).correct, false);
});

test("the local progress repository validates and reloads saved progress", () => {
  const values = new Map();
  const storage = {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, value)
  };
  const repository = learning.createProgressRepository(storage);
  const progress = repository.load();
  progress.lessons["sudoku-rules"] = { completedAt: new Date().toISOString() };
  progress.exercises["candidate-analysis"] = {
    attempts: 2,
    correct: 1,
    lastAttemptAt: new Date().toISOString()
  };

  const saved = repository.save(progress);
  assert.equal(learning.validateProgress(saved), true);
  assert.equal(repository.load().exercises["candidate-analysis"].correct, 1);
  assert.throws(() => repository.save({ schemaVersion: 999 }), /current schema/);

  values.set(learning.PROGRESS_STORAGE_KEY, "{invalid");
  assert.throws(() => repository.load(), /not valid JSON/);
});

test("daily challenge results persist locally and rank by score then time", () => {
  const values = new Map();
  const storage = {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, value)
  };
  const repository = learning.createTrainingProgressRepository(storage);
  const challenge = learning.getDailyChallenge("2027-01-01");
  const initial = repository.load();
  const missed = learning.recordTrainingAttempt(initial, challenge, {
    correct: false, mistakes: 1, elapsedSeconds: 10
  }, new Date("2027-01-01T10:00:00.000Z"));
  const solved = learning.recordTrainingAttempt(missed.progress, challenge, {
    correct: true, mistakes: 1, elapsedSeconds: 45
  }, new Date("2027-01-01T10:01:00.000Z"));

  assert.equal(solved.score, learning.scoreTrainingChallenge({
    difficulty: challenge.problem.difficulty, mistakes: 1, elapsedSeconds: 45
  }));
  assert.equal(solved.progress.challenges[challenge.date].attempts, 2);
  assert.equal(solved.progress.challenges[challenge.date].mistakes, 1);
  assert.equal(solved.progress.challenges[challenge.date].completions, 1);

  const faster = learning.recordTrainingAttempt(solved.progress, challenge, {
    correct: true, mistakes: 0, elapsedSeconds: 10
  }, new Date("2027-01-01T10:02:00.000Z"));
  assert.ok(faster.progress.challenges[challenge.date].bestScore > solved.score);
  assert.equal(learning.getTrainingRanking(faster.progress)[0].timeSeconds, 10);
  const saved = repository.save(faster.progress);
  assert.equal(repository.load().challenges[challenge.date].bestScore,
    saved.challenges[challenge.date].bestScore);

  const invalidStorage = new Map([[learning.TRAINING_PROGRESS_STORAGE_KEY, "{invalid"]]);
  const invalidRepository = learning.createTrainingProgressRepository({
    getItem: key => invalidStorage.get(key) ?? null,
    setItem: (key, value) => invalidStorage.set(key, value)
  });
  assert.throws(() => invalidRepository.load(), /not valid JSON/);
  assert.equal(invalidStorage.get(learning.TRAINING_PROGRESS_STORAGE_KEY), "{invalid");
});

test("meaningful learning events unlock achievements and keep hidden badges secret", () => {
  const lessonEvent = learning.recordHistoryEvent(
    learning.createEmptyHistory(),
    "lesson.completed",
    { courseId: "sudoku-fundamentals", lessonId: "sudoku-rules" },
    new Date(2027, 0, 1, 10)
  );
  const firstLesson = learning.getAchievements(lessonEvent.history)
    .find(achievement => achievement.id === "first-lesson");
  const hidden = learning.getAchievements(lessonEvent.history)
    .find(achievement => achievement.id === "flawless-challenge");
  assert.ok(firstLesson.unlockedAt);
  assert.equal(hidden.title, "Hidden achievement");
  assert.doesNotMatch(hidden.description, /mistake|incorrect|challenge/i);
  assert.equal(Object.hasOwn(hidden, "rule"), false);
  const unlockedEvent = lessonEvent.history.events.find(event => event.type === "achievement.unlocked");
  const duplicateUnlockHistory = {
    ...lessonEvent.history,
    nextEventId: lessonEvent.history.nextEventId + 1,
    events: [...lessonEvent.history.events, {
      ...unlockedEvent,
      id: lessonEvent.history.nextEventId
    }]
  };
  assert.equal(learning.validateHistory(duplicateUnlockHistory), false);

  let deductionHistory = learning.createEmptyHistory();
  deductionHistory = learning.recordHistoryEvent(deductionHistory, "exercise.attempted", {
    exerciseId: "candidate-analysis",
    techniqueId: "candidate-calculation",
    correct: true
  }).history;
  assert.equal(learning.getAchievements(deductionHistory)
    .find(achievement => achievement.id === "first-deduction").unlockedAt, null);
  deductionHistory = learning.recordHistoryEvent(deductionHistory, "exercise.attempted", {
    exerciseId: "naked-single-practice",
    techniqueId: "naked-single",
    correct: true
  }).history;
  assert.ok(learning.getAchievements(deductionHistory)
    .find(achievement => achievement.id === "first-deduction").unlockedAt);
  deductionHistory = learning.recordHistoryEvent(deductionHistory, "puzzle.solved", {
    difficulty: "easy", mode: "practice", score: 90, durationSeconds: 120
  }).history;
  assert.ok(learning.getAchievements(deductionHistory)
    .find(achievement => achievement.id === "first-puzzle").unlockedAt);

  let history = learning.createEmptyHistory();
  for (let attempt = 0; attempt < 3; attempt++) {
    history = learning.recordHistoryEvent(history, "exercise.attempted", {
      exerciseId: "naked-single-practice",
      techniqueId: "naked-single",
      correct: true
    }, new Date(2027, 0, attempt + 1, 10)).history;
  }
  assert.equal(history.events.some(event => event.type === "strategy.mastered"
    && event.payload.techniqueId === "naked-single"), true);
  assert.ok(learning.getAchievements(history)
    .find(achievement => achievement.id === "technique-master").unlockedAt);
});

test("history records milestones, daily activity, and only validated local events", () => {
  let history = learning.createEmptyHistory();
  const lessons = learning.getCourse("sudoku-fundamentals").chapters
    .flatMap(chapter => chapter.lessons);
  for (const [index, lesson] of lessons.entries()) {
    history = learning.recordHistoryEvent(history, "lesson.completed", {
      courseId: "sudoku-fundamentals",
      lessonId: lesson.id
    }, new Date(2027, 0, 1, 10 + index)).history;
  }
  assert.equal(history.events.some(event => event.type === "learning.milestone"
    && event.payload.milestoneId === "sudoku-fundamentals-complete"), true);
  assert.ok(learning.getAchievements(history)
    .find(achievement => achievement.id === "fundamentals-graduate").unlockedAt);
  const calendar = learning.getHistoryCalendar(history, 12, new Date(2027, 0, 1, 12));
  assert.equal(calendar.length, 84);
  assert.ok(calendar.find(day => day.date === "2027-01-01").count > 0);
  assert.equal(learning.getRecentHistory(history, 1)[0].type, "achievement.unlocked");
  assert.equal(learning.validateHistory(history), true);
  assert.throws(() => learning.recordHistoryEvent(history, "unknown.event", {}), /unsupported/);
});

test("sudo-history persists safely and refuses malformed data without replacing it", () => {
  const values = new Map();
  const storage = {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, value)
  };
  const repository = learning.createHistoryRepository(storage);
  const event = learning.recordHistoryEvent(repository.load(), "lesson.completed", {
    courseId: "sudoku-fundamentals",
    lessonId: "sudoku-rules"
  });
  repository.save(event.history);
  assert.equal(repository.load().events.length, event.history.events.length);

  values.set(learning.HISTORY_STORAGE_KEY, "{invalid");
  assert.throws(() => repository.load(), /not valid JSON/);
  assert.equal(values.get(learning.HISTORY_STORAGE_KEY), "{invalid");
});

test("rule-based tutor offers verified explanations, progressive hints, diagnosis, and review", () => {
  const progress = learning.createEmptyProgress();
  progress.exercises["naked-pair-practice"] = {
    attempts: 2, correct: 1, lastAttemptAt: new Date("2027-01-01T10:00:00.000Z").toISOString()
  };
  const history = learning.recordHistoryEvent(learning.createEmptyHistory(), "exercise.attempted", {
    exerciseId: "naked-pair-practice",
    techniqueId: "naked-pair",
    correct: false
  }).history;
  const pair = learning.getTrainingProblem("naked-pair-practice");
  const context = learning.createTrainingTutorContext({
    problemId: pair.id,
    progress,
    history,
    selectedCell: { row: 0, col: 3 },
    lastAnswer: { row: 0, col: 3, digit: 4, correct: false }
  });

  assert.equal(context.exercise.attempts, 2);
  assert.equal(context.exercise.incorrect, 1);
  assert.equal(Object.hasOwn(context.puzzle, "solution"), false);
  assert.equal(Object.hasOwn(context, "solution"), false);
  const explanation = learning.getTutorGuidance(context, { action: "explain" });
  assert.equal(explanation.verified, true);
  assert.match(explanation.explanation, /pair/i);
  const firstHint = learning.getTutorGuidance(context, { action: "hint", hintLevel: 1 });
  const secondHint = learning.getTutorGuidance(context, { action: "hint", hintLevel: 2 });
  const finalHint = learning.getTutorGuidance(context, { action: "hint", hintLevel: 3 });
  assert.equal(firstHint.cell, undefined);
  assert.ok(secondHint.cell);
  assert.equal(finalHint.reveal.kind, "elimination");
  assert.equal(finalHint.reveal.digit, 1);
  assert.equal(learning.getTutorGuidance(context, { action: "diagnose" }).reason
    .includes("does not prove"), true);
  const practice = learning.getTutorGuidance(context, { action: "practice" });
  assert.notEqual(practice.problemId, pair.id);
  const noAnswerContext = learning.createTrainingTutorContext({ problemId: pair.id });
  assert.equal(learning.getTutorGuidance(noAnswerContext, { action: "diagnose" }).available, false);
  assert.deepEqual(
    (({ attempts, correct, incorrect }) => ({ attempts, correct, incorrect }))(
      learning.getTutorGuidance(context, { action: "review" })
    ),
    { attempts: 2, correct: 1, incorrect: 1 }
  );
  assert.throws(() => learning.getTutorGuidance(context, { action: "hint", hintLevel: 4 }), /between 1 and 3/);
  assert.throws(() => learning.createTrainingTutorContext({
    problemId: pair.id, selectedCell: { row: 9, col: 0 }
  }), /within the Sudoku grid/);
});

test("tutor context is structured, puzzle-aware, and excludes solution data", () => {
  const progress = learning.createEmptyProgress();
  progress.lessons["naked-singles"] = { completedAt: new Date().toISOString() };
  progress.exercises["naked-pair-practice"] = {
    attempts: 3,
    correct: 1,
    lastAttemptAt: new Date().toISOString()
  };
  const exercise = learning.getExercise("naked-pair-practice");
  const context = learning.createTutorContext({
    lessonId: "naked-pairs",
    exerciseId: exercise.id,
    grid: exercise.grid,
    progress
  });

  assert.equal(context.lesson.completed, false);
  assert.equal(context.exercise.techniqueId, "naked-pair");
  assert.equal(context.exercise.attempts, 3);
  assert.deepEqual(context.puzzle.candidates[0][3], [1, 2, 4]);
  assert.equal(Object.hasOwn(context.puzzle, "solution"), false);
  assert.throws(() => learning.createTutorContext({
    lessonId: "naked-singles",
    exerciseId: exercise.id
  }), /does not belong/);
});

test("invalid grids fail explicitly", () => {
  assert.throws(() => learning.findDeductions([[1]], "naked-single"), /9 by 9/);
  const exercise = learning.getExercise("naked-single-practice");
  const conflicting = exercise.grid.map(row => [...row]);
  conflicting[0][0] = 2;
  assert.throws(() => learning.candidateDigits(conflicting, 0, 0), /conflict/);
});
