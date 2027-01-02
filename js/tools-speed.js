/* ==========================================================================
   Toolkit Pro — Internet Speed Test
   Random test data only, sent to and from Cloudflare's public speed endpoints:
   https://developers.cloudflare.com/network-quality/reference/measurement-endpoints/
   ========================================================================== */

(function (global) {
  'use strict';

  const FCPro = (global.FCPro = global.FCPro || {});
  const MB = 1e6;

  const SERVERS = {
    main: 'https://speed.cloudflare.com',
    // One connection each, so a single lossy connection does not hide the real speed
    parallel: [0, 1, 2, 3].map(i => `https://t${i}.speed.cloudflare.com`)
  };
  const LIMITS = {
    pings: 12,
    maxMs: 10000,     // longest time for each direction
    steadyMs: 5000,   // may stop from here on, once the speed holds still
    downBytes: 400 * MB,
    upBytes: 200 * MB
  };
  const METERED = { downBytes: 50 * MB, upBytes: 25 * MB };

  /* ---- Maths: samples are { t: ms since start, b: total bytes so far } ---- */
  const median = list => {
    const s = [...list].sort((a, b) => a - b), m = s.length >> 1;
    return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0;
  };
  const jitterOf = list => (list.length < 2 ? 0 : list.slice(1).reduce((sum, v, i) => sum + Math.abs(v - list[i]), 0) / (list.length - 1));

  function bytesAt(samples, t) {
    let i = samples.length - 1;
    while (i > 0 && samples[i - 1].t >= t) i--;
    const b = samples[i], a = samples[i - 1];
    return !a || t >= b.t ? b.b : a.b + (b.b - a.b) * (t - a.t) / (b.t - a.t);
  }
  /** Megabits per second between two moments. */
  const rate = (samples, from, to) => (to > from ? (bytesAt(samples, to) - bytesAt(samples, from)) * 8 / (to - from) / 1000 : 0);

  /** Slope of the best-fit line from a moment on. Uploads are counted in lumps as buffers fill, which two end points would misread. */
  function slope(samples, from) {
    const part = samples.filter(s => s.t >= from), n = part.length;
    const mt = part.reduce((sum, s) => sum + s.t, 0) / n, mb = part.reduce((sum, s) => sum + s.b, 0) / n;
    let tb = 0, tt = 0;
    for (const s of part) { tb += (s.t - mt) * (s.b - mb); tt += (s.t - mt) ** 2; }
    return tt ? tb / tt * 8 / 1000 : 0;
  }

  /** Connections speed up over the first seconds, so the measurement starts where that ramp ends. */
  function bandwidth(samples) {
    const end = samples.length ? samples[samples.length - 1].t : 0;
    const first = Math.min(1000, end / 3), last = end - Math.min(3000, end / 2);
    let best = slope(samples, first);
    for (const s of samples) {
      if (s.t <= first || s.t > last) continue;
      const mbps = slope(samples, s.t);
      if (mbps > best * 1.05) best = mbps; // small gains are only noise
    }
    return best || rate(samples, 0, end);
  }

  function isSteady(samples, after) {
    const end = samples[samples.length - 1].t;
    if (end < after) return false;
    const now = rate(samples, end - 1500, end), before = rate(samples, end - 3000, end - 1500);
    return now > 0 && Math.abs(now - before) / now < 0.05;
  }

  /* ---- Network ------------------------------------------------------------ */
  const failure = status => Object.assign(new Error(status === 429 ? 'Test server is busy. Try again in a minute.' : 'Could not reach the test server.'), { status });
  const wait = ms => new Promise(done => setTimeout(done, ms));
  let serial = 0;

  async function ping(server, signal) {
    const url = `${server}/__down?bytes=0&n=${Date.now()}${serial++}`;
    const started = performance.now();
    const res = await fetch(url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal });
    let ms = performance.now() - started;
    await res.arrayBuffer();
    if (!res.ok) throw failure(res.status);
    // The browser's own timing leaves out script delays and connection setup
    const entry = performance.getEntriesByName(url).pop();
    if (entry?.requestStart && entry.responseStart > entry.requestStart) {
      // Time the server spent on the request: one total, or one part per step
      const parts = [...(entry.serverTiming || [])];
      const server = parts.find(x => x.name === 'cfReqDur')?.duration
        || parts.reduce((sum, x) => sum + (/^cfSpeed/.test(x.name) ? x.duration : 0), 0);
      const net = entry.responseStart - entry.requestStart;
      ms = net > server ? net - server : net;
    }
    return ms;
  }

  async function download(server, signal, add) {
    const res = await fetch(`${server}/__down?bytes=${25 * MB}&n=${Date.now()}${serial++}`, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal });
    if (!res.ok) throw failure(res.status);
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      add(value.length);
    }
  }

  let noise = null;
  function randomBlob(megabytes) {
    if (!noise) {
      noise = new Uint8Array(1 << 20);
      for (let i = 0; i < noise.length; i += 65536) crypto.getRandomValues(noise.subarray(i, i + 65536));
    }
    return new Blob(Array(megabytes).fill(noise));
  }

  // fetch() cannot report upload progress, XMLHttpRequest can
  function upload(server, signal, add, megabytes) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest(), body = randomBlob(megabytes);
      let sent = 0;
      const stop = () => xhr.abort();
      xhr.open('POST', `${server}/__up?bytes=${body.size}&n=${Date.now()}${serial++}`);
      xhr.upload.onprogress = e => { add(e.loaded - sent); sent = e.loaded; };
      xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(failure(xhr.status)));
      xhr.onerror = () => reject(failure(0));
      xhr.onabort = () => reject(new DOMException('Stopped', 'AbortError'));
      xhr.onloadend = () => signal.removeEventListener('abort', stop);
      signal.addEventListener('abort', stop);
      xhr.send(body);
    });
  }

  /** Fills the line in one direction until the speed is steady, or the time or data limit is reached. */
  async function transfer(direction, { servers, limits, signal, onSpeed }) {
    const own = new AbortController();
    const stop = () => own.abort();
    signal.addEventListener('abort', stop);
    const started = performance.now(), samples = [{ t: 0, b: 0 }], loaded = [];
    let bytes = 0, error = null, running = servers.parallel.length;
    const add = n => { bytes += n; };

    async function stream(server) {
      let megabytes = 1, misses = 0;
      while (!own.signal.aborted) {
        const t = performance.now();
        try {
          if (direction === 'down') await download(server, own.signal, add);
          else await upload(server, own.signal, add, megabytes);
          misses = 0;
          if (performance.now() - t < 1000) megabytes = Math.min(16, megabytes * 2);
        } catch (err) {
          if (own.signal.aborted) break;
          error = err.status === undefined ? failure(0) : err;
          if (++misses > 2) break;
          server = servers.main;
          megabytes = 1;
          await wait(250 * misses);
        }
      }
      running--;
    }
    async function pingUnderLoad() {
      await wait(1000);
      while (!own.signal.aborted) {
        try { loaded.push(await ping(servers.main, own.signal)); } catch (_) { /* not worth failing the test */ }
        await wait(400);
      }
    }

    const maxBytes = direction === 'down' ? limits.downBytes : limits.upBytes;
    servers.parallel.forEach(stream);
    pingUnderLoad();
    try {
      for (;;) {
        await wait(100);
        if (signal.aborted) throw new DOMException('Stopped', 'AbortError');
        const t = performance.now() - started;
        samples.push({ t, b: bytes });
        onSpeed?.(rate(samples, Math.max(0, t - 1000), t));
        if (!running || t >= limits.maxMs || bytes >= maxBytes || isSteady(samples, limits.steadyMs)) break;
      }
    } finally {
      own.abort();
      signal.removeEventListener('abort', stop);
    }
    if (!bytes || (!running && samples[samples.length - 1].t < 2000)) throw error || failure(0);
    return { mbps: bandwidth(samples), bytes, loaded: median(loaded) };
  }

  async function run({ servers = SERVERS, limits = LIMITS, signal = new AbortController().signal, onPhase, onSpeed, onResult } = {}) {
    const result = { bytes: 0 };
    const report = part => { Object.assign(result, part); onResult?.(result); };

    onPhase?.('ping');
    const times = [];
    try {
      await ping(servers.main, signal); // opens the connection, not counted
      for (let i = 0; i < limits.pings; i++) times.push(await ping(servers.main, signal));
    } catch (err) {
      if (signal.aborted || err.status) throw err;
      throw failure(0);
    }
    report({ ping: median(times), jitter: jitterOf(times) });

    for (const direction of ['down', 'up']) {
      onPhase?.(direction);
      const r = await transfer(direction, { servers, limits, signal, onSpeed });
      report({ [direction]: r.mbps, [`${direction}Ping`]: r.loaded, bytes: result.bytes + r.bytes });
    }
    return result;
  }

  /* ---- Screen ------------------------------------------------------------- */
  const PHASES = { ping: 'Ping', down: 'Download', up: 'Upload' };
  const speed = v => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2));
  const ms = v => `${v >= 10 ? v.toFixed(0) : v.toFixed(1)} ms`;
  const size = b => (b >= 1000 * MB ? `${(b / 1e9).toFixed(2)} GB` : `${(b / MB).toFixed(b >= 10 * MB ? 0 : 1)} MB`);
  const dialPart = v => Math.min(100, Math.log10(1 + Math.max(0, v)) / 3 * 100); // full at 1000 Mbps

  function mountSpeedTest(root) {
    let job = null;
    root.innerHTML = `
      <div class="fin-grid">
        <div class="ws-main-card speed-card">
          <div class="speed-dial">
            <svg viewBox="0 0 200 116" aria-hidden="true">
              <path class="speed-track" d="M14 104a86 86 0 0 1 172 0" pathLength="100"/>
              <path class="speed-arc" id="sp-arc" d="M14 104a86 86 0 0 1 172 0" pathLength="100"/>
            </svg>
            <div class="speed-read">
              <div class="fin-summary-label" id="sp-phase">Download</div>
              <div class="speed-value" id="sp-value">0</div>
              <div class="speed-unit" id="sp-unit">Mbps</div>
            </div>
          </div>
          <button type="button" class="btn btn-primary btn-lg btn-block" id="sp-go">Start</button>
        </div>
        <div class="ws-panel-card" aria-live="polite">
          <div class="speed-pair">
            <div class="fin-summary"><div class="fin-summary-label">Download</div><div class="fin-total-val" id="sp-down">–</div><div class="speed-unit">Mbps</div></div>
            <div class="fin-summary"><div class="fin-summary-label">Upload</div><div class="fin-total-val" id="sp-up">–</div><div class="speed-unit">Mbps</div></div>
          </div>
          <dl class="nc-rows">
            <div><dt>Ping</dt><dd id="sp-ping">–</dd></div>
            <div><dt>Jitter</dt><dd id="sp-jitter">–</dd></div>
            <div><dt>Ping while downloading</dt><dd id="sp-dping">–</dd></div>
            <div><dt>Ping while uploading</dt><dd id="sp-uping">–</dd></div>
            <div><dt>Data used</dt><dd id="sp-data">–</dd></div>
          </dl>
        </div>
      </div>
    `;
    const q = id => root.querySelector(`#sp-${id}`);
    const dial = (phase, value, unit = 'Mbps') => {
      q('phase').textContent = PHASES[phase];
      q('value').textContent = value === null ? '…' : unit === 'Mbps' ? speed(value) : value;
      q('unit').textContent = unit;
      q('arc').style.strokeDashoffset = 100 - (unit === 'Mbps' && value ? dialPart(value) : 0);
    };
    const show = r => {
      const put = (id, v, format) => { q(id).textContent = v ? format(v) : '–'; };
      put('down', r.down, speed); put('up', r.up, speed);
      put('ping', r.ping, ms); q('jitter').textContent = r.ping ? ms(r.jitter) : '–';
      put('dping', r.downPing, ms); put('uping', r.upPing, ms);
      put('data', r.bytes, size);
    };

    q('go').addEventListener('click', async () => {
      if (job) return job.abort();
      const mine = job = new AbortController();
      const link = global.navigator.connection;
      const limits = link?.saveData || link?.type === 'cellular' ? { ...LIMITS, ...METERED } : LIMITS;
      show({});
      q('go').textContent = 'Stop';
      let phase = 'ping', label = 'Start';
      try {
        const r = await run({
          limits, signal: mine.signal,
          onPhase: p => { phase = p; dial(p, null, p === 'ping' ? 'ms' : 'Mbps'); },
          onSpeed: v => dial(phase, v),
          onResult: show
        });
        dial('down', r.down);
        label = 'Test again';
      } catch (err) {
        if (!root.isConnected || job !== mine) return;
        dial('down', 0);
        if (!mine.signal.aborted) FCPro.utils.showToast(global.navigator.onLine === false ? 'You are offline.' : err.message, 'error', 3200);
      }
      job = null;
      q('go').textContent = label;
    });

    return () => { const old = job; job = null; old?.abort(); };
  }

  FCPro.speedTest = { run, bandwidth, isSteady, jitterOf, median, SERVERS, LIMITS };
  FCPro.extraTools = { ...(FCPro.extraTools || {}), 'speed-test': mountSpeedTest };
})(window);
