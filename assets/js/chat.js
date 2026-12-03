/*
  FizEdge Projects — live chat bubble. No dependencies, no cookies.

  Visitors sign in to chat (founder, 2 Dec 2026): a username or email and a password, or Google. New
  visitors create an account here (username, email, password) and confirm their email. The account is
  a Coolprez account, so it works on coolprez.com too. This browser keeps the sign-in session in
  localStorage ("fizedge_chat_v2"); messages go to the team's inbox through the chat service set in
  config.js (chat.api). The team's replies arrive live, and by email when the visitor is away.

  Emails and Google send the visitor back to /contact/ with the session after the # (never sent to a
  server). Any element with data-open-chat opens the chat.
*/
(function () {
  'use strict';
  var cfg = (window.FIZEDGE_CONFIG || {}).chat || {};
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // A copy of the site running on this computer talks to a chat service running on this computer.
  var API = local ? (cfg.localApi || 'http://localhost:3000/api/chat-widget') : cfg.api;
  if (!API || cfg.enabled === false) return;

  var KEY = 'fizedge_chat_v2';
  var mem = {};
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return mem; } }
  function save(v) { mem = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* private mode: this visit only */ } }
  try { localStorage.removeItem('fizedge_chat'); } catch (e) { /* the old no-account chat key */ }
  var store = load();

  /* ---------- talking to the chat service ---------- */
  function call(op, data) {
    var headers = { 'content-type': 'application/json' };
    if (store.session && store.session.accessToken) headers.authorization = 'Bearer ' + store.session.accessToken;
    var body = { op: op };
    for (var k in data) if (Object.prototype.hasOwnProperty.call(data, k)) body[k] = data[k];
    return fetch(API, { method: 'POST', headers: headers, body: JSON.stringify(body), credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.httpStatus = r.status; return j; }); })
      .catch(function () { return { error: 'We could not reach the chat. Check your connection and try again.', httpStatus: 0 }; });
  }

  // Sessions last an hour; a fresh one is fetched shortly before that, or when the service says so.
  var refreshing = null;
  function renewSession() {
    if (!store.session) return Promise.resolve(false);
    if (!refreshing) {
      refreshing = call('refresh', { refreshToken: store.session.refreshToken }).then(function (r) {
        refreshing = null;
        if (r.session) { store.session = r.session; save(store); return true; }
        if (r.httpStatus === 401) signOut('Please sign in again.');
        return false;
      });
    }
    return refreshing;
  }
  function authed(op, data) {
    var soon = store.session && store.session.expiresAt * 1000 - Date.now() < 60000;
    return (soon ? renewSession() : Promise.resolve(true)).then(function () {
      if (!store.session) return { error: 'Please sign in again.', httpStatus: 401 };
      return call(op, data).then(function (r) {
        if (r.httpStatus !== 401) return r;
        return renewSession().then(function (ok) { return ok ? call(op, data) : r; });
      });
    });
  }

  /* ---------- styles (inside the bubble's own shadow root) ---------- */
  var CSS = [
    ':host{all:initial;--ink:#0E1116;--graphite:#3A4150;--steel:#5F6776;--rule:#DCE1E9;--sheet:#F5F7FA;--paper:#fff;--blue:#0070FF;--action:#0066EE;--action-dark:#0052C2;--green:#00C16A;--error:#B42318;font-family:"Archivo","Helvetica Neue",Arial,sans-serif;color:var(--ink)}',
    '*,*::before,*::after{box-sizing:border-box}',
    '[hidden]{display:none !important}',
    '.launch{position:fixed;right:max(20px,env(safe-area-inset-right));bottom:max(20px,env(safe-area-inset-bottom));z-index:2147483000;display:inline-flex;align-items:center;gap:10px;height:56px;padding:0 22px 0 18px;border:0;border-radius:999px;background:var(--ink);color:#fff;font:650 16px/1 inherit;font-family:inherit;cursor:pointer;box-shadow:0 0 0 1.5px rgba(255,255,255,.4),0 10px 30px rgba(14,17,22,.3);transition:transform .2s cubic-bezier(.2,.7,.2,1),background .2s}',
    '.launch:hover{background:#1c222c;transform:translateY(-2px)}',
    '.launch:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,a:focus-visible{outline:3px solid var(--action);outline-offset:3px}',
    '.launch svg{width:22px;height:22px;flex:none}',
    '.launch .dot{position:absolute;top:6px;right:8px;width:12px;height:12px;border-radius:50%;background:var(--blue);border:2px solid var(--ink)}',
    '.panel{position:fixed;right:max(20px,env(safe-area-inset-right));bottom:calc(max(20px,env(safe-area-inset-bottom)) + 70px);z-index:2147483001;width:380px;max-width:calc(100vw - 32px);height:min(620px,calc(100vh - 120px));display:flex;flex-direction:column;background:var(--paper);border:1.5px solid var(--ink);border-radius:4px;box-shadow:10px 10px 0 var(--ink);overflow:hidden}',
    '@media (max-width:600px){.panel{inset:0;width:auto;max-width:none;height:auto;border:0;border-radius:0;box-shadow:none}.launch.open{display:none}.launch .t{display:none}.launch{padding:0 17px}}',
    '.head{display:flex;align-items:center;gap:10px;padding:14px 14px 14px 18px;background:var(--ink);color:#fff}',
    '.head .who{flex:1;min-width:0}',
    '.head b{display:block;font-size:16px;font-weight:750}',
    '.status{display:flex;align-items:center;gap:6px;font-family:"IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#AEB6C2}',
    '.status i{width:8px;height:8px;border-radius:50%;background:#5F6776}',
    '.status.on i{background:var(--green)}',
    '.x{width:40px;height:40px;border:0;border-radius:2px;background:transparent;color:#fff;font-size:24px;line-height:1;cursor:pointer}',
    '.x:hover{background:rgba(255,255,255,.12)}',
    '.body{flex:1;min-height:0;overflow:auto;padding:18px}',
    'h2{margin:0 0 6px;font-size:20px;font-weight:750;line-height:1.2}',
    '.intro{font-size:15px;line-height:1.55;color:var(--graphite);margin:0 0 16px}',
    'form{display:grid;gap:14px}',
    'label{display:grid;gap:6px;font-size:14px;font-weight:650}',
    'label .opt{font-weight:400;color:var(--steel)}',
    'label .help{font-weight:400;font-size:12px;color:var(--steel)}',
    'input,select,textarea{width:100%;min-height:44px;padding:10px 12px;border:1.5px solid #B9C1CE;border-radius:2px;background:#fff;font:400 15px/1.4 inherit;font-family:inherit;color:var(--ink)}',
    'textarea{resize:vertical;min-height:90px}',
    'input:hover,select:hover,textarea:hover{border-color:var(--graphite)}',
    '.trap{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}',
    '.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 20px;border:0;border-radius:2px;background:var(--action);color:#fff;font:650 15px/1 inherit;font-family:inherit;cursor:pointer;text-decoration:none}',
    '.btn:hover{background:var(--action-dark)}',
    '.btn[disabled]{opacity:.6;cursor:progress}',
    '.google{width:100%;background:#fff;color:var(--ink);border:1.5px solid var(--ink)}',
    '.google:hover{background:var(--sheet)}',
    '.google svg{width:18px;height:18px}',
    '.or{display:flex;align-items:center;gap:10px;margin:16px 0;font-size:12px;color:var(--steel);text-transform:uppercase;letter-spacing:.08em}',
    '.or::before,.or::after{content:"";flex:1;height:1px;background:var(--rule)}',
    '.links{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px 14px;margin-top:2px}',
    '.link{border:0;background:none;padding:0;color:var(--action);font:inherit;font-size:13px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}',
    '.link.big{font-size:14px;font-weight:650}',
    '.err{margin:0;padding:10px 12px;border-left:3px solid var(--error);background:#FEF3F2;color:var(--error);font-size:14px}',
    '.ok{margin:0 0 14px;padding:12px 14px;border-left:3px solid var(--green);background:#ECFDF3;color:#05603A;font-size:14px;line-height:1.5}',
    '.fine{margin:0;font-size:12px;line-height:1.5;color:var(--steel)}',
    '.fine a{color:var(--action)}',
    '.me{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 14px;padding:8px 10px;background:var(--sheet);border:1px solid var(--rule);font-size:13px}',
    'ol{list-style:none;margin:0;padding:0;display:grid;gap:12px}',
    'li{display:grid;gap:4px;max-width:85%}',
    'li.mine{justify-self:end;text-align:right}',
    'li .meta{font-family:"IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace;font-size:11px;letter-spacing:.04em;color:var(--steel)}',
    'li .bub{padding:10px 13px;border-radius:2px;background:var(--sheet);border:1px solid var(--rule);font-size:15px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;text-align:left}',
    'li.mine .bub{background:var(--action);border-color:var(--action);color:#fff}',
    'li.mine .bub a{color:#fff}',
    'li.event{justify-self:center;max-width:100%;text-align:center;font-size:12px;color:var(--steel)}',
    'li img{max-width:100%;border-radius:2px;border:1px solid var(--rule)}',
    '.typing{margin:10px 0 0;font-size:13px;color:var(--steel)}',
    '.foot{border-top:1px solid var(--rule);padding:12px;display:grid;gap:8px;background:#fff}',
    '.send{display:flex;gap:8px;align-items:flex-end}',
    '.send textarea{min-height:44px;height:44px;max-height:140px;resize:none}',
    '.send .btn{min-height:44px;padding:0 16px}',
    '.row{display:flex;justify-content:space-between;gap:8px 12px;align-items:center;flex-wrap:wrap}',
    '.row .note{flex:1 1 auto;min-width:0}',
    '.row .acts{display:flex;gap:12px;margin-left:auto;white-space:nowrap}',
    '.note{margin:0;font-size:13px;color:var(--steel)}'
  ].join('\n');

  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';
  var GOOGLE = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  /* ---------- building blocks ---------- */
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'html') n.innerHTML = attrs[k]; // only for the fixed icons above
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] === true) n.setAttribute(k, '');
      else if (attrs[k] !== false && attrs[k] != null) n.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  // Message text with web addresses as links. Text only: nothing a visitor or the team writes becomes HTML.
  function richText(text) {
    var frag = document.createDocumentFragment();
    var re = /\bhttps?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/g, last = 0, m;
    while ((m = re.exec(text))) {
      frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      frag.appendChild(el('a', { href: m[0], target: '_blank', rel: 'noopener noreferrer nofollow', text: m[0] }));
      last = m.index + m[0].length;
    }
    frag.appendChild(document.createTextNode(text.slice(last)));
    return frag;
  }
  function time(iso) {
    try { return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; }
  }
  function busy(btn, text) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = text; }
  function idle(btn) { btn.disabled = false; if (btn.dataset.label) btn.textContent = btn.dataset.label; }
  var privacyHref = '/legal/privacy/#chat';
  var fine = function () {
    return el('p', { class: 'fine' }, ['Your chat account is a Coolprez account and works on coolprez.com too. Only you and our team see your chats. ', el('a', { href: privacyHref, target: '_top', text: 'Privacy' })]);
  };

  /* ---------- the bubble ---------- */
  var host = el('div', { id: 'fizedge-chat' });
  var shadow = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
  shadow.appendChild(el('style', { text: CSS }));
  // Hidden until the chat service answers, so a page never shows a bubble that cannot work.
  var launch = el('button', { class: 'launch', hidden: true, type: 'button', 'aria-expanded': 'false', 'aria-controls': 'fz-panel' }, [el('span', { html: ICON }), el('span', { class: 't', text: 'Chat with us' })]);
  var dot = el('span', { class: 'dot', hidden: true, 'aria-hidden': 'true' });
  launch.appendChild(dot);
  var statusEl = el('span', { class: 'status' }, [el('i'), el('span', { text: 'Connecting…' })]);
  var closeBtn = el('button', { class: 'x', type: 'button', 'aria-label': 'Close the chat' }, ['×']);
  var bodyEl = el('div', { class: 'body' });
  var footEl = el('div', { class: 'foot', hidden: true });
  var panel = el('section', { class: 'panel', id: 'fz-panel', role: 'dialog', 'aria-label': 'Chat with FizEdge Projects', hidden: true }, [
    el('div', { class: 'head' }, [el('div', { class: 'who' }, [el('b', { text: 'FizEdge Projects' }), statusEl]), closeBtn]),
    bodyEl,
    footEl
  ]);
  shadow.appendChild(launch);
  shadow.appendChild(panel);

  // view: signin | signup | forgot | sent | newpass (signed out, or choosing a password); else the chat.
  var state = { open: false, ready: false, view: 'signin', notice: null, chat: null, online: false, topics: null, google: null, openedAt: 0, ws: null, poll: null, seen: store.seen || 0, typingTimer: null, wantChat: null };

  function setStatus(online, text) {
    statusEl.className = 'status' + (online ? ' on' : '');
    statusEl.lastChild.textContent = text || (online ? 'Online now' : 'We reply by email too');
  }

  function openPanel() {
    state.open = true;
    panel.hidden = false;
    launch.setAttribute('aria-expanded', 'true');
    launch.classList.add('open');
    dot.hidden = true;
    state.openedAt = Date.now();
    render();
    if (store.session) refresh();
    startPolling();
    focusFirst();
  }
  function closePanel() {
    state.open = false;
    panel.hidden = true;
    launch.setAttribute('aria-expanded', 'false');
    launch.classList.remove('open');
    startPolling();
    launch.focus();
  }
  function focusFirst() { setTimeout(function () { var f = shadow.querySelector('.body input:not([tabindex="-1"]), .body textarea, .foot textarea'); if (f) f.focus(); }, 30); }
  launch.addEventListener('click', function () { state.open ? closePanel() : openPanel(); });
  closeBtn.addEventListener('click', closePanel);
  panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanel(); });
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-open-chat]') : null;
    if (t) { e.preventDefault(); openPanel(); }
  });

  function go(view, notice) { state.view = view; state.notice = notice || null; render(); focusFirst(); }

  /* ---------- screens ---------- */
  function render() {
    bodyEl.textContent = '';
    footEl.hidden = true;
    if (!store.session) {
      if (state.view === 'signup') return renderSignUp();
      if (state.view === 'forgot') return renderForgot();
      if (state.view === 'sent') return renderSent();
      return renderSignIn();
    }
    if (state.view === 'newpass') return renderNewPassword();
    if (state.chat) return renderThread();
    renderStart();
  }

  function errorBox(text) { return text ? el('p', { class: 'err', role: 'alert', text: text }) : null; }
  function noticeBox() { return state.notice ? el('p', { class: 'ok', role: 'status', text: state.notice }) : null; }

  function renderSignIn(error) {
    var login = el('input', { name: 'username', autocomplete: 'username', maxlength: '254', required: true, autocapitalize: 'none', spellcheck: 'false' });
    var pass = el('input', { name: 'password', type: 'password', autocomplete: 'current-password', maxlength: '200', required: true });
    var btn = el('button', { class: 'btn', type: 'submit' }, ['Sign in']);
    var form = el('form', { novalidate: true }, [
      errorBox(error),
      el('label', null, ['Username or email', login]),
      el('label', null, ['Password', pass]),
      btn,
      el('div', { class: 'links' }, [
        el('button', { class: 'link', type: 'button', onclick: function () { go('forgot'); } }, ['Forgot password?']),
        el('button', { class: 'link big', type: 'button', onclick: function () { go('signup'); } }, ['New here? Create an account'])
      ])
    ]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      busy(btn, 'Signing in…');
      call('signin', { login: login.value, password: pass.value }).then(function (r) {
        if (r.error || !r.session) { bodyEl.textContent = ''; renderSignIn(r.error || 'Please try again.'); var f = shadow.querySelector('input[name=username]'); f.value = login.value; shadow.querySelector('input[name=password]').focus(); return; }
        signedIn(r.session);
      });
    });
    bodyEl.appendChild(el('h2', { text: 'Sign in to chat' }));
    bodyEl.appendChild(el('p', { class: 'intro', text: state.online ? 'Someone from our team is here now. Sign in and ask us anything.' : 'Sign in and leave us a message. We reply here, and by email if you have stepped away.' }));
    var n = noticeBox(); if (n) bodyEl.appendChild(n);
    if (state.google) {
      bodyEl.appendChild(el('a', { class: 'btn google', href: state.google, target: '_top' }, [el('span', { html: GOOGLE }), 'Continue with Google']));
      bodyEl.appendChild(el('p', { class: 'or', text: 'or' }));
    }
    bodyEl.appendChild(form);
    bodyEl.appendChild(el('div', { style: 'height:14px' }));
    bodyEl.appendChild(fine());
  }

  function renderSignUp(error, field, values) {
    var v = values || {};
    var user = el('input', { name: 'username', autocomplete: 'username', maxlength: '20', required: true, autocapitalize: 'none', spellcheck: 'false', value: v.username || '' });
    var mail = el('input', { name: 'email', type: 'email', autocomplete: 'email', maxlength: '254', inputmode: 'email', required: true, value: v.email || '' });
    var pass = el('input', { name: 'password', type: 'password', autocomplete: 'new-password', maxlength: '200', required: true, minlength: '8' });
    var trap = el('input', { name: 'website', tabindex: '-1', autocomplete: 'off' });
    var btn = el('button', { class: 'btn', type: 'submit' }, ['Create account']);
    var form = el('form', { novalidate: true }, [
      errorBox(error),
      el('label', null, [el('span', null, ['Username ', el('span', { class: 'help', text: '· what our team sees' })]), user, el('span', { class: 'help', text: '3 to 20 letters, numbers, dots or underscores.' })]),
      el('label', null, [el('span', null, ['Email ', el('span', { class: 'help', text: '· kept private' })]), mail]),
      el('label', null, ['Password', pass, el('span', { class: 'help', text: 'At least 8 characters.' })]),
      el('div', { class: 'trap', 'aria-hidden': 'true' }, [el('label', null, ['Leave this empty', trap])]),
      btn,
      el('p', { class: 'fine' }, ['By creating an account you agree to the Coolprez ', el('a', { href: 'https://coolprez.com/legal/terms', target: '_blank', rel: 'noopener', text: 'terms' }), ' and our ', el('a', { href: privacyHref, target: '_top', text: 'privacy policy' }), '.']),
      el('div', { class: 'links' }, [el('button', { class: 'link big', type: 'button', onclick: function () { go('signin'); } }, ['Already have an account? Sign in'])])
    ]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      busy(btn, 'Creating…');
      var vals = { username: user.value, email: mail.value };
      call('signup', { username: user.value, email: mail.value, password: pass.value, website: trap.value, elapsedMs: Date.now() - state.openedAt }).then(function (r) {
        if (r.error) {
          bodyEl.textContent = '';
          renderSignUp(r.error, r.field, vals);
          var f = shadow.querySelector('input[name=' + (r.field || 'username') + ']'); if (f) f.focus();
          return;
        }
        state.sentTo = mail.value.trim();
        state.sentKind = 'signup';
        go('sent');
      });
    });
    bodyEl.appendChild(el('h2', { text: 'Create your chat account' }));
    if (state.google) {
      bodyEl.appendChild(el('a', { class: 'btn google', href: state.google, target: '_top' }, [el('span', { html: GOOGLE }), 'Sign up with Google']));
      bodyEl.appendChild(el('p', { class: 'or', text: 'or' }));
    }
    bodyEl.appendChild(form);
  }

  function renderForgot(error) {
    var mail = el('input', { name: 'email', type: 'email', autocomplete: 'email', maxlength: '254', inputmode: 'email', required: true });
    var btn = el('button', { class: 'btn', type: 'submit' }, ['Send me a link']);
    var form = el('form', { novalidate: true }, [
      errorBox(error),
      el('label', null, ['Your account email', mail]),
      btn,
      el('div', { class: 'links' }, [el('button', { class: 'link big', type: 'button', onclick: function () { go('signin'); } }, ['Back to sign in'])])
    ]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      busy(btn, 'Sending…');
      call('forgot', { email: mail.value }).then(function (r) {
        if (r.error) { bodyEl.textContent = ''; renderForgot(r.error); shadow.querySelector('input[name=email]').value = mail.value; return; }
        state.sentTo = mail.value.trim();
        state.sentKind = 'reset';
        go('sent');
      });
    });
    bodyEl.appendChild(el('h2', { text: 'Forgot your password?' }));
    bodyEl.appendChild(el('p', { class: 'intro', text: 'Enter your email and we will send you a link to choose a new one.' }));
    bodyEl.appendChild(form);
  }

  function renderSent() {
    var signup = state.sentKind === 'signup';
    bodyEl.appendChild(el('h2', { text: 'Check your email' }));
    bodyEl.appendChild(el('p', { class: 'ok', role: 'status', text: signup
      ? 'We sent a link to ' + state.sentTo + '. Open it to confirm your account, and you will come straight back here, signed in.'
      : 'If there is an account for ' + state.sentTo + ', we sent it a link to choose a new password. It works for one hour.' }));
    bodyEl.appendChild(el('p', { class: 'intro', text: 'No email after a few minutes? Check your spam folder.' }));
    bodyEl.appendChild(el('button', { class: 'link big', type: 'button', onclick: function () { go('signin'); } }, ['Back to sign in']));
  }

  function renderNewPassword(error) {
    var pass = el('input', { name: 'password', type: 'password', autocomplete: 'new-password', maxlength: '200', required: true, minlength: '8' });
    var btn = el('button', { class: 'btn', type: 'submit' }, ['Save password']);
    var form = el('form', { novalidate: true }, [errorBox(error), el('label', null, ['New password', pass, el('span', { class: 'help', text: 'At least 8 characters.' })]), btn]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      busy(btn, 'Saving…');
      authed('password', { password: pass.value }).then(function (r) {
        if (r.error) { bodyEl.textContent = ''; renderNewPassword(r.error); return; }
        state.view = 'chat';
        state.notice = 'Password saved. You can sign in with it from now on.';
        render();
      });
    });
    bodyEl.appendChild(el('h2', { text: 'Choose a new password' }));
    bodyEl.appendChild(el('p', { class: 'intro', text: 'You are signed in. Choose the password you will use from now on.' }));
    bodyEl.appendChild(form);
    bodyEl.appendChild(el('div', { class: 'links', style: 'margin-top:12px' }, [el('button', { class: 'link', type: 'button', onclick: function () { state.view = 'chat'; render(); } }, ['Skip for now'])]));
  }

  function meBar() {
    return el('div', { class: 'me' }, [
      el('span', { text: store.username ? 'Signed in as @' + store.username : 'Signed in' }),
      el('button', { class: 'link', type: 'button', onclick: function () { signOut(); } }, ['Sign out'])
    ]);
  }

  function renderStart(error) {
    var topics = state.topics || [{ value: 'design', label: 'An artwork or design project' }, { value: 'other', label: 'Something else' }];
    var topic = el('select', { name: 'topic' }, topics.map(function (t) { return el('option', { value: t.value, text: t.label }); }));
    var msg = el('textarea', { name: 'body', maxlength: '2000', required: true, rows: '4' });
    var btn = el('button', { class: 'btn', type: 'submit' }, ['Start the chat']);
    var form = el('form', { novalidate: true }, [
      errorBox(error),
      el('label', null, ['What is it about?', topic]),
      el('label', null, ['Your message', msg]),
      btn,
      el('p', { class: 'fine' }, ['We reply here. If you step away, we email your reply to your account email. ', el('a', { href: privacyHref, target: '_top', text: 'Privacy' })])
    ]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      busy(btn, 'Starting…');
      authed('start', { topic: topic.value, body: msg.value }).then(function (r) {
        if (r.httpStatus === 401) return;
        if (r.error) { var keep = msg.value, t = topic.value; bodyEl.textContent = ''; renderStart(r.error); shadow.querySelector('textarea[name=body]').value = keep; shadow.querySelector('select[name=topic]').value = t; return; }
        store.id = r.chat.id;
        save(store);
        show(r.chat);
        listen();
        startPolling();
      });
    });
    bodyEl.appendChild(meBar());
    var n = noticeBox(); if (n) bodyEl.appendChild(n);
    state.notice = null;
    bodyEl.appendChild(el('p', { class: 'intro', text: state.online ? 'Someone from our team is here. Ask us anything about artwork, print files or working with us.' : 'Leave us a message. We usually reply within a working day.' }));
    bodyEl.appendChild(form);
  }

  function renderThread() {
    var c = state.chat;
    var n = noticeBox(); if (n) bodyEl.appendChild(n);
    state.notice = null;
    var list = el('ol', { 'aria-live': 'polite', 'aria-label': 'Messages' });
    c.lines.forEach(function (l) {
      if (l.kind === 'event') { list.appendChild(el('li', { class: 'event', text: l.body })); return; }
      var bub = el('div', { class: 'bub' });
      if (l.body) bub.appendChild(richText(l.body));
      if (l.photo) bub.appendChild(el('a', { href: l.photo, target: '_blank', rel: 'noopener noreferrer' }, [el('img', { src: l.photo, alt: 'Photo from ' + l.who, loading: 'lazy' })]));
      list.appendChild(el('li', { class: l.mine ? 'mine' : '' }, [el('span', { class: 'meta', text: l.who + ' · ' + time(l.at) }), bub]));
    });
    bodyEl.appendChild(list);
    if (c.state === 'closed') bodyEl.appendChild(el('p', { class: 'typing', text: 'This chat is closed. Write again to reopen it.' }));
    state.typingEl = el('p', { class: 'typing', hidden: true });
    bodyEl.appendChild(state.typingEl);
    bodyEl.scrollTop = bodyEl.scrollHeight;

    footEl.hidden = false;
    footEl.textContent = '';
    var box = el('textarea', { 'aria-label': 'Your message', maxlength: '2000', placeholder: 'Write a message…', rows: '1' });
    var sendBtn = el('button', { class: 'btn', type: 'submit' }, ['Send']);
    var err = el('p', { class: 'err', role: 'alert', hidden: true });
    var form = el('form', { class: 'send' }, [box, sendBtn]);
    box.addEventListener('input', function () { box.style.height = '44px'; box.style.height = Math.min(140, box.scrollHeight + 3) + 'px'; });
    box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); } });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!box.value.trim() || sendBtn.disabled) return;
      sendBtn.disabled = true;
      authed('send', { id: c.id, body: box.value }).then(function (r) {
        sendBtn.disabled = false;
        if (r.httpStatus === 401) return;
        if (r.httpStatus === 404) return lost();
        if (r.error) { err.textContent = r.error; err.hidden = false; return; }
        box.value = '';
        show(r.chat);
        var b = shadow.querySelector('.foot textarea'); if (b) b.focus();
      });
    });
    footEl.appendChild(err);
    footEl.appendChild(form);

    var endBtn = c.state === 'closed'
      ? el('button', { class: 'link', type: 'button', onclick: newChat }, ['Start a new chat'])
      : el('button', { class: 'link', type: 'button', onclick: function (e) {
          // Two taps: the first asks, the second ends it.
          var b = e.currentTarget;
          if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Sure? Tap again'; setTimeout(function () { delete b.dataset.sure; b.textContent = 'End chat'; }, 6000); return; }
          authed('end', { id: c.id }).then(function (r) { if (r.chat) show(r.chat); });
        } }, ['End chat']);
    footEl.appendChild(el('div', { class: 'row' }, [
      el('p', { class: 'note', text: store.username ? '@' + store.username + ' · we email you if you are away' : 'We email you if you are away' }),
      el('span', { class: 'acts' }, [endBtn, el('button', { class: 'link', type: 'button', onclick: function () { signOut(); } }, ['Sign out'])])
    ]));
  }

  function newChat() {
    store.id = null;
    save(store);
    state.chat = null;
    stopLive();
    startPolling();
    render();
  }
  function lost() {
    store.id = null;
    save(store);
    state.chat = null;
    stopLive();
    startPolling();
    bodyEl.textContent = '';
    renderStart('That chat was not found. Start a new one and we will pick it up.');
  }

  // A fresh copy of the chat: show it, and mark the team's replies as seen while the panel is open.
  function show(chat) {
    if (!chat) return;
    var keepText = shadow.querySelector('.foot .send textarea');
    var draft = keepText ? keepText.value : '';
    var hadFocus = keepText && shadow.activeElement === keepText;
    state.chat = chat;
    state.online = chat.online;
    setStatus(chat.online);
    var theirs = chat.lines.filter(function (l) { return !l.mine && l.kind === 'message'; }).length;
    if (state.open) { state.seen = theirs; store.seen = theirs; save(store); }
    else if (theirs > state.seen) dot.hidden = false;
    if (state.open && state.view !== 'newpass') {
      render();
      var t = shadow.querySelector('.foot .send textarea');
      if (t && draft) t.value = draft;
      if (t && hadFocus) t.focus();
    }
  }

  /* ---------- signing in and out ---------- */
  function signedIn(session, view) {
    store.session = session;
    save(store);
    state.view = view || 'chat';
    if (state.wantChat) { store.id = state.wantChat; state.wantChat = null; save(store); }
    return whoAmI().then(function () { if (state.open) render(); startPolling(); });
  }
  function signOut(notice) {
    store = { seen: store.seen };
    save(store);
    state.chat = null;
    stopLive();
    clearInterval(state.poll);
    state.poll = null;
    state.view = 'signin';
    state.notice = notice || null;
    if (state.open) render();
  }
  // Who is signed in, and their latest chat here (unless an emailed link asked for a particular one).
  function whoAmI() {
    return authed('me', {}).then(function (r) {
      if (r.httpStatus === 401 || r.error) return;
      store.username = r.username;
      if (!store.id && r.chat && r.chat.state !== 'closed') store.id = r.chat.id;
      save(store);
      if (store.id) return refresh();
      state.chat = null;
    });
  }

  function hello() {
    return call('hello', {}).then(function (r) {
      if (r.topics) state.topics = r.topics;
      state.google = r.google || null;
      if (!r.error) launch.hidden = false;
      state.online = !!r.online;
      setStatus(state.online, r.error ? 'Chat unavailable' : null);
    });
  }

  function refresh() {
    if (!store.session || !store.id) return Promise.resolve();
    return authed('open', { id: store.id }).then(function (r) {
      if (r.httpStatus === 404) return lost();
      if (r.chat) { show(r.chat); listen(); }
    });
  }

  /* ---------- live updates ---------- */
  // The team's inbox pings a secret channel when something changes; the bubble then fetches the chat.
  // The ping carries no message text. If the live connection drops, the bubble checks every so often.
  function listen() {
    var live = state.chat && state.chat.live;
    if (!live || !window.WebSocket || (state.ws && state.ws.topic === live.topic)) return;
    stopLive();
    var url = live.url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(live.key) + '&vsn=1.0.0';
    var ws, beat, ref = 1, topic = 'realtime:' + live.topic;
    try { ws = new WebSocket(url); } catch (e) { return; }
    state.ws = { socket: ws, topic: live.topic };
    ws.onopen = function () {
      ws.send(JSON.stringify({ topic: topic, event: 'phx_join', payload: { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false } }, ref: String(ref++), join_ref: '1' }));
      beat = setInterval(function () { if (ws.readyState === 1) ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(ref++) })); }, 25000);
    };
    ws.onmessage = function (e) {
      var m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.event !== 'broadcast' || !m.payload) return;
      var ev = m.payload.event, p = m.payload.payload || {};
      if (ev === 'typing') {
        if (p.side !== 'staff' || !state.typingEl) return;
        state.typingEl.textContent = (typeof p.who === 'string' ? p.who : 'FizEdge') + ' is typing…';
        state.typingEl.hidden = false;
        clearTimeout(state.typingTimer);
        state.typingTimer = setTimeout(function () { if (state.typingEl) state.typingEl.hidden = true; }, 4000);
        return;
      }
      refresh();
    };
    ws.onclose = function () { clearInterval(beat); if (state.ws && state.ws.socket === ws) state.ws = null; };
  }
  function stopLive() {
    if (state.ws) { try { state.ws.socket.close(); } catch (e) { /* already closed */ } state.ws = null; }
  }
  function startPolling() {
    clearInterval(state.poll);
    state.poll = null;
    if (!store.session || !store.id) return;
    state.poll = setInterval(function () { if (document.visibilityState === 'visible') refresh(); }, state.open ? 15000 : 60000);
  }

  /* ---------- coming back from an email or Google ---------- */
  // Sign-in links and Google return here with the session after the # (#access_token=…&type=…), or an
  // error. A "we replied" email links to #chat=<id>. Either way the address is cleaned at once.
  function fromLink() {
    var hash = location.hash.slice(1);
    var query = new URLSearchParams(location.search);
    if (!hash && !query.get('error_description')) return null;
    var p = new URLSearchParams(hash);
    var chat = /^chat=([0-9a-f-]{36})(?:\.[A-Za-z0-9_-]+)?$/.exec(hash);
    var err = p.get('error_description') || query.get('error_description');
    if (!chat && !p.get('access_token') && !err) return null;
    query.delete('error'); query.delete('error_code'); query.delete('error_description');
    var q = query.toString();
    history.replaceState(null, '', location.pathname + (q ? '?' + q : ''));
    if (chat) {
      state.wantChat = chat[1];
      if (store.session) { store.id = chat[1]; state.wantChat = null; save(store); }
      return hello().then(function () {
        state.notice = store.session ? null : 'Sign in to see our reply.';
        if (store.session) return whoAmI().then(openPanel);
        openPanel();
      });
    }
    if (err) {
      var expired = /expired|invalid/i.test(err);
      if (store.session) {
        return hello().then(function () {
          state.notice = expired ? 'That link has expired or was already used. You are still signed in.' : null;
          return whoAmI();
        }).then(openPanel);
      }
      return hello().then(function () {
        state.view = 'signin';
        state.notice = null;
        openPanel();
        bodyEl.textContent = '';
        renderSignIn(expired ? 'That link has expired or was already used. Sign in, or ask for a new link.' : err.replace(/\+/g, ' '));
      });
    }
    var session = { accessToken: p.get('access_token'), refreshToken: p.get('refresh_token') || '', expiresAt: Number(p.get('expires_at')) || Math.floor(Date.now() / 1000) + (Number(p.get('expires_in')) || 3600) };
    var type = p.get('type');
    return hello().then(function () {
      state.notice = type === 'signup' ? 'Your email is confirmed and you are signed in.' : null;
      return signedIn(session, type === 'recovery' ? 'newpass' : 'chat');
    }).then(openPanel);
  }

  function start() {
    document.body.appendChild(host);
    setStatus(false, 'Connecting…');
    if (fromLink()) return;
    hello().then(function () {
      if (store.session) return whoAmI();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
