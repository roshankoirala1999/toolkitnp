'use strict';
/** File Transfer: two browser pages and the real Worker, running in Cloudflare's own runtime. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const net = require('net');
const path = require('path');
const { createHash, randomBytes } = require('crypto');
const { Miniflare } = require('miniflare');
const { ROOT, openSite } = require('./helpers.js');

const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
const sha = data => createHash('sha256').update(data).digest('hex');
let site, worker, port;
process.env.LC_ALL = 'C.UTF-8'; // for file names in Nepali

test.before(async () => {
  site = await openSite();
  worker = new Miniflare({
    modules: true, scriptPath: path.join(ROOT, config.main), compatibilityDate: config.compatibility_date,
    durableObjects: { TRANSFER: { className: 'TransferRoom', useSQLite: true } }, port: 0
  });
  port = Number((await worker.ready).port);
  // The site and the Worker share one address, as on Cloudflare
  site.server.on('upgrade', (req, socket, head) => {
    const up = net.connect(port, '127.0.0.1', () => {
      const headers = req.rawHeaders.reduce((s, h, i) => s + (i % 2 ? `: ${h}\r\n` : h), '');
      up.write(`${req.method} ${req.url} HTTP/1.1\r\n${headers}\r\n`);
      up.write(head);
      up.pipe(socket).pipe(up);
    });
    up.on('error', () => socket.destroy());
    socket.on('error', () => up.destroy());
  });
});
test.after(async () => { await site?.close(); await worker?.dispose(); });

async function share(files, init) {
  const sender = await site.open('/file-transfer/');
  if (init) await sender.page.evaluate(init);
  await sender.page.setInputFiles('#ft-input', files);
  const link = await sender.page.inputValue('#ft-link');
  return { ...sender, link };
}

async function openLink(link, init) {
  const page = await site.context.newPage();
  const problems = [];
  page.on('pageerror', e => problems.push(e.message));
  if (init) await page.addInitScript(init);
  page.downloads = [];
  page.on('download', d => page.downloads.push(d));
  await page.goto(link);
  return { page, problems };
}

const shows = (page, text, timeout = 40000) => page.waitForFunction(t => [...document.querySelectorAll('[data-p]')].some(e => e.textContent.includes(t)), text, { timeout });

async function saved(page, count) {
  await shows(page, 'Received');
  while (page.downloads.length < count) await page.waitForTimeout(100);
  return Promise.all(page.downloads.map(async d => ({ name: d.suggestedFilename(), sha: sha(fs.readFileSync(await d.path())) })));
}

/** Runs in the sender's page: counts bytes sent directly, and cuts every connection after window.cutAfter of them. */
function spyOnDirect() {
  window.sentBytes = 0;
  window.peers = [];
  const sockets = [], Peer = window.RTCPeerConnection, Socket = window.WebSocket, { send } = RTCDataChannel.prototype;
  window.RTCPeerConnection = function (c) { const p = new Peer(c); window.peers.push(p); return p; };
  window.WebSocket = function (u) { const s = new Socket(u); sockets.push(s); return s; };
  RTCDataChannel.prototype.send = function (d) {
    if (typeof d !== 'string') window.sentBytes += d.byteLength;
    if (window.sentBytes > window.cutAfter && !window.cut) { window.cut = true; setTimeout(() => [...window.peers, ...sockets].forEach(c => c.close())); }
    return send.call(this, d);
  };
}

/** Waits for a direct connection, and explains what was tried when there is none. */
async function directOpen(page, other) {
  await page.waitForFunction(() => window.peers.some(p => p.connectionState === 'connected'), null, { timeout: 10000 }).catch(async () => {
    const look = p => p.evaluate(() => Promise.all(window.peers.map(async p => ({
      state: `${p.signalingState} ${p.iceGatheringState} ${p.iceConnectionState} ${p.connectionState}`,
      stats: [...(await p.getStats()).values()].filter(s => /candidate/.test(s.type)).map(s => [s.type, s.address, s.port, s.protocol, s.candidateType, s.state, s.requestsSent, s.responsesReceived, s.requestsReceived, s.responsesSent, s.nominated].filter(v => v !== undefined).join(' '))
    }))));
    const tried = [(await look(page))[0], (await look(other))[0]];
    throw new Error(`no direct connection: ${JSON.stringify(tried, null, 1)}`);
  });
}

test('byte ranges: what is new, and what is missing', () => {
  const window = {};
  new Function('window', fs.readFileSync(path.join(ROOT, 'js/transfer-link.js'), 'utf8'))(window);
  const { addRange, missingRanges, fileAt } = window.FCPro.transfer;
  const size = 60, held = new Uint8Array(size), ranges = [];
  for (let n = 0; n < 200; n++) {
    const a = Math.floor(Math.random() * size), b = a + 1 + Math.floor(Math.random() * (size - a) / 6);
    const fresh = addRange(ranges, a, Math.min(b, size));
    for (const [x, y] of fresh) for (let i = x; i < y; i++) { assert.equal(held[i], 0); held[i] = 1; }
    for (let i = a; i < Math.min(b, size); i++) assert.equal(held[i], 1);
    const missing = new Uint8Array(size);
    for (const [x, y] of missingRanges(ranges, size)) missing.fill(1, x, y);
    assert.ok(held.every((h, i) => h !== missing[i]));
  }
  assert.deepEqual([0, 9, 10, 29, 30].map(at => fileAt([0, 10, 10, 30], at)), [0, 0, 2, 2, 3]);
});

