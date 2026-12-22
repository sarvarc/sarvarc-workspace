// Free plan notice and the Rs 299 Plus upgrade, shown on Make Forms.
(function () {
  var BILLING_URL = 'https://sarvarc-billing.sarvarcworkspace.workers.dev'; // your billing Worker address, no slash at the end (sarvarc-billing-worker/README.md)
  var box = document.createElement('div'), state = null, busy = false, last = 0;
  box.setAttribute('role', 'status');
  box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9000;max-width:280px;padding:12px 14px;border-radius:10px;background:#fff;color:#111;border:1px solid #d5d9e0;box-shadow:0 6px 24px rgba(0,0,0,.15);font-size:13px;display:none';
  document.body.appendChild(box);

  function visible() { var b = document.getElementById('mfPublishBtn'); return !!(b && b.offsetParent); }

  async function load() {
    var sb = window.sarvarcSupabase; if (!sb) return (state = null);
    var s = await sb.auth.getSession(); if (!s.data.session) return (state = null);
    var r = await sb.from('user_plans').select('plan,pro_until,free_responses_used,razorpay_subscription_id').maybeSingle();
    if (r.error) return (state = null);
    var d = r.data || {};
    state = { pro: d.plan === 'pro' && (!d.pro_until || new Date(d.pro_until) > new Date()), used: d.free_responses_used || 0, sub: d.razorpay_subscription_id };
    return state;
  }

  async function call(path) {
    var s = await window.sarvarcSupabase.auth.getSession();
    var res = await fetch(BILLING_URL + path, { method: 'POST', headers: { Authorization: 'Bearer ' + s.data.session.access_token } });
    var body = await res.json();
    if (!res.ok) throw new Error(body.error || 'Please try again.');
    return body;
  }

  async function upgrade() {
    if (!BILLING_URL || !window.Razorpay) return toast('Payments are not available right now.', 'error');
    if (busy) return; busy = true;
    try {
      var d = await call('/subscribe');
      new window.Razorpay({
        key: d.keyId, subscription_id: d.subscriptionId, name: 'SARVARC Workspace', description: 'Plus, Rs 299 a month',
        handler: function () {
          toast('Payment received. Turning Plus on…', 'info');
          var tries = 0, t = setInterval(function () {
            load().then(function (st) {
              if (st && st.pro) { clearInterval(t); toast('You are on Plus now.', 'success'); render(); }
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
    var text = state.pro ? 'You are on Plus.' : left === 0 ? 'Your free responses are used up. Upgrade to Plus to keep receiving them.'
      : left + ' free response' + (left === 1 ? '' : 's') + ' left.';
    box.textContent = text;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = state.pro ? '' : 'btn-primary';
    b.style.cssText = 'display:block;margin-top:8px;cursor:pointer';
    b.textContent = state.pro ? 'Cancel subscription' : 'Upgrade for ₹299 a month';
    b.onclick = state.pro ? cancel : upgrade;
    box.appendChild(b);
    box.style.display = 'block';
  }

  setInterval(function () {
    if (!visible()) { box.style.display = 'none'; return; }
    if (Date.now() - last < 30000) return render();
    last = Date.now();
    load().then(render, function () {});
  }, 2000);
})();
