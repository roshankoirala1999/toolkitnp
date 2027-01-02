'use strict';
/** Checks that need no browser: date tables, generated pages, README and manual. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const { PDFDocument } = require('pdf-lib');

const ROOT = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

const context = { window: {} };
vm.createContext(context);
for (const file of ['js/utils.js', 'js/catalog.js', 'js/search.js', 'js/tools-utilities.js']) vm.runInContext(read(file), context, { filename: file });
const { dates, catalog, search } = context.window.FCPro;
const { adToBs, bsToAd, BS_MONTH_DAYS } = dates;
const ymd = d => [d.year, d.month, d.day].join('-');

test('BS table covers 1980 to 2090 with full years', () => {
  for (let year = 1980; year <= 2090; year++) {
    const months = BS_MONTH_DAYS[year];
    assert.equal(months?.length, 12, `${year} should have 12 months`);
    for (const days of months) assert.ok(days >= 29 && days <= 32, `${year} has a ${days}-day month`);
    const total = months.reduce((a, b) => a + b, 0);
    assert.ok(total === 365 || total === 366, `${year} has ${total} days`);
  }
});

test('known Nepali new year dates convert both ways', () => {
  const newYears = { 2000: '1943-4-14', 2070: '2013-4-14', 2077: '2020-4-13', 2080: '2023-4-14', 2081: '2024-4-13', 2082: '2025-4-14' };
  for (const [bsYear, ad] of Object.entries(newYears)) {
    assert.equal(ymd(bsToAd(Number(bsYear), 1, 1)), ad);
    assert.equal(ymd(adToBs(...ad.split('-').map(Number))), `${bsYear}-1-1`);
  }
});

test('every supported day survives AD to BS and back', () => {
  let previous = null;
  for (let t = Date.UTC(1923, 3, 13); ; t += 86400000) {
    const d = new Date(t);
    let bs;
    try { bs = adToBs(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); } catch (_) { break; }
    assert.equal(bsToAd(bs.year, bs.month, bs.day).adUtc, t);
    previous = bs;
  }
  assert.equal(ymd(previous), `2090-12-${BS_MONTH_DAYS[2090][11]}`);
});

test('impossible dates are rejected', () => {
  assert.throws(() => adToBs(2023, 2, 29));
  assert.throws(() => adToBs(1923, 4, 12));
  assert.throws(() => bsToAd(2091, 1, 1));
  assert.throws(() => bsToAd(2080, 13, 1));
  assert.throws(() => bsToAd(2080, 1, 32));
});

test('tool pages match the catalog', () => {
  // Generate into a copy and compare, so the check never changes the working folder
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'toolkit-pages-'));
  try {
    for (const dir of ['js', 'scripts']) fs.cpSync(path.join(ROOT, dir), path.join(copy, dir), { recursive: true });
    execFileSync(process.execPath, [path.join(copy, 'scripts/generate-pages.js')]);
    for (const file of ['index.html', 'sw.js', ...catalog.TOOLS.map(t => `${t.id}/index.html`)]) {
      assert.equal(read(file), fs.readFileSync(path.join(copy, file), 'utf8'), `${file} is out of date: run "npm run pages"`);
    }
  } finally {
    fs.rmSync(copy, { recursive: true, force: true });
  }
});

test('README and manual name the current number of tools', async () => {
  const count = catalog.TOOLS.length;
  for (const [, n] of read('README.md').matchAll(/\b(\d+)\s+(?:dedicated\s+)?tools?\b/gi)) assert.equal(Number(n), count);

  const manual = await PDFDocument.load(fs.readFileSync(path.join(ROOT, 'assets/Toolkit-Pro-Guide.pdf')), { updateMetadata: false });
  assert.match(manual.getSubject(), new RegExp(`all ${count} `), 'run "npm run manual"');
  assert.equal(manual.getAuthor(), 'RK');
  const text = require('../scripts/manual-content.js').tools;
  assert.deepEqual(Object.keys(text).sort(), Array.from(catalog.TOOLS, t => t.id).sort());
});

/* ---- Newer tools ---------------------------------------------------------- */
const apps = { window: {}, document: { currentScript: null }, location: { href: 'http://localhost/' }, URL, Intl, console };
apps.window.location = apps.location;
vm.createContext(apps);
for (const file of ['js/utils.js', 'js/data/nepali-words.js', 'js/nepali-text.js', 'js/data/nepal-tax.js', 'js/tools-nepal-calc.js']) vm.runInContext(read(file), apps, { filename: file });
const { nepaliText, nepalCalc } = apps.window.FCPro;

