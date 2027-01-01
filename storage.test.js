const test = require('node:test');
const assert = require('node:assert/strict');
require('./storage');
require('./puzzle-engines');
require('./nonogram-engine');
require('./learning');
require('./backup');
const B = SudokuBackup;
test('validated import, confirmation, repeat merge, replacement and rollback', () => {
  const store = SudokuStorage.create(memory());
  store.setItem('sudokuTheme','dark');
  const h = SudokuLearning.recordHistoryEvent(SudokuLearning.createEmptyHistory(),'puzzle.solved',
    {difficulty:'easy',mode:'time',score:10,durationSeconds:50}).history;
  const file = JSON.stringify({version:1,privateGame:false,data:{sudoHistory:h}});
  assert.equal(B.restore(store,file,'replace',()=>false),false);
  for (const invalid of ['{',file.replace('"version":1','"version":2'),file.replace('easy','bad'),
    JSON.stringify({version:1,privateGame:true,data:{sudokuUnfinishedGame:{solution:[]}}})]) {
    assert.throws(() => B.restore(store,invalid,'replace',()=>true));
  }
  assert.deepEqual(B.snapshot(store),{sudokuTheme:'dark'});
  B.restore(store,file,'merge',()=>true);
  B.restore(store,file,'merge',()=>true);
  assert.equal(B.snapshot(store).sudoHistory.events.length,h.events.length);
  B.restore(store,file,'replace',()=>true);
  assert.equal(JSON.parse(store.getItem('rollback')).data.sudokuTheme,'dark');
  assert.equal(store.getItem('sudokuTheme'),null);
});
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
