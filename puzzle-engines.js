(() => {
  "use strict";

  const engines = new Map();

  function validateEngine(engine) {
    return Boolean(engine && typeof engine === "object"
      && typeof engine.id === "string" && engine.id.trim()
      && typeof engine.category === "string" && engine.category.trim()
      && typeof engine.getProblems === "function"
      && typeof engine.getProblem === "function"
      && typeof engine.validateAnswer === "function");
  }

  function register(engine) {
    if (!validateEngine(engine)) {
      throw new TypeError("Puzzle engines must provide an id, category, problem catalog, and answer validator.");
    }
    if (engines.has(engine.id)) throw new Error(`Puzzle engine is already registered: ${engine.id}`);
    engines.set(engine.id, Object.freeze(engine));
    return engines.get(engine.id);
  }

  function get(engineId) {
    return engines.get(engineId) || null;
  }

  function list() {
    return Array.from(engines.values());
  }

  function getProblems() {
    return list().flatMap(engine => engine.getProblems());
  }

  function getProblem(problemId) {
    for (const engine of engines.values()) {
      const problem = engine.getProblem(problemId);
      if (problem) return problem;
    }
    return null;
  }

  globalThis.SudokuPuzzleEngines = Object.freeze({
    register,
    get,
    list,
    getProblems,
    getProblem
  });
})();