test('Preeti converts to the right Nepali, including joined letters', () => {
  const pairs = { 'g]kfn': 'नेपाल', 'sf7df8f}+': 'काठमाडौं', ':jf:Yo': 'स्वास्थ्य', 'ljBfno': 'विद्यालय', 'k|wfgdGqL': 'प्रधानमन्त्री', 'sfof{no': 'कार्यालय', 'lzIff': 'शिक्षा', '@)*#': '२०८३' };
  for (const [preeti, unicode] of Object.entries(pairs)) assert.equal(nepaliText.preetiToUnicode(preeti, { keepEnglish: false }).normalize('NFC'), unicode.normalize('NFC'), preeti);
});

test('30,000 Nepali words survive Unicode to Preeti and back', () => {
  const source = read('js/data/nepali-words.js');
  const words = [...new Set(source.match(/[\u0900-\u097F]+/g))].filter(w => w.length > 1);
  assert.ok(words.length > 20000);
  const back = nepaliText.preetiToUnicode(nepaliText.unicodeToPreeti(words.join('\n')), { keepEnglish: false }).split('\n');
  const wrong = words.filter((w, i) => w.normalize('NFC') !== back[i].normalize('NFC'));
  assert.deepEqual(wrong.slice(0, 10), []);
});

test('Romanized typing gives everyday words', () => {
  const pairs = { mero: 'मेरो', naam: 'नाम', nepal: 'नेपाल', kathmandu: 'काठमाडौं', dhanyabaad: 'धन्यवाद', ghar: 'घर' };
  for (const [roman, nepali] of Object.entries(pairs)) assert.ok(nepaliText.suggest(roman, 5).includes(nepali), `${roman}: ${nepaliText.suggest(roman, 5)}`);
});

test('salary tax for 2083/84 matches sums done by hand', () => {
  const rupees = n => n * 100, tax = (n, o) => nepalCalc.slabTax(rupees(n), o).tax / 100;
  assert.equal(tax(0), 0);
  assert.equal(tax(1000000), 10000);                       // 1%
  assert.equal(tax(1500000), 10000 + 50000);               // + 10% of 5 lakh
  assert.equal(tax(2500000), 60000 + 200000);              // + 20% of 10 lakh
  assert.equal(tax(4000000), 260000 + 405000);             // + 27% of 15 lakh
  assert.equal(tax(5000000), 665000 + 290000);             // + 29% above 40 lakh
  assert.equal(tax(1500000, { firstSlabFree: true }), 50000);

  const none = { basic: 0, allowances: 0, bonus: 0, cit: 0, fund: 'none' };
  const pf = nepalCalc.salaryTax({ ...none, basic: rupees(100000), fund: 'pf' });
  assert.equal(pf.retirement, rupees(240000));             // 10% + 10% of 12 lakh
  assert.equal(pf.taxable, rupees(1080000));               // 13.2 lakh less 2.4 lakh
  assert.equal(pf.tax, rupees(18000));
  const capped = nepalCalc.salaryTax({ ...none, basic: rupees(500000), fund: 'ssf' });
  assert.equal(capped.retirement, rupees(500000));

  for (const target of [35000, 80000, 250000]) {
    const inputs = nepalCalc.grossFor(rupees(target), { ...none, fund: 'ssf' }, 60);
    assert.ok(Math.abs(nepalCalc.salaryTax(inputs).monthly - rupees(target)) <= 1);
  }
});

