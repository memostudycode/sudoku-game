const test = require('node:test');
const assert = require('node:assert/strict');
require('./storage');
require('./puzzle-engines');
require('./nonogram-engine');
require('./learning');
function memory() {
  const map = new Map();
  return {getItem:k => map.get(k) ?? null, setItem:(k,v) => map.set(k,v), removeItem:k => map.delete(k)};
}
test('legacy keys, invalid repository data, scoped writes and pending deletes', () => {
  const driver = memory();
  driver.setItem('sudokuLearningProgress','{');
  const guest = SudokuStorage.create(driver);
  assert.throws(() => SudokuLearning.createProgressRepository(guest).load(), /JSON/);
  const user = SudokuStorage.create(driver,'alice');
  user.setItem('sudokuTheme','dark');
  assert.equal(guest.getItem('sudokuTheme'),null);
  user.removeItem('sudokuTheme');
  assert.deepEqual(SudokuStorage.create(driver,'alice').pending(),['sudokuTheme']);
});
test('blocked browser storage keeps session changes and signals failure', () => {
  const store = SudokuStorage.create({});
  store.setItem('sudokuLanguage','ko');
  assert.equal(store.getItem('sudokuLanguage'),'ko');
  assert.ok(store.status.error);
});
