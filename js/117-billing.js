// Free plan notice and the Rs 299 Plus upgrade, shown on Make Forms.
(function () {
  var BILLING_URL = 'https://sarvarc-billing.sarvarcworkspace.workers.dev'; // your billing Worker address, no slash at the end (sarvarc-billing-worker/README.md)
  var box = document.createElement('div'), state = null, busy = false, last = 0;
  // The landing page "Get Plus" button opens /workspace?plan=plus. Remember it, so checkout opens after login.
  var WANT = 'sarvarcWantPlus', WANTK = 'sarvarcWantKadessa';
  try {
    if (/[?&]plan=kadessa(&|$)/.test(location.search)) localStorage.setItem(WANTK, String(Date.now()));
    if (/[?&]plan=plus(&|$)/.test(location.search)) localStorage.setItem(WANT, String(Date.now()));
  } catch (e) {}
  function wants(key) {
    try { var t = +localStorage.getItem(key); return !!t && Date.now() - t < 6 * 3600 * 1000; } catch (e) { return false; }
  }
  function clearWant() { try { localStorage.removeItem(WANT); localStorage.removeItem(WANTK); } catch (e) {} }
  box.setAttribute('role', 'status');
  // Sits just above the Kadessa (K) button so the two never overlap. Uses the app's theme colours.
  box.style.cssText = 'position:fixed;right:20px;bottom:92px;z-index:8000;display:none;align-items:center;gap:10px;padding:7px 8px 7px 14px;border-radius:999px;background:var(--bg2,#fff);color:var(--text,#111);border:1px solid var(--border2,#cfd6e0);box-shadow:0 4px 18px rgba(0,0,0,.12);font-family:inherit;font-size:12px;font-weight:600;line-height:1.2;white-space:nowrap;max-width:calc(100vw - 40px)';
  document.body.appendChild(box);

  function visible() { var b = document.getElementById('mfPublishBtn'); return !!(b && b.offsetParent); }

  async function load() {
    var sb = window.sarvarcSupabase; if (!sb) return (state = null);
    var s = await sb.auth.getSession(); if (!s.data.session) return (state = null);
    var r = await sb.from('user_plans').select('plan,pro_until,free_responses_used,razorpay_subscription_id,kadessa_plus').maybeSingle();
    if (r.error) return (state = null);
    var d = r.data || {};
    state = { pro: d.plan === 'pro' && (!d.pro_until || new Date(d.pro_until) > new Date()), used: d.free_responses_used || 0, sub: d.razorpay_subscription_id };
    state.kadessa = state.pro && d.kadessa_plus === true;
    state.email = (s.data.session.user && s.data.session.user.email) || '';
    return state;
  }

  async function call(path) {
    var s = await window.sarvarcSupabase.auth.getSession();
    var res = await fetch(BILLING_URL + path, { method: 'POST', headers: { Authorization: 'Bearer ' + s.data.session.access_token } });
    var body = await res.json();
    if (!res.ok) throw new Error(body.error || 'Please try again.');
    return body;
  }

  async function upgrade(tier) {
    var smart = tier === 'kadessa';
    if (!BILLING_URL || !window.Razorpay) return toast('Payments are not available right now.', 'error');
    if (busy) return; busy = true;
    try {
      var d = await call(smart ? '/subscribe?tier=kadessa' : '/subscribe');
      // Name and email from the login, so the payment window does not ask for them again.
      var who = {};
      try {
        var sess = await window.sarvarcSupabase.auth.getSession();
        var u = (sess.data.session && sess.data.session.user) || {}, md = u.user_metadata || {};
        who = { name: md.full_name || md.name || '', email: u.email || '' };
      } catch (e) {}
      new window.Razorpay({
        modal: { ondismiss: clearWant },
        key: d.keyId, subscription_id: d.subscriptionId,
        name: 'SARVARC Workspace',
        description: smart ? 'Plus With Kadessa · ₹499 a month · cancel anytime' : 'Plus · ₹299 a month · cancel anytime',
        image: 'https://sarvarc.com/workspace-apple-touch-icon.png', // the Workspace icon (same file as the Workspace's own apple-touch-icon)
        prefill: who,
        theme: { color: '#1A4FD8', backdrop_color: 'rgba(7,16,46,0.72)' },
        handler: function () {
          clearWant();
          toast('Payment received. Turning Plus on…', 'info');
          var tries = 0, t = setInterval(function () {
            load().then(function (st) {
              if (st && (smart ? st.kadessa : st.pro)) { clearInterval(t); toast(smart ? 'You are on Plus With Kadessa now.' : 'You are on Plus now.', 'success'); render(); }
              else if (++tries > 20) { clearInterval(t); toast('Plus is taking longer than usual. Refresh in a few minutes.', 'info'); }
            });
          }, 3000);
        }
      }).open();
    } catch (e) { toast(e.message, 'error'); }
    busy = false;
  }

  async function cancel() {
    if (!confirm('Cancel Plus? It stays on until the end of the month you paid for.')) return;
    try { await call('/cancel'); toast('Subscription cancelled.', 'success'); } catch (e) { toast(e.message, 'error'); }
  }

  function render() {
    if (!state || !visible() || (state.pro && !state.sub)) { box.style.display = 'none'; return; }
    var left = Math.max(0, 5 - state.used);
    var text = state.pro ? 'Plus active' : left === 0 ? 'Free responses used up' : left + ' free response' + (left === 1 ? '' : 's') + ' left';
    box.textContent = '';
    var label = document.createElement('span');
    label.textContent = text;
    label.style.cssText = 'overflow:hidden;text-overflow:ellipsis';
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = state.pro ? 'Cancel plan' : 'See plans';
    b.style.cssText = state.pro
      ? 'border:1px solid var(--border2,#cfd6e0);background:transparent;color:var(--text2,#555);padding:6px 12px;border-radius:999px;font-family:inherit;font-size:12px;font-weight:600;cursor:pointer'
      : 'border:0;background:linear-gradient(135deg,#00c2ff,#0073e6);color:#fff;padding:7px 14px;border-radius:999px;font-family:inherit;font-size:12px;font-weight:700;cursor:pointer';
    b.onclick = state.pro ? cancel : function () { lockCard(); };
    box.appendChild(label);
    box.appendChild(b);
    if (state.pro && !state.kadessa) {
      var k = document.createElement('button');
      k.type = 'button';
      k.textContent = 'Smarter Kadessa · ₹499/mo';
      k.style.cssText = 'border:0;background:linear-gradient(135deg,#00c2ff,#0073e6);color:#fff;padding:7px 14px;border-radius:999px;font:700 12px Inter,sans-serif;cursor:pointer';
      k.onclick = function () { lockCard(); };
      box.appendChild(k);
    }
    box.style.display = 'flex';
  }

  // Kadessa is part of Plus: without it, her button shows the upgrade card. (The Kadessa Worker enforces the same.)
  var pass = false;
  // A plan was picked on a card: pay now, or log in first and pay right after.
  var picked = null;
  async function choose(tier) {
    clearWant();
    var s = await window.sarvarcSupabase.auth.getSession();
    if (s.data.session) return upgrade(tier);
    picked = { tier: tier, at: Date.now() };
    sarvarcAuthOpenModal('signup');
    document.getElementById('sarvarcAuthNote').textContent = 'Log in or sign up to continue to payment.';
  }

  function lockCard(title, text) {
    if (document.getElementById('kadessaLock')) return;
    var shade = document.createElement('div'); shade.id = 'kadessaLock'; shade.setAttribute('role', 'dialog'); shade.setAttribute('aria-modal', 'true');
    shade.style.cssText = 'position:fixed;inset:0;z-index:2147483000;overflow:auto;display:flex;padding:20px;background:rgba(7,16,46,.72);font:14px/1.6 Inter,sans-serif';
    var panel = document.createElement('div');
    panel.style.cssText = 'margin:auto;width:640px;max-width:100%;display:grid;gap:16px;text-align:center;color:#fff';
    var h = document.createElement('b'); h.textContent = title || 'Choose your SARVARC plan'; h.style.fontSize = '22px';
    var p = document.createElement('span'); p.textContent = text || 'Monthly. Cancel anytime.';
    var row = document.createElement('div'); row.style.cssText = 'display:flex;flex-wrap:wrap;gap:16px;justify-content:center';
    function close() { shade.remove(); document.removeEventListener('keydown', esc); }
    function esc(e) { if (e.key === 'Escape') close(); }
    function plan(tier, name, price, items) {
      var c = document.createElement('div');
      c.style.cssText = 'flex:1 1 260px;max-width:310px;display:flex;flex-direction:column;gap:12px;text-align:left;padding:22px;border-radius:18px;background:#fff;color:#0b1535;border:2px solid ' + (tier === 'kadessa' ? '#0073e6' : '#dbe3f0');
      c.innerHTML = '<b style="font-size:16px">' + name + '</b><div><b style="font-size:30px">' + price + '</b> <span style="color:#5a6684">per month</span></div><ul style="margin:0;padding-left:18px;flex:1"><li>' + items.join('</li><li>') + '</li></ul>';
      var go = document.createElement('button'); go.type = 'button'; go.textContent = 'Get ' + name;
      go.style.cssText = 'border:0;background:linear-gradient(135deg,#00c2ff,#0073e6);color:#fff;padding:11px;border-radius:999px;font:700 13px Inter,sans-serif;cursor:pointer';
      go.onclick = function () { close(); choose(tier); };
      c.appendChild(go); row.appendChild(c);
      return go;
    }
    var basic = plan('plus', 'Plus', '₹299', ['Unlimited form responses', 'Gallery images and video', 'Unlimited Refine Report', 'Load saved sessions', 'Kadessa, 10 messages a day']);
    var smart = plan('kadessa', 'Plus With Kadessa', '₹499', ['Everything in Plus', 'A smarter Kadessa', '50 Kadessa messages a day']);
    var no = document.createElement('button'); no.type = 'button'; no.textContent = 'Cancel';
    no.style.cssText = 'justify-self:center;border:1px solid rgba(255,255,255,.6);background:transparent;color:#fff;padding:9px 34px;border-radius:999px;cursor:pointer;font:600 13px Inter,sans-serif';
    no.onclick = close;
    shade.onclick = function (e) { if (e.target === shade || e.target === panel) close(); };
    document.addEventListener('keydown', esc);
    [h, p, row, no].forEach(function (n) { panel.appendChild(n); });
    shade.appendChild(panel); document.body.appendChild(shade);
    load().then(function (st) {
      if (!st || !st.pro) return;
      if (!title) {
        h.textContent = st.kadessa ? 'You are on Plus With Kadessa' : 'You are on SARVARC Plus';
        p.textContent = (st.kadessa ? 'You have the smarter Kadessa.' : 'Upgrade your Workspace with Kadessa, the smarter way.') + (st.email ? ' Subscribed account: ' + st.email : '');
      }
      (st.kadessa ? [basic, smart] : [basic]).forEach(function (btn) { btn.disabled = true; btn.textContent = st.kadessa && btn === basic ? 'Included in your plan' : 'Your current plan'; btn.style.background = '#9aa6bf'; btn.style.cursor = 'default'; });
    }, function () {});
  }
  // Sidebar "Plans & Pricing" and the account menu "My Plan" open the same cards.
  window.sarvarcShowPlans = function () { lockCard(); };
  // The sidebar item names the plan this account is on.
  function markPlan() {
    var el = document.querySelector('#navIcon-plans span:last-child'); if (!el) return;
    load().then(function (st) { el.textContent = st && st.pro ? (st.kadessa ? 'Plus + Kadessa ✓' : 'You are on Plus ✓') : 'Plans & Pricing'; }, function () {});
  }
  setTimeout(markPlan, 1500);
  setInterval(markPlan, 30000);
  // For Plus-only actions: true if allowed, otherwise shows the sign-up box or the upgrade card.
  window.sarvarcRequirePlus = async function (title, text) {
    if (window.sarvarcIsPlus && await window.sarvarcIsPlus()) return true;
    var s = window.sarvarcSupabase && await window.sarvarcSupabase.auth.getSession();
    if (s && s.data.session) lockCard(title, text);
    else if (typeof sarvarcAuthOpenModal === 'function') {
      sarvarcAuthOpenModal('signup');
      document.getElementById('sarvarcAuthNote').textContent = title + '. Log in or sign up first.';
    }
    return false;
  };

  document.addEventListener('click', function (e) {
    var k = e.target && e.target.closest && e.target.closest('#kadessa-launcher');
    var panel = document.getElementById('kadessa-panel');
    if (!k || pass || (panel && panel.classList.contains('open'))) return;
    e.preventDefault(); e.stopPropagation();
    function open() { pass = true; k.click(); pass = false; }
    // Not logged in or the check failed: let her open; the Worker still refuses non-Plus accounts.
    load().then(function (st) { if (!st || st.pro) open(); else lockCard(); }, open);
  }, true);

  // Refine Report: 1 free run as a guest, then 1 every 24 hours on a free account, unlimited on Plus.
  // The guest run is remembered in this browser only; the account run is counted in Supabase (22-free-refine.sql).
  var GUEST = 'sarvarcGuestRefineUsed', checking = false;
  window.sarvarcRefineGate = async function () {
    if (checking) return false;
    checking = true;
    try {
      var sb = window.sarvarcSupabase;
      var s = await sb.auth.getSession();
      if (!s.data.session) {
        var used = false;
        try { used = !!localStorage.getItem(GUEST); if (!used) localStorage.setItem(GUEST, '1'); } catch (e) {}
        if (!used) return true;
        pdfedCloseRefineModal();
        sarvarcAuthOpenModal('signup');
        document.getElementById('sarvarcAuthNote').textContent = 'You have used your free Refine Report. Log in or sign up to get one free every 24 hours.';
        return false;
      }
      var r = await sb.rpc('use_free_refine');
      if (r.error) throw r.error;
      if (r.data === true) return true;
      pdfedCloseRefineModal();
      lockCard('You have used today’s free Refine Report', 'Your next free one unlocks 24 hours after your last. For unlimited, get SARVARC Plus at ₹299 a month.');
      return false;
    } catch (e) {
      toast('Could not check your plan. Please try again.', 'error');
      return false;
    } finally { checking = false; }
  };

  setInterval(function () {
    if (!visible()) { box.style.display = 'none'; return; }
    if (Date.now() - last < 30000) return render();
    last = Date.now();
    load().then(render, function () {});
  }, 2000);

  // Came from a plan button: show both cards first. Payment opens only after a plan is picked.
  setInterval(function () {
    if (busy || !window.sarvarcSupabase) return;
    if (picked && Date.now() - picked.at < 15 * 60 * 1000) {
      load().then(function (st) {
        if (!st || !picked) return;          // still logging in
        var tier = picked.tier; picked = null;
        if (tier === 'kadessa' ? !st.kadessa : !st.pro) upgrade(tier);
      }, function () {});
      return;
    }
    var smart = wants(WANTK);
    if (!smart && !wants(WANT)) return;
    load().then(function (st) {
      if (!wants(smart ? WANTK : WANT)) return;
      clearWant();                           // show only once
      if (!(st && (smart ? st.kadessa : st.pro))) lockCard();
    }, function () {});
  }, 1500);
})();