test('files go directly to the other browser and arrive unchanged', async () => {
  const files = [
    { name: 'video.mp4', mimeType: 'video/mp4', buffer: randomBytes(30 * 1024 * 1024 + 7) },
    { name: 'खाली.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) },
    { name: 'फोटो.jpg', mimeType: 'image/jpeg', buffer: randomBytes(12345) }
  ];
  const a = await share(files, spyOnDirect);
  const b = await openLink(a.link, spyOnDirect);
  await a.page.waitForFunction(() => document.querySelector('#ft-devices')?.textContent.includes('Connected'));
  await directOpen(a.page, b.page);
  assert.match(await b.page.innerText('#ft-list'), /3 files[\s\S]*video\.mp4[\s\S]*फोटो\.jpg/);
  await b.page.click('#ft-start');
  const got = await saved(b.page, 3);
  assert.deepEqual(got, files.map(f => ({ name: f.name, sha: sha(f.buffer) })));
  await shows(a.page, 'Sent');
  assert.ok(await a.page.evaluate(() => window.sentBytes) >= 30 * 1024 * 1024, 'sent over direct connections');
  assert.deepEqual([...a.problems, ...b.problems], []);

  // A second device can use the same link
  const c = await openLink(a.link);
  await c.page.click('#ft-start');
  assert.equal((await saved(c.page, 3))[0].sha, got[0].sha);

  // Start New leaves the link and offers to send
  await c.page.click('#ws-start-new');
  await c.page.waitForSelector('#ft-drop .drop-zone');
  assert.equal(new URL(c.page.url()).hash, '');
  await a.page.click('#ws-start-new');
  for (const p of [a.page, b.page, c.page]) await p.close();
});

test('where direct connections are blocked, files go encrypted through the Worker', async () => {
  const file = { name: 'secret.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(9 * 1024 * 1024, 'PLAINTEXT') };
  const a = await share([file]);
  const leaks = [];
  a.page.on('websocket', ws => ws.on('framesent', f => { if (f.payload.includes('PLAINTEXT') || f.payload.includes('secret.bin')) leaks.push(1); }));
  const b = await openLink(a.link, () => { delete window.RTCPeerConnection; });
  await b.page.click('#ft-start');
  await shows(b.page, 'Relay', 20000);
  assert.equal((await saved(b.page, 1))[0].sha, sha(file.buffer));
  assert.deepEqual(leaks, []);
  for (const p of [a.page, b.page]) await p.close();
});

test('a broken connection continues where it stopped', async () => {
  const file = { name: 'big.bin', mimeType: 'application/octet-stream', buffer: randomBytes(40 * 1024 * 1024) };
  // Cut every direct connection, and the socket, once about 10 MB have been sent
  const a = await share([file], spyOnDirect);
  await a.page.evaluate(() => { window.cutAfter = 10e6; });
  const b = await openLink(a.link, spyOnDirect);
  await a.page.waitForFunction(() => document.querySelector('#ft-devices')?.textContent.includes('Connected'));
  await directOpen(a.page, b.page);
  await b.page.click('#ft-start');
  assert.equal((await saved(b.page, 1))[0].sha, sha(file.buffer));
  assert.equal(await a.page.evaluate(() => window.cut), true);
  for (const p of [a.page, b.page]) await p.close();
});

test('when the sender stops, the receiver is told', async () => {
  const a = await share([{ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }]);
  const b = await openLink(a.link);
  await b.page.waitForSelector('#ft-start:not(.hidden):not([disabled])');
  await a.page.click('#ws-start-new');
  await b.page.waitForFunction(() => document.querySelector('#ft-status').textContent.includes('stopped sharing'));
  await b.page.goto(a.link.replace(/#.*/, '#AAAAAAAAAAAAAAAAAAAAAA'));
  await b.page.waitForFunction(() => document.querySelector('#ft-status').textContent.includes('Waiting for the sender'));
  for (const p of [a.page, b.page]) await p.close();
});

test('the Worker refuses other sites and unknown addresses', async () => {
  const get = (url, headers) => worker.dispatchFetch(`http://site.test${url}`, { headers });
  const room = `/api/transfer/${'a'.repeat(22)}?id=0`;
  assert.equal((await get('/nothing')).status, 404);
  assert.equal((await get(room)).status, 426);
  assert.equal((await get(room, { Upgrade: 'websocket' })).status, 403);
  assert.equal((await get(room, { Upgrade: 'websocket', Origin: 'https://other.test' })).status, 403);
});
