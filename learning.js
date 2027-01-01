(() => {
  "use strict";

  const CONTENT_SCHEMA_VERSION = 1;
  const PROGRESS_SCHEMA_VERSION = 1;
  const PROGRESS_STORAGE_KEY = "sudokuLearningProgress";
  const SECTION_TYPES = new Set(["concept", "reasoning", "example", "guided"]);
  const EXERCISE_TYPES = new Set(["candidate-selection", "placement", "elimination"]);
  const TECHNIQUE_IDS = new Set([
    "candidate-calculation",
    "naked-single",
    "hidden-single",
    "naked-pair",
    "pointing-pair",
    "box-line-reduction"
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
    const target = storage === undefined ? globalThis.localStorage : storage;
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
    getCourse,
    getLesson,
    getExercise,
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
