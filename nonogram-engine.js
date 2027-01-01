(() => {
  "use strict";

  const engineRegistry = globalThis.SudokuPuzzleEngines;
  if (!engineRegistry) throw new Error("Load puzzle-engines.js before nonogram-engine.js.");

  function linePatterns(length, clue) {
    const patterns = [];
    function place(runIndex, start, cells) {
      if (runIndex === clue.length) {
        patterns.push(cells.concat(Array(length - cells.length).fill(0)));
        return;
      }
      const remainingRuns = clue.slice(runIndex).reduce((sum, size) => sum + size, 0);
      const separators = clue.length - runIndex - 1;
      const latestStart = length - remainingRuns - separators;
      for (let offset = start; offset <= latestStart; offset++) {
        const next = cells.concat(Array(offset - cells.length).fill(0), Array(clue[runIndex]).fill(1));
        if (runIndex + 1 < clue.length) next.push(0);
        place(runIndex + 1, offset + clue[runIndex] + 1, next);
      }
    }
    if (clue.length === 0) return [Array(length).fill(0)];
    place(0, 0, []);
    return patterns;
  }

  function lineClues(cells) {
    const clues = [];
    let run = 0;
    for (const cell of cells) {
      if (cell === 1) run += 1;
      else if (run > 0) {
        clues.push(run);
        run = 0;
      }
    }
    if (run > 0) clues.push(run);
    return clues;
  }

  function matchesClues(cells, clues) {
    const actual = lineClues(cells);
    return actual.length === clues.length && actual.every((value, index) => value === clues[index]);
  }

  function prefixCompatible(prefix, patterns) {
    return patterns.some(pattern => prefix.every((cell, index) => pattern[index] === cell));
  }

  function solvePuzzle(puzzle, limit = 2) {
    const rowPatterns = puzzle.rowClues.map(clue => linePatterns(puzzle.width, clue));
    const columnPatterns = puzzle.columnClues.map(clue => linePatterns(puzzle.height, clue));
    const grid = [];
    const solutions = [];

    function search(rowIndex) {
      if (solutions.length >= limit) return;
      if (rowIndex === puzzle.height) {
        const valid = puzzle.columnClues.every((clue, col) =>
          matchesClues(grid.map(line => line[col]), clue));
        if (valid) solutions.push(grid.map(line => [...line]));
        return;
      }
      for (const pattern of rowPatterns[rowIndex]) {
        grid.push(pattern);
        const compatible = puzzle.columnClues.every((_, col) =>
          prefixCompatible(grid.map(line => line[col]), columnPatterns[col]));
        if (compatible) search(rowIndex + 1);
        grid.pop();
        if (solutions.length >= limit) return;
      }
    }
    search(0);
    return solutions;
  }

  function assertMarkGrid(problem, grid) {
    if (!Array.isArray(grid) || grid.length !== problem.height
      || grid.some(row => !Array.isArray(row) || row.length !== problem.width
        || row.some(value => !Number.isInteger(value) || value < 0 || value > 2))) {
      throw new TypeError(`A Nonogram answer must be a ${problem.width} by ${problem.height} grid of marks 0, 1, or 2.`);
    }
  }

  const puzzleData = [
    {
      id: "nonogram-sailboat",
      title: "Sailboat",
      category: "nonogram",
      difficulty: "beginner",
      objectives: ["Read line clues to reveal a small picture."],
      expectedTechniques: ["nonogram-line-logic"],
      explanation: "Each clue lists lengths of consecutive filled cells in order. Separate runs need at least one empty cell between them.",
      baseScore: 100,
      width: 5,
      height: 5,
      rowClues: [[2], [3], [1, 2], [3], [2]],
      columnClues: [[1], [3], [2, 1], [3], [3]]
    },
    {
      id: "nonogram-forest",
      title: "Forest",
      category: "nonogram",
      difficulty: "intermediate",
      objectives: ["Combine row and column clues to find the picture."],
      expectedTechniques: ["nonogram-line-logic"],
      explanation: "A line's clue sequence fixes the run sizes and order, but the crossing lines determine where those runs fit.",
      baseScore: 150,
      width: 5,
      height: 5,
      rowClues: [[1], [3], [1], [3], [1, 1, 1]],
      columnClues: [[1], [1, 1], [5], [1, 1], [1]]
    },
    {
      id: "nonogram-mountain",
      title: "Mountain",
      category: "nonogram",
      difficulty: "advanced",
      objectives: ["Use intersecting line constraints to resolve ambiguous cells."],
      expectedTechniques: ["nonogram-line-logic"],
      explanation: "When a line has several legal placements, compare their possible cells with perpendicular lines and mark only what the clues force.",
      baseScore: 200,
      width: 5,
      height: 5,
      rowClues: [[1], [3], [5], [3], [1]],
      columnClues: [[1], [3], [5], [3], [1]]
    }
  ];

  const problems = new Map();
  for (const puzzle of puzzleData) {
    if (!Number.isInteger(puzzle.width) || !Number.isInteger(puzzle.height)
      || puzzle.width < 1 || puzzle.height < 1
      || puzzle.rowClues.length !== puzzle.height
      || puzzle.columnClues.length !== puzzle.width
      || puzzle.rowClues.some(clue => !Array.isArray(clue)
        || clue.some(value => !Number.isInteger(value) || value < 1)
        || (clue.length ? clue.reduce((sum, value) => sum + value, clue.length - 1) : 0) > puzzle.width)
      || puzzle.columnClues.some(clue => !Array.isArray(clue)
        || clue.some(value => !Number.isInteger(value) || value < 1)
        || (clue.length ? clue.reduce((sum, value) => sum + value, clue.length - 1) : 0) > puzzle.height)) {
      throw new Error(`Nonogram puzzle data is invalid: ${puzzle.id}`);
    }
    const solutions = solvePuzzle(puzzle, 2);
    if (solutions.length !== 1) {
      throw new Error(`Nonogram puzzle must have exactly one solution: ${puzzle.id}`);
    }
    problems.set(puzzle.id, {
      ...puzzle,
      solution: solutions[0],
      solutions
    });
  }

  function getProblems() {
    return puzzleData.map(({ solution, solutions, ...problem }) => ({
      ...problem,
      objectives: [...problem.objectives],
      expectedTechniques: [...problem.expectedTechniques]
    }));
  }

  function getProblem(problemId) {
    const puzzle = problems.get(problemId);
    if (!puzzle) return null;
    const { solution, solutions, ...metadata } = puzzle;
    return {
      ...metadata,
      objectives: [...metadata.objectives],
      expectedTechniques: [...metadata.expectedTechniques],
      exercise: {
        id: puzzle.id,
        type: "nonogram",
        width: puzzle.width,
        height: puzzle.height,
        rowClues: puzzle.rowClues.map(clue => [...clue]),
        columnClues: puzzle.columnClues.map(clue => [...clue]),
        marks: Array.from({ length: puzzle.height }, () => Array(puzzle.width).fill(0))
      },
      validationRule: { type: "unique-line-clue-solution" }
    };
  }

  function validateAnswer(problemId, grid) {
    const puzzle = problems.get(problemId);
    if (!puzzle) throw new RangeError(`Unknown Nonogram puzzle: ${problemId}`);
    assertMarkGrid(puzzle, grid);
    const unknownCells = grid.flat().filter(value => value === 0).length;
    if (unknownCells > 0) return { correct: false, complete: false, unknownCells };
    const correct = grid.every((row, rowIndex) => row.every((mark, colIndex) =>
      Number(mark === 1) === puzzle.solution[rowIndex][colIndex]));
    return { correct, complete: true, unknownCells: 0 };
  }

  function evaluateMark(problemId, grid, row, col, mark) {
    const puzzle = problems.get(problemId);
    if (!puzzle) throw new RangeError(`Unknown Nonogram puzzle: ${problemId}`);
    assertMarkGrid(puzzle, grid);
    if (!Number.isInteger(row) || row < 0 || row >= puzzle.height
      || !Number.isInteger(col) || col < 0 || col >= puzzle.width
      || ![1, 2].includes(mark)) {
      throw new TypeError("A Nonogram mark requires a valid cell and a filled or empty state.");
    }
    const currentSolutions = puzzle.solutions.filter(solution =>
      grid.every((line, rowIndex) => line.every((value, colIndex) =>
        value === 0 || Number(value === 1) === solution[rowIndex][colIndex])));
    if (currentSolutions.length === 0) {
      return { correct: false, reason: "This mark conflicts with the row and column clues." };
    }
    const possibleStates = new Set(currentSolutions.map(solution => solution[row][col]));
    if (possibleStates.size !== 1) {
      return { correct: false, reason: "The current clues do not yet force a state for this cell." };
    }
    const actualMark = possibleStates.has(1) ? 1 : 2;
    return mark === actualMark
      ? { correct: true, reason: "The unique solution and intersecting line clues verify this mark." }
      : { correct: false, reason: "This mark conflicts with the unique solution implied by the line clues." };
  }

  function getHint(problemId, grid, level = 1) {
    const puzzle = problems.get(problemId);
    if (!puzzle) throw new RangeError(`Unknown Nonogram puzzle: ${problemId}`);
    assertMarkGrid(puzzle, grid);
    if (!Number.isInteger(level) || level < 1 || level > 3) {
      throw new RangeError("Nonogram hint level must be between 1 and 3.");
    }
    const row = puzzle.solution.findIndex((line, rowIndex) =>
      line.some((_, colIndex) => grid[rowIndex][colIndex] === 0));
    if (row < 0) return { level, available: false };
    const col = puzzle.solution[row].findIndex((value, colIndex) => grid[row][colIndex] === 0);
    return {
      level,
      available: true,
      row: level >= 2 ? row : undefined,
      col: level >= 3 ? col : undefined,
      mark: level >= 3 ? (puzzle.solution[row][col] ? 1 : 2) : undefined,
      clue: level >= 2 ? [...puzzle.rowClues[row]] : undefined,
      explanation: puzzle.explanation
    };
  }

  const engine = Object.freeze({
    id: "nonogram",
    category: "nonogram",
    getProblems,
    getProblem,
    validateAnswer,
    evaluateMark,
    getHint,
    getLineClues: lineClues
  });

  engineRegistry.register(engine);
  globalThis.SudokuNonogramEngine = engine;
})();
