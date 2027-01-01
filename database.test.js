const {PGlite} = require('@electric-sql/pglite');
const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
require('./storage');
require('./puzzle-engines');
require('./nonogram-engine');
require('./learning');
require('./backup');
require('./sync');
function device(user) {
  const map = new Map();
  return SudokuStorage.create({getItem:k => map.get(k) ?? null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},user);
}
const a = '00000000-0000-4000-8000-000000000001';
const b = '00000000-0000-4000-8000-000000000002';
test('migration: grants, RLS, CAS, retries and auth deletion cascade', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key); insert into auth.users values('${a}'),('${b}');
    create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
    grant usage on schema auth to authenticated;`);
  const dir = __dirname+'/supabase/migrations/';
  for (const name of fs.readdirSync(dir).sort()) await db.exec(fs.readFileSync(dir+name,'utf8'));
  const tables = ['profiles','user_settings','user_progress','active_games','game_records','history_events'];
  await db.exec('set role anon');
  for (const table of tables) await assert.rejects(db.query(`select * from ${table}`),/permission denied/);
  await assert.rejects(db.query('select read_platform()'),/permission denied/);
  const login = id => db.exec(`set role authenticated; set test.uid='${id}'`);
  const write = rev => db.query(`select write_platform('${a}',${rev},'${JSON.stringify({active:{private:true},
    events:[{key:'x',value:{type:'test'}}],records:[{key:'y',value:{score:5}}]})}')`);
  await login(a);
  await db.exec(`insert into profiles values('${a}','alice')`);
  await write(0);
  await assert.rejects(write(0),/Revision conflict/);
  await write(1);
  const read = async () => (await db.query('select read_platform() as data')).rows[0].data;
  assert.equal((await read()).events.length,1);
  assert.equal((await read()).records.length,1);
  await login(b);
  for (const table of tables) {
    assert.equal((await db.query(`select * from ${table}`)).rows.length,0);
    await assert.rejects(db.query(`delete from ${table}`),/permission denied/);
  }
  await assert.rejects(write(2),/Account mismatch/);
  await assert.rejects(db.exec(`insert into profiles values('${a}','other')`),/row-level security/);
  await assert.rejects(db.exec(`insert into profiles values('${b}','alice')`),/unique/);
  assert.equal((await read()).active,null);
  await t.test('guest migration, offline retry, two devices and conflicting boards via actual SQL RPCs',async () => {
    const client = {async rpc(name,args) {
      const result = name === 'platform_snapshot' ? await db.query('select platform_snapshot() as value') :
        await db.query('select write_platform($1,$2,$3) as value',[args.expected_user,args.expected_revision,JSON.stringify(args.changes)]);
      return {data:result.rows[0].value};
    }};
    const guest = device(), first = device(b), second = device(b);
    const record = {mode:'time',difficulty:'easy',score:10,durationSeconds:5,completedAt:new Date().toISOString()};
    const h = SudokuLearning.recordHistoryEvent(SudokuLearning.createEmptyHistory(),'puzzle.solved',record).history;
    SudokuBackup.apply(guest,{sudokuGameRecords:[record],sudoHistory:h,sudokuTheme:'dark',
      sudokuLearningProgress:{...SudokuLearning.createEmptyProgress(),lessons:{one:{completedAt:record.completedAt}}}});
    SudokuSync.migrate(guest,first);
    SudokuSync.migrate(guest,first);
    assert.equal(SudokuBackup.snapshot(guest).sudokuTheme,'dark');
    await assert.rejects(SudokuSync.sync(first,{rpc:()=>({error:Error('offline')})}),/offline/);
    assert.ok(first.pending().length);
    await SudokuSync.sync(first,client);
    await SudokuSync.sync(first,client);
    const restored = (await SudokuSync.sync(second,client)).data;
    assert.equal(restored.sudokuTheme,'dark');
    assert.equal(restored.sudokuGameRecords.length,1);
    assert.equal(restored.sudoHistory.events.length,h.events.length);
    assert.deepEqual(restored.sudoHistory.unlockedAchievements,h.unlockedAchievements);
    assert.ok(restored.sudokuLearningProgress.lessons.one);
    const solution = Array.from({length:9},(_,i)=>Array.from({length:9},(_,j)=>(3*i+Math.floor(i/3)+j)%9+1));
    const game = {currentDiff:'easy',puzzle:solution,solution,boardData:solution,historyStack:[],timerRunning:false,
      isTimeMode:false,timerStartTs:null,mistakeCount:0,hintRemain:3,timerPausedSeconds:0,timerElapsedSeconds:0,totalElapsedSeconds:0};
    first.setItem('sudokuUnfinishedGame',JSON.stringify(game));
    second.setItem('sudokuUnfinishedGame',JSON.stringify({...game,hintRemain:2}));
    await SudokuSync.sync(first,client);
    assert.equal((await SudokuSync.sync(second,client)).conflict,true);
    SudokuSync.resolveBoard(second,true);
    assert.equal(JSON.parse(second.getItem('boardBackup')).hintRemain,2);
    first.removeItem('sudokuUnfinishedGame');
    await SudokuSync.sync(first,client);
    await SudokuSync.sync(second,client);
    assert.equal(second.getItem('sudokuUnfinishedGame'),null);
    assert.equal((await read()).records.length,1);
  });
  await db.exec(`reset role; delete from auth.users where id='${a}'`);
  for (const table of tables) assert.equal((await db.query(`select * from ${table} where user_id='${a}'`)).rows.length,0);
});
