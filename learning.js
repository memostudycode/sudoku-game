(() => {
  "use strict";

  const CONTENT_SCHEMA_VERSION = 1;
  const PROGRESS_SCHEMA_VERSION = 1;
  const PROGRESS_STORAGE_KEY = "sudokuLearningProgress";
  const SECTION_TYPES = new Set(["concept", "reasoning", "example", "guided"]);
  const EXERCISE_TYPES = new Set(["candidate-selection", "placement", "elimination"]);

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
            || !isNonEmptyString(exercise.techniqueId)) {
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
    validateCourse,
    createEmptyProgress,
    validateProgress,
    createProgressRepository
  });
})();
