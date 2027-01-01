const {PGlite} = require('@electric-sql/pglite');
const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const a = '00000000-0000-4000-8000-000000000001';
const b = '00000000-0000-4000-8000-000000000002';
test('migration: grants, RLS, CAS, retries and auth deletion cascade', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key); insert into auth.users values('${a}'),('${b}');
    create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
    grant usage on schema auth to authenticated;`);
  await db.exec(fs.readFileSync(__dirname+'/supabase/migrations/202701010001_platform.sql','utf8'));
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
  await db.exec(`reset role; delete from auth.users where id='${a}'`);
  for (const table of tables) assert.equal((await db.query(`select * from ${table}`)).rows.length,0);
});
