/* ==========================================================================
   Toolkit Pro — File Transfer screen. The engine is in transfer-link.js.
   ========================================================================== */

(function (global) {
  'use strict';

  const FCPro = (global.FCPro = global.FCPro || {});
  const { escapeHtml, formatBytes, downloadBlob, showToast, getExtension } = FCPro.utils;
  const { Share, Receive, newToken, isToken } = FCPro.transfer;
  const ui = FCPro.ui;

  const linkToken = () => { const t = global.location.hash.slice(1); return isToken(t) ? t : null; };

  function qrCanvas(text) {
    const { QrCode } = global.qrcodegen;
    const qr = QrCode.encodeText(text, QrCode.Ecc.MEDIUM), quiet = 4, scale = 8;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = (qr.size + quiet * 2) * scale;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0b1220';
    for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) if (qr.getModule(x, y)) ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'QR code of the link');
    return canvas;
  }

  function timeLeft(seconds) {
    if (!Number.isFinite(seconds)) return '';
    const s = Math.max(1, Math.ceil(seconds));
    return s < 60 ? `${s} s left` : s < 3600 ? `${Math.ceil(s / 60)} min left` : `${Math.floor(s / 3600)} h ${Math.ceil((s % 3600) / 60)} min left`;
  }

  /** Average speed over the last few seconds. */
  function speedometer() {
    let points = [];
    return bytes => {
      const now = performance.now();
      if (!points.length || now - points[points.length - 1][0] > 200) points.push([now, bytes]);
      points = points.filter(p => now - p[0] < 4000);
      const [t, b] = points[0] || [now, bytes];
      return now - t > 400 ? Math.max(0, (bytes - b) / (now - t) * 1000) : 0;
    };
  }

  const speedText = (speed, left) => (speed > 0 ? `${formatBytes(speed, 1)}/s · ${timeLeft(left / speed)}` : '');

  const progressHtml = '<div class="progress-head"><span data-p="label"></span><span data-p="pct"></span></div><div class="progress-track"><div class="progress-fill"></div></div><div class="ft-note" data-p="note"></div>';
  function showProgress(el, { label, note, done, total }) {
    const share = total ? Math.min(1, done / total) : 1;
    el.querySelector('[data-p="label"]').textContent = label;
    el.querySelector('[data-p="pct"]').textContent = `${Math.floor(share * 100)}%`;
    el.querySelector('[data-p="note"]').textContent = note;
    el.querySelector('.progress-fill').style.width = `${share * 100}%`;
  }

  const filesHtml = files => `<div class="ft-total">${files.length} file${files.length > 1 ? 's' : ''} · ${formatBytes(files.reduce((n, f) => n + f.size, 0))}</div>
    <div class="ft-files">${files.slice(0, 200).map((f, i) => `<div class="ft-file"><span class="ft-ext">${escapeHtml(getExtension(f.name).slice(0, 4) || 'file')}</span><span class="ft-name" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</span><span class="ft-size">${formatBytes(f.size)}</span><button type="button" class="btn btn-secondary btn-xs hidden" data-save="${i}">Save</button></div>`).join('')}</div>`;

  /** Keeps the screen on, and warns before the page is closed, while busy. */
  function keepAwake() {
    let busy = false, lock = null;
    const hold = async () => {
      if (!busy || lock || document.hidden) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        lock.addEventListener('release', () => { lock = null; });
        if (!busy) lock?.release();
      } catch (_) {}
    };
    const warn = e => { if (busy) { e.preventDefault(); e.returnValue = ''; } };
    document.addEventListener('visibilitychange', hold);
    global.addEventListener('beforeunload', warn);
    return {
      set(value) { if (busy === value) return; busy = value; if (busy) hold(); else lock?.release(); },
      stop() { this.set(false); document.removeEventListener('visibilitychange', hold); global.removeEventListener('beforeunload', warn); }
    };
  }

  function mountSender(root, initialFiles) {
    let share = null;
    const awake = keepAwake();
    root.innerHTML = '<div id="ft-drop"></div>';
    ui.renderDropZone(root.querySelector('#ft-drop'), { title: 'Drop files to send', multiple: true, id: 'ft-input' }, begin);

    async function begin(picked) {
      // A dropped folder looks like a file but cannot be read
      const files = (await Promise.all(picked.map(f => f.slice(0, 1).arrayBuffer().then(() => f, () => null)))).filter(Boolean);
      if (files.length < picked.length) showToast('Folders can\'t be sent. Zip them first.', 'warning');
      if (!files.length || share) return;
      const token = newToken();
      const link = `${global.location.href.replace(/#.*$/, '')}#${token}`;
      root.innerHTML = `
        <div class="workspace-layout">
          <div class="ws-main-card ft-share">
            <div id="ft-qr"></div>
            <input class="input ft-link" id="ft-link" readonly aria-label="Link" value="${escapeHtml(link)}">
            <div class="ft-actions">
              <button type="button" class="btn btn-primary btn-lg" id="ft-copy">Copy link</button>
              ${navigator.share ? '<button type="button" class="btn btn-secondary btn-lg" id="ft-share">Share</button>' : ''}
            </div>
            <div class="ft-note" id="ft-status" role="status"></div>
          </div>
          <div class="ws-panel-card"><div id="ft-devices"></div>${filesHtml(files)}</div>
        </div>`;
      const q = sel => root.querySelector(sel);
      q('#ft-qr').append(qrCanvas(link));
      q('#ft-link').addEventListener('focus', e => e.target.select());
      q('#ft-copy').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(link); showToast('Copied', 'success', 1600); } catch (_) { q('#ft-link').focus(); }
      });
      q('#ft-share')?.addEventListener('click', () => navigator.share({ url: link }).catch(() => {}));

      const rows = new Map();
      const render = () => {
        const list = [...share.uploads.values()].filter(u => u.state !== 'connected' || u.present || u.direct.ready.length);
        q('#ft-status').textContent = share.online || list.some(u => u.direct.ready.length) ? 'Keep this page open' : 'Connecting…';
        for (const [u, row] of rows) if (!list.includes(u)) { row.el.remove(); rows.delete(u); }
        for (const u of list) {
          let row = rows.get(u);
          if (!row) {
            row = { el: document.createElement('div'), speed: speedometer(), n: (share.count = (share.count || 0) + 1) };
            row.el.className = 'ft-device';
            row.el.innerHTML = progressHtml;
            q('#ft-devices').append(row.el);
            rows.set(u, row);
          }
          const reachable = u.present || u.direct.ready.length;
          const speed = u.state === 'sending' ? row.speed(u.progress) : 0;
          showProgress(row.el, {
            label: `Device ${row.n}`, done: u.progress, total: u.state === 'connected' ? Infinity : share.total,
            note: u.state === 'done' ? 'Sent' : u.state === 'cancelled' ? 'Cancelled' : u.state === 'connected' ? 'Connected' : !reachable ? 'Reconnecting…' : [speedText(speed, share.total - u.progress), u.via === 'direct' ? 'Direct' : 'Relay'].filter(Boolean).join(' · ')
          });
        }
        awake.set(list.some(u => u.state === 'sending'));
      };
      share = new Share(files, token, { change: render, error: () => showToast('A file can no longer be read. Add it again.', 'error') });
      render();
    }

    if (initialFiles.length) begin(initialFiles);
    return () => { share?.close(); awake.stop(); };
  }

  function mountReceiver(root, token) {
    const awake = keepAwake(), speed = speedometer();
    let shown = false, saved = false;
    root.innerHTML = `
      <div class="ws-main-card ft-get">
        <div id="ft-list"></div>
        <div class="ft-note" id="ft-status" role="status"></div>
        <button type="button" class="btn btn-primary btn-lg btn-block hidden" id="ft-start">Download</button>
        <div id="ft-progress" class="hidden">${progressHtml}</div>
      </div>`;
    const q = sel => root.querySelector(sel);

    const render = () => {
      const s = receive.state;
      if (receive.files && !shown) {
        shown = true;
        q('#ft-list').innerHTML = filesHtml(receive.files);
        q('#ft-list').addEventListener('click', e => {
          const i = e.target.closest('[data-save]')?.dataset.save;
          if (i !== undefined) downloadBlob(receive.saved[i], receive.files[i].name);
        });
      }
      q('#ft-start').classList.toggle('hidden', s !== 'ready');
      q('#ft-start').disabled = !receive.connected;
      q('#ft-progress').classList.toggle('hidden', s !== 'receiving' && s !== 'done');
      q('#ft-status').textContent = {
        cancelled: 'The sender stopped sharing.', full: 'Not enough space on this device.', failed: 'Could not save the files.'
      }[s] || (s === 'done' || receive.connected && receive.files ? '' : receive.online && !receive.sender ? 'Waiting for the sender. Their page must stay open.' : 'Connecting…');
      if (s === 'receiving') {
        const rate = speed(receive.written);
        showProgress(q('#ft-progress'), { label: 'Receiving', done: receive.written, total: receive.total, note: [speedText(rate, receive.total - receive.written), receive.via && (receive.via === 'direct' ? 'Direct' : 'Relay')].filter(Boolean).join(' · ') });
      }
      if (s === 'done' && !saved) {
        saved = true;
        showProgress(q('#ft-progress'), { label: 'Received', done: 1, total: 1, note: '' });
        root.querySelectorAll('[data-save]').forEach(b => b.classList.remove('hidden'));
        receive.saved.forEach((f, i) => setTimeout(() => downloadBlob(f, receive.files[i].name), i * 400));
      }
      awake.set(s === 'receiving');
    };
    const receive = new Receive(token, { change: render });
    q('#ft-start').addEventListener('click', () => receive.start());
    render();
    return () => { receive.close(); awake.stop(); };
  }

  function mountTransfer(root, { initialFiles = [] }) {
    const token = linkToken();
    const close = token && !initialFiles.length ? mountReceiver(root, token) : mountSender(root, initialFiles);
    const onHash = () => { if (linkToken()) global.location.reload(); }; // another link opened in this tab
    global.addEventListener('hashchange', onHash);
    return () => {
      close();
      global.removeEventListener('hashchange', onHash);
      if (token) global.history.replaceState(null, '', global.location.pathname); // Start New leaves the link
    };
  }

  FCPro.extraTools = { ...(FCPro.extraTools || {}), 'file-transfer': mountTransfer };
})(window);
