(() => {
  'use strict';
  const {keys, local} = SudokuStorage;
  const [language, theme, stats, games, active, learning, training, history] = keys;
  const L = SudokuLearning;
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const difficulty = d => ['easy','medium','hard','expert','master','extreme'].includes(d);
  const grid = g => Array.isArray(g) && g.length === 9 && g.every(row => Array.isArray(row)
    && row.length === 9 && row.every(n => count(n) && n <= 9));
  function validGame(g) {
    if (!g || !difficulty(g.currentDiff) || ![g.boardData,g.puzzle,g.solution].every(grid)
      || !Array.isArray(g.historyStack) || g.historyStack.length > 50 || !g.historyStack.every(grid)
      || ![g.mistakeCount,g.hintRemain,g.timerPausedSeconds,g.timerElapsedSeconds,g.totalElapsedSeconds].every(count)
      || g.hintRemain > 3 || !(g.timerStartTs === null || count(g.timerStartTs))
      || typeof g.timerRunning !== 'boolean' || typeof g.isTimeMode !== 'boolean') return false;
    const s = g.solution;
    for (let i=0; i<9; i++) {
      const box = s.map((_,j) => s[3*Math.floor(i/3)+Math.floor(j/3)][3*(i%3)+j%3]);
      if ([s[i],s.map(row => row[i]),box].some(unit => unit.includes(0) || new Set(unit).size !== 9)) return false;
      if (g.puzzle[i].some((n,j) => n && (n !== s[i][j] || n !== g.boardData[i][j]))) return false;
    }
    return true;
  }
  const checks = {
    [language]: x => ['en','zh-CN','ja','ko'].includes(x),
    [theme]: x => ['dark','light'].includes(x),
    [stats]: x => x && count(x.totalPlay) && count(x.starRec) && (x.fastest === null || count(x.fastest)),
    [games]: x => Array.isArray(x) && x.every(r => r && difficulty(r.difficulty) && ['practice','time'].includes(r.mode)
      && count(r.score) && count(r.durationSeconds) && typeof r.completedAt === 'string' && Number.isFinite(Date.parse(r.completedAt))
      && ['mistakes','hintsUsed'].every(k => !(k in r) || count(r[k]))),
    [active]: validGame, [learning]: L.validateProgress, [training]: L.validateTrainingProgress, [history]: L.validateHistory
  };
  function validate(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid backup');
    JSON.stringify(data, (key,value) => {
      if (['__proto__','constructor','prototype'].includes(key)) throw Error('Unsafe field');
      return value;
    });
    for (const [k,v] of Object.entries(data)) {
      if (!keys.includes(k) || !checks[k](v)) throw Error('Invalid data: ' + k);
    }
    for (const list of [data[games] || [], data[history]?.events || []]) {
      const ids = new Set();
      for (const item of list) {
        if (item.syncId === undefined) continue;
        if (typeof item.syncId !== 'string' || !/^[\w-]{1,100}$/.test(item.syncId) || ids.has(item.syncId)) throw Error('Invalid duplicate ID');
        ids.add(item.syncId);
      }
    }
    return data;
  }
  const encode = (k,v) => v === undefined ? null : [language,theme].includes(k) ? v : JSON.stringify(v);
  function snapshot(store) {
    const data = {};
    for (const key of keys) {
      const raw = store.getItem(key);
      if (raw !== null) data[key] = [language,theme].includes(key) ? raw : JSON.parse(raw);
    }
    return validate(data);
  }
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2,'0')).join('');
  // Legacy numeric IDs are device-local. Canonical content survives JSONB key reordering.
  function canonical(value) {
    return JSON.stringify(value, (_,v) => v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map(k => [k,v[k]])) : v);
  }
  function stable(item) {
    const {id, ...content} = item;
    return item.syncId || canonical(content);
  }
  function union(a,b) {
    const byId = new Map();
    for (const item of [...a,...b]) {
      const key = stable(item);
      const prior = byId.get(key);
      if (prior && canonical({...prior,id:null}) !== canonical({...item,id:null})) throw Error('Conflicting IDs');
      byId.set(key,item);
    }
    return [...byId.values()].sort((x,y) => Date.parse(x.occurredAt || x.completedAt) - Date.parse(y.occurredAt || y.completedAt)
      || Number(x.type === 'achievement.unlocked') - Number(y.type === 'achievement.unlocked')
      || stable(x).localeCompare(stable(y)));
  }
  function rebuild(events) {
    const h = L.createEmptyHistory();
    for (const e of union(events,[])) {
      if (e.type === 'achievement.unlocked') {
        const key = e.payload.achievementId;
        if (h.unlockedAchievements[key]) continue;
        h.unlockedAchievements[key] = {eventId:h.nextEventId,unlockedAt:e.occurredAt};
      }
      h.events.push({...e,id:h.nextEventId++});
      h.updatedAt = e.occurredAt;
    }
    return h;
  }
  const latest = (...times) => times.filter(Boolean).sort().pop() || null;
  function merge(a,b) {
    validate(a); validate(b);
    const out = structuredClone({...b,...a});
    if (a[history] && b[history]) out[history] = rebuild([...a[history].events,...b[history].events]);
    const events = out[history]?.events || [];
    if (out[learning]) {
      const x = a[learning] || L.createEmptyProgress(), y = b[learning] || L.createEmptyProgress();
      const exercises = {};
      for (const key of Object.keys({...x.exercises,...y.exercises})) {
        const l = x.exercises[key] || {}, r = y.exercises[key] || {};
        const attempts = events.filter(e => e.type === 'exercise.attempted' && e.payload.exerciseId === key && e.payload.lessonAttempt);
        const correct = Math.max(l.correct || 0,r.correct || 0,attempts.filter(e => e.payload.correct).length);
        exercises[key] = {correct, attempts:Math.max(correct,l.attempts || 0,r.attempts || 0,attempts.length),
          lastAttemptAt:latest(l.lastAttemptAt,r.lastAttemptAt)};
      }
      const lessons = {...y.lessons,...x.lessons};
      for (const key of Object.keys(lessons)) {
        if (Date.parse(y.lessons[key]?.completedAt) > Date.parse(x.lessons[key]?.completedAt)) lessons[key] = y.lessons[key];
      }
      out[learning] = {...x,lessons,exercises,updatedAt:latest(x.updatedAt,y.updatedAt)};
    }
    if (out[training]) {
      const x = a[training] || L.createEmptyTrainingProgress(), y = b[training] || L.createEmptyTrainingProgress();
      const challenges = {...x.challenges,...y.challenges};
      for (const date of Object.keys(challenges)) {
        const l = x.challenges[date] || challenges[date], r = y.challenges[date] || challenges[date];
        const attempts = events.filter(e => e.type === 'exercise.attempted' && e.payload.challengeDate === date);
        const mistakes = Math.max(l.mistakes,r.mistakes,attempts.filter(e => !e.payload.correct).length);
        const completions = Math.max(l.completions,r.completions,attempts.filter(e => e.payload.correct).length);
        const best = [l,r].sort((p,q) => (q.bestScore ?? -1)-(p.bestScore ?? -1) || p.bestTimeSeconds-q.bestTimeSeconds
          || p.bestMistakes-q.bestMistakes || String(p.bestCompletedAt).localeCompare(String(q.bestCompletedAt)))[0];
        challenges[date] = {...best,mistakes,completions,attempts:Math.max(l.attempts,r.attempts,mistakes+completions),
          lastAttemptAt:latest(l.lastAttemptAt,r.lastAttemptAt)};
      }
      out[training] = {...x,challenges,updatedAt:latest(x.updatedAt,y.updatedAt)};
    }
    if (out[games]) out[games] = union(a[games] || [], b[games] || []);
    if (out[stats] || out[games]) {
      const timed = (out[games] || []).filter(r => r.mode === 'time');
      const times = [a[stats]?.fastest,b[stats]?.fastest,...timed.map(r => r.durationSeconds)].filter(count);
      out[stats] = {totalPlay:Math.max(a[stats]?.totalPlay || 0,b[stats]?.totalPlay || 0,out[games]?.length || 0),
        starRec:Math.max(a[stats]?.starRec || 0,b[stats]?.starRec || 0,timed.length),
        fastest:times.length ? times.reduce((x,y) => Math.min(x,y)) : null};
    }
    return validate(out);
  }
  function apply(store,data,dirty=true) {
    validate(data);
    const old = snapshot(store);
    if (store.status.error) throw Error('Storage unavailable');
    try {
      for (const key of keys) {
        if (canonical(old[key]) === canonical(data[key])) continue;
        (dirty ? store.setItem : store.metadata)(key,encode(key,data[key]));
        if (store.status.error) throw Error('Storage full; export before leaving');
      }
    } catch (error) {
      for (const k of keys) store.metadata(k,encode(k,old[k]));
      throw error;
    }
  }
  function dump(store,privateGame=false) {
    const data = snapshot(store);
    if (!privateGame) delete data[active];
    return JSON.stringify({version:1,privateGame,data});
  }
  function restore(store,text,mode,confirmChange) {
    const file = JSON.parse(text);
    if (file.version !== 1 || typeof file.privateGame !== 'boolean' || !['merge','replace'].includes(mode)
      || !Object.keys(validate(file.data)).length || (!file.privateGame && file.data[active])) throw Error('Unsupported backup');
    const prior = snapshot(store);
    const next = mode === 'merge' ? merge(prior,file.data) : file.data;
    if (!file.privateGame && prior[active]) next[active] = prior[active];
    if (!confirmChange(mode === 'merge' ? 'Merge backup? Local settings and active game take priority.' :
      'Replace local progress? Cloud history may merge back. A private local rollback copy will be kept.')) return false;
    if (canonical(prior) === canonical(next)) return false;
    if (!store.metadata('rollback',dump(store,true))) throw Error('Cannot preserve original');
    apply(store,next);
    return true;
  }
  globalThis.SudokuBackup = {snapshot,apply,merge,dump,restore,id,stable,rebuild,canonical,validate};
  if (typeof document === 'undefined') return;
  const el = key => document.getElementById(key);
  el('backupBtn').onclick = () => {
    try {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([dump(local,el('includeGame').checked)],{type:'application/json'}));
      link.download = 'sudoku-private.json'; link.click();
      setTimeout(() => URL.revokeObjectURL(link.href),1000);
    } catch { el('dataStatus').textContent = 'Invalid local data; export failed.'; }
  };
  el('restoreBtn').onclick = async () => {
    try {
      const file = el('backupFile').files[0];
      if (!file || file.size > 10000000) throw Error();
      if (restore(local,await file.text(),el('backupMode').value, msg => confirm(msg))) location.reload();
    } catch { el('dataStatus').textContent = 'Import failed. Check file format and local storage capacity.'; }
  };
})();
