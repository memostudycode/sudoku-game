(() => {
  "use strict";

  const CONTENT_SCHEMA_VERSION = 1;
  const PROGRESS_SCHEMA_VERSION = 1;
  const PROGRESS_STORAGE_KEY = "sudokuLearningProgress";
  const TRAINING_PROGRESS_SCHEMA_VERSION = 1;
  const TRAINING_PROGRESS_STORAGE_KEY = "sudokuTrainingProgress";
  const HISTORY_SCHEMA_VERSION = 1;
  const HISTORY_STORAGE_KEY = "sudoHistory";
  const puzzleEngineRegistry = globalThis.SudokuPuzzleEngines;
  const nonogramEngine = globalThis.SudokuNonogramEngine;
  if (!puzzleEngineRegistry || !nonogramEngine) {
    throw new Error("Load puzzle-engines.js and nonogram-engine.js before learning.js.");
  }
  const SECTION_TYPES = new Set(["concept", "reasoning", "example", "guided"]);
  const EXERCISE_TYPES = new Set(["candidate-selection", "placement", "elimination"]);
  const TECHNIQUE_IDS = new Set([
    "candidate-calculation",
    "naked-single",
    "hidden-single",
    "naked-pair",
    "pointing-pair",
    "box-line-reduction",
    "nonogram-line-logic"
  ]);

  function deepFreeze(value) {
    if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
    return value;
  }

  function isNonEmptyString(value) {
    return typeof value === "string" && value.trim().length > 0;
  }

  function validateCourse(course) {
    if (!course || typeof course !== "object"
      || !isNonEmptyString(course.id)
      || !isNonEmptyString(course.title)
      || !isNonEmptyString(course.description)
      || !Array.isArray(course.chapters)
      || course.chapters.length === 0) {
      return false;
    }

    const chapterIds = new Set();
    const lessonIds = new Set();
    const lessons = [];
    for (const chapter of course.chapters) {
      if (!chapter || typeof chapter !== "object"
        || !isNonEmptyString(chapter.id)
        || !isNonEmptyString(chapter.title)
        || !Array.isArray(chapter.lessons)
        || chapter.lessons.length === 0
        || chapterIds.has(chapter.id)) {
        return false;
      }
      chapterIds.add(chapter.id);

      for (const lesson of chapter.lessons) {
        if (!lesson || typeof lesson !== "object"
          || !isNonEmptyString(lesson.id)
          || !isNonEmptyString(lesson.title)
          || !isNonEmptyString(lesson.summary)
          || !Array.isArray(lesson.objectives)
          || lesson.objectives.length === 0
          || !Array.isArray(lesson.prerequisites)
          || !lesson.prerequisites.every(isNonEmptyString)
          || !Array.isArray(lesson.sections)
          || lesson.sections.length === 0
          || lessonIds.has(lesson.id)) {
          return false;
        }
        lessonIds.add(lesson.id);
        lessons.push(lesson);

        if (!lesson.objectives.every(isNonEmptyString)
          || !lesson.sections.every(section => section
            && typeof section === "object"
            && SECTION_TYPES.has(section.type)
            && isNonEmptyString(section.heading)
            && isNonEmptyString(section.body))) {
          return false;
        }

        if (lesson.exercise !== null && lesson.exercise !== undefined) {
          const exercise = lesson.exercise;
          if (!exercise || typeof exercise !== "object"
            || !isNonEmptyString(exercise.id)
            || !EXERCISE_TYPES.has(exercise.type)
            || !TECHNIQUE_IDS.has(exercise.techniqueId)) {
            return false;
          }
        }
      }
    }
    if (lessons.some(lesson => lesson.prerequisites.some(id => !lessonIds.has(id) || id === lesson.id))) {
      return false;
    }
    return true;
  }

  const COURSE = deepFreeze({
    id: "sudoku-fundamentals",
    title: "Sudoku Fundamentals",
    description: "Build a reliable solving process, from the rules and candidates to foundational logical techniques.",
    chapters: [
      {
        id: "reading-the-grid",
        title: "Read the grid",
        lessons: [
          {
            id: "sudoku-rules",
            title: "Rules and constraints",
            summary: "Understand how rows, columns, and boxes constrain every answer.",
            objectives: ["Explain the three Sudoku constraints", "Distinguish a legal placement from a deduction"],
            prerequisites: [],
            sections: [
              { type: "concept", heading: "Three constraints", body: "Every row, every column, and every 3×3 box must contain the digits 1–9 exactly once." },
              { type: "reasoning", heading: "A legal answer is not always a deduction", body: "A digit can fit without breaking a rule and still be unsupported by the information you have. A logical move needs a reason that follows from the current grid." },
              { type: "example", heading: "Start with what is certain", body: "Choose an empty cell, inspect its row, column, and box, then rule out every digit already present in those peers." },
              { type: "guided", heading: "Your solving habit", body: "Before entering a digit, name the row, column, or box that proves it belongs there." }
            ],
            exercise: null
          },
          {
            id: "candidate-notation",
            title: "Candidate notation",
            summary: "Track the digits that remain possible in an empty cell.",
            objectives: ["Calculate a cell's legal candidates", "Explain why an excluded digit cannot fit"],
            prerequisites: ["sudoku-rules"],
            sections: [
              { type: "concept", heading: "What candidates mean", body: "A candidate is a digit not yet ruled out by the cell's row, column, or 3×3 box." },
              { type: "reasoning", heading: "Candidates are possibilities, not guesses", body: "Keep only digits that satisfy all three constraints. A candidate list does not claim that every listed digit is equally likely or correct." },
              { type: "example", heading: "Cross-check the peers", body: "If a cell's row contains 1, 4, and 8, its column contains 2 and 7, and its box contains 3 and 9, only 5 and 6 remain as candidates." },
              { type: "guided", heading: "Be systematic", body: "Check the row, then the column, then the box. A digit is a candidate only if it survives every check." }
            ],
            exercise: { id: "candidate-analysis", type: "candidate-selection", techniqueId: "candidate-calculation" }
          }
        ]
      },
      {
        id: "single-candidates",
        title: "Find certain digits",
        lessons: [
          {
            id: "naked-singles",
            title: "Naked Singles",
            summary: "Place a digit when only one candidate remains in a cell.",
            objectives: ["Recognize a one-candidate cell", "Justify a forced placement"],
            prerequisites: ["candidate-notation"],
            sections: [
              { type: "concept", heading: "One candidate, one answer", body: "A Naked Single is an empty cell with exactly one legal candidate." },
              { type: "reasoning", heading: "Why the placement is forced", body: "Every other digit is excluded by a row, column, or box peer. The sole remaining candidate must fill the cell." },
              { type: "example", heading: "Reduce the possibilities", body: "If the only candidate in a cell is 6, place 6 there. Recalculate affected candidates in the same row, column, and box." },
              { type: "guided", heading: "Look for a singleton", body: "Scan empty cells and compare the candidates with the constraints around each cell." }
            ],
            exercise: { id: "naked-single-practice", type: "placement", techniqueId: "naked-single" }
          },
          {
            id: "hidden-singles",
            title: "Hidden Singles",
            summary: "Find a digit that has only one possible location in a row, column, or box.",
            objectives: ["Count a digit's candidate locations in a unit", "Explain why a location is forced"],
            prerequisites: ["naked-singles"],
            sections: [
              { type: "concept", heading: "One place for a digit", body: "A Hidden Single occurs when a missing digit can go in only one cell of a row, column, or box, even if that cell has other candidates." },
              { type: "reasoning", heading: "The unit decides", body: "A row, column, or box must contain each digit once. If a digit has one remaining location in that unit, it must go there." },
              { type: "example", heading: "Scan by digit", body: "Instead of asking how many candidates a cell has, choose a missing digit and count the cells in a unit where it remains possible." },
              { type: "guided", heading: "Change your scan", body: "After checking cells for Naked Singles, scan each row, column, and box for digits with only one available location." }
            ],
            exercise: { id: "hidden-single-practice", type: "placement", techniqueId: "hidden-single" }
          }
        ]
      },
      {
        id: "candidate-patterns",
        title: "Use candidate patterns",
        lessons: [
          {
            id: "naked-pairs",
            title: "Naked Pairs",
            summary: "Use a matching two-candidate pair to eliminate candidates from its unit.",
            objectives: ["Identify a Naked Pair", "Eliminate the pair's digits from other cells in the unit"],
            prerequisites: ["hidden-singles"],
            sections: [
              { type: "concept", heading: "Two cells reserve two digits", body: "If two cells in the same row, column, or box share the same two candidates, those two digits must occupy those cells in some order." },
              { type: "reasoning", heading: "Remove candidates elsewhere", body: "Because the pair uses both digits, neither digit can appear in another cell of that unit. Eliminate those candidates from the other cells." },
              { type: "example", heading: "A pair in a row", body: "If two cells in a row are both {2, 8}, remove 2 and 8 from every other candidate list in that row." },
              { type: "guided", heading: "Confirm the unit", body: "The two cells must share a unit and have exactly the same two candidates. Then look for a valid elimination elsewhere in that unit." }
            ],
            exercise: { id: "naked-pair-practice", type: "elimination", techniqueId: "naked-pair" }
          },
          {
            id: "pointing-pairs",
            title: "Pointing Pairs",
            summary: "Use a box's candidate positions to eliminate a digit from the rest of a row or column.",
            objectives: ["Find a digit confined to one line within a box", "Eliminate that digit outside the box on the line"],
            prerequisites: ["naked-pairs"],
            sections: [
              { type: "concept", heading: "A box points along a line", body: "If every possible location for a digit in a 3×3 box lies in the same row or column, that digit is confined to that line inside the box." },
              { type: "reasoning", heading: "Use the line outside the box", body: "The digit must occupy one of those positions in the box, so it cannot also appear elsewhere on that row or column. Remove it from cells beyond the box." },
              { type: "example", heading: "Point along a row", body: "If a box can place 5 only in two cells on its top row, remove candidate 5 from the remaining cells on that row outside the box." },
              { type: "guided", heading: "Check all positions", body: "For each missing digit in a box, list its candidate cells. A pointing elimination is available only when all those cells share one row or column." }
            ],
            exercise: { id: "pointing-pairs-practice", type: "elimination", techniqueId: "pointing-pair" }
          },
          {
            id: "box-line-reduction",
            title: "Box-Line Reduction",
            summary: "Use a row or column to eliminate a digit from the rest of an intersecting box.",
            objectives: ["Find a digit confined to one box along a line", "Eliminate that digit elsewhere in the box"],
            prerequisites: ["pointing-pairs"],
            sections: [
              { type: "concept", heading: "A line confines a digit to one box", body: "If every candidate location for a digit in a row or column falls inside the same 3×3 box, the digit must be placed in that box on the line." },
              { type: "reasoning", heading: "Remove it from the rest of the box", body: "Since the digit's position in the line is restricted to that box, it cannot occupy another cell elsewhere in the box. Eliminate it from those cells." },
              { type: "example", heading: "Reduce into a box", body: "If a column can place 7 only in two cells within one box, remove candidate 7 from the other cells in that box outside the column." },
              { type: "guided", heading: "Scan intersections", body: "For each missing digit in each row and column, see whether all candidate positions lie in one box." }
            ],
            exercise: { id: "box-line-reduction-practice", type: "elimination", techniqueId: "box-line-reduction" }
          }
        ]
      }
    ]
  });

  if (!validateCourse(COURSE)) {
    throw new Error("The Sudoku Fundamentals learning content is invalid.");
  }

  function getCourse(courseId) {
    return courseId === COURSE.id ? COURSE : null;
  }

  function getLesson(lessonId) {
    for (const chapter of COURSE.chapters) {
      const lesson = chapter.lessons.find(item => item.id === lessonId);
      if (lesson) return lesson;
    }
    return null;
  }

  const EXERCISE_TEMPLATES = deepFreeze({
    "candidate-analysis": {
      id: "candidate-analysis",
      type: "candidate-selection",
      techniqueId: "candidate-calculation",
      focus: { row: 0, col: 3 },
      grid: [
        "..3.56789",
        "456789123",
        "789..3456",
        ".34567891",
        "567891234",
        "891.34567",
        "345678912",
        "678912345",
        "9.2345678"
      ]
    },
    "naked-single-practice": {
      id: "naked-single-practice",
      type: "placement",
      techniqueId: "naked-single",
      focus: { row: 0, col: 0 },
      grid: [
        ".23456789",
        "456789123",
        "789123456",
        "234567891",
        "567891234",
        "891234567",
        "345678912",
        "678912345",
        "912345678"
      ]
    },
    "hidden-single-practice": {
      id: "hidden-single-practice",
      type: "placement",
      techniqueId: "hidden-single",
      focus: { row: 0, col: 0 },
      grid: [
        "....56789",
        ".56789123",
        "789123456",
        "234567891",
        "567891234",
        "891234567",
        "345678912",
        "678912345",
        "912345678"
      ]
    },
    "naked-pair-practice": {
      id: "naked-pair-practice",
      type: "elimination",
      techniqueId: "naked-pair",
      focus: { row: 0, col: 3 },
      grid: [
        "..3.56789",
        "456789123",
        "789..3456",
        ".34567891",
        "567891234",
        "891.34567",
        "345678912",
        "678912345",
        "9.2345678"
      ]
    },
    "pointing-pairs-practice": {
      id: "pointing-pairs-practice",
      type: "elimination",
      techniqueId: "pointing-pair",
      focus: { row: 0, col: 3 },
      grid: [
        "..3.56789",
        "456789123",
        "78..23456",
        "234567891",
        "567891234",
        "891234567",
        "345678912",
        "678912345",
        "9.2345678"
      ]
    },
    "box-line-reduction-practice": {
      id: "box-line-reduction-practice",
      type: "elimination",
      techniqueId: "box-line-reduction",
      focus: { row: 1, col: 1 },
      grid: [
        "..3456789",
        "4.6789.23",
        "789123456",
        "234567891",
        "567891234",
        "891234567",
        "345678912",
        "678912345",
        "9.2345678"
      ]
    }
  });

  const TRAINING_PROBLEMS = deepFreeze([
    {
      id: "candidate-analysis",
      title: "Candidate Check",
      category: "sudoku",
      difficulty: "beginner",
      objectives: ["Identify a digit that remains possible in the selected cell."],
      expectedTechniques: ["candidate-calculation"],
      explanation: "Candidates survive only if they fit the cell's row, column, and box.",
      baseScore: 100
    },
    {
      id: "naked-single-practice",
      title: "Naked Single",
      category: "sudoku",
      difficulty: "beginner",
      objectives: ["Place the only candidate in a cell."],
      expectedTechniques: ["naked-single"],
      explanation: "Every other digit is excluded by a peer in the row, column, or box.",
      baseScore: 100
    },
    {
      id: "hidden-single-practice",
      title: "Hidden Single",
      category: "sudoku",
      difficulty: "intermediate",
      objectives: ["Find the only location for a digit in a row, column, or box."],
      expectedTechniques: ["hidden-single"],
      explanation: "A required digit with one available location in a unit must go there.",
      baseScore: 150
    },
    {
      id: "naked-pair-practice",
      title: "Naked Pair",
      category: "sudoku",
      difficulty: "intermediate",
      objectives: ["Use a pair to eliminate candidates from its shared unit."],
      expectedTechniques: ["naked-pair"],
      explanation: "The two cells reserve both candidates, so those digits can be removed elsewhere in their unit.",
      baseScore: 150
    },
    {
      id: "pointing-pairs-practice",
      title: "Pointing Pair",
      category: "sudoku",
      difficulty: "advanced",
      objectives: ["Use a box-line interaction to eliminate a candidate."],
      expectedTechniques: ["pointing-pair"],
      explanation: "A box that confines a digit to one line allows eliminations outside the box on that line.",
      baseScore: 200
    },
    {
      id: "box-line-reduction-practice",
      title: "Box-Line Reduction",
      category: "sudoku",
      difficulty: "advanced",
      objectives: ["Use a line-box interaction to eliminate a candidate."],
      expectedTechniques: ["box-line-reduction"],
      explanation: "A line that confines a digit to one box allows eliminations elsewhere in that box.",
      baseScore: 200
    }
  ]);

  const ACHIEVEMENTS = deepFreeze([
    {
      id: "first-lesson",
      title: "First Steps",
      description: "Complete your first learning lesson.",
      category: "first-time",
      rule: { type: "event-count", eventType: "lesson.completed", count: 1 }
    },
    {
      id: "first-deduction",
      title: "Reasoned Move",
      description: "Make your first correct logical deduction.",
      category: "first-time",
      rule: { type: "correct-deduction-count", count: 1 }
    },
    {
      id: "first-challenge",
      title: "Challenge Accepted",
      description: "Complete a daily challenge.",
      category: "exploration",
      rule: { type: "event-count", eventType: "challenge.completed", count: 1 }
    },
    {
      id: "first-puzzle",
      title: "Puzzle Solver",
      description: "Solve a Sudoku puzzle.",
      category: "performance",
      rule: { type: "event-count", eventType: "puzzle.solved", count: 1 }
    },
    {
      id: "technique-master",
      title: "Technique Master",
      description: "Correctly apply one technique three times.",
      category: "mastery",
      rule: { type: "event-count", eventType: "strategy.mastered", count: 1 }
    },
    {
      id: "fundamentals-graduate",
      title: "Fundamentals Graduate",
      description: "Complete every lesson in Sudoku Fundamentals.",
      category: "milestone",
      rule: { type: "fundamentals-complete" }
    },
    {
      id: "flawless-challenge",
      title: "Flawless Focus",
      description: "Complete a daily challenge without an incorrect answer.",
      category: "hidden",
      hidden: true,
      rule: { type: "flawless-challenge" }
    }
  ]);

  const HISTORY_SOURCE_EVENT_TYPES = new Set([
    "lesson.completed",
    "exercise.attempted",
    "challenge.participated",
    "challenge.completed",
    "puzzle.solved"
  ]);
  const HISTORY_EVENT_TYPES = new Set([
    ...HISTORY_SOURCE_EVENT_TYPES,
    "strategy.mastered",
    "learning.milestone",
    "achievement.unlocked"
  ]);

  function parseGrid(rows) {
    return rows.map(row => Array.from(row, value => value === "." ? 0 : Number(value)));
  }

  function assertValidGrid(grid) {
    if (!Array.isArray(grid) || grid.length !== 9
      || grid.some(row => !Array.isArray(row) || row.length !== 9
        || row.some(value => !Number.isInteger(value) || value < 0 || value > 9))) {
      throw new TypeError("A Sudoku grid must be a 9 by 9 array of digits from 0 to 9.");
    }
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        const digit = grid[row][col];
        if (digit === 0) continue;
        if (grid[row].some((value, index) => index !== col && value === digit)
          || grid.some((values, index) => index !== row && values[col] === digit)) {
          throw new Error("The Sudoku grid contains a row or column conflict.");
        }
        const boxRow = Math.floor(row / 3) * 3;
        const boxCol = Math.floor(col / 3) * 3;
        for (let otherRow = boxRow; otherRow < boxRow + 3; otherRow++) {
          for (let otherCol = boxCol; otherCol < boxCol + 3; otherCol++) {
            if ((otherRow !== row || otherCol !== col) && grid[otherRow][otherCol] === digit) {
              throw new Error("The Sudoku grid contains a box conflict.");
            }
          }
        }
      }
    }
  }

  function candidateDigits(grid, row, col) {
    assertValidGrid(grid);
    if (!Number.isInteger(row) || row < 0 || row > 8
      || !Number.isInteger(col) || col < 0 || col > 8) {
      throw new RangeError("Cell coordinates must be between 0 and 8.");
    }
    if (grid[row][col] !== 0) return [];

    const unavailable = new Set(grid[row]);
    for (let index = 0; index < 9; index++) unavailable.add(grid[index][col]);
    const boxRow = Math.floor(row / 3) * 3;
    const boxCol = Math.floor(col / 3) * 3;
    for (let r = boxRow; r < boxRow + 3; r++) {
      for (let c = boxCol; c < boxCol + 3; c++) unavailable.add(grid[r][c]);
    }
    unavailable.delete(0);
    return Array.from({ length: 9 }, (_, index) => index + 1)
      .filter(digit => !unavailable.has(digit));
  }

  function getUnits() {
    const units = [];
    for (let row = 0; row < 9; row++) {
      units.push({ type: "row", index: row, cells: Array.from({ length: 9 }, (_, col) => ({ row, col })) });
    }
    for (let col = 0; col < 9; col++) {
      units.push({ type: "column", index: col, cells: Array.from({ length: 9 }, (_, row) => ({ row, col })) });
    }
    for (let boxRow = 0; boxRow < 3; boxRow++) {
      for (let boxCol = 0; boxCol < 3; boxCol++) {
        const cells = [];
        for (let row = boxRow * 3; row < boxRow * 3 + 3; row++) {
          for (let col = boxCol * 3; col < boxCol * 3 + 3; col++) cells.push({ row, col });
        }
        units.push({ type: "box", index: boxRow * 3 + boxCol, cells });
      }
    }
    return units;
  }

  const UNITS = getUnits();

  function findDeductions(grid, techniqueId) {
    assertValidGrid(grid);
    if (!TECHNIQUE_IDS.has(techniqueId) || techniqueId === "candidate-calculation") {
      throw new RangeError(`Unsupported deduction technique: ${techniqueId}`);
    }
    const candidates = grid.map((row, rowIndex) => row.map((_, colIndex) =>
      candidateDigits(grid, rowIndex, colIndex)));
    const deductions = [];
    const add = (kind, row, col, digit, reason) => {
      deductions.push({ kind, row, col, digit, techniqueId, reason });
    };

    if (techniqueId === "naked-single") {
      for (let row = 0; row < 9; row++) {
        for (let col = 0; col < 9; col++) {
          if (candidates[row][col].length === 1) {
            add("placement", row, col, candidates[row][col][0],
              `Cell R${row + 1}C${col + 1} has only one candidate.`);
          }
        }
      }
    }

    if (techniqueId === "hidden-single") {
      for (const unit of UNITS) {
        for (let digit = 1; digit <= 9; digit++) {
          const positions = unit.cells.filter(({ row, col }) => candidates[row][col].includes(digit));
          if (positions.length === 1) {
            const { row, col } = positions[0];
            add("placement", row, col, digit,
              `Digit ${digit} has only one possible location in this ${unit.type}.`);
          }
        }
      }
    }

    if (techniqueId === "naked-pair") {
      for (const unit of UNITS) {
        const pairs = new Map();
        for (const cell of unit.cells) {
          const values = candidates[cell.row][cell.col];
          if (values.length !== 2) continue;
          const key = values.join(",");
          if (!pairs.has(key)) pairs.set(key, []);
          pairs.get(key).push(cell);
        }
        for (const [digits, cells] of pairs) {
          if (cells.length !== 2) continue;
          const pairDigits = digits.split(",").map(Number);
          for (const cell of unit.cells) {
            if (cells.some(pairCell => pairCell.row === cell.row && pairCell.col === cell.col)) continue;
            for (const digit of pairDigits) {
              if (candidates[cell.row][cell.col].includes(digit)) {
                add("elimination", cell.row, cell.col, digit,
                  `The pair ${pairDigits.join(" and ")} reserves both digits in this ${unit.type}.`);
              }
            }
          }
        }
      }
    }

    if (techniqueId === "pointing-pair") {
      for (const unit of UNITS.filter(item => item.type === "box")) {
        for (let digit = 1; digit <= 9; digit++) {
          const positions = unit.cells.filter(({ row, col }) => candidates[row][col].includes(digit));
          if (positions.length < 2) continue;
          const sameRow = positions.every(cell => cell.row === positions[0].row);
          const sameCol = positions.every(cell => cell.col === positions[0].col);
          const lines = [];
          if (sameRow) lines.push({ type: "row", index: positions[0].row });
          if (sameCol) lines.push({ type: "column", index: positions[0].col });
          for (const line of lines) {
            const outside = UNITS.find(item => item.type === line.type && item.index === line.index);
            for (const cell of outside.cells) {
              const inBox = unit.cells.some(boxCell => boxCell.row === cell.row && boxCell.col === cell.col);
              if (!inBox && candidates[cell.row][cell.col].includes(digit)) {
                add("elimination", cell.row, cell.col, digit,
                  `This box confines ${digit} to the same ${line.type}.`);
              }
            }
          }
        }
      }
    }

    if (techniqueId === "box-line-reduction") {
      for (const unit of UNITS.filter(item => item.type === "row" || item.type === "column")) {
        for (let digit = 1; digit <= 9; digit++) {
          const positions = unit.cells.filter(({ row, col }) => candidates[row][col].includes(digit));
          if (positions.length < 2) continue;
          const boxRow = Math.floor(positions[0].row / 3);
          const boxCol = Math.floor(positions[0].col / 3);
          if (!positions.every(cell =>
            Math.floor(cell.row / 3) === boxRow && Math.floor(cell.col / 3) === boxCol)) continue;

          const box = UNITS.find(item => item.type === "box" && item.index === boxRow * 3 + boxCol);
          for (const cell of box.cells) {
            if (unit.cells.some(lineCell => lineCell.row === cell.row && lineCell.col === cell.col)) continue;
            if (candidates[cell.row][cell.col].includes(digit)) {
              add("elimination", cell.row, cell.col, digit,
                `This ${unit.type} confines ${digit} to the intersecting box.`);
            }
          }
        }
      }
    }

    return deductions;
  }

  function evaluateGuess(grid, techniqueId, guess) {
    assertValidGrid(grid);
    if (!guess || !Number.isInteger(guess.row) || !Number.isInteger(guess.col)
      || !Number.isInteger(guess.digit) || guess.digit < 1 || guess.digit > 9) {
      throw new TypeError("A learning answer must include a cell and a digit from 1 to 9.");
    }
    if (guess.row < 0 || guess.row > 8 || guess.col < 0 || guess.col > 8
      || grid[guess.row][guess.col] !== 0) {
      return { correct: false, reason: "Choose an empty cell." };
    }

    if (techniqueId === "candidate-calculation") {
      const candidates = candidateDigits(grid, guess.row, guess.col);
      return candidates.includes(guess.digit)
        ? { correct: true, reason: `Candidate ${guess.digit} is not ruled out in this cell.`, candidates }
        : { correct: false, reason: `Candidate ${guess.digit} is ruled out by the row, column, or box.`, candidates };
    }

    const deductions = findDeductions(grid, techniqueId);
    const match = deductions.find(action => action.row === guess.row
      && action.col === guess.col && action.digit === guess.digit);
    if (match) return { correct: true, reason: match.reason, action: match };

    const candidates = candidateDigits(grid, guess.row, guess.col);
    if (techniqueId === "naked-single" || techniqueId === "hidden-single") {
      return candidates.includes(guess.digit)
        ? { correct: false, reason: "That digit fits the Sudoku rules, but this technique has not proved it belongs here." }
        : { correct: false, reason: `Candidate ${guess.digit} is ruled out by the row, column, or box.` };
    }
    return candidates.includes(guess.digit)
      ? { correct: false, reason: `Candidate ${guess.digit} is possible, but the selected pattern does not prove it can be eliminated.` }
      : { correct: false, reason: `Candidate ${guess.digit} is already ruled out; choose a current candidate.` };
  }

  function getExercise(exerciseId) {
    const template = EXERCISE_TEMPLATES[exerciseId];
    if (!template) return null;
    return {
      ...template,
      grid: parseGrid(template.grid),
      focus: { ...template.focus }
    };
  }

  function getSudokuTrainingProblem(problemId) {
    const problem = TRAINING_PROBLEMS.find(item => item.id === problemId);
    if (!problem) return null;
    const exercise = getExercise(problem.id);
    if (!exercise) throw new Error(`Training puzzle data is missing: ${problem.id}`);
    const solutionMoves = exercise.techniqueId === "candidate-calculation"
      ? candidateDigits(exercise.grid, exercise.focus.row, exercise.focus.col).map(digit => ({
        kind: "candidate",
        row: exercise.focus.row,
        col: exercise.focus.col,
        digit,
        reason: "The digit is not ruled out by the cell's row, column, or box."
      }))
      : findDeductions(exercise.grid, exercise.techniqueId).map(({ kind, row, col, digit, reason }) => ({
        kind,
        row,
        col,
        digit,
        reason
      }));
    return {
      ...problem,
      objectives: [...problem.objectives],
      expectedTechniques: [...problem.expectedTechniques],
      exercise,
      solution: { moves: solutionMoves },
      validationRule: {
        type: "verified-deduction",
        techniqueId: exercise.techniqueId
      }
    };
  }

  puzzleEngineRegistry.register({
    id: "sudoku",
    category: "sudoku",
    getProblems() {
      return TRAINING_PROBLEMS.map(problem => ({
        ...problem,
        objectives: [...problem.objectives],
        expectedTechniques: [...problem.expectedTechniques]
      }));
    },
    getProblem: getSudokuTrainingProblem,
    validateAnswer(problemId, answer) {
      const problem = getSudokuTrainingProblem(problemId);
      if (!problem) throw new RangeError(`Unknown Sudoku training problem: ${problemId}`);
      return evaluateGuess(problem.exercise.grid, problem.exercise.techniqueId, answer);
    }
  });

  function getTrainingProblems() {
    return puzzleEngineRegistry.getProblems();
  }

  function getTrainingProblem(problemId) {
    return puzzleEngineRegistry.getProblem(problemId);
  }

  function normalizeTrainingDate(value) {
    if (value instanceof Date && Number.isFinite(value.getTime())) {
      return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
    }
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new TypeError("A daily challenge date must be a valid Date or YYYY-MM-DD string.");
    }
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
      throw new RangeError("A daily challenge date is invalid.");
    }
    return value;
  }

  function getDailyChallenge(date = new Date()) {
    const dateKey = normalizeTrainingDate(date);
    const [year, month, day] = dateKey.split("-").map(Number);
    const dayIndex = Math.floor(Date.UTC(year, month - 1, day) / 86400000);
    const problemIndex = ((dayIndex % TRAINING_PROBLEMS.length) + TRAINING_PROBLEMS.length)
      % TRAINING_PROBLEMS.length;
    const problem = getTrainingProblem(TRAINING_PROBLEMS[problemIndex].id);
    return {
      id: `daily-${dateKey}`,
      date: dateKey,
      problem
    };
  }

  function scoreTrainingChallenge({ difficulty, mistakes, elapsedSeconds }) {
    const baseScores = { beginner: 100, intermediate: 150, advanced: 200 };
    if (!Object.hasOwn(baseScores, difficulty)
      || !Number.isInteger(mistakes) || mistakes < 0
      || !Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
      throw new TypeError("Challenge scoring requires a supported difficulty and non-negative attempt data.");
    }
    return Math.max(0, baseScores[difficulty]
      - mistakes * 10
      - Math.floor(elapsedSeconds / 30) * 5);
  }

  function createEmptyTrainingProgress() {
    return {
      schemaVersion: TRAINING_PROGRESS_SCHEMA_VERSION,
      challenges: {},
      updatedAt: null
    };
  }

  function validateTrainingProgress(progress) {
    if (!progress || typeof progress !== "object"
      || progress.schemaVersion !== TRAINING_PROGRESS_SCHEMA_VERSION
      || !progress.challenges || typeof progress.challenges !== "object"
      || Array.isArray(progress.challenges)
      || !(progress.updatedAt === null || Number.isFinite(Date.parse(progress.updatedAt)))) {
      return false;
    }
    for (const [date, record] of Object.entries(progress.challenges)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
      const parsedDate = new Date(`${date}T00:00:00.000Z`);
      if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) return false;
      const dailyProblem = getDailyChallenge(date).problem;
      if (!record || typeof record !== "object"
        || record.problemId !== dailyProblem.id
        || !Number.isInteger(record.attempts) || record.attempts < 0
        || !Number.isInteger(record.mistakes) || record.mistakes < 0 || record.mistakes > record.attempts
        || !Number.isInteger(record.completions) || record.completions < 0
        || record.completions > record.attempts - record.mistakes
        || !(record.bestScore === null
          || (Number.isInteger(record.bestScore) && record.bestScore >= 0
            && record.bestScore <= dailyProblem.baseScore))
        || !(record.bestTimeSeconds === null
          || (Number.isInteger(record.bestTimeSeconds) && record.bestTimeSeconds >= 0))
        || !(record.bestMistakes === null
          || (Number.isInteger(record.bestMistakes) && record.bestMistakes >= 0
            && record.bestMistakes <= record.mistakes))
        || !(record.bestCompletedAt === null || Number.isFinite(Date.parse(record.bestCompletedAt)))
        || !(record.lastAttemptAt === null || Number.isFinite(Date.parse(record.lastAttemptAt)))) {
        return false;
      }
      const hasBest = record.bestScore !== null;
      if (hasBest !== (record.bestTimeSeconds !== null)
        || hasBest !== (record.bestMistakes !== null)
        || hasBest !== (record.bestCompletedAt !== null)
        || hasBest !== (record.completions > 0)) {
        return false;
      }
    }
    return true;
  }

  function recordTrainingAttempt(progress, challenge, attempt, attemptedAt = new Date()) {
    if (!validateTrainingProgress(progress)) {
      throw new TypeError("Training progress does not match the current schema.");
    }
    if (!challenge || typeof challenge !== "object"
      || !attempt || typeof attempt !== "object" || typeof attempt.correct !== "boolean"
      || !Number.isInteger(attempt.mistakes) || attempt.mistakes < 0
      || !Number.isFinite(attempt.elapsedSeconds) || attempt.elapsedSeconds < 0) {
      throw new TypeError("A training attempt must include a challenge, result, mistakes, and elapsed time.");
    }
    const date = normalizeTrainingDate(challenge.date);
    const expected = getDailyChallenge(date);
    if (challenge.id !== expected.id || challenge.problem?.id !== expected.problem.id) {
      throw new RangeError("Training attempt does not match the daily challenge for its date.");
    }
    if (!(attemptedAt instanceof Date) || !Number.isFinite(attemptedAt.getTime())) {
      throw new TypeError("Training attempt timestamp must be a valid Date.");
    }

    const prior = progress.challenges[date] || {
      problemId: expected.problem.id,
      attempts: 0,
      mistakes: 0,
      completions: 0,
      bestScore: null,
      bestTimeSeconds: null,
      bestMistakes: null,
      bestCompletedAt: null,
      lastAttemptAt: null
    };
    const next = {
      ...prior,
      attempts: prior.attempts + 1,
      mistakes: prior.mistakes + (attempt.correct ? 0 : 1),
      lastAttemptAt: attemptedAt.toISOString()
    };
    let score = null;
    if (attempt.correct) {
      score = scoreTrainingChallenge({
        difficulty: expected.problem.difficulty,
        mistakes: attempt.mistakes,
        elapsedSeconds: attempt.elapsedSeconds
      });
      next.completions += 1;
      if (next.bestScore === null || score > next.bestScore
        || (score === next.bestScore && attempt.elapsedSeconds < next.bestTimeSeconds)) {
        next.bestScore = score;
        next.bestTimeSeconds = Math.floor(attempt.elapsedSeconds);
        next.bestMistakes = attempt.mistakes;
        next.bestCompletedAt = attemptedAt.toISOString();
      }
    }
    const updatedProgress = {
      ...progress,
      challenges: { ...progress.challenges, [date]: next },
      updatedAt: attemptedAt.toISOString()
    };
    if (!validateTrainingProgress(updatedProgress)) {
      throw new Error("Recorded training attempt produced invalid progress.");
    }
    return { progress: updatedProgress, score };
  }

  function getTrainingRanking(progress) {
    if (!validateTrainingProgress(progress)) {
      throw new TypeError("Training progress does not match the current schema.");
    }
    return Object.entries(progress.challenges)
      .filter(([, record]) => record.bestScore !== null)
      .map(([date, record]) => ({
        date,
        problemId: record.problemId,
        score: record.bestScore,
        timeSeconds: record.bestTimeSeconds,
        mistakes: record.bestMistakes
      }))
      .sort((left, right) => right.score - left.score
        || left.timeSeconds - right.timeSeconds
        || right.date.localeCompare(left.date));
  }

  function createTrainingProgressRepository(storage) {
    const target = storage === undefined ? globalThis.SudokuStorage.local : storage;
    if (!target || typeof target.getItem !== "function" || typeof target.setItem !== "function") {
      throw new TypeError("Training progress storage must provide getItem and setItem.");
    }
    return Object.freeze({
      load() {
        const serialized = target.getItem(TRAINING_PROGRESS_STORAGE_KEY);
        if (serialized === null) return createEmptyTrainingProgress();
        let progress;
        try {
          progress = JSON.parse(serialized);
        } catch (error) {
          throw new Error("Saved training progress is not valid JSON.", { cause: error });
        }
        if (!validateTrainingProgress(progress)) {
          throw new Error("Saved training progress does not match the current schema.");
        }
        return progress;
      },
      save(progress) {
        if (!validateTrainingProgress(progress)) {
          throw new TypeError("Training progress does not match the current schema.");
        }
        const updated = { ...progress, updatedAt: new Date().toISOString() };
        target.setItem(TRAINING_PROGRESS_STORAGE_KEY, JSON.stringify(updated));
        return updated;
      }
    });
  }

  function createEmptyHistory() {
    return {
      schemaVersion: HISTORY_SCHEMA_VERSION,
      nextEventId: 1,
      events: [],
      unlockedAchievements: {},
      updatedAt: null
    };
  }

  function isValidDailyHistoryReference(payload) {
    if (!isNonEmptyString(payload.challengeId) || !isNonEmptyString(payload.problemId)) return false;
    const match = /^daily-(\d{4}-\d{2}-\d{2})$/.exec(payload.challengeId);
    if (!match) return false;
    const date = match[1];
    const parsedDate = new Date(`${date}T00:00:00.000Z`);
    return Number.isFinite(parsedDate.getTime())
      && parsedDate.toISOString().slice(0, 10) === date
      && getDailyChallenge(date).problem.id === payload.problemId;
  }

  function validateHistoryEvent(type, payload) {
    if (!HISTORY_EVENT_TYPES.has(type) || !payload || typeof payload !== "object"
      || Array.isArray(payload)) return false;
    if (type === "lesson.completed") {
      return payload.courseId === COURSE.id && Boolean(getLesson(payload.lessonId));
    }
    if (type === "exercise.attempted") {
      const problem = getTrainingProblem(payload.exerciseId);
      return Boolean(problem)
        && problem.expectedTechniques.includes(payload.techniqueId)
        && typeof payload.correct === "boolean";
    }
    if (type === "challenge.participated") return isValidDailyHistoryReference(payload);
    if (type === "challenge.completed") {
      return isValidDailyHistoryReference(payload)
        && Number.isInteger(payload.score) && payload.score >= 0
        && Number.isInteger(payload.elapsedSeconds) && payload.elapsedSeconds >= 0
        && Number.isInteger(payload.mistakes) && payload.mistakes >= 0;
    }
    if (type === "puzzle.solved") {
      return ["easy", "medium", "hard", "expert", "master", "extreme"].includes(payload.difficulty)
        && ["practice", "time"].includes(payload.mode)
        && Number.isInteger(payload.score) && payload.score >= 0
        && Number.isInteger(payload.durationSeconds) && payload.durationSeconds >= 0;
    }
    if (type === "strategy.mastered") {
      return TECHNIQUE_IDS.has(payload.techniqueId)
        && Number.isInteger(payload.correctAttempts) && payload.correctAttempts >= 3;
    }
    if (type === "learning.milestone") {
      return payload.courseId === COURSE.id && payload.milestoneId === "sudoku-fundamentals-complete";
    }
    if (type === "achievement.unlocked") {
      return ACHIEVEMENTS.some(achievement => achievement.id === payload.achievementId);
    }
    return false;
  }

  function validateHistory(history) {
    if (!history || typeof history !== "object"
      || history.schemaVersion !== HISTORY_SCHEMA_VERSION
      || !Number.isInteger(history.nextEventId) || history.nextEventId < 1
      || !Array.isArray(history.events)
      || !history.unlockedAchievements || typeof history.unlockedAchievements !== "object"
      || Array.isArray(history.unlockedAchievements)
      || !(history.updatedAt === null || Number.isFinite(Date.parse(history.updatedAt)))
      || history.nextEventId !== history.events.length + 1) {
      return false;
    }
    for (let index = 0; index < history.events.length; index++) {
      const event = history.events[index];
      if (!event || typeof event !== "object"
        || event.id !== index + 1
        || !HISTORY_EVENT_TYPES.has(event.type)
        || !Number.isFinite(Date.parse(event.occurredAt))
        || !validateHistoryEvent(event.type, event.payload)) {
        return false;
      }
    }
    const achievementEvents = history.events.filter(event => event.type === "achievement.unlocked");
    const unlockEvents = new Map(achievementEvents
      .map(event => [event.payload.achievementId, event]));
    if (unlockEvents.size !== achievementEvents.length) return false;
    for (const [achievementId, unlocked] of Object.entries(history.unlockedAchievements)) {
      const event = unlockEvents.get(achievementId);
      if (!ACHIEVEMENTS.some(achievement => achievement.id === achievementId)
        || !unlocked || typeof unlocked !== "object"
        || !Number.isInteger(unlocked.eventId)
        || !Number.isFinite(Date.parse(unlocked.unlockedAt))
        || !event || event.id !== unlocked.eventId || event.occurredAt !== unlocked.unlockedAt) {
        return false;
      }
    }
    return history.unlockedAchievements
      && unlockEvents.size === Object.keys(history.unlockedAchievements).length;
  }

  function isAchievementRuleSatisfied(rule, events) {
    if (rule.type === "event-count") {
      return events.filter(event => event.type === rule.eventType).length >= rule.count;
    }
    if (rule.type === "correct-deduction-count") {
      return events.filter(event => event.type === "exercise.attempted" && event.payload.correct
        && event.payload.techniqueId !== "candidate-calculation").length >= rule.count;
    }
    if (rule.type === "fundamentals-complete") {
      const completed = new Set(events
        .filter(event => event.type === "lesson.completed" && event.payload.courseId === COURSE.id)
        .map(event => event.payload.lessonId));
      return COURSE.chapters.flatMap(chapter => chapter.lessons)
        .every(lesson => completed.has(lesson.id));
    }
    if (rule.type === "flawless-challenge") {
      return events.some(event => event.type === "challenge.completed" && event.payload.mistakes === 0);
    }
    return false;
  }

  function recordHistoryEvent(history, type, payload, occurredAt = new Date()) {
    if (!validateHistory(history)) throw new TypeError("Learning history does not match the current schema.");
    if (!HISTORY_SOURCE_EVENT_TYPES.has(type) || !validateHistoryEvent(type, payload)) {
      throw new TypeError("Learning history event has an unsupported type or payload.");
    }
    if (!(occurredAt instanceof Date) || !Number.isFinite(occurredAt.getTime())) {
      throw new TypeError("Learning history event timestamp must be a valid Date.");
    }

    const timestamp = occurredAt.toISOString();
    const updated = {
      ...history,
      events: [...history.events],
      unlockedAchievements: { ...history.unlockedAchievements }
    };
    const appended = [];
    const append = (eventType, eventPayload) => {
      const event = {
        id: updated.nextEventId++,
        type: eventType,
        occurredAt: timestamp,
        payload: { ...eventPayload }
      };
      updated.events.push(event);
      appended.push(event);
      return event;
    };
    append(type, payload);

    if (type === "exercise.attempted" && payload.correct) {
      const techniqueAttempts = updated.events.filter(event => event.type === "exercise.attempted"
        && event.payload.correct && event.payload.techniqueId === payload.techniqueId).length;
      const alreadyMastered = updated.events.some(event => event.type === "strategy.mastered"
        && event.payload.techniqueId === payload.techniqueId);
      if (techniqueAttempts >= 3 && !alreadyMastered) {
        append("strategy.mastered", {
          techniqueId: payload.techniqueId,
          correctAttempts: techniqueAttempts
        });
      }
    }

    if (type === "lesson.completed" && payload.courseId === COURSE.id) {
      const completed = new Set(updated.events
        .filter(event => event.type === "lesson.completed" && event.payload.courseId === COURSE.id)
        .map(event => event.payload.lessonId));
      const courseComplete = COURSE.chapters.flatMap(chapter => chapter.lessons)
        .every(lesson => completed.has(lesson.id));
      const milestoneRecorded = updated.events.some(event => event.type === "learning.milestone"
        && event.payload.milestoneId === "sudoku-fundamentals-complete");
      if (courseComplete && !milestoneRecorded) {
        append("learning.milestone", {
          courseId: COURSE.id,
          milestoneId: "sudoku-fundamentals-complete"
        });
      }
    }

    for (const achievement of ACHIEVEMENTS) {
      if (updated.unlockedAchievements[achievement.id]
        || !isAchievementRuleSatisfied(achievement.rule, updated.events)) continue;
      const event = append("achievement.unlocked", { achievementId: achievement.id });
      updated.unlockedAchievements[achievement.id] = {
        unlockedAt: event.occurredAt,
        eventId: event.id
      };
    }
    updated.updatedAt = timestamp;
    if (!validateHistory(updated)) throw new Error("Recorded learning history is invalid.");
    return { history: updated, events: appended };
  }

  function getAchievements(history) {
    if (!validateHistory(history)) throw new TypeError("Learning history does not match the current schema.");
    return ACHIEVEMENTS.map(achievement => {
      const unlocked = history.unlockedAchievements[achievement.id] || null;
      const hiddenAndLocked = achievement.hidden && !unlocked;
      return {
        id: achievement.id,
        title: hiddenAndLocked ? "Hidden achievement" : achievement.title,
        description: hiddenAndLocked ? "Keep learning to discover this badge." : achievement.description,
        category: achievement.category,
        hidden: Boolean(achievement.hidden),
        unlockedAt: unlocked ? unlocked.unlockedAt : null
      };
    });
  }

  function getHistoryCalendar(history, weeks = 12, today = new Date()) {
    if (!validateHistory(history)) throw new TypeError("Learning history does not match the current schema.");
    if (!Number.isInteger(weeks) || weeks < 1 || weeks > 52) {
      throw new RangeError("History calendar weeks must be between 1 and 52.");
    }
    const todayKey = normalizeTrainingDate(today);
    const currentDay = new Date(`${todayKey}T00:00:00`);
    currentDay.setDate(currentDay.getDate() - currentDay.getDay() - (weeks - 1) * 7);
    const counts = new Map();
    for (const event of history.events) {
      const date = normalizeTrainingDate(new Date(event.occurredAt));
      counts.set(date, (counts.get(date) || 0) + 1);
    }
    return Array.from({ length: weeks * 7 }, (_, index) => {
      const date = new Date(currentDay);
      date.setDate(currentDay.getDate() + index);
      const key = normalizeTrainingDate(date);
      return { date: key, count: counts.get(key) || 0 };
    });
  }

  function getRecentHistory(history, limit = 10) {
    if (!validateHistory(history)) throw new TypeError("Learning history does not match the current schema.");
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new RangeError("Recent history limit must be between 1 and 100.");
    }
    return history.events.slice(-limit).reverse().map(event => ({
      ...event,
      payload: { ...event.payload }
    }));
  }

  function createHistoryRepository(storage) {
    const target = storage === undefined ? globalThis.SudokuStorage.local : storage;
    if (!target || typeof target.getItem !== "function" || typeof target.setItem !== "function") {
      throw new TypeError("Learning history storage must provide getItem and setItem.");
    }
    return Object.freeze({
      load() {
        const serialized = target.getItem(HISTORY_STORAGE_KEY);
        if (serialized === null) return createEmptyHistory();
        let history;
        try {
          history = JSON.parse(serialized);
        } catch (error) {
          throw new Error("Saved learning history is not valid JSON.", { cause: error });
        }
        if (!validateHistory(history)) {
          throw new Error("Saved learning history does not match the current schema.");
        }
        return history;
      },
      save(history) {
        if (!validateHistory(history)) {
          throw new TypeError("Learning history does not match the current schema.");
        }
        const updated = { ...history, updatedAt: new Date().toISOString() };
        target.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
        return updated;
      }
    });
  }

  function createTutorContext({ courseId = COURSE.id, lessonId, exerciseId = null, grid = null,
    progress = createEmptyProgress() } = {}) {
    const course = getCourse(courseId);
    const lesson = getLesson(lessonId);
    if (!course || !lesson) throw new RangeError("Tutor context requires a known course and lesson.");
    if (!validateProgress(progress)) throw new TypeError("Tutor context progress does not match the current schema.");

    const exercise = exerciseId ? getExercise(exerciseId) : null;
    if (exerciseId && (!exercise || lesson.exercise?.id !== exercise.id)) {
      throw new RangeError("Tutor context exercise does not belong to the selected lesson.");
    }
    let puzzle = null;
    if (grid !== null) {
      assertValidGrid(grid);
      puzzle = {
        grid: grid.map(row => [...row]),
        candidates: grid.map((row, rowIndex) => row.map((_, colIndex) =>
          candidateDigits(grid, rowIndex, colIndex)))
      };
    }

    const exerciseProgress = exerciseId
      ? progress.exercises[exerciseId] || { attempts: 0, correct: 0, lastAttemptAt: null }
      : null;
    return deepFreeze({
      schemaVersion: 1,
      path: { id: course.id, title: course.title },
      lesson: {
        id: lesson.id,
        title: lesson.title,
        objectives: [...lesson.objectives],
        completed: Boolean(progress.lessons[lesson.id])
      },
      completedLessonIds: Object.keys(progress.lessons),
      exercise: exercise ? {
        id: exercise.id,
        type: exercise.type,
        techniqueId: exercise.techniqueId,
        attempts: exerciseProgress.attempts,
        correct: exerciseProgress.correct
      } : null,
      puzzle
    });
  }

  function createTrainingTutorContext({
    problemId,
    grid = null,
    progress = createEmptyProgress(),
    history = createEmptyHistory(),
    selectedCell = null,
    selectedDigit = null,
    lastAnswer = null
  } = {}) {
    const problem = getTrainingProblem(problemId);
    if (!problem) throw new RangeError("Tutor context requires a known training problem.");
    if (problem.category !== "sudoku") {
      throw new RangeError("The rule-based Sudoku tutor is not available for this puzzle engine.");
    }
    if (!validateProgress(progress)) throw new TypeError("Tutor context progress does not match the current schema.");
    if (!validateHistory(history)) throw new TypeError("Tutor context history does not match the current schema.");
    const puzzleGrid = grid === null ? problem.exercise.grid : grid;
    assertValidGrid(puzzleGrid);
    if (selectedCell !== null && (!selectedCell || !Number.isInteger(selectedCell.row)
      || selectedCell.row < 0 || selectedCell.row > 8 || !Number.isInteger(selectedCell.col)
      || selectedCell.col < 0 || selectedCell.col > 8)) {
      throw new TypeError("Tutor selection must be a cell within the Sudoku grid.");
    }
    if (selectedDigit !== null && (!Number.isInteger(selectedDigit)
      || selectedDigit < 1 || selectedDigit > 9)) {
      throw new TypeError("Tutor selection digit must be between 1 and 9.");
    }
    if (lastAnswer !== null && (!lastAnswer || typeof lastAnswer !== "object"
      || typeof lastAnswer.correct !== "boolean"
      || !Number.isInteger(lastAnswer.row) || lastAnswer.row < 0 || lastAnswer.row > 8
      || !Number.isInteger(lastAnswer.col) || lastAnswer.col < 0 || lastAnswer.col > 8
      || !Number.isInteger(lastAnswer.digit) || lastAnswer.digit < 1 || lastAnswer.digit > 9)) {
      throw new TypeError("Tutor answer must include a result and valid cell and digit.");
    }
    const exerciseAttempts = history.events.filter(event => event.type === "exercise.attempted"
      && event.payload.exerciseId === problem.id);
    const savedAttempts = progress.exercises[problem.id] || { attempts: 0, correct: 0 };
    const trainingHistory = {
      attempts: exerciseAttempts.length,
      correct: exerciseAttempts.filter(event => event.payload.correct).length
    };
    const attempts = Math.max(savedAttempts.attempts, trainingHistory.attempts);
    const correct = Math.max(savedAttempts.correct, trainingHistory.correct);
    return deepFreeze({
      schemaVersion: 1,
      path: { id: COURSE.id, title: COURSE.title },
      lesson: {
        id: problem.id,
        title: problem.title,
        objectives: [...problem.objectives],
        completed: false
      },
      completedLessonIds: Object.keys(progress.lessons),
      exercise: {
        id: problem.id,
        type: problem.exercise.type,
        techniqueId: problem.exercise.techniqueId,
        attempts,
        correct,
        incorrect: attempts - correct
      },
      puzzle: {
        grid: puzzleGrid.map(row => [...row]),
        candidates: puzzleGrid.map((row, rowIndex) => row.map((_, colIndex) =>
          candidateDigits(puzzleGrid, rowIndex, colIndex)))
      },
      selection: selectedCell ? {
        cell: { row: selectedCell.row, col: selectedCell.col },
        digit: selectedDigit
      } : null,
      lastAnswer: lastAnswer ? { ...lastAnswer } : null
    });
  }

  function getTutorGuidance(context, { action, hintLevel = 1 } = {}) {
    if (!context || context.schemaVersion !== 1 || !context.exercise
      || !context.puzzle || !Array.isArray(context.puzzle.grid)) {
      throw new TypeError("Tutor guidance requires a complete puzzle context.");
    }
    const problem = getTrainingProblem(context.exercise.id);
    if (!problem || problem.category !== "sudoku"
      || problem.exercise.techniqueId !== context.exercise.techniqueId) {
      throw new RangeError("Tutor guidance context does not match a known training problem.");
    }
    assertValidGrid(context.puzzle.grid);
    if (!["explain", "hint", "diagnose", "review", "practice"].includes(action)) {
      throw new RangeError(`Unsupported tutor action: ${action}`);
    }

    if (action === "explain") {
      const lesson = COURSE.chapters.flatMap(chapter => chapter.lessons)
        .find(item => item.exercise?.techniqueId === problem.exercise.techniqueId);
      const section = lesson?.sections.find(item => item.type === "reasoning")
        || lesson?.sections.find(item => item.type === "concept");
      return {
        action,
        techniqueId: problem.exercise.techniqueId,
        lessonTitle: lesson?.title || problem.title,
        explanation: section?.body || problem.explanation,
        verified: true
      };
    }

    if (action === "review") {
      return {
        action,
        attempts: context.exercise.attempts,
        correct: context.exercise.correct,
        incorrect: context.exercise.incorrect ?? (context.exercise.attempts - context.exercise.correct),
        techniqueId: problem.exercise.techniqueId,
        lessonTitle: context.lesson.title
      };
    }

    if (action === "practice") {
      const alternatives = TRAINING_PROBLEMS.filter(item => item.id !== problem.id);
      const sameTechnique = alternatives.find(item =>
        item.expectedTechniques.includes(problem.exercise.techniqueId));
      const recommendation = sameTechnique || alternatives[0] || problem;
      return {
        action,
        problemId: recommendation.id,
        title: recommendation.title,
        techniqueId: recommendation.expectedTechniques[0],
        sameTechnique: recommendation.expectedTechniques.includes(problem.exercise.techniqueId)
      };
    }

    if (action === "diagnose") {
      if (!context.lastAnswer) return { action, available: false };
      const checked = evaluateGuess(context.puzzle.grid, problem.exercise.techniqueId, {
        row: context.lastAnswer.row,
        col: context.lastAnswer.col,
        digit: context.lastAnswer.digit
      });
      return {
        action,
        available: true,
        correct: checked.correct,
        reason: checked.reason,
        techniqueId: problem.exercise.techniqueId,
        cell: { row: context.lastAnswer.row, col: context.lastAnswer.col },
        digit: context.lastAnswer.digit
      };
    }

    if (!Number.isInteger(hintLevel) || hintLevel < 1 || hintLevel > 3) {
      throw new RangeError("Tutor hint level must be between 1 and 3.");
    }
    const techniqueId = problem.exercise.techniqueId;
    const selected = context.selection?.cell;
    if (techniqueId === "candidate-calculation") {
      const cell = selected || problem.exercise.focus;
      const candidates = candidateDigits(context.puzzle.grid, cell.row, cell.col);
      return {
        action,
        hintLevel,
        techniqueId,
        cell,
        candidates: hintLevel >= 2 ? candidates : undefined,
        reveal: hintLevel >= 3 ? { candidates } : undefined,
        verified: true
      };
    }

    const deductions = findDeductions(context.puzzle.grid, techniqueId);
    if (deductions.length === 0) {
      return { action, hintLevel, techniqueId, available: false, verified: true };
    }
    const selectedDigit = context.selection?.digit;
    const deduction = deductions.find(item => selected
      && item.row === selected.row && item.col === selected.col
      && (selectedDigit === null || selectedDigit === undefined || item.digit === selectedDigit))
      || deductions.find(item => item.row === problem.exercise.focus.row
        && item.col === problem.exercise.focus.col)
      || deductions[0];
    return {
      action,
      hintLevel,
      techniqueId,
      cell: hintLevel >= 2 ? { row: deduction.row, col: deduction.col } : undefined,
      reveal: hintLevel >= 3 ? {
        kind: deduction.kind,
        row: deduction.row,
        col: deduction.col,
        digit: deduction.digit,
        reason: deduction.reason
      } : undefined,
      verified: true
    };
  }

  function createEmptyProgress() {
    return {
      schemaVersion: PROGRESS_SCHEMA_VERSION,
      lessons: {},
      exercises: {},
      updatedAt: null
    };
  }

  function validateProgress(progress) {
    if (!progress || typeof progress !== "object"
      || progress.schemaVersion !== PROGRESS_SCHEMA_VERSION
      || !progress.lessons || typeof progress.lessons !== "object" || Array.isArray(progress.lessons)
      || !progress.exercises || typeof progress.exercises !== "object" || Array.isArray(progress.exercises)
      || !(progress.updatedAt === null || Number.isFinite(Date.parse(progress.updatedAt)))) {
      return false;
    }

    for (const [lessonId, lesson] of Object.entries(progress.lessons)) {
      if (!isNonEmptyString(lessonId) || !lesson || typeof lesson !== "object"
        || !Number.isFinite(Date.parse(lesson.completedAt))) {
        return false;
      }
    }

    for (const [exerciseId, exercise] of Object.entries(progress.exercises)) {
      if (!isNonEmptyString(exerciseId) || !exercise || typeof exercise !== "object"
        || !Number.isInteger(exercise.attempts) || exercise.attempts < 0
        || !Number.isInteger(exercise.correct) || exercise.correct < 0
        || exercise.correct > exercise.attempts
        || !(exercise.lastAttemptAt === null || Number.isFinite(Date.parse(exercise.lastAttemptAt)))) {
        return false;
      }
    }
    return true;
  }

  function createProgressRepository(storage) {
    const target = storage === undefined ? globalThis.SudokuStorage.local : storage;
    if (!target || typeof target.getItem !== "function" || typeof target.setItem !== "function") {
      throw new TypeError("Learning progress storage must provide getItem and setItem.");
    }

    return Object.freeze({
      load() {
        const serialized = target.getItem(PROGRESS_STORAGE_KEY);
        if (serialized === null) return createEmptyProgress();

        let progress;
        try {
          progress = JSON.parse(serialized);
        } catch (error) {
          throw new Error("Saved learning progress is not valid JSON.", { cause: error });
        }
        if (!validateProgress(progress)) {
          throw new Error("Saved learning progress does not match the current schema.");
        }
        return progress;
      },
      save(progress) {
        if (!validateProgress(progress)) {
          throw new TypeError("Learning progress does not match the current schema.");
        }
        const updated = { ...progress, updatedAt: new Date().toISOString() };
        target.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(updated));
        return updated;
      }
    });
  }

  globalThis.SudokuLearning = Object.freeze({
    CONTENT_SCHEMA_VERSION,
    PROGRESS_SCHEMA_VERSION,
    PROGRESS_STORAGE_KEY,
    TRAINING_PROGRESS_SCHEMA_VERSION,
    TRAINING_PROGRESS_STORAGE_KEY,
    HISTORY_SCHEMA_VERSION,
    HISTORY_STORAGE_KEY,
    getCourse,
    getLesson,
    getExercise,
    getTrainingProblems,
    getTrainingProblem,
    getDailyChallenge,
    scoreTrainingChallenge,
    createEmptyTrainingProgress,
    validateTrainingProgress,
    recordTrainingAttempt,
    getTrainingRanking,
    createTrainingProgressRepository,
    createEmptyHistory,
    validateHistory,
    recordHistoryEvent,
    getAchievements,
    getHistoryCalendar,
    getRecentHistory,
    createHistoryRepository,
    createTrainingTutorContext,
    getTutorGuidance,
    createTutorContext,
    candidateDigits,
    findDeductions,
    evaluateGuess,
    validateCourse,
    createEmptyProgress,
    validateProgress,
    createProgressRepository
  });
})();
