'use strict';
/**
 * Shared test helpers: a static server for the site, a browser whose CDN
 * requests are answered from node_modules (same versions, no internet needed),
 * and sample PDFs printed by the browser itself.
 */
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright');
const { PDFDocument, degrees } = require('pdf-lib');

const ROOT = path.resolve(__dirname, '..');
const MODULES = path.join(ROOT, 'node_modules');

const CDN_FILES = {
  'pdf-lib.min.js': '@cantoo/pdf-lib/dist/pdf-lib.min.js',
  'pdf.min.js': 'pdfjs-dist/build/pdf.min.js',
  'pdf.worker.min.js': 'pdfjs-dist/build/pdf.worker.min.js',
  'jszip.min.js': 'jszip/dist/jszip.min.js',
  'Sortable.min.js': 'sortablejs/Sortable.min.js',
  'mammoth.browser.min.js': 'mammoth/mammoth.browser.min.js',
  'xlsx.full.min.js': 'xlsx/dist/xlsx.full.min.js',
  'marked.min.js': 'marked/marked.min.js',
  'index.umd.js': 'docx/build/index.umd.js',
  'chart.umd.js': 'chart.js/dist/chart.umd.js',
  'chart.umd.min.js': 'chart.js/dist/chart.umd.js',
  'jspdf.umd.min.js': 'jspdf/dist/jspdf.umd.min.js',
  'jspdf.plugin.autotable.min.js': 'jspdf-autotable/dist/jspdf.plugin.autotable.min.js',
  'purify.min.js': 'dompurify/dist/purify.min.js',
  'turndown.js': 'turndown/dist/turndown.js'
};

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.pdf': 'application/pdf',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.xml': 'application/xml', '.txt': 'text/plain'
};

