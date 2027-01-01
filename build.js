const fs = require('node:fs');
if (fs.existsSync('.env')) process.loadEnvFile();
const {SUPABASE_URL:url, SUPABASE_PUBLISHABLE_KEY:key} = process.env;
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !/^sb_publishable_[\w-]+$/.test(key)) {
  throw Error('Configure project URL and publishable key only');
}
fs.mkdirSync('dist',{recursive:true});
for (const name of ['index.html','learning.js','storage.js','backup.js','puzzle-engines.js','nonogram-engine.js','auth.js','sync.js','offline.js']) {
  fs.copyFileSync(name,'dist/'+name);
}
require('esbuild').buildSync({stdin:{contents:`import {createClient} from '@supabase/supabase-js';
  globalThis.platformClient = createClient(${JSON.stringify(url)},${JSON.stringify(key)},
    {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:SudokuStorage.browser}});`,
  resolveDir:process.cwd()}, bundle:true,minify:true,outfile:'dist/cloud-config.js'});
