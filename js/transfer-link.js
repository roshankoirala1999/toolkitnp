/* ==========================================================================
   Toolkit Pro — File Transfer engine
   Browsers find each other through /api/transfer (worker/index.js), then send
   files directly over several WebRTC connections at once. Where a network blocks
   that, encrypted pieces pass through the same address instead. All messages are
   encrypted with a key that only exists in the link.

   The files are treated as one long run of bytes. The receiver knows which ranges
   it holds, so after any interruption the sender continues with what is missing.
   ========================================================================== */

(function (global) {
  'use strict';

  const FCPro = (global.FCPro = global.FCPro || {});

  const SENDER = 0;
  const LANES = 8;                     // parallel connections: one alone crawls over long or lossy distances
  const MAX_MESSAGE = 256 * 1024;
  const HEADER = 8;                    // position of the piece, as a 64-bit float
  const LANE_HIGH = 2 * 1024 * 1024;     // queued per lane; short queues keep a slow lane from holding back the end
  const LANE_LOW = 1024 * 1024;
  const WINDOW_DIRECT = 48 * 1024 * 1024; // sent but not yet on the receiver's disk
  const WINDOW_RELAY = 8 * 1024 * 1024;
  const RELAY_AFTER = 5000;            // wait this long for a direct connection
  const STALL = 5000;
  const READ_BLOCK = 4 * 1024 * 1024;
  const ICE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] }; // not port 53: with it, Chromium never connects
  const TOKEN = /^[\w-]{22}$/;

  const utf8 = new TextEncoder(), fromUtf8 = new TextDecoder();
  const toBase64Url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const fromBase64Url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const newToken = () => toBase64Url(crypto.getRandomValues(new Uint8Array(16)));

  /** The link holds one secret. The server only ever sees the room name made from it. */
  async function secrets(token) {
    const base = await crypto.subtle.importKey('raw', fromBase64Url(token), 'HKDF', false, ['deriveBits', 'deriveKey']);
    const use = info => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: utf8.encode(info) });
    const room = toBase64Url(new Uint8Array(await crypto.subtle.deriveBits(use('room'), base, 128)));
    const key = await crypto.subtle.deriveKey(use('key'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    return { room, key };
  }

  /* ---- Byte ranges: sorted, never touching [[from, to], …] ------------------- */
  /** Adds [a, b) and returns the parts that were not there before. */
  function addRange(ranges, a, b) {
    let i = 0, high = ranges.length;
    while (i < high) { const mid = (i + high) >> 1; if (ranges[mid][1] < a) i = mid + 1; else high = mid; }
    const fresh = [];
    let from = a, to = b, at = a, j = i;
    for (; j < ranges.length && ranges[j][0] <= b; j++) {
      const [x, y] = ranges[j];
      if (x > at) fresh.push([at, x]);
      at = Math.max(at, y); from = Math.min(from, x); to = Math.max(to, y);
    }
    if (at < b) fresh.push([at, b]);
    ranges.splice(i, j - i, [from, to]);
    return fresh;
  }

  function missingRanges(ranges, total) {
    const out = [];
    let at = 0;
    for (const [a, b] of ranges) { if (a > at) out.push([at, a]); at = b; }
    if (at < total) out.push([at, total]);
    return out;
  }

  const layout = files => { let at = 0; return files.map(f => { const start = at; at += f.size; return start; }); };
  function fileAt(starts, offset) { // last file starting at or before offset, which skips empty ones
    let low = 0, high = starts.length - 1;
    while (low < high) { const mid = (low + high + 1) >> 1; if (starts[mid] <= offset) low = mid; else high = mid - 1; }
    return low;
  }

  /* ---- The meeting point ------------------------------------------------------ */
  class Meeting {
    constructor({ room, key, id, on }) {
      Object.assign(this, { key, id, on, tries: 0, closed: false, outbox: Promise.resolve(), inbox: Promise.resolve() });
      const url = new URL(`../api/transfer/${room}?id=${id}`, global.location.href);
      url.protocol = url.protocol.replace('http', 'ws');
      this.url = url.href.replace(/#.*$/, '');
      this.connect();
      this.beat = setInterval(() => this.ping(), 25000);
      this.wake = () => { if (!this.open) { clearTimeout(this.retry); this.connect(); } };
      global.addEventListener('online', this.wake);
    }

    get open() { return this.ws?.readyState === 1; }

    connect() {
      if (this.closed || this.ws?.readyState === 0) return;
      const ws = (this.ws = new WebSocket(this.url));
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => { this.tries = 0; this.waiting = false; this.on.online?.(true); };
      ws.onmessage = e => { if (ws === this.ws) this.receive(e.data); };
      ws.onclose = () => {
        if (ws !== this.ws || this.closed) return;
        this.on.online?.(false);
        this.retry = setTimeout(() => this.connect(), Math.min(15000, 500 * 2 ** this.tries++));
      };
    }

    ping() {
      if (this.ws?.readyState === 0 || this.ws?.readyState === 3) return;
      if (this.waiting || !this.open) { const old = this.ws; this.ws = null; old.close(); this.on.online?.(false); return this.connect(); }
      this.waiting = true;
      this.ws.send('ping');
    }

    // Names the direction and the receiver, so a message cannot be replayed to someone else
    label(from, to) { return utf8.encode(from === SENDER ? `s>${to}` : `r<${from}`); }

    async seal(to, bytes) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      return { iv, body: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: this.label(this.id, to) }, this.key, bytes)) };
    }

    unseal(from, iv, body) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: this.label(from, this.id) }, this.key, body);
    }

    receive(data) {
      if (data === 'pong') { this.waiting = false; return; }
      this.inbox = this.inbox.then(async () => {
        if (this.closed) return;
        if (typeof data !== 'string') {
          const from = new DataView(data).getUint32(0);
          return this.on.piece?.(from, await this.unseal(from, new Uint8Array(data, 4, 12), new Uint8Array(data, 16)));
        }
        const m = JSON.parse(data);
        if (m.t === 'hi') return this.on.hi?.(m.peers);
        if (m.t === 'join') return this.on.join?.(m.id);
        if (m.t === 'leave') return this.on.leave?.(m.id);
        if (m.t !== 'msg') return;
        const sealed = fromBase64Url(m.d);
        this.on.message?.(m.from, JSON.parse(fromUtf8.decode(await this.unseal(m.from, sealed.subarray(0, 12), sealed.subarray(12)))));
      }).catch(() => {}); // not made with this link's key
    }

    send(to, message) {
      this.outbox = this.outbox.then(async () => {
        const { iv, body } = await this.seal(to, utf8.encode(JSON.stringify(message)));
        let d = '';
        for (const part of [iv, body]) for (let i = 0; i < part.length; i += 8190) d += String.fromCharCode(...part.subarray(i, i + 8190));
        d = btoa(d).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        if (this.open) this.ws.send(JSON.stringify({ to, d }));
      }).catch(() => {});
      return this.outbox;
    }

    async sendPiece(to, bytes) {
      const { iv, body } = await this.seal(to, bytes);
      if (!this.open) return false;
      const frame = new Uint8Array(16 + body.length);
      new DataView(frame.buffer).setUint32(0, to);
      frame.set(iv, 4); frame.set(body, 16);
      this.ws.send(frame);
      return true;
    }

    close() {
      this.closed = true;
      clearInterval(this.beat); clearTimeout(this.retry);
      global.removeEventListener('online', this.wake);
      const ws = this.ws;
      this.outbox.finally(() => ws?.close());
    }
  }

  /* ---- Direct connections to one device -------------------------------------- */
  class Direct {
    constructor({ offers, signal, on }) { Object.assign(this, { offers, signal, on, epoch: 0, lanes: [], closed: false }); }

    get ready() { return this.lanes.filter(l => l.channel?.readyState === 'open'); }
    get alive() { return this.lanes.some(l => !l.dead); }

    /** Sender only: (re)builds every lane. */
    start() {
      this.drop();
      if (!global.RTCPeerConnection || this.closed) return;
      const e = ++this.epoch;
      for (let i = 0; i < LANES; i++) {
        const lane = this.lane(i, e);
        this.attach(lane, lane.pc.createDataChannel('files', { ordered: false }));
        lane.pc.createOffer().then(o => lane.pc.setLocalDescription(o)).then(() => this.signal({ t: 'offer', e, i, sdp: lane.pc.localDescription.sdp })).catch(() => this.kill(lane));
      }
    }

    lane(i, e) {
      const pc = new RTCPeerConnection(ICE);
      const lane = { i, pc, channel: null, dead: false, early: [], remote: false };
      this.lanes[i] = lane;
      pc.onicecandidate = ev => { if (ev.candidate) this.signal({ t: 'ice', e, i, c: ev.candidate.toJSON() }); };
      pc.ondatachannel = ev => this.attach(lane, ev.channel);
      pc.onconnectionstatechange = () => {
        clearTimeout(lane.timer);
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.kill(lane);
        if (pc.connectionState === 'disconnected') lane.timer = setTimeout(() => this.kill(lane), 3000);
      };
      return lane;
    }

    attach(lane, channel) {
      lane.channel = channel;
      channel.binaryType = 'arraybuffer';
      channel.bufferedAmountLowThreshold = LANE_LOW;
      channel.onopen = () => this.on.open();
      channel.onclose = () => this.kill(lane);
      channel.onbufferedamountlow = () => this.on.room?.();
      channel.onmessage = e => { if (typeof e.data === 'string') this.on.message(JSON.parse(e.data)); else this.on.piece?.(e.data); };
      if (channel.readyState === 'open') this.on.open();
    }

    async accept(m) {
      if (this.closed || !global.RTCPeerConnection) return;
      if (m.t === 'offer') {
        if (this.offers || m.e < this.epoch) return;
        if (m.e > this.epoch) { this.drop(); this.epoch = m.e; }
        const lane = this.lane(m.i, m.e);
        await lane.pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
        await lane.pc.setLocalDescription(await lane.pc.createAnswer());
        this.signal({ t: 'answer', e: m.e, i: m.i, sdp: lane.pc.localDescription.sdp });
        return this.known(lane);
      }
      const lane = m.e === this.epoch && this.lanes[m.i];
      if (!lane) return;
      if (m.t === 'answer') { await lane.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); this.known(lane); }
      if (m.t === 'ice') { if (lane.remote) await lane.pc.addIceCandidate(m.c).catch(() => {}); else lane.early.push(m.c); }
    }

    known(lane) { lane.remote = true; lane.early.splice(0).forEach(c => lane.pc.addIceCandidate(c).catch(() => {})); }

    kill(lane) {
      if (lane.dead) return;
      lane.dead = true;
      clearTimeout(lane.timer);
      lane.pc.close();
      if (this.lanes[lane.i] === lane && !this.closed) this.on.lost();
    }

    /** A connection can close without an event, for example after the device slept. */
    check() { for (const l of this.lanes) if (/clos/.test(l.channel?.readyState) || l.pc.connectionState === 'closed') this.kill(l); }

    drop() {
      const old = this.lanes;
      this.lanes = [];
      old.forEach(l => { l.dead = true; clearTimeout(l.timer); l.pc.close(); });
    }

    close() { this.closed = true; this.drop(); }
  }

  /* ---- Sending ------------------------------------------------------------------ */
  class Upload { // to one receiver
    constructor(share, id) {
      Object.assign(this, { share, id, state: 'connected', present: true, todo: [], sent: 0, base: 0, written: 0, progress: 0, retries: 0, since: Date.now(), moved: Date.now(), seen: -1 });
      this.direct = new Direct({
        offers: true, signal: m => share.meeting.send(id, m),
        on: {
          open: () => { this.retries = 0; this.pump(); share.changed(); },
          room: () => this.pump(),
          message: m => this.message(m),
          lost: () => this.lost()
        }
      });
      this.direct.start();
      this.timer = setInterval(() => this.watch(), 500);
    }

    get via() { return this.direct.ready.length ? 'direct' : Date.now() - this.since > RELAY_AFTER || this.retries ? 'relay' : null; }

    joined() {
      this.present = true;
      this.share.meeting.send(this.id, { t: 'files', files: this.share.list });
      if (!this.direct.alive) { this.since = Date.now(); this.retries = 0; this.direct.start(); }
      this.ask();
    }

    lost() {
      if (this.direct.ready.length) return this.ask(); // pieces queued on that lane are gone
      if (!this.direct.alive) {
        clearTimeout(this.again);
        if (this.retries++ < 4) this.again = setTimeout(() => { if (this.present) this.direct.start(); }, 2000 * this.retries);
      }
      this.ask();
      this.share.changed();
    }

    send(m) {
      const lane = this.direct.ready[0];
      if (lane) { try { return lane.channel.send(JSON.stringify(m)); } catch (_) {} }
      this.share.meeting.send(this.id, m);
    }

    ask() { if (this.state === 'sending') { this.moved = Date.now(); this.send({ t: 'sync' }); } }

    message(m) {
      if (m.t === 'have' && Array.isArray(m.ranges)) { // start, or continue after an interruption
        if (this.state === 'done') return;
        this.todo = missingRanges(m.ranges, this.share.total);
        this.base = m.ranges.reduce((n, [a, b]) => n + b - a, 0);
        this.sent = 0;
        this.written = Math.min(this.base, this.share.total);
        if (this.state !== 'sending') { this.state = 'sending'; this.share.changed(); }
        this.ack(m.written);
        this.pump();
      } else if (m.t === 'ack') { this.ack(m.written); this.pump(); }
      else if (m.t === 'cancel') { this.state = 'cancelled'; this.stop(); this.share.changed(); }
    }

    ack(written) {
      if (!(written >= this.progress)) return;
      if (written > this.progress) this.moved = Date.now();
      this.progress = this.written = written;
      if (written >= this.share.total && this.state === 'sending') { this.state = 'done'; }
      this.share.changed();
    }

    watch() {
      if (this.state !== 'sending') return;
      this.direct.check();
      const queued = this.direct.ready.reduce((n, l) => n + l.channel.bufferedAmount, 0) + (this.via === 'relay' ? this.share.meeting.ws?.bufferedAmount || 0 : 0);
      if (queued !== this.seen) { this.seen = queued; this.moved = Date.now(); }
      if (Date.now() - this.moved > (this.todo.length ? STALL : 1500) && (this.present || this.direct.ready.length)) this.ask();
      this.pump();
    }

    /** The lane with the shortest queue, the relay, or nothing to send on right now. */
    route() {
      const waiting = this.sent - Math.max(0, this.written - this.base);
      const lanes = this.direct.ready;
      if (lanes.length) {
        if (waiting >= WINDOW_DIRECT) return null;
        const lane = lanes.reduce((a, b) => (b.channel.bufferedAmount < a.channel.bufferedAmount ? b : a));
        return lane.channel.bufferedAmount < LANE_HIGH ? lane : null;
      }
      const { meeting } = this.share;
      return this.via === 'relay' && this.present && meeting.open && waiting < WINDOW_RELAY && meeting.ws.bufferedAmount < WINDOW_RELAY / 2 ? 'relay' : null;
    }

    async pump() {
      if (this.pumping) { this.more = true; return; }
      this.pumping = true;
      try {
        do {
          this.more = false;
          for (let route; this.state === 'sending' && this.todo.length && (route = this.route());) {
            const size = Math.min(MAX_MESSAGE, route.pc?.sctp?.maxMessageSize || MAX_MESSAGE) - HEADER;
            const range = this.todo[0], at = range[0];
            const end = Math.min(at + size, range[1], this.share.endOfFile(at));
            if (end === range[1]) this.todo.shift(); else range[0] = end;
            const todo = this.todo;
            const piece = await this.share.read(at, end);
            if (this.state !== 'sending' || todo !== this.todo) continue; // stopped, or the receiver said anew what it needs
            this.sent += end - at;
            try {
              if (route === 'relay') { if (!(await this.share.meeting.sendPiece(this.id, piece))) throw new Error('offline'); } else route.channel.send(piece);
            } catch (_) { this.sent -= end - at; if (todo === this.todo) this.todo.unshift([at, end]); break; }
          }
        } while (this.more);
      } catch (_) { this.share.fail(); } // the file was moved, changed or is not readable
      this.pumping = false;
    }

    stop() { clearInterval(this.timer); clearTimeout(this.again); this.direct.close(); }
  }

  class Share {
    /** on.change() runs whenever something to show has changed. */
    constructor(files, token, on) {
      Object.assign(this, { files, on, uploads: new Map(), blocks: new Map(), closed: false, online: false });
      this.list = files.map(f => ({ name: f.name, size: f.size, type: f.type }));
      this.starts = layout(files);
      this.total = files.reduce((n, f) => n + f.size, 0);
      secrets(token).then(({ room, key }) => {
        if (this.closed) return;
        this.meeting = new Meeting({
          room, key, id: SENDER, on: {
            online: ok => { this.online = ok; this.changed(); },
            hi: peers => { for (const [id, u] of this.uploads) u.present = peers.includes(id); peers.forEach(p => this.join(p)); },
            join: id => this.join(id),
            leave: id => { const u = this.uploads.get(id); if (u) { u.present = false; this.changed(); } },
            message: (id, m) => { const u = this.uploads.get(id); if (!u) return; if (m.t === 'answer' || m.t === 'ice') u.direct.accept(m).catch(() => {}); else u.message(m); }
          }
        });
      });
    }

    join(id) {
      let u = this.uploads.get(id);
      if (!u) this.uploads.set(id, (u = new Upload(this, id)));
      if (u.state !== 'cancelled') u.joined();
      this.changed();
    }

    endOfFile(at) { const i = fileAt(this.starts, at); return this.starts[i] + this.files[i].size; }

    /** Returns position + bytes, ready to send. Reads ahead so the disk never holds up the network. */
    async read(from, to) {
      const i = fileAt(this.starts, from), file = this.files[i], a = from - this.starts[i], b = to - this.starts[i];
      const block = n => {
        const id = `${i}:${n}`;
        let p = this.blocks.get(id);
        if (!p) {
          p = file.slice(n * READ_BLOCK, (n + 1) * READ_BLOCK).arrayBuffer().then(buf => new Uint8Array(buf));
          p.catch(() => {});
          this.blocks.set(id, p);
          if (this.blocks.size > 8) this.blocks.delete(this.blocks.keys().next().value);
        }
        return p;
      };
      const out = new Uint8Array(HEADER + b - a);
      new DataView(out.buffer).setFloat64(0, from);
      const last = Math.floor((b - 1) / READ_BLOCK);
      for (let n = Math.floor(a / READ_BLOCK); n <= last; n++) {
        const data = await block(n), start = n * READ_BLOCK;
        out.set(data.subarray(Math.max(0, a - start), b - start), HEADER + Math.max(0, start - a));
      }
      if ((last + 1) * READ_BLOCK < file.size) block(last + 1);
      return out;
    }

    changed() { if (!this.closed) this.on.change(); }
    fail() { if (this.closed) return; for (const u of this.uploads.values()) if (u.state !== 'done') u.send({ t: 'cancel' }); this.on.error(); }

    close() {
      if (this.closed) return;
      for (const u of this.uploads.values()) { if (u.state !== 'done' && u.state !== 'cancelled') this.meeting.send(u.id, { t: 'cancel' }); u.stop(); }
      this.closed = true;
      this.meeting?.close();
    }
  }

  /* ---- Keeping what arrives ------------------------------------------------------- */
  /** On disk where the browser allows it, otherwise in memory. */
  async function openStore(files, { wrote, failed }) {
    const total = files.reduce((n, f) => n + f.size, 0);
    const name = toBase64Url(crypto.getRandomValues(new Uint8Array(9)));
    try {
      const root = await navigator.storage.getDirectory();
      await clearOld(root).catch(() => {});
      const { quota = Infinity, usage = 0 } = await navigator.storage.estimate();
      if (quota - usage < total) throw new DOMException('Not enough space', 'QuotaExceededError');
      let release;
      const held = new Promise(done => { release = done; });
      await new Promise(ready => { navigator.locks.request(`transfer-${name}`, () => { ready(); return held; }); });
      const worker = new Worker('../js/workers/transfer-worker.js');
      const close = () => { worker.terminate(); release(); };
      try {
        await new Promise((ok, no) => {
          worker.onmessage = e => (e.data.t === 'opened' ? ok() : no(new DOMException('', e.data.name)));
          worker.onerror = no;
          worker.postMessage({ t: 'open', name, sizes: files.map(f => f.size) });
        });
      } catch (err) { close(); throw err; }
      worker.onmessage = e => (e.data.t === 'wrote' ? wrote(e.data.n) : failed(e.data.name));
      return {
        write: (file, at, data) => worker.postMessage({ t: 'write', file, at, data }, [data.buffer]),
        async finish() {
          const dir = await (await root.getDirectoryHandle('transfer')).getDirectoryHandle(name);
          return Promise.all(files.map(async (f, i) => new File([await (await dir.getFileHandle(String(i))).getFile()], f.name, { type: f.type })));
        },
        close
      };
    } catch (err) {
      if (err.name === 'QuotaExceededError') throw err;
    }
    const parts = files.map(() => []);
    return {
      write(file, at, data) { parts[file].push([at, data]); wrote(data.byteLength); },
      finish: async () => files.map((f, i) => new File(parts[i].sort((a, b) => a[0] - b[0]).map(p => p[1]), f.name, { type: f.type })),
      close() { parts.length = 0; }
    };
  }

  /** Removes files of earlier transfers that no open tab is using. */
  async function clearOld(root) {
    const all = await root.getDirectoryHandle('transfer', { create: true });
    const { held } = await navigator.locks.query();
    const inUse = new Set(held.map(l => l.name));
    for await (const name of all.keys()) if (!inUse.has(`transfer-${name}`)) await all.removeEntry(name, { recursive: true }).catch(() => {});
  }

  /* ---- Receiving -------------------------------------------------------------------- */
  function checkedList(list) {
    if (!Array.isArray(list) || !list.length) return null;
    const files = list.map(f => ({
      name: String(f?.name || 'file').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').slice(-200), // no names that read backwards
      size: f?.size, type: String(f?.type || '')
    }));
    return files.every(f => Number.isSafeInteger(f.size) && f.size >= 0) ? files : null;
  }

  class Receive {
    constructor(token, on) {
      Object.assign(this, { on, state: 'connecting', files: null, ranges: [], written: 0, total: 0, online: false, sender: false, closed: false, via: null });
      this.id = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
      this.direct = new Direct({
        offers: false, signal: m => this.meeting.send(SENDER, m),
        on: { open: () => this.changed(), lost: () => this.changed(), message: m => this.message(m), piece: data => this.piece(data, 'direct') }
      });
      secrets(token).then(({ room, key }) => {
        if (this.closed) return;
        this.meeting = new Meeting({
          room, key, id: this.id, on: {
            online: ok => { this.online = ok; this.changed(); },
            hi: peers => { this.sender = peers.includes(SENDER); this.changed(); },
            join: () => { this.sender = true; this.changed(); },
            leave: () => { this.sender = false; this.changed(); },
            message: (_, m) => { if (m.t === 'offer' || m.t === 'ice') this.direct.accept(m).catch(() => {}); else this.message(m); },
            piece: (_, data) => this.piece(data, 'relay')
          }
        });
      });
    }

    get connected() { return this.direct.ready.length > 0 || (this.online && this.sender); }

    message(m) {
      if (m.t === 'files' && !this.files) {
        this.files = checkedList(m.files);
        if (!this.files) return;
        this.starts = layout(this.files);
        this.total = this.files.reduce((n, f) => n + f.size, 0);
        this.state = 'ready';
        this.changed();
      } else if (m.t === 'sync' && (this.state === 'receiving' || this.state === 'done')) this.have();
      else if (m.t === 'cancel' && this.state !== 'done') this.end('cancelled');
    }

    send(m) {
      const lane = this.direct.ready[0];
      if (lane) { try { return lane.channel.send(JSON.stringify(m)); } catch (_) {} }
      this.meeting.send(SENDER, m);
    }

    have() { this.send({ t: 'have', ranges: this.ranges, written: this.written }); }

    async start() {
      if (this.state !== 'ready') return;
      this.state = 'receiving';
      this.changed();
      try {
        this.store = await openStore(this.files, {
          wrote: n => { this.written += n; if (this.written === this.total) this.finish(); },
          failed: name => this.end(name === 'QuotaExceededError' ? 'full' : 'failed')
        });
      } catch (_) { return this.end('full'); }
      if (this.state !== 'receiving') return this.store.close();
      if (!this.total) return this.finish();
      this.have();
      let told = 0, quiet = 0;
      this.timer = setInterval(() => {
        if (this.written !== told) { told = this.written; quiet = 0; this.send({ t: 'ack', written: told }); this.changed(); }
        else if (++quiet % 20 === 0) { if (this.written) this.send({ t: 'ack', written: told }); else this.have(); this.changed(); }
      }, 150);
    }

    piece(data, via) {
      if (this.state !== 'receiving' || !this.store || data.byteLength <= HEADER) return;
      const from = new DataView(data).getFloat64(0), to = from + data.byteLength - HEADER;
      if (!(Number.isSafeInteger(from) && from >= 0 && to <= this.total)) return;
      const i = fileAt(this.starts, from);
      if (to > this.starts[i] + this.files[i].size) return;
      this.via = via;
      const fresh = addRange(this.ranges, from, to);
      for (const [a, b] of fresh) {
        const view = new Uint8Array(data, HEADER + a - from, b - a);
        this.store.write(i, a - this.starts[i], fresh.length > 1 ? view.slice() : view);
      }
    }

    async finish() {
      clearInterval(this.timer);
      try {
        this.saved = await this.store?.finish();
        this.state = 'done';
        this.have(); // covers a transfer with nothing but empty files
        this.send({ t: 'ack', written: this.total });
      } catch (_) { return this.end('failed'); }
      this.changed();
    }

    end(state) {
      if (this.state === 'done' || this.closed) return;
      if (state !== 'cancelled') this.send({ t: 'cancel' });
      this.state = state;
      clearInterval(this.timer);
      this.store?.close();
      this.changed();
    }

    changed() { if (!this.closed) this.on.change(); }

    close() {
      if (this.closed) return;
      if (this.state !== 'done' && this.state !== 'cancelled') this.meeting?.send(SENDER, { t: 'cancel' });
      this.closed = true;
      clearInterval(this.timer);
      this.store?.close();
      this.direct.close();
      this.meeting?.close();
    }
  }

  FCPro.transfer = { Share, Receive, newToken, isToken: s => TOKEN.test(s), addRange, missingRanges, fileAt };
})(window);
