/*
  FizEdge Projects — live chat bubble. No dependencies, no cookies.

  Visitors chat with the FizEdge team without signing up: they choose a username, and this browser
  keeps a secret key (localStorage "fizedge_chat") that opens their chat again. Messages go to the
  team's inbox through the chat service set in config.js (chat.api). The team's replies arrive live;
  a visitor who leaves an email also gets them by email, with a link back here.

  Any element with data-open-chat opens the chat.
*/
(function () {
  'use strict';
  var cfg = (window.FIZEDGE_CONFIG || {}).chat || {};
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // A copy of the site running on this computer talks to a chat service running on this computer.
  var API = local ? (cfg.localApi || 'http://localhost:3000/api/chat-widget') : cfg.api;
  if (!API || cfg.enabled === false) return;

  var KEY = 'fizedge_chat';
  var mem = {};
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return mem; } }
  function save(v) { mem = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* private mode: this visit only */ } }
  var store = load();

  /* ---------- talking to the chat service ---------- */
  function call(op, data) {
    var headers = { 'content-type': 'application/json' };
    if (store.token) headers.authorization = 'Bearer ' + store.token;
    var body = { op: op };
    for (var k in data) if (Object.prototype.hasOwnProperty.call(data, k)) body[k] = data[k];
    return fetch(API, { method: 'POST', headers: headers, body: JSON.stringify(body), credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.httpStatus = r.status; return j; }); })
      .catch(function () { return { error: 'We could not reach the chat. Check your connection and try again.', httpStatus: 0 }; });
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
    '.panel{position:fixed;right:max(20px,env(safe-area-inset-right));bottom:calc(max(20px,env(safe-area-inset-bottom)) + 70px);z-index:2147483001;width:380px;max-width:calc(100vw - 32px);height:min(600px,calc(100vh - 120px));display:flex;flex-direction:column;background:var(--paper);border:1.5px solid var(--ink);border-radius:4px;box-shadow:10px 10px 0 var(--ink);overflow:hidden}',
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
    '.intro{font-size:15px;line-height:1.55;color:var(--graphite);margin:0 0 16px}',
    'form{display:grid;gap:14px}',
    'label{display:grid;gap:6px;font-size:14px;font-weight:650}',
    'label .opt{font-weight:400;color:var(--steel)}',
    'input,select,textarea{width:100%;min-height:44px;padding:10px 12px;border:1.5px solid #B9C1CE;border-radius:2px;background:#fff;font:400 15px/1.4 inherit;font-family:inherit;color:var(--ink)}',
    'textarea{resize:vertical;min-height:90px}',
    'input:hover,select:hover,textarea:hover{border-color:var(--graphite)}',
    '.trap{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}',
    '.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 20px;border:0;border-radius:2px;background:var(--action);color:#fff;font:650 15px/1 inherit;font-family:inherit;cursor:pointer}',
    '.btn:hover{background:var(--action-dark)}',
    '.btn[disabled]{opacity:.6;cursor:progress}',
    '.link{border:0;background:none;padding:0;color:var(--action);font:inherit;font-size:13px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}',
    '.err{margin:0;padding:10px 12px;border-left:3px solid var(--error);background:#FEF3F2;color:var(--error);font-size:14px}',
    '.fine{margin:0;font-size:12px;line-height:1.5;color:var(--steel)}',
    '.fine a{color:var(--action)}',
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
    '.row{display:flex;justify-content:space-between;gap:8px;align-items:center}',
    '.row .note{flex:1 1 auto;min-width:0}',
    '.row .link{flex:none;margin-left:auto;white-space:nowrap}',
    '.mail{display:flex;gap:8px}',
    '.mail input{min-height:38px;padding:6px 10px;font-size:14px}',
    '.mail .btn{min-height:38px;padding:0 12px;font-size:14px}',
    '.note{margin:0;font-size:13px;color:var(--steel)}'
  ].join('\n');

  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';

  /* ---------- building blocks ---------- */
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'html') n.innerHTML = attrs[k]; // only for the fixed icon above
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
  var privacyHref = '/legal/privacy/#chat';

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

  var state = { open: false, chat: null, online: false, topics: null, openedAt: 0, ws: null, poll: null, seen: store.seen || 0, typingTimer: null };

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
    refresh();
    startPolling();
    setTimeout(function () { var f = shadow.querySelector('.body input, .body textarea, .foot textarea'); if (f) f.focus(); }, 30);
  }
  function closePanel() {
    state.open = false;
    panel.hidden = true;
    launch.setAttribute('aria-expanded', 'false');
    launch.classList.remove('open');
    startPolling();
    launch.focus();
  }
  launch.addEventListener('click', function () { state.open ? closePanel() : openPanel(); });
  closeBtn.addEventListener('click', closePanel);
  panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanel(); });
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-open-chat]') : null;
    if (t) { e.preventDefault(); openPanel(); }
  });

  /* ---------- screens ---------- */
  function render() {
    bodyEl.textContent = '';
    if (state.chat) return renderThread();
    footEl.hidden = true;
    renderStart();
  }

  function renderStart(error, field) {
    bodyEl.textContent = '';
    var topics = state.topics || [{ value: 'design', label: 'An artwork or design project' }, { value: 'other', label: 'Something else' }];
    var user = el('input', { name: 'username', autocomplete: 'nickname', maxlength: '30', required: true, value: store.username || '' });
    var topic = el('select', { name: 'topic' }, topics.map(function (t) { return el('option', { value: t.value, text: t.label }); }));
    var msg = el('textarea', { name: 'body', maxlength: '2000', required: true, rows: '4' });
    var mail = el('input', { name: 'email', type: 'email', autocomplete: 'email', maxlength: '254', inputmode: 'email' });
    var trap = el('input', { name: 'website', tabindex: '-1', autocomplete: 'off' });
    var btn = el('button', { class: 'btn', type: 'submit' }, ['Start the chat']);
    var err = error ? el('p', { class: 'err', role: 'alert', text: error }) : null;
    var form = el('form', { novalidate: true }, [
      err,
      el('label', null, ['Your username', user]),
      el('label', null, ['What is it about?', topic]),
      el('label', null, ['Your message', msg]),
      el('label', null, [el('span', null, ['Email ', el('span', { class: 'opt', text: '(optional, so we can reply if you leave)' })]), mail]),
      el('div', { class: 'trap', 'aria-hidden': 'true' }, [el('label', null, ['Leave this empty', trap])]),
      btn,
      el('p', { class: 'fine' }, ['No account needed. Only you and our team can see this chat. ', el('a', { href: privacyHref, target: '_top', text: 'How we handle chats' })])
    ]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      btn.disabled = true;
      btn.textContent = 'Starting…';
      call('start', { username: user.value, topic: topic.value, body: msg.value, email: mail.value, website: trap.value, elapsedMs: Date.now() - state.openedAt }).then(function (r) {
        if (r.error) {
          renderStart(r.error, r.field);
          var keep = shadow.querySelectorAll('form input, form select, form textarea');
          keep[0].value = user.value; keep[1].value = topic.value; keep[2].value = msg.value; keep[3].value = mail.value;
          var bad = { username: 0, body: 2, email: 3 }[r.field];
          if (bad != null) keep[bad].focus();
          return;
        }
        store.token = r.token;
        store.id = r.id;
        store.username = user.value.trim();
        save(store);
        show(r.chat);
        listen();
        startPolling();
      });
    });
    bodyEl.appendChild(el('p', { class: 'intro', text: state.online ? 'Hi! Someone from our team is here. Ask us anything about artwork, print files or working with us.' : 'Hi! Leave us a message. We usually reply within a working day, here and by email if you add one.' }));
    bodyEl.appendChild(form);
  }

  function renderThread() {
    var c = state.chat;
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
      call('send', { id: c.id, body: box.value }).then(function (r) {
        sendBtn.disabled = false;
        if (r.httpStatus === 404) return lost();
        if (r.error) { err.textContent = r.error; err.hidden = false; return; }
        box.value = '';
        show(r.chat);
        var b = shadow.querySelector('.foot textarea'); if (b) b.focus();
      });
    });
    footEl.appendChild(err);
    footEl.appendChild(form);

    var row = el('div', { class: 'row' });
    if (!c.hasEmail) {
      var mail = el('input', { type: 'email', autocomplete: 'email', 'aria-label': 'Your email for replies', placeholder: 'Email for replies (optional)', maxlength: '254' });
      var mailBtn = el('button', { class: 'btn', type: 'submit' }, ['Save']);
      var mf = el('form', { class: 'mail' }, [mail, mailBtn]);
      mf.addEventListener('submit', function (e) {
        e.preventDefault();
        mailBtn.disabled = true;
        call('email', { id: c.id, email: mail.value }).then(function (r) {
          mailBtn.disabled = false;
          if (r.error) { err.textContent = r.error; err.hidden = false; return; }
          show(r.chat);
        });
      });
      footEl.appendChild(mf);
    } else {
      row.appendChild(el('p', { class: 'note', text: 'We will email you if you are away.' }));
    }
    var endBtn = c.state === 'closed'
      ? el('button', { class: 'link', type: 'button', onclick: newChat }, ['Start a new chat'])
      : el('button', { class: 'link', type: 'button', onclick: function (e) {
          // Two taps: the first asks, the second ends it.
          var b = e.currentTarget;
          if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Sure? Tap again'; setTimeout(function () { delete b.dataset.sure; b.textContent = 'End chat'; }, 6000); return; }
          call('end', { id: c.id }).then(function (r) { if (r.chat) show(r.chat); });
        } }, ['End chat']);
    row.appendChild(endBtn);
    footEl.appendChild(row);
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
    if (state.open) {
      bodyEl.textContent = '';
      renderThread();
      var t = shadow.querySelector('.foot .send textarea');
      if (t && draft) t.value = draft;
      if (t && hadFocus) t.focus();
    }
  }

  function refresh() {
    if (!store.id || !store.token) {
      return call('hello', {}).then(function (r) {
        if (r.topics) state.topics = r.topics;
        if (!r.error) launch.hidden = false;
        state.online = !!r.online;
        setStatus(state.online, r.error ? 'Chat unavailable' : null);
      });
    }
    return call('open', { id: store.id }).then(function (r) {
      if (r.httpStatus === 404) { launch.hidden = false; return lost(); }
      if (r.chat) { launch.hidden = false; show(r.chat); listen(); }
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
    if (!store.id) return;
    state.poll = setInterval(function () { if (document.visibilityState === 'visible') refresh(); }, state.open ? 15000 : 60000);
  }

  /* ---------- the link in a "we replied" email: #chat=<id>.<key> ---------- */
  function fromEmailLink() {
    var m = /^#chat=([0-9a-f-]{36})\.([A-Za-z0-9_-]{32})$/.exec(location.hash);
    if (!m) return null;
    history.replaceState(null, '', location.pathname + location.search);
    return call('claim', { id: m[1], key: m[2] }).then(function (r) {
      if (r.error) { openPanel(); renderStart(r.error); return; }
      store.token = r.token;
      store.id = r.id;
      save(store);
      openPanel();
    });
  }

  function start() {
    document.body.appendChild(host);
    setStatus(false, 'Connecting…');
    if (!fromEmailLink()) {
      refresh();
      startPolling();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
