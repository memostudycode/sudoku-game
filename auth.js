(() => {
  'use strict';
  function accounts(client, redirect) {
    const {auth} = client;
    async function check(request) {
      const {data,error} = await request;
      if (error) throw error;
      return data;
    }
    return {
      register: (email,password) => check(auth.signUp({email,password,options:{emailRedirectTo:redirect}})),
      login: (email,password) => check(auth.signInWithPassword({email,password})),
      reset: email => check(auth.resetPasswordForEmail(email,{redirectTo:redirect})),
      update: password => check(auth.updateUser({password})),
      logout: () => check(auth.signOut({scope:'local'})),
      async profile(uid,name) {
        const creating = name === undefined;
        if (name === undefined) {
          const row = await check(client.from('profiles').select('username').eq('user_id',uid).maybeSingle());
          if (row) return row.username;
          name = 'player_' + uid.replaceAll('-','').slice(0,24);
        }
        const username = name.toLowerCase().trim();
        if (!/^[a-z0-9_]{3,32}$/.test(username)) throw Error('Invalid username');
        if (creating) await check(client.from('profiles').insert({user_id:uid,username}));
        else await check(client.from('profiles').update({username}).eq('user_id',uid).select('username').single());
        return username;
      }
    };
  }
  globalThis.SudokuAccounts = accounts;
  const client = globalThis.platformClient;
  if (!client) return;
  const el = id => document.getElementById(id);
  const api = accounts(client,location.origin+location.pathname);
  const guest = SudokuStorage.local;
  const uid = guest.getItem('platformAccount') || '';
  if (uid) SudokuStorage.local = SudokuStorage.create(undefined,uid);
  const message = text => { el('authStatus').textContent = text; };
  el('accountControls').hidden = false;
  el('credentials').hidden = !!uid;
  el('signedIn').hidden = !uid;
  function action(task) {
    return async event => {
      event.preventDefault();
      try { await task(event); }
      catch (e) { message(e.code === '23505' ? 'Username taken.' : 'Request failed. Check your connection and account details.'); }
    };
  }
  el('credentials').onsubmit = action(async event => {
    const method = event.submitter?.value || 'login';
    const email = el('accountEmail').value.trim();
    if (!email || !el('accountEmail').reportValidity()) return;
    await api[method](email,el('accountPassword').value);
    el('accountPassword').value = '';
    if (method !== 'login') message('Check your email for a confirmation link.');
  });
  el('logout').onclick = action(() => api.logout());
  el('rename').onclick = action(async () => {
    el('accountName').value = await api.profile(uid,el('accountName').value);
    message('Username saved.');
  });
  el('updatePassword').onclick = action(async () => {
    if (el('newPassword').value.length < 8) return message('Use at least eight characters.');
    await api.update(el('newPassword').value);
    el('newPassword').value = '';
    message('Password updated.');
  });
  let started = false;
  client.auth.onAuthStateChange((event,session) => {
    const next = session?.user.id || '';
    if (event === 'PASSWORD_RECOVERY') guest.metadata('passwordRecovery','yes');
    if (next !== uid) {
      if (guest.metadata('platformAccount',next || null)) location.reload();
      else message('Storage unavailable. Export before leaving.');
      return;
    }
    if (!uid || started) return;
    started = true;
    setTimeout(async () => {
      if (document.readyState === 'loading') {
        await new Promise(resolve => document.addEventListener('DOMContentLoaded',resolve,{once:true}));
      }
      message('Signed in: ' + session.user.email);
      if (guest.getItem('passwordRecovery')) {
        guest.metadata('passwordRecovery',null);
        el('dataDialog').showModal();
        el('newPassword').focus();
      }
      globalThis.startPlatformSync?.(client,SudokuStorage.local,guest);
      try { el('accountName').value = await api.profile(uid); }
      catch { message('Profile unavailable. Try again when online.'); }
    },0);
  });
})();
