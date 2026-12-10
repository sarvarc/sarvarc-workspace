// ─── Reliable Drive save (v71) ────────────────────────────────────────────
// Saving a session must mean "the whole session is on Drive", or the person
// can SEE that it is not yet. Before this file the Drive copy was a silent,
// one-shot, best-effort upload: a big session (20 MB+) could fail halfway on
// a slow connection or an expired pass, nothing retried, and the other
// device never got it.
//
// What this does:
//  1. Upload in 8 MB pieces (resumable). Each piece is retried on its own,
//     the whole upload restarts if Google drops the upload session, and an
//     expired pass is renewed once and retried.
//  2. Every session has a sync state kept in a small index (localStorage):
//     pending / synced / failed / local (Drive not connected). It is written
//     BEFORE the upload starts, so closing the tab mid-upload is recovered
//     on the next visit.
//  3. A flush runs on load, when the internet returns, when the tab is shown
//     again, every 2 minutes, and after each failure with growing delays. It
//     uploads anything not yet synced, and does a one-time catch-up for old
//     sessions that never got a state.
//  4. Pull side: a session changed on another device is now refreshed here
//     too (as long as this device has nothing unsent for it).
//  5. Cards show Synced / Uploading / Not synced (tap to retry) / Device only.
//  6. Leaving the page while an upload is running asks for confirmation.
//
// Local data is never touched by a failure here: the IndexedDB copy is
// always saved first, exactly as before.
(function () {
  'use strict';

  var CHUNK = 8 * 1024 * 1024;           // 32 x 256 KiB, as Drive requires
  var IDX_KEY = 'sarvarcDriveSyncIndex';
  var inflight = {};                     // sessionId -> { dirty, promise }
  var flushing = false;
  var retryTimer = null;
  var failStreak = 0;
  var renderTimer = null;

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // ── sync-state index ────────────────────────────────────────────────────
  function idxRead() {
    try { return JSON.parse(localStorage.getItem(IDX_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function idxWrite(o) { try { localStorage.setItem(IDX_KEY, JSON.stringify(o)); } catch (e) {} }
  function idxSet(id, patch) {
    var o = idxRead();
    o[id] = Object.assign({}, o[id] || {}, patch, { t: Date.now() });
    idxWrite(o);
    notify();
  }
  function idxDrop(id) { var o = idxRead(); if (o[id]) { delete o[id]; idxWrite(o); notify(); } }

  function notify() {
    if (renderTimer) return;
    renderTimer = setTimeout(function () {
      renderTimer = null;
      try {
        var a = document.activeElement;
        var typing = a && a.tagName === 'INPUT' && a.closest && a.closest('#smSessionList');
        if (!typing && document.getElementById('smSessionList') && typeof smRenderList === 'function') smRenderList();
        if (typeof smRenderDriveStatusPanel === 'function') smRenderDriveStatusPanel();
      } catch (e) {}
    }, 400);
  }

  function sarvarcDrivePendingCount() {
    var o = idxRead(), n = 0;
    Object.keys(o).forEach(function (k) { if (o[k] && o[k].s && o[k].s !== 'synced') n++; });
    return n;
  }

  // ── small IndexedDB helpers (one record at a time: sessions can be 20 MB+)
  async function readRec(id) {
    var db = await idbKvOpen();
    return new Promise(function (resolve) {
      var req = db.transaction('sessions', 'readonly').objectStore('sessions').get(id);
      req.onsuccess = function () { resolve(req.result || null); };
      req.onerror = function () { resolve(null); };
    });
  }
  async function putRec(rec) {
    var db = await idbKvOpen();
    return new Promise(function (resolve, reject) {
      var tx = db.transaction('sessions', 'readwrite');
      tx.objectStore('sessions').put(rec);
      tx.oncomplete = resolve;
      tx.onerror = function () { reject(tx.error); };
    });
  }
  async function allKeys() {
    var db = await idbKvOpen();
    return new Promise(function (resolve) {
      var req = db.transaction('sessions', 'readonly').objectStore('sessions').getAllKeys();
      req.onsuccess = function () { resolve(req.result || []); };
      req.onerror = function () { resolve([]); };
    });
  }

  // ── errors ──────────────────────────────────────────────────────────────
  function httpErr(code, status) {
    var e = new Error(code + '_' + status);
    e.status = status;
    return e;
  }
  function isRetryable(e) {
    if (!e || e.noToken) return false;
    if (e.restart) return true;
    var s = e.status;
    if (s === undefined || s === 0) return true;          // network error
    return s === 408 || s === 429 || s >= 500;
  }
  function friendly(e) {
    if (!e) return 'Upload failed';
    if (e.noToken) return 'Google Drive is not connected';
    if (e.status === 403) return 'Google Drive refused the upload (storage full or access removed)';
    if (e.status === 401) return 'Google Drive login expired';
    if (e.status === undefined || e.status === 0) return 'Network problem while uploading';
    return 'Google Drive error ' + e.status;
  }

  // ── authorised fetch with one renew-and-retry on 401 ───────────────────
  async function authedFetch(url, opts) {
    var token = await sarvarcDriveGetToken();
    if (!token) { var ne = new Error('NO_DRIVE_TOKEN'); ne.noToken = true; throw ne; }
    function go(t) {
      return fetch(url, Object.assign({}, opts, {
        headers: Object.assign({}, (opts && opts.headers) || {}, { Authorization: 'Bearer ' + t })
      }));
    }
    var res = await go(token);
    if (res.status === 401 && typeof sarvarcDriveRenewAfter401 === 'function') {
      var fresh = await sarvarcDriveRenewAfter401(token);
      if (fresh && fresh !== token) res = await go(fresh);
    }
    return res;
  }

  // ── resumable chunked upload ───────────────────────────────────────────
  function parseRangeEnd(res) {
    var rg = res.headers && res.headers.get && res.headers.get('Range');
    var m = rg && /bytes=0-(\d+)/.exec(rg);
    return m ? parseInt(m[1], 10) + 1 : null;
  }
  async function queryStatus(loc, total) {
    try {
      var res = await fetch(loc, { method: 'PUT', headers: { 'Content-Range': 'bytes */' + total } });
      if (res.status === 200 || res.status === 201) return { done: true, json: await res.json() };
      if (res.status === 308) {
        var next = parseRangeEnd(res);
        if (next != null) return { next: next };
      }
    } catch (e) { /* fall through */ }
    return { unknown: true };
  }
  function restartErr() { var e = new Error('DRIVE_SAVE_RESTART'); e.restart = true; return e; }

  async function uploadOnce(fileId, makeMeta, blob) {
    var base = 'https://www.googleapis.com/upload/drive/v3/files';
    var isUpdate = !!fileId;
    var url = (isUpdate ? base + '/' + fileId : base) + '?uploadType=resumable&fields=id,modifiedTime';
    var start = await authedFetch(url, {
      method: isUpdate ? 'PATCH' : 'POST',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': 'application/json',
        'X-Upload-Content-Length': String(blob.size)
      },
      body: JSON.stringify(makeMeta(isUpdate))
    });
    if (!start.ok) { var se = httpErr('DRIVE_SAVE_START', start.status); se.atStart = true; throw se; }
    var loc = start.headers.get('Location');
    if (!loc) throw httpErr('DRIVE_SAVE_NO_UPLOAD_URL', 502);

    var total = blob.size, offset = 0, tries = 0;
    if (total === 0) {
      var r0 = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: blob });
      if (!r0.ok) throw httpErr('DRIVE_SAVE', r0.status);
      return r0.json();
    }
    while (offset < total) {
      var end = Math.min(offset + CHUNK, total);
      var res = null, err = null;
      try {
        res = await fetch(loc, {
          method: 'PUT',
          headers: { 'Content-Range': 'bytes ' + offset + '-' + (end - 1) + '/' + total },
          body: blob.slice(offset, end)
        });
      } catch (e) { err = e; }

      if (res && (res.status === 200 || res.status === 201)) return res.json();
      if (res && res.status === 308) {
        if (end >= total) throw restartErr();             // server says not complete after last byte
        var confirmed = parseRangeEnd(res);
        offset = (confirmed != null && confirmed > offset) ? confirmed : end;
        tries = 0;
        continue;
      }
      if (res && (res.status === 404 || res.status === 410)) throw restartErr();

      var e2 = err ? Object.assign(new Error('DRIVE_SAVE_NETWORK'), { status: 0 }) : httpErr('DRIVE_SAVE_CHUNK', res.status);
      if (!isRetryable(e2)) throw e2;
      tries++;
      if (tries >= 4) throw e2;
      await sleep(1000 * Math.pow(2, tries - 1));
      var st = await queryStatus(loc, total);
      if (st.done) return st.json;
      if (st.next != null) offset = st.next; else throw restartErr();
    }
    throw restartErr();
  }

  async function uploadWithRetry(fileId, makeMeta, blob) {
    var lastErr = null;
    for (var attempt = 0; attempt < 3; attempt++) {
      try {
        return await uploadOnce(fileId, makeMeta, blob);
      } catch (e) {
        lastErr = e;
        // The Drive copy was deleted/trashed: start a fresh file instead.
        if (e.atStart && e.status === 404 && fileId) { fileId = null; continue; }
        if (!isRetryable(e) || attempt === 2) throw e;
        await sleep(1500 * (attempt + 1));
      }
    }
    throw lastErr;
  }

  // Finds an existing Drive file for this session, so a device that pulled the
  // session (and so has no driveFileId) updates it instead of creating a twin.
  async function findSessionFile(sessionId) {
    var folderId = await sarvarcDriveEnsureFolder();
    var safe = String(sessionId).replace(/['\\]/g, '');
    var q = encodeURIComponent("'" + folderId + "' in parents and trashed=false and appProperties has { key='sarvarcSessionId' and value='" + safe + "' }");
    var res = await sarvarcDriveFetch('files?q=' + q + '&fields=files(id,modifiedTime)&spaces=drive&orderBy=modifiedTime%20desc&pageSize=1');
    var data = await res.json();
    return (data.files && data.files[0]) || null;
  }

  async function saveSessionDetailed(rec) {
    var folderId = await sarvarcDriveEnsureFolder();
    var fileId = rec.driveFileId || null;
    if (!fileId) {
      var found = await findSessionFile(rec.id);
      if (found) fileId = found.id;
    }
    var body = Object.assign({}, rec);
    delete body.driveSync; delete body.driveModifiedAt;
    var blob = new Blob([JSON.stringify(body)], { type: 'application/json' });
    var ap = { sarvarcSessionId: rec.id, sarvarcSessionName: rec.name };
    var out = await uploadWithRetry(fileId, function (isUpdate) {
      return isUpdate
        ? { appProperties: ap }
        : { name: rec.id + '.json', parents: [folderId], appProperties: ap };
    }, blob);
    return { id: out.id, modifiedTime: out.modifiedTime || null };
  }

  // Same name and return value as before, so older callers keep working.
  async function sarvarcDriveSaveSession(rec) {
    var r = await saveSessionDetailed(rec);
    return r.id;
  }

  // ── mirror: the one call every save path makes ─────────────────────────
  async function mirrorOne(id, st, passedRec) {
    try {
      if (!(await sarvarcDriveAvailable())) { idxSet(id, { s: 'local' }); return false; }
      var cur = await readRec(id);
      if (!cur) { idxDrop(id); return true; }
      var r = await saveSessionDetailed(cur);
      if (cur.driveFileId !== r.id) { cur.driveFileId = r.id; await putRec(cur); }
      if (passedRec) passedRec.driveFileId = r.id;
      idxSet(id, st.dirty
        ? { f: r.id }
        : { s: 'synced', f: r.id, m: r.modifiedTime ? Date.parse(r.modifiedTime) : Date.now(), e: null });
      window.sarvarcLastDriveMirror = { ok: true, at: Date.now() };
      failStreak = 0;
      return true;
    } catch (e) {
      console.warn('[Drive save] upload failed for', id, e);
      idxSet(id, { s: 'failed', e: friendly(e) });
      window.sarvarcLastDriveMirror = { ok: false, at: Date.now(), error: friendly(e) };
      failStreak++;
      scheduleRetry();
      if (failStreak === 1 && typeof toast === 'function' && !e.noToken) {
        toast('Saved on this device. The Drive upload didn\u2019t finish, retrying automatically.', 'info');
      }
      return false;
    }
  }

  function sarvarcDriveMirror(rec) {
    if (!rec || !rec.id) return Promise.resolve(false);
    var id = rec.id;
    idxSet(id, { s: 'pending', e: null });          // written first, survives a closed tab
    if (inflight[id]) { inflight[id].dirty = true; return inflight[id].promise; }
    var st = { dirty: false };
    st.promise = (async function () {
      var ok = false;
      try {
        do { st.dirty = false; ok = await mirrorOne(id, st, rec); } while (st.dirty);
      } finally { delete inflight[id]; }
      return ok;
    })();
    inflight[id] = st;
    return st.promise;
  }

  function scheduleRetry() {
    var delay = Math.min(30000 * Math.pow(2, Math.max(0, failStreak - 1)), 300000);
    clearTimeout(retryTimer);
    retryTimer = setTimeout(function () { sarvarcDriveFlushPending(); }, delay);
  }

  // ── flush: upload everything not yet synced ────────────────────────────
  async function auditLegacy(keys) {
    // Sessions saved before this version have no state. Compare with Drive
    // once: missing or older there => upload; same => mark synced.
    var remote = await sarvarcDriveListSessions({});
    var byId = {};
    remote.forEach(function (r) { var p = byId[r.id]; if (!p || r.savedAt > p.savedAt) byId[r.id] = r; });
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var rec = await readRec(k);
      if (!rec) continue;
      var r = byId[k];
      if (!r) idxSet(k, { s: 'pending' });
      else if ((rec.savedAt || 0) > r.savedAt + 120000) idxSet(k, { s: 'pending', f: r.driveFileId });
      else idxSet(k, { s: 'synced', f: r.driveFileId, m: r.savedAt });
    }
  }

  async function sarvarcDriveFlushPending() {
    if (flushing) return;
    flushing = true;
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      var uid = window.__sarvarcUid;
      if (!uid || uid === 'guest') return;
      if (!(await sarvarcDriveAvailable())) return;
      var keys = await allKeys();
      var idx = idxRead();
      var legacy = keys.filter(function (k) { return !idx[k]; });
      if (legacy.length) await auditLegacy(legacy);
      idx = idxRead();
      Object.keys(idx).forEach(function (k) { if (keys.indexOf(k) === -1) idxDrop(k); });   // deleted locally
      var todo = keys.filter(function (k) {
        return idx[k] && idx[k].s && idx[k].s !== 'synced' && !inflight[k];
      });
      for (var i = 0; i < todo.length; i++) {
        var rec = await readRec(todo[i]);
        if (!rec) continue;
        var ok = await sarvarcDriveMirror(rec);
        if (!ok && typeof navigator !== 'undefined' && navigator.onLine === false) break;
      }
    } catch (e) {
      console.warn('[Drive flush] skipped', e);
    } finally { flushing = false; }
  }

  // ── pull: bring one Drive session down (new, or newer than ours) ───────
  async function sarvarcDriveApplyRemote(ds, db) {
    var existing = await new Promise(function (resolve) {
      var req = db.transaction('sessions', 'readonly').objectStore('sessions').get(ds.id);
      req.onsuccess = function () { resolve(req.result || null); };
      req.onerror = function () { resolve(null); };
    });
    if (existing) {
      var e = idxRead()[ds.id];
      if (!e || e.s !== 'synced') return false;               // local has unsent work (or unknown): local wins
      if (inflight[ds.id]) return false;
      if (!(ds.savedAt > (e.m || 0) + 5000)) return false;    // Drive has nothing newer
    }
    var full = await sarvarcDriveLoadSession(ds.driveFileId);
    full.driveFileId = ds.driveFileId;
    await new Promise(function (resolve, reject) {
      var tx = db.transaction('sessions', 'readwrite');
      tx.objectStore('sessions').put(full);
      tx.oncomplete = resolve;
      tx.onerror = function () { reject(tx.error); };
    });
    idxSet(ds.id, { s: 'synced', f: ds.driveFileId, m: ds.savedAt, e: null });
    return true;
  }

  // ── card badge + manual retry ──────────────────────────────────────────
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }

  function sarvarcDriveBadgeHtml(id) {
    var uid = window.__sarvarcUid;
    if (!uid || uid === 'guest') return '';
    var e = idxRead()[id];
    if (!e || !e.s) return '';
    if (e.s === 'synced') return '<span class="sm-sync sm-sync-ok" title="Saved to Google Drive">Synced</span>';
    if (e.s === 'pending') return '<span class="sm-sync sm-sync-wait" title="Uploading to Google Drive">Uploading\u2026</span>';
    if (e.s === 'failed') {
      return '<button type="button" class="sm-sync sm-sync-bad" onclick="smRetryDriveSync(\'' + esc(id) + '\')" title="' +
        esc((e.e || 'Upload failed') + '. Click to retry. It also retries automatically.') + '">Not synced \u00b7 Retry</button>';
    }
    return '<span class="sm-sync sm-sync-local" title="Sign in with Google to back this up to Drive">Device only</span>';
  }

  async function smRetryDriveSync(id) {
    var rec = await readRec(id);
    if (!rec) return;
    if (typeof toast === 'function') toast('Uploading to Drive\u2026', 'info');
    var ok = await sarvarcDriveMirror(rec);
    if (typeof toast === 'function') {
      var why = (idxRead()[id] || {}).e;
      toast(ok ? 'Synced to Drive.' : 'Still couldn\u2019t upload' + (why ? ': ' + why : '') + '. Will keep retrying.', ok ? 'success' : 'error');
    }
  }

  // ── triggers ───────────────────────────────────────────────────────────
  window.addEventListener('online', function () { sarvarcDriveFlushPending(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) sarvarcDriveFlushPending(); });
  setInterval(function () { if (!document.hidden) sarvarcDriveFlushPending(); }, 120000);
  setTimeout(function () { sarvarcDriveFlushPending(); }, 5000);
  window.addEventListener('beforeunload', function (ev) {
    if (Object.keys(inflight).length) {
      ev.preventDefault();
      ev.returnValue = 'Your work is still uploading to Google Drive.';
      return ev.returnValue;
    }
  });

  window.sarvarcDriveSaveSession = sarvarcDriveSaveSession;
  window.sarvarcDriveMirror = sarvarcDriveMirror;
  window.sarvarcDriveFlushPending = sarvarcDriveFlushPending;
  window.sarvarcDriveApplyRemote = sarvarcDriveApplyRemote;
  window.sarvarcDrivePendingCount = sarvarcDrivePendingCount;
  window.sarvarcDriveBadgeHtml = sarvarcDriveBadgeHtml;
  window.smRetryDriveSync = smRetryDriveSync;
  window.sarvarcDriveSyncIndex = { read: idxRead };
})();
