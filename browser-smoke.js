// Run explicitly against a disposable browser profile. No traffic to a live Supabase project.
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const test = require('node:test');
test('guest offline reload, private game export, optional account UI and session switching',async t => {
  const server = http.createServer((req,res) => {
    const file = req.url === '/app' ? 'index.html' : req.url.slice(1);
    if (!/^[\w-]+\.(js|html)$/.test(file) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
    res.setHeader('Content-Type',file.endsWith('js')?'application/javascript':'text/html; charset=utf-8');
    res.end(fs.readFileSync(file));
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'});
  t.after(()=>browser.close());
  const url = 'http://127.0.0.1:'+server.address().port+'/app';
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await page.click('#startGameBtn');
  assert.equal(await page.locator('.cell').count(),81);
  assert.equal(await page.evaluate(()=>JSON.parse(SudokuBackup.dump(SudokuStorage.local,true)).data.sudokuUnfinishedGame.solution.length),9);
  assert.equal(await page.evaluate(()=>SudokuBackup.dump(SudokuStorage.local).includes('solution')),false);
  await page.context().setOffline(true);
  await page.reload();
  await page.click('#resumeGameBtn');
  assert.deepEqual(errors,[]);
  const account = await browser.newPage({serviceWorkers:'block'});
  account.setDefaultTimeout(8000);
  account.on('pageerror',e=>errors.push(e.message));
  const bundle = require('esbuild').buildSync({stdin:{contents:`import {createClient} from '@supabase/supabase-js';
    globalThis.platformClient=createClient('https://example.supabase.co','sb_publishable_placeholder',
      {auth:{storage:SudokuStorage.browser}})`,resolveDir:process.cwd()},bundle:true,write:false});
  await account.route('**/cloud-config.js',route=>route.fulfill({contentType:'application/javascript',body:bundle.outputFiles[0].text}));
  const requests = [];
  await account.route('https://example.supabase.co/**',route=>{
    const path = new URL(route.request().url()).pathname;
    requests.push(path);
    const user = {id:'alice',email:'alice@example.com'};
    const json = {
      '/auth/v1/signup':user,
      '/auth/v1/recover':{},
      '/auth/v1/token':{user,access_token:'offline-fixture',refresh_token:'offline-fixture',expires_in:3600,token_type:'bearer'},
      '/auth/v1/user':user,
      '/auth/v1/logout':{},
      '/rest/v1/rpc/platform_snapshot':{owner:'alice',revision:0,preferences:{},progress:{},records:[],events:[]},
      '/rest/v1/profiles':[{username:'alice'}]
    }[path];
    return route.fulfill({status:json?200:404,json:json || {}});
  });
  await account.goto(url);
  const open = () => account.getByRole('button',{name:'Account & data'}).click();
  await open();
  await account.fill('#accountEmail','alice@example.com');
  await account.fill('#accountPassword','test-only');
  await account.click('button[value=register]');
  await account.getByText('Check your email for a confirmation link.').waitFor();
  await Promise.all([account.waitForResponse(r=>r.url().includes('/auth/v1/recover')),account.click('button[value=reset]')]);
  await account.fill('#accountPassword','test-only');
  await Promise.all([account.waitForEvent('load'),account.click('button[value=login]')]);
  await open();
  await account.getByText('Synced',{exact:true}).waitFor();
  assert.equal(await account.evaluate(()=>SudokuStorage.local.account),'alice');
  await account.fill('#newPassword','changed-fixture');
  await account.click('#updatePassword');
  await account.getByText('Password updated.').waitFor();
  await account.context().setOffline(true);
  await account.click('#dataDialog form[method=dialog] button');
  await account.click('#startGameBtn');
  assert.ok(await account.evaluate(()=>SudokuStorage.local.pending().includes('sudokuUnfinishedGame')));
  await account.context().setOffline(false);
  await open();
  await Promise.all([account.waitForEvent('load'),account.click('#logout')]);
  assert.equal(await account.evaluate(()=>SudokuStorage.local.account),'');
  assert.equal(await account.evaluate(()=>SudokuStorage.local.getItem('sudokuUnfinishedGame')),null);
  assert.ok(requests.includes('/auth/v1/logout'));
  assert.deepEqual(errors,[]);
});
