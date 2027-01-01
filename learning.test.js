"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

require("./learning.js");
const learning = globalThis.SudokuLearning;

test("the Sudoku Fundamentals path has seven valid, ordered lessons", () => {
  const course = learning.getCourse("sudoku-fundamentals");
  assert.equal(learning.validateCourse(course), true);
  assert.equal(course.chapters.flatMap(chapter => chapter.lessons).length, 7);
  assert.equal(course.chapters[2].lessons[0].prerequisites[0], "hidden-singles");
  assert.equal(learning.getLesson("missing-lesson"), null);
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