test('VAT and land', () => {
  assert.equal(nepalCalc.vat(100000, 13, 'add').total, 113000);
  assert.equal(nepalCalc.vat(113000, 13, 'remove').net, 100000);
  const area = nepalCalc.toArea('hill', [1, 0, 0, 0]);
  assert.equal(area / 64, 5476);
  assert.equal(nepalCalc.toArea('terai', [1, 0, 0]) / 64, 72900);
  for (const parts of [[1, 2, 3, 1], [13, 15, 3, 3], [0, 0, 1, 2]]) {
    const start = nepalCalc.toArea('hill', parts);
    const back = nepalCalc.toArea('terai', nepalCalc.fromArea('terai', start, 6));
    assert.deepEqual([...nepalCalc.fromArea('hill', back, 2)], parts);
  }
});

test('offline list names files that exist', () => {
  const sw = read('sw.js'), own = JSON.parse(sw.match(/const OWN = (\[[\s\S]*?\]);/)[1]);
  assert.ok(own.length > 40);
  for (const file of own) assert.ok(fs.existsSync(path.join(ROOT, file)), file);
});

test('search understands typos, word order, word forms and synonyms', () => {
  const first = {
    'pdf spliteer': 'split-pdf', 'spliteer pdf': 'split-pdf', pdfspliteer: 'split-pdf', splittr: 'split-pdf', spilt: 'split-pdf',
    'pfd merger': 'merge-pdf', 'jion pdf': 'merge-pdf', 'combine files': 'merge-pdf', 'make pdf smaller': 'compress-pdf',
    'how do i split a pdf file': 'split-pdf', 'bakground remvoer': 'background-remover', 'remove bg': 'background-remover',
    'water mark': 'watermark-pdf', signiture: 'sign-pdf', 'unlok pdf': 'protect-pdf', calender: 'date-converter',
    'emi calclator': 'financial-calc', 'salery tax': 'nepal-calculator', 'मिति': 'date-converter', jagga: 'nepal-calculator',
    'exel to pdf': 'excel-to-pdf', 'text from image': 'ocr-text', 'csv to json': 'data-converter', 'png to jpg': 'image-converter'
  };
  for (const [query, id] of Object.entries(first)) assert.equal(search.findTools(query)[0]?.id, id, query);
});

test('search follows the direction of a conversion', () => {
  const first = { 'pdf to word': 'pdf-to-docx', pdf2word: 'pdf-to-docx', 'word to pdf': 'docx-to-pdf', 'pdf from word': 'docx-to-pdf', jpgtopdf: 'images-to-pdf', 'pdf to jpg': 'pdf-to-images' };
  for (const [query, id] of Object.entries(first)) assert.equal(search.findTools(query)[0]?.id, id, query);
});

test('search finds every tool by its title and nothing for unrelated words', () => {
  for (const tool of catalog.TOOLS) assert.equal(search.findTools(tool.title)[0]?.id, tool.id, tool.title);
  for (const query of ['weather', 'football', 'music', 'asdfgh', 'translate', '', '  ', '<>', '('.repeat(5000)]) assert.equal(search.findTools(query).length, 0, query);
});

test('a tool added to the catalog is searchable without further work', () => {
  const find = search.createSearch([...catalog.TOOLS,
    { id: 'send', title: 'File Transfer', desc: 'Send files directly', keywords: 'p2p', formats: ['ANY'] },
    { id: 'speed', title: 'Speed Test', desc: 'Check your internet', keywords: 'download upload', formats: [] }]);
  for (const query of ['file transfer', 'share files', 'trasnfer file', 'send file']) assert.equal(find(query)[0]?.id, 'send', query);
  for (const query of ['speed test', 'internet speed', 'intrnet speeed', 'speedtest', 'bandwidth']) assert.equal(find(query)[0]?.id, 'speed', query);
});
