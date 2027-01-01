// Synchronous on purpose: gameplay must never await a network request.
(() => {
  'use strict';
  const keys = Object.freeze(['sudokuLanguage', 'sudokuTheme', 'sudokuStats', 'sudokuGameRecords',
    'sudokuUnfinishedGame', 'sudokuLearningProgress', 'sudokuTrainingProgress', 'sudoHistory']);
  const browser = {
    getItem: key => globalThis.localStorage.getItem(key),
    setItem: (key, value) => globalThis.localStorage.setItem(key, value),
    removeItem: key => globalThis.localStorage.removeItem(key)
  };
  function create(driver = browser, account = '') {
    const prefix = account ? `sudoku:${account}:` : '';
    const memory = new Map();
    const status = {error: null};
    function read(key) {
      if (memory.has(key)) return memory.get(key);
      try { return driver.getItem(prefix + key); }
      catch (error) { status.error = error; return null; }
    }
    function write(key, value) {
      try {
        if (value === null) driver.removeItem(prefix + key);
        else driver.setItem(prefix + key, value);
        memory.delete(key);
      } catch (error) {
        memory.set(key, value);
        status.error = error;
        if (typeof document !== 'undefined') {
          const notice = document.getElementById('dataStatus');
          if (notice) notice.textContent = 'Local save failed. Export before leaving.';
        }
        return false;
      }
      return true;
    }
    function change(key, value) {
      if (!keys.includes(key)) throw new TypeError('Unknown application key');
      if (read(key) === value) return;
      const saved = write(key, value);
      const pending = 'pending:' + key;
      write(pending,String(Math.max(Date.now(),Number(read(pending))+1)));
      return saved;
    }
    return {account, status, getItem: read, setItem: change, removeItem: key => change(key, null),
      metadata: write, pending: () => keys.filter(key => read('pending:' + key) !== null)};
  }
  globalThis.SudokuStorage = {keys, browser, create, local: create()};
})();
