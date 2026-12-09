/* Monthly design plans (9 Dec 2026): sends the trial request to the one queue in the Coolprez admin.
   The server checks everything again; this only helps people fill it in. */
(function () {
  var form = document.getElementById('dp-form');
  if (!form) return;
  var api = (window.FIZEDGE_CONFIG && window.FIZEDGE_CONFIG.designPlans && window.FIZEDGE_CONFIG.designPlans.api) || 'https://coolprez.com/api/design-plans';
  var opened = Date.now();
  var error = document.getElementById('dp-error');
  var send = document.getElementById('dp-send');

  function plan() { var c = form.querySelector('input[name="plan"]:checked'); return c ? c.value : 'custom'; }
  function sync() {
    var custom = plan() === 'custom';
    form.querySelector('[data-when="custom"]').hidden = !custom;
    form.querySelector('[data-when="plan"]').hidden = custom;
  }
  form.addEventListener('change', function (e) { if (e.target.name === 'plan') sync(); });
  document.querySelectorAll('[data-plan]').forEach(function (a) {
    a.addEventListener('click', function () {
      var r = form.querySelector('input[name="plan"][value="' + a.getAttribute('data-plan') + '"]');
      if (r) { r.checked = true; sync(); }
    });
  });
  function fail(msg) { error.textContent = msg; error.hidden = false; error.focus && error.focus(); }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    error.hidden = true;
    var d = new FormData(form);
    var p = plan();
    var body = {
      kind: p === 'custom' ? 'custom' : 'plan',
      plan: p === 'custom' ? null : p,
      billing: d.get('billing') || 'monthly',
      budget: d.get('budget') || '',
      work: d.get('work') || '',
      printMethod: d.get('printMethod') || '',
      business: d.get('business') || '',
      name: d.get('name') || '',
      email: d.get('email') || '',
      website: d.get('website') || '',
      elapsedMs: Date.now() - opened
    };
    if (body.kind === 'custom' && !(Number(String(body.budget).replace(/[$,\s]/g, '')) >= 49)) return fail('Enter a monthly budget of at least $49.');
    if (String(body.work).trim().length < 10) return fail('Describe the jobs you need in a sentence or two.');
    if (!body.name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(body.email).trim())) return fail('Add your name and a work email we can reply to.');
    send.disabled = true;
    fetch(api, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Something went wrong. Please try again.' }; }); })
      .then(function (res) {
        if (!res.ok) { send.disabled = false; return fail(res.error || 'Something went wrong. Please try again.'); }
        document.getElementById('dp-number').textContent = res.number;
        form.hidden = true;
        document.getElementById('dp-done').hidden = false;
      })
      .catch(function () { send.disabled = false; fail('We could not reach our server. Please try again, or email afeez@fizedge.com.'); });
  });
  sync();
})();
