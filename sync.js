(() => {
  'use strict';
  const B = SudokuBackup;
  const [lang,theme,stats,games,active,learning,training,history] = SudokuStorage.keys;
  const equal = (a,b) => B.canonical(a) === B.canonical(b);
  const pick = (data,keys) => Object.fromEntries(keys.filter(k => k in data).map(k => [k,data[k]]));
  function additions(items,remote) {
    const known = new Set(remote.map(B.stable));
    return items.filter(item => !known.has(B.stable(item))).map(value => ({key:B.stable(value),value}));
  }
  function reconcile(store,local,cloud,playing) {
    const remote = {...pick(cloud.progress,[stats,learning,training])};
    if (cloud.events.length) remote[history] = B.rebuild(cloud.events);
    if (cloud.records.length) remote[games] = cloud.records;
    if (cloud.active?.state) remote[active] = cloud.active.state;
    const preferences = {};
    for (const key of [lang,theme]) {
      const pref = cloud.preferences[key];
      const stamp = Number(store.getItem('pending:'+key));
      if (pref) {
        if (!Number.isSafeInteger(pref.time) || pref.time < 0) throw Error('Invalid preference');
        B.validate({[key]:pref.value});
      }
      if (local[key] && (!pref || stamp > pref.time)) preferences[key] = {value:local[key],time:stamp};
      else if (pref) remote[key] = pref.value;
    }
    const next = {...B.merge(local,remote),...pick(remote,[lang,theme])};
    const changes = {};
    if (Object.keys(preferences).length) changes.preferences = preferences;
    const progress = pick(next,[stats,learning,training]);
    const delta = Object.fromEntries(Object.entries(progress).filter(([k,v]) => !equal(v,cloud.progress[k])));
    if (Object.keys(delta).length) changes.progress = delta;
    const records = additions(next[games] || [],cloud.records);
    const events = additions(next[history]?.events || [],cloud.events);
    if (records.length) changes.records = records;
    if (events.length) changes.events = events;
    const version = cloud.active?.version || 0;
    const dirty = !!store.getItem('pending:'+active);
    const divergent = !equal(local[active],remote[active]);
    const conflict = divergent && ((dirty && version !== Number(store.getItem('boardVersion'))) || (!dirty && playing));
    if (dirty || conflict) {
      if (local[active]) next[active] = local[active]; else delete next[active];
      if (!conflict && divergent) changes.active = local[active] || null;
    } else if (!remote[active]) delete next[active];
    return {next,changes,version,conflict};
  }
  async function sync(store,client,isPlaying=()=>false) {
    const owner = store.account;
    if (!owner || store.status.error) throw Error('No durable account storage');
    async function rpc(name,args) {
      const {data,error} = await client.rpc(name,args);
      if (error) throw error;
      return data;
    }
    const cloud = await rpc('platform_snapshot');
    if (cloud.owner !== owner) throw Error('Session changed');
    const before = B.snapshot(store);
    const pending = store.pending().map(k => [k,store.getItem('pending:'+k)]);
    const {next,changes,version,conflict} = reconcile(store,before,cloud,isPlaying());
    if (store.status.error) throw Error('Storage failed');
    let revision = cloud.revision;
    if (Object.keys(changes).length) revision = await rpc('write_platform',{
      expected_user:owner,expected_revision:cloud.revision,changes
    });
    if (conflict) {
      store.metadata('boardConflict',JSON.stringify(cloud.active));
    }
    // Never install an old response over gameplay that continued during the write.
    const now = B.snapshot(store);
    for (const key of SudokuStorage.keys) {
      if (equal(before[key],now[key])) continue;
      if (key in now) next[key] = now[key]; else delete next[key];
    }
    if (isPlaying() && !equal(now[active],next[active])) throw Error('Game in progress');
    B.apply(store,next,false);
    if (!conflict && (equal(before[active],now[active]) || 'active' in changes)) {
      store.metadata('boardConflict',null);
      store.metadata('boardVersion',String('active' in changes ? revision : version));
    }
    for (const [key,stamp] of pending) {
      if (key === active && conflict) continue;
      if (equal(before[key],now[key]) && stamp === store.getItem('pending:'+key)) store.metadata('pending:'+key,null);
    }
    if (store.status.error) throw Error('Storage failed');
    return {changed:!equal(now,next),conflict,data:next};
  }
  function resolveBoard(store,useCloud) {
    const cloud = JSON.parse(store.getItem('boardConflict'));
    if (!cloud) throw Error('No conflict');
    const backup = useCloud ? B.snapshot(store)[active] : cloud.state;
    if (!store.metadata('boardBackup',JSON.stringify(backup || null))) throw Error('Backup failed');
    if (useCloud) {
      if (cloud.state) B.validate({[active]:cloud.state});
      store.metadata(active,cloud.state ? JSON.stringify(cloud.state) : null);
    }
    store.metadata('pending:'+active,useCloud ? null : String(Date.now()));
    store.metadata('boardVersion',String(cloud.version));
    store.metadata('boardConflict',null);
    if (store.status.error) throw Error('Storage failed');
  }
  function migrate(guest,store) {
    if (!store.account || guest.account || guest.status.error || store.status.error) throw Error('Invalid migration');
    const original = B.snapshot(store), incoming = B.snapshot(guest);
    if (guest.status.error || store.status.error) throw Error('Storage failed');
    if (!store.getItem('guestBackup') && !store.metadata('guestBackup',B.dump(guest,true))) throw Error('Backup failed');
    B.apply(store,B.merge(original,incoming));
  }
  globalThis.SudokuSync = {sync,migrate,resolveBoard};
  globalThis.startPlatformSync = (client,store,guest) => {
    const el = id => document.getElementById(id);
    const status = msg => { el('syncStatus').textContent = msg; };
    let busy = false, timer, delay = 2000;
    const playing = () => isGameActive;
    async function run() {
      if (busy) return;
      busy = true;
      clearTimeout(timer);
      try {
        status('Syncing…');
        const result = await sync(store,client,playing);
        if (result.changed) refreshFromStorage(result.data);
        el('boardChoice').hidden = !result.conflict;
        status(result.conflict ? 'Two puzzle versions. Exit play to choose.' : store.pending().length ? 'Changes queued' : 'Synced');
        delay = 2000;
      } catch {
        status(store.status.error ? 'Local save failed. Export before leaving.' : 'Sync failed. Local progress kept; retrying.');
        delay = Math.min(delay*2,60000);
      } finally {
        busy = false;
        timer = setTimeout(run,delay > 2000 ? delay : store.pending().length ? 5000 : 30000);
      }
    }
    el('migrateGuest').onclick = () => {
      if (busy || playing()) return status('Wait for sync and exit play first.');
      if (!confirm('Copy this browser’s guest data, including any private solution, to this account? Existing account settings and board take priority.')) return;
      try { migrate(guest,store); refreshFromStorage(B.snapshot(store)); run(); }
      catch { status('Migration failed. Guest data retained.'); }
    };
    for (const button of ['keepLocal','useCloud']) el(button).onclick = () => {
      if (busy || playing()) return status('Wait for sync and exit play first.');
      if (!confirm('Continue with this version? A local copy of the other version will be kept.')) return;
      try { resolveBoard(store,button === 'useCloud'); refreshFromStorage(B.snapshot(store)); run(); }
      catch { status('Could not resolve puzzle. Export before leaving.'); }
    };
    el('syncNow').onclick = run;
    addEventListener('online',run);
    addEventListener('focus',run);
    run();
  };
})();
