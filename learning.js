(() => {
  "use strict";

  const CONTENT_SCHEMA_VERSION = 1;
  const PROGRESS_SCHEMA_VERSION = 1;
  const PROGRESS_STORAGE_KEY = "sudokuLearningProgress";
  const SECTION_TYPES = new Set(["concept", "reasoning", "example", "guided"]);
  const EXERCISE_TYPES = new Set(["placement", "elimination"]);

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
          || !Array.isArray(lesson.sections)
          || lesson.sections.length === 0
          || lessonIds.has(lesson.id)) {
          return false;
        }
        lessonIds.add(lesson.id);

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
    return true;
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
    validateCourse,
    createEmptyProgress,
    validateProgress,
    createProgressRepository
  });
})();
