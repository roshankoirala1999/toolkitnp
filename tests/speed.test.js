'use strict';
/** Internet Speed Test, measured against local servers whose speed is known. */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { openSite } = require('./helpers.js');

const DOWN = 40, UP = 24, DELAY = 20, WORK = 30; // Mbps, Mbps, ms, ms the server says it spent itself

let site, servers = [], busy = false;
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** One connection's share of the line: paces bytes on the way out and on the way in. */
function speedServer(share) {
  const server = http.createServer((req, res) => answer(req, res).catch(() => {})); // the page hangs up when it has enough
  async function answer(req, res) {
    const headers = { 'access-control-allow-origin': '*', 'timing-allow-origin': '*', 'server-timing': `cfSpeedEdge;dur=10, cfSpeedWorker;dur=${WORK - 10}, cfL4;desc="x"` };
    if (req.method === 'OPTIONS') return res.writeHead(204, { ...headers, 'access-control-allow-headers': '*' }).end();
    if (busy) return res.writeHead(429, headers).end();
    const pace = async (mbps, started, bytes) => { const ahead = bytes * 8 / mbps / 1000 - (Date.now() - started); if (ahead > 0) await sleep(ahead); };
    const started = Date.now();
    let bytes = 0;
    if (req.method === 'POST') {
      for await (const part of req) { bytes += part.length; await pace(UP * share, started, bytes); }
      return res.writeHead(200, headers).end();
    }
    const total = Number(new URL(req.url, 'http://x').searchParams.get('bytes'));
    if (!total) await sleep(DELAY + WORK);
    res.writeHead(200, headers);
    const part = Buffer.alloc(16384);
    while (bytes < total && !res.destroyed) { res.write(part); bytes += part.length; await pace(DOWN * share, started, bytes); }
    res.end();
  }
  return new Promise(done => server.listen(0, '127.0.0.1', () => { servers.push(server); done(`http://127.0.0.1:${server.address().port}`); }));
}

test.before(async () => { site = await openSite(); });
test.after(async () => { await site?.close(); servers.forEach(s => { s.closeAllConnections(); s.close(); }); });

/** The page's security policy only allows the real servers, so the local ones are reached through a page without one. */
async function openEngine() {
  const page = await site.context.newPage();
  await page.goto(`${site.base}/robots.txt`);
  for (const file of ['utils', 'tools-speed']) await page.addScriptTag({ url: `${site.base}/js/${file}.js` });
  return page;
}

test('measures a line of known speed', async () => {
  const main = await speedServer(1);
  const parallel = await Promise.all([1, 2, 3, 4].map(() => speedServer(0.25)));
  const page = await openEngine();
  await site.context.route(url => [main, ...parallel].some(s => url.href.startsWith(s)), route => route.continue());
  const r = await page.evaluate(servers => FCPro.speedTest.run({ servers }), { main, parallel });
  assert.ok(Math.abs(r.down - DOWN) / DOWN < 0.12, `download ${r.down}`);
  assert.ok(Math.abs(r.up - UP) / UP < 0.15, `upload ${r.up}`);
  assert.ok(r.ping >= DELAY - 1 && r.ping < DELAY + 15, `ping ${r.ping}`);
  assert.ok(r.bytes < 90e6, `data ${r.bytes}`);

  busy = true;
  const message = await page.evaluate(servers => FCPro.speedTest.run({ servers }).catch(e => e.message), { main, parallel });
  busy = false;
  assert.match(message, /busy/);
  await page.close();
});

test('the average leaves out the slow start', async () => {
  const page = await openEngine();
  const mbps = await page.evaluate(() => {
    const samples = [];
    let b = 0;
    for (let t = 0; t <= 8000; t += 100) { samples.push({ t, b }); b += Math.min(1, t / 2000) * 1.25e6; }
    return FCPro.speedTest.bandwidth(samples);
  });
  assert.ok(mbps > 97 && mbps <= 101, String(mbps));
  await page.close();
});

test('the page runs, stops, recovers from no connection, and only it may reach the test servers', async () => {
  const { page } = await site.open('/speed-test/');
  const csp = p => p.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  assert.match(await csp(page), /speed\.cloudflare\.com/);

  await page.click('#sp-go'); // helpers.js refuses unknown hosts
  await page.waitForSelector('.toast');
  assert.match(await page.locator('#toast-stack').innerText(), /Could not reach/);
  assert.equal(await page.locator('#sp-go').innerText(), 'Start');

  await page.evaluate(() => { window.fetch = (_, o) => new Promise((ok, no) => o.signal.addEventListener('abort', () => no(new DOMException('x', 'AbortError')))); });
  await page.click('#sp-go');
  assert.equal(await page.locator('#sp-go').innerText(), 'Stop');
  await page.click('#sp-go');
  await page.waitForFunction(() => document.getElementById('sp-go').textContent === 'Start');
  await page.close();

  const other = await site.open('/date-converter/');
  assert.doesNotMatch(await csp(other.page), /speed\.cloudflare\.com/);
  await other.page.close();
});