function startServer() {
  const server = http.createServer((req, res) => {
    let file = path.join(ROOT, path.normalize(decodeURIComponent(req.url.split('?')[0])));
    try {
      if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      const body = fs.readFileSync(file);
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch (_) {
      res.writeHead(404);
      res.end();
    }
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` }));
  });
}

async function openSite({ offline = false } = {}) {
  const { server, base } = await startServer();
  const browser = await chromium.launch();
  const context = await browser.newContext({ serviceWorkers: offline ? 'allow' : 'block', acceptDownloads: true });
  await context.route(url => !url.href.startsWith(base) && /^https?:/.test(url.href), route => {
    const url = new URL(route.request().url());
    // jsDelivr paths name the npm package, so newer libraries need no entry in the table
    const npm = url.hostname === 'cdn.jsdelivr.net' && url.pathname.match(/^\/npm\/((?:@[^/]+\/)?[^@/]+)(?:@[^/]+)?\/(.+)$/);
    const direct = npm && fs.existsSync(path.join(MODULES, npm[1], npm[2])) && `${npm[1]}/${npm[2]}`;
    const local = direct || CDN_FILES[path.posix.basename(url.pathname)];
    if (!local) return route.abort();
    return route.fulfill({
      path: path.join(MODULES, local),
      contentType: local.endsWith('.wasm') ? 'application/wasm' : /\.m?js$/.test(local) ? 'text/javascript' : 'application/octet-stream',
      headers: { 'access-control-allow-origin': '*' }
    });
  });

  /** Opens a page and records script errors, missing local files and missing libraries. */
  async function open(urlPath) {
    const page = await context.newPage();
    const problems = [];
    page.on('pageerror', e => problems.push(`script error: ${e.message}`));
    page.on('response', r => { if (r.status() === 404) problems.push(`missing file: ${r.url()}`); });
    page.on('requestfailed', r => { if (r.resourceType() === 'script') problems.push(`library not loaded: ${r.url()}`); });
    await page.goto(base + urlPath, { waitUntil: 'load' });
    return { page, problems };
  }

  return {
    browser, server, base, open, context, stopServer: () => { server.close(); server.closeAllConnections(); },
    close: async () => { await browser.close(); server.close(); }
  };
}

const nepaliFont = () => {
  const file = w => path.join(MODULES, `@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-${w}-normal.woff2`);
  const face = w => `@font-face{font-family:NotoDeva;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(file(w)).toString('base64')})}`;
  return face(400) + face(700);
};

const PAGE_CSS = `body{font:12px Arial,'Liberation Sans',NotoDeva,sans-serif;margin:0}
  table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:6px;text-align:left}`;

const SAMPLES = {
  underlined: `<h1>Notice</h1><p>Please read the <u>office rules</u> before you sign.</p>
    <p><u>Second notice</u></p><p>All staff</p><hr style="width:120px;margin:4px 0"><p>Thank you.</p>`,
  merged: `<h1>Staff list</h1><p>People grouped by office.</p>
    <table><tr><th>Office</th><th>Name</th><th>Role</th></tr>
    <tr><td rowspan="3">Kathmandu</td><td>Asha</td><td>Manager</td></tr>
    <tr><td>Bikash</td><td>Clerk</td></tr>
    <tr><td>Chandra</td><td>Driver</td></tr>
    <tr><td colspan="2">Total people</td><td>3</td></tr></table><p>End of list.</p>`,
  nepali: `<h1>नेपाली प्रतिवेदन</h1><p>यो एउटा सामान्य अनुच्छेद हो।</p>
    <table><tr><th>सामान</th><th>मूल्य</th></tr><tr><td>चामल</td><td>१२०</td></tr></table>`,
  formula: `<h1>Physics notes</h1><p>The mean is shown below.</p>
    <p><math display="block"><mi>x</mi><mo>=</mo><mfrac><mrow><mo>−</mo><mi>b</mi><mo>±</mo><msqrt><mrow><msup><mi>b</mi><mn>2</mn></msup><mo>−</mo><mn>4</mn><mi>a</mi><mi>c</mi></mrow></msqrt></mrow><mrow><mn>2</mn><mi>a</mi></mrow></mfrac></math></p>
    <p>This text follows the formula.</p>
    <table><tr><th>Name</th><th>Formula</th></tr>
    <tr><td>Speed</td><td><math><mi>v</mi><mo>=</mo><mfrac><mi>distance</mi><mi>time</mi></mfrac></math></td></tr></table>`
};

/** Returns sample PDFs as { name: Buffer }. */
async function makeSamples(browser) {
  const page = await browser.newPage();
  const out = {};
  const toPdf = async html => {
    await page.setContent(`<style>${nepaliFont()}${PAGE_CSS}</style>${html}`);
    await page.evaluate(() => document.fonts.ready);
    return page.pdf({ format: 'A4', margin: { top: '50px', left: '50px', right: '50px', bottom: '50px' } });
  };
  for (const [name, html] of Object.entries(SAMPLES)) out[name] = await toPdf(html);

  // A scan: the page is one picture with no text layer.
  await page.setViewportSize({ width: 600, height: 800 });
  await page.setContent('<h1>Scanned letter</h1><p>This is only a picture.</p>');
  const shot = await page.screenshot();
  const scan = await PDFDocument.create();
  scan.addPage([600, 800]).drawImage(await scan.embedPng(shot), { x: 0, y: 0, width: 600, height: 800 });
  out.scan = Buffer.from(await scan.save());

  // The formula sample drawn sideways and turned back by the page's rotation flag, the way
  // landscape pages are often stored; and the table sample with a page box not starting at 0,0.
  const source = await PDFDocument.load(out.formula);
  const rotated = await PDFDocument.create();
  const [drawing] = await rotated.embedPdf(source);
  const side = rotated.addPage([drawing.height, drawing.width]);
  side.drawPage(drawing, { x: drawing.height, y: 0, rotate: degrees(90) });
  side.setRotation(degrees(90));
  out.rotated = Buffer.from(await rotated.save());
  const offset = await PDFDocument.load(out.formula);
  offset.getPage(0).setMediaBox(-40, -60, 675, 960);
  out.offset = Buffer.from(await offset.save());

  await page.close();
  return out;
}

module.exports = { ROOT, openSite, makeSamples };
