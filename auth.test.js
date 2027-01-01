const test = require('node:test');
const assert = require('node:assert/strict');
require('./auth');
test('SDK adapter: email verification redirect, login, reset, password update, logout and errors', async () => {
  const calls = [];
  const auth = new Proxy({}, {get:(_,key) => args => { calls.push([key,args]); return {data:{}}; }});
  const api = SudokuAccounts({auth},'https://example.com/app');
  await api.register('a@example.com','example');
  await api.login('a@example.com','example');
  await api.reset('a@example.com');
  await api.update('example2');
  await api.logout();
  assert.equal(calls[0][1].options.emailRedirectTo,'https://example.com/app');
  assert.deepEqual(calls.map(c => c[0]),['signUp','signInWithPassword','resetPasswordForEmail','updateUser','signOut']);
  await assert.rejects(api.profile('a','!'),/Invalid/);
  await assert.rejects(SudokuAccounts({auth:{signInWithPassword:()=>({error:Error('denied')})}}).login(),/denied/);
});
