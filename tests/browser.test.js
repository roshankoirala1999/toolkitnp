'use strict';
/** Checks in a real browser: every page opens, the calculator adds up, PDF to Word keeps its content. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');
const { ROOT, openSite, makeSamples } = require('./helpers.js');

let site, samples;
test.before(async () => {
  site = await openSite();
  samples = await makeSamples(site.browser);
});
test.after(() => site?.close());

const toolIds = fs.readdirSync(ROOT).filter(d => d !== 'node_modules' && fs.existsSync(path.join(ROOT, d, 'index.html')));

test('every page opens without errors', async () => {
  assert.ok(toolIds.length >= 29);
  for (const url of ['/', ...toolIds.map(id => `/${id}/`)]) {
    const { page, problems } = await site.open(url);
    if (url !== '/') await page.waitForSelector('#ws-start-new');
    await page.waitForTimeout(100);
    assert.deepEqual(problems, [], url);
    await page.close();
  }
});

test('EMI and SIP totals match the standard formulas', async () => {
  const { page, problems } = await site.open('/financial-calc/');
  await page.waitForSelector('#fin-emi-p');
  const number = async sel => Number((await page.textContent(sel)).replace(/[^\d.]/g, '').replace(/^\./, ''));

  const { P, A, n, r } = await page.evaluate(() => {
    const val = id => Number(document.getElementById(id).value.replace(/,/g, ''));
    return { P: val('fin-emi-p'), A: val('fin-emi-a'), n: val('fin-emi-t'), r: val('fin-emi-r') };
  });
  const m = r / 1200;
  const expected = P * m * (1 + m) ** n / ((1 + m) ** n - 1);
  assert.ok(P > 0 && n > 0 && r > 0);
  assert.ok(Math.abs(A - expected) <= 1, `EMI ${A}, expected ${expected}`);
  assert.ok(Math.abs(await number('#fin-total-val') - expected * n) <= 1);

  // 5,000 a month for 60 months at 8%, compounded monthly
  await page.click('[data-ftab="rd"]');
  const i = 8 / 1200;
  const maturity = 5000 * ((1 + i) ** 60 - 1) / i * (1 + i);
  assert.ok(Math.abs(await number('#fin-total-val') - maturity) <= 1);
  assert.deepEqual(problems, []);
  await page.close();
});

/** Converts a sample through the real page and returns what the user would download. */
async function convert(name, mode) {
  const { page, problems } = await site.open('/pdf-to-docx/');
  if (mode === 'text') await page.click('[data-dmode="text"]');
  await page.setInputFiles('input[type=file]', { name: `${name}.pdf`, mimeType: 'application/pdf', buffer: samples[name] });
  await page.waitForSelector('#ex-preview .docx-pv-sheet');
  const preview = await page.innerText('#ex-preview');
  const rowspans = await page.locator('#ex-preview [rowspan]').count();
  await page.click('#ex-run');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('button, a').filter({ hasText: /^\s*Download\s*$/ }).filter({ visible: true }).first().click()]);
  const zip = await JSZip.loadAsync(fs.readFileSync(await download.path()));
  const xml = await zip.file('word/document.xml').async('string');
  assert.deepEqual(problems, []);
  assert.doesNotMatch(xml, /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/, 'Word refuses files with control characters');
  await page.close();
  const count = re => (xml.match(re) || []).length;
  const cells = [...xml.matchAll(/<w:p[ >].*?<\/w:p>/gs)].map(p => [...p[0].matchAll(/<w:t[ >][^<]*<\/w:t>|<w:t>[^<]*/g)].map(t => t[0].replace(/<[^>]+>/g, '')).join('').trim()).filter(Boolean);
  return { preview, rowspans, text: cells, pictures: count(/<w:drawing>/g), tables: count(/<w:tbl>/g), merges: count(/<w:vMerge/g), spans: count(/<w:gridSpan/g) };
}

test('PDF to Word keeps merged table cells', async () => {
  const out = await convert('merged');
  assert.equal(out.tables, 1);
  assert.equal(out.merges, 3, 'one cell runs down three rows');
  assert.equal(out.spans, 1, 'one cell runs across two columns');
  assert.equal(out.rowspans, 1, 'the preview shows the merged cell too');
  assert.equal(out.pictures, 0);
  assert.deepEqual(out.text.slice(5, 14), ['Kathmandu', 'Asha', 'Manager', 'Bikash', 'Clerk', 'Chandra', 'Driver', 'Total people', '3']);
});

test('PDF to Word reads Nepali text and flags letters it cannot read', async () => {
  const out = await convert('nepali');
  assert.ok(out.text.includes('सामान'));
  assert.ok(out.text.includes('मूल्य'), 'joined letters stay together');
  assert.ok(out.text.some(t => t.includes('सामान्य')));
  assert.match(out.preview, /could not be read/);
});

for (const name of ['formula', 'rotated', 'offset']) {
  test(`PDF to Word keeps formulas as pictures (${name} page)`, async () => {
    const out = await convert(name);
    assert.equal(out.pictures, 2, 'one formula in the text and one in the table');
    assert.equal(out.tables, 1);
    assert.deepEqual(out.text, ['Physics notes', 'The mean is shown below.', 'This text follows the formula.', 'Name', 'Formula', 'Speed']);
  });
}

test('PDF to Word does not mistake underlines for formulas', async () => {
  const out = await convert('underlined');
  assert.equal(out.pictures, 0);
  assert.deepEqual(out.text, ['Notice', 'Please read the office rules before you sign.', 'Second notice', 'All staff', 'Thank you.']);
});

test('PDF to Word keeps a scanned page as a picture and says so', async () => {
  const out = await convert('scan');
  assert.equal(out.pictures, 1);
  assert.match(out.preview, /no readable text/);
  assert.match((await convert('scan', 'text')).preview, /may be scanned/);
});

test('PDF to Text keeps Nepali words whole', async () => {
  const { page, problems } = await site.open('/pdf-to-text/');
  await page.setInputFiles('input[type=file]', { name: 'nepali.pdf', mimeType: 'application/pdf', buffer: samples.nepali });
  const text = await page.inputValue('#ex-preview textarea');
  assert.match(text, /नेपाली/);
  assert.match(text, /सामान मूल्य/);
  assert.deepEqual(problems, []);
  await page.close();
});

test('search finds a misspelt tool on the home page and on tool pages', async () => {
  const { page, problems } = await site.open('/');
  await page.fill('#global-search', 'pdf spliteer');
  assert.deepEqual(await page.locator('#search-dropdown .search-item-name').allInnerTexts(), ['Split PDF']);
  assert.deepEqual(await page.locator('#tools-directory .tool-card').evaluateAll(els => els.map(el => el.dataset.toolId)), ['split-pdf']);
  await page.fill('#global-search', 'word to pdf');
  assert.equal(await page.locator('#tools-directory .tool-card').first().getAttribute('data-tool-id'), 'docx-to-pdf');
  await page.fill('#global-search', '');
  assert.ok(await page.locator('#tools-directory .tool-card').count() > 30);
  await page.close();

  const tool = await site.open('/merge-pdf/');
  await tool.page.fill('#global-search', 'pdf spliteer');
  assert.match(await tool.page.locator('#search-dropdown .search-item').first().evaluate(el => el.href), /\/split-pdf\/$/);
  assert.deepEqual([...problems, ...tool.problems], []);
  await tool.page.close();
});
