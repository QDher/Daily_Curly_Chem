// Guide of the drawing page (decision 164): three screenshots of draw.html with numbered marks and arrows for the
// seven steps, written to draw_guide/ (index.html, shot1.png, shot2.png, shot3.png); draw.html links it.
// The screenshots are taken with a stand-in tester ("Your name") and a stand-in Worker: nothing is sent to the
// database. The drawings are made by this script (a ring with C=O), not taken from people; the reading of the third
// screenshot (a drawing with a mistake: the second line of C=O left out, read as C-OH) is a real reading of the page.
// Run after a change of what draw.html shows (its PAGE): node tools/draw_guide.js (needs rdkit/: npm run setup).
// test/test_draw.js checks that the guide is of the current PAGE.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const out = path.join(root, 'draw_guide');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };
const PAGE = (fs.readFileSync(path.join(root, 'draw.html'), 'utf8').match(/const PAGE = '([^']+)'/) || [])[1];
const CODE = 'guide-demo';
const SHA = crypto.createHash('sha256').update(CODE).digest('hex');
const TARGET = 'O=C1CCCCC1';
const UNIT = 34;   // pixels per scene unit, as in draw.html
const WIDTH = 880; // width of the page in the screenshots (css pixels; pictures at twice that)

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (url === '/data/config.json') return json({ worker: 'http://localhost:' + server.address().port, site: 'mechpilot' });
  if (url === '/data/testers.json') return json({ sha256: [SHA], short: [], names: [] });
  if (url === '/data/draw_structures.json') {
    const all = JSON.parse(fs.readFileSync(path.join(root, url), 'utf8')).structures;
    return json({ structures: all.filter((s) => s.smiles === TARGET) });
  }
  if (url === '/mech_entries') { req.resume(); req.on('end', () => { res.writeHead(201); res.end('{}'); }); return; }
  const file = path.join(root, decodeURIComponent(url));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

// ---- the drawing: strokes [[x, y], ...] in scene units (a bond is 1.5), a little wobble, seeded ----
let seed = 7;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
function line(a, b, wob = 0.03) {
  const n = Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.08)), ph = rnd() * 6;
  const nx = -(b[1] - a[1]), ny = b[0] - a[0], L = Math.hypot(nx, ny), pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = wob * Math.sin(Math.PI * t) * Math.sin(ph + t * 2.2);
    pts.push([a[0] + (b[0] - a[0]) * t + w * nx / L, a[1] + (b[1] - a[1]) * t + w * ny / L]);
  }
  return pts;
}
function letterO(cx, cy, rx, ry) {
  const pts = [], start = -Math.PI / 2 - 0.3, sweep = 2 * Math.PI + 0.7;
  for (let i = 0; i <= 40; i++) { const t = start - (i / 40) * sweep, r = 1 + 0.04 * Math.sin(3 * t); pts.push([cx + rx * r * Math.cos(t), cy + ry * r * Math.sin(t)]); }
  return pts;
}
// short: how much shorter the second line of C=O is (0.6: read as a single bond, C-OH); omit: no second line (a mistake)
function drawing(short = 0, omit = false) {
  seed = 7;
  const v = [];
  for (let k = 0; k < 6; k++) { const a = (-90 + 60 * k) * Math.PI / 180; v.push([1.5 * Math.cos(a), 1.5 * Math.sin(a)]); }
  const ring = [];
  for (let k = 0; k < 6; k++) ring.push(...line(v[k], v[(k + 1) % 6]).slice(k ? 1 : 0));
  const second = omit ? [] : [line([0.13, -1.62 - short], [0.13, -2.78])];
  return [ring, line(omit ? [0.01, -1.5] : [-0.11, -1.5], omit ? [0.01, -2.78] : [-0.11, -2.78]), ...second, letterO(0.02, -3.22, 0.3, 0.36)];
}
const extent = (strokes) => {
  const xs = [].concat(...strokes.map((s) => s.map((p) => p[0]))), ys = [].concat(...strokes.map((s) => s.map((p) => p[1])));
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
};
const AT = [360, 90];   // where the drawing starts in the drawing area (css pixels from its corner)
async function drawIn(page, strokes) {
  const box = await page.locator('#pad').boundingBox(), e = extent(strokes);
  for (const st of strokes) {
    const at = (p) => [box.x + AT[0] + (p[0] - e.x0) * UNIT, box.y + AT[1] + (p[1] - e.y0) * UNIT];
    await page.mouse.move(...at(st[0]));
    await page.mouse.down();
    for (const p of st.slice(1)) await page.mouse.move(...at(p));
    await page.mouse.up();
  }
}
// a point of the drawing (scene units) in the coordinates of a screenshot
const onPad = (pad, strokes, p) => { const e = extent(strokes); return [pad.x + AT[0] + (p[0] - e.x0) * UNIT, pad.y + AT[1] + (p[1] - e.y0) * UNIT]; };

// boxes of elements, relative to a clip; a box carries r (right), b (bottom), cx, cy
async function boxesOf(page, ids, clip) {
  const o = {};
  for (const id of ids) {
    const b = await page.locator(id).boundingBox();
    if (!b) throw new Error(id + ' is not shown');
    const y = b.y - clip.y;
    o[id] = { x: b.x, y, w: b.width, h: b.height, r: b.x + b.width, b: y + b.height, cx: b.x + b.width / 2, cy: y + b.height / 2 };
  }
  return o;
}
// the stand-in tester is shown as "Your name", and its label is left out of the note on recording
const named = (page) => page.evaluate(() => {
  document.getElementById('who-name').textContent = 'Your name';
  const note = document.getElementById('rec-note');
  note.textContent = note.textContent.replace(/ \([0-9a-f]{8}\)/, '');
  const s = document.getElementById('rec-state');
  s.textContent = s.textContent.replace(/Recorded for .*\./, 'Recorded for Your name.');
});

async function shots(page, base) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(base + '#t=' + CODE);
  await page.waitForFunction(() => window.__draw && document.querySelector('#target svg'));
  await named(page);
  const S = {};

  // 1: signed in, rules opened, not accepted yet
  await page.click('#rules-box summary');
  await page.waitForTimeout(200);
  const rp = await page.locator('#rules-panel').boundingBox();
  const c1 = { x: 0, y: 0, width: WIDTH, height: Math.ceil(rp.y + rp.height + 14) };
  await page.screenshot({ path: path.join(out, 'shot1.png'), clip: c1 });
  const b1 = await boxesOf(page, ['#switch', '#rules-ok'], c1);
  const sum = await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('#rules-box summary')); const b = r.getBoundingClientRect(); return { r: b.right, cy: b.top + b.height / 2 + window.scrollY }; });
  S.shot1 = { clip: c1, marks: [
    { n: 1, at: [b1['#switch'].r + 157, b1['#switch'].cy], to: [[b1['#switch'].r + 9, b1['#switch'].cy]] },
    { n: 1, at: [sum.r + 195, sum.cy], to: [[sum.r + 10, sum.cy]] },
    { n: 1, at: [b1['#rules-ok'].r + 145, b1['#rules-ok'].cy], to: [[b1['#rules-ok'].r + 11, b1['#rules-ok'].cy]] },
  ] };

  // 2: rules accepted, structure drawn and read as asked
  await page.click('#rules-ok');
  await page.waitForTimeout(300);
  const good = drawing();
  await drawIn(page, good);
  await page.click('#go');
  await page.waitForFunction(() => /Read as the structure asked/.test(document.getElementById('verdict').textContent));
  await page.waitForFunction(() => /Recorded for/.test(document.getElementById('rec-state').textContent) && window.__draw.state().pending === 0);
  await named(page);
  const dp = await page.locator('#draw').boundingBox(), rs = await page.locator('#rec-state').boundingBox();
  const c2 = { x: 0, y: Math.floor(dp.y - 8), width: WIDTH, height: Math.ceil(rs.y + rs.height + 5 - dp.y + 8) };
  await page.screenshot({ path: path.join(out, 'shot2.png'), clip: c2 });
  const b2 = await boxesOf(page, ['#next', '#target', '#read', '#verdict', '#pad', '#go', '#again', '#mistake', '#rec-state'], c2);
  const e2 = extent(good), left = onPad(b2['#pad'], good, [e2.x0, (e2.y0 + e2.y1) / 2]);
  const above = (id, n) => ({ n, at: [b2[id].cx, b2[id].y - 53], to: [[b2[id].cx, b2[id].y - 5]] });
  S.shot2 = { clip: c2, marks: [
    { n: 7, at: [b2['#next'].r + 106, b2['#next'].cy], to: [[b2['#next'].r + 9, b2['#next'].cy]] },
    { n: 4, at: [b2['#target'].r - 33, b2['#target'].y - 26], to: [[b2['#target'].r - 67, b2['#target'].y + 18], [b2['#read'].x + 27, b2['#read'].y + 20]] },
    { n: 4, at: [b2['#verdict'].x - 197, b2['#verdict'].cy], to: [[b2['#verdict'].x - 8, b2['#verdict'].cy]] },
    { n: 2, at: [left[0] - 175, left[1]], to: [[left[0] - 17, left[1]]] },
    above('#go', 3), above('#again', 6), above('#mistake', 5),
    { n: 6, at: [b2['#rec-state'].r + 86, b2['#rec-state'].cy - 6], to: [[b2['#rec-state'].r + 8, b2['#rec-state'].cy]] },
  ] };

  // 3: drawn again with a mistake (the second line of C=O left out): read as C-OH; "I've made a mistake" pressed
  await page.click('#again');
  const short = drawing(0, true);
  await drawIn(page, short);
  await page.click('#go');
  await page.waitForFunction(() => /another structure/.test(document.getElementById('verdict').textContent));
  await page.click('#mistake');
  await page.waitForFunction(() => /Marked as my mistake/.test(document.getElementById('mistake').textContent) && window.__draw.state().pending === 0);
  await page.evaluate(() => { document.getElementById('rec-state').textContent = ''; });
  const pr = await page.locator('.pair').boundingBox(), wr = await page.locator('#mistake').boundingBox();
  const c3 = { x: 0, y: Math.floor(pr.y - 6), width: WIDTH, height: Math.ceil(wr.y + wr.height + 5 - pr.y + 6) };
  await page.screenshot({ path: path.join(out, 'shot3.png'), clip: c3 });
  const b3 = await boxesOf(page, ['#verdict', '#pad', '#mistake'], c3);
  const co = onPad(b3['#pad'], short, [0.02, -2.9]);
  S.shot3 = { clip: c3, ring: [co[0], co[1], 34, 44], marks: [
    { n: 4, at: [b3['#verdict'].x - 197, b3['#verdict'].cy], to: [[b3['#verdict'].x - 8, b3['#verdict'].cy]] },
    { n: 5, at: [b3['#mistake'].cx, b3['#mistake'].y - 53], to: [[b3['#mistake'].cx, b3['#mistake'].y - 5]] },   // above: the pressed button is wide
  ] };
  if (errors.length) throw new Error('page errors: ' + errors.join('; '));
  return S;
}

// ---- the guide ----
const R = 22;
const ALT = {
  shot1: 'Top of the drawing page: the bar "Drawing as Your name" with the button "Not you? Switch tester", and the writing rules opened with the button "I have read the rules and will follow them".',
  shot2: 'Drawing panel after a reading: the structure to draw and the structure read side by side, the green band "Read as the structure asked.", the drawing area with a hand-drawn ring and C=O, the buttons Read drawing, Undo stroke, Clear, Draw again and I\'ve made a mistake, and "Recorded for Your name."',
  shot3: 'A drawing with a mistake: the structure asked has C=O, the drawing has a single line between the ring and O, the structure read has C-OH, the red band "Read as another structure than the one asked.", and the pressed button "Marked as my mistake (click to undo)".',
};
const f = (x) => Math.round(x * 10) / 10;
function figure(id, s) {
  const lines = [], badges = [];
  for (const m of s.marks) {
    for (const [x, y] of m.to) {
      const [ax, ay] = m.at, L = Math.hypot(x - ax, y - ay), sx = ax + (x - ax) * (R + 3) / L, sy = ay + (y - ay) * (R + 3) / L;
      const xy = `x1="${f(sx)}" y1="${f(sy)}" x2="${f(x)}" y2="${f(y)}"`;
      lines.push(`<line ${xy} class="halo"/><line ${xy} class="arr" marker-end="url(#h)"/>`);
    }
    badges.push(`<g class="b"><circle cx="${f(m.at[0])}" cy="${f(m.at[1])}" r="${R}"/><text x="${f(m.at[0])}" y="${f(m.at[1])}">${m.n}</text></g>`);
  }
  const ring = s.ring ? `<ellipse cx="${f(s.ring[0])}" cy="${f(s.ring[1])}" rx="${s.ring[2]}" ry="${s.ring[3]}" class="ring"/>` : '';
  return `<div class="shot"><img src="${id}.png" width="${s.clip.width}" height="${s.clip.height}" alt="${ALT[id]}"><svg viewBox="0 0 ${s.clip.width} ${s.clip.height}" aria-hidden="true">${ring}${lines.join('')}${badges.join('')}</svg></div>`;
}
const step = (n, title, text) => `<li><span class="n">${n}</span><div><h3>${title}</h3><p>${text}</p></div></li>`;
const ui = (t) => `<b class="ui">${t}</b>`;
function html(S) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Drawing page guide</title>
<meta name="claude:search" content="A short illustrated guide for people who draw chemical structures by hand on a drawing page. Screenshots of the page carry numbered orange badges and arrows for seven steps: sign in and read the rules, draw, read the drawing, compare, mark a misreading, draw again, and go to the next structure. A how-to or quick-start sheet.">
<!-- built by tools/draw_guide.js from draw.html ${PAGE}; do not edit by hand -->
<style>
:root{color-scheme:light dark;--bg:light-dark(#ffffff,#12181a);--ink:light-dark(#1d2126,#e8e6e1);--muted:light-dark(#4f5862,#a7b0b8);--teal:#0b6e6e;--goal:light-dark(#0b6e6e,#4fc3c3);--line:light-dark(#d9d5cc,#33403f);--mark:#e8590c;--panel:light-dark(#f4f7f6,#1a2224)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-x:clip}
header{background:var(--teal);color:#fff;padding:clamp(24px,4vw,44px) max(5vw,16px)}
header h1{font-size:clamp(30px,4.4vw,46px);line-height:1.05;margin:0 0 10px;font-weight:750}
header p{margin:0;max-width:62ch;font-size:17px;color:#e3f1f0}
section{padding:clamp(22px,3.5vw,44px) max(5vw,16px);border-bottom:1px solid var(--line)}
section:nth-of-type(even){background:var(--panel)}
.grid{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:clamp(16px,3vw,36px);align-items:start;max-width:1240px;margin:0 auto}
@media(max-width:820px){.grid{grid-template-columns:minmax(0,1fr)}}
h2{font-size:22px;line-height:1.2;margin:0 0 14px}
.shot{position:relative;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:#fbfaf7}
.shot img{display:block;width:100%;height:auto}
.shot svg{position:absolute;inset:0;width:100%;height:100%}
.halo{stroke:#fff;stroke-width:9;stroke-linecap:round}
.arr{stroke:var(--mark);stroke-width:4.5;stroke-linecap:round}
.b circle{fill:var(--mark);stroke:#fff;stroke-width:3.5}
.b text{fill:#fff;font:800 25px system-ui,sans-serif;text-anchor:middle;dominant-baseline:central}
.ring{fill:none;stroke:var(--mark);stroke-width:4;stroke-dasharray:9 6}
ol{list-style:none;margin:0;padding:0;display:grid;gap:16px}
li{display:grid;grid-template-columns:40px minmax(0,1fr);gap:12px;align-items:start}
.n{width:36px;height:36px;border-radius:50%;background:var(--mark);color:#fff;font-weight:800;font-size:19px;display:grid;place-items:center}
h3{font-size:17px;margin:4px 0 2px}
li p{margin:0}
b.ui{font-weight:650}
.goal{margin-top:6px;font-size:19px;font-weight:700;color:var(--goal)}
.note{color:var(--muted);font-size:14px;max-width:1240px;margin:14px auto 0}
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><marker id="h" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.6" markerHeight="3.6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#e8590c" stroke="#fff" stroke-width="1"/></marker></defs></svg>
<header>
<h1>How to draw on the drawing page</h1>
<p>Seven steps, shown on the page itself. Draw, read, compare, then go on to the next structure, up to 100 structures.</p>
</header>

<section>
<div class="grid">
${figure('shot1', S.shot1)}
<div>
<h2>Before the first drawing</h2>
<ol>${step(1, 'Sign in as yourself and read the rules', `The bar at the top must show <b>your</b> name. If it shows someone else, press ${ui('Not you? Switch tester')} and enter your own code. Then open the writing rules, read them, and press ${ui('I have read the rules and will follow them')}.`)}</ol>
</div>
</div>
</section>

<section>
<div class="grid">
${figure('shot2', S.shot2)}
<div>
<h2>For each structure</h2>
<ol>
${step(2, 'Draw the structure', 'Draw the structure shown under “To draw” in the drawing area. Draw it well, but without spending a long time on it and without redrawing it each time you are not fully satisfied.')}
${step(3, 'Read the drawing', `Press ${ui('Read drawing')}.`)}
${step(4, 'Compare', 'Compare “To draw” with “Read from your drawing”. The band below says whether they match: green when it is read as the structure asked, red when it is read as another structure.')}
${step(5, 'Mark your own mistake (rare)', `If your drawing is not the structure asked (a bond or a letter left out, a slip of the pen) or breaks a writing rule, press ${ui("I've made a mistake")}. When a correct drawing is read as another structure, press nothing: the page records it as its own error.`)}
${step(6, 'Draw again (optional)', `Your answer is saved when you press ${ui('Read drawing')} (“Recorded for …” under the buttons), so it is kept when you press ${ui('Draw again')} or ${ui('Another structure')}. ${ui('Draw again')} gives a blank area to draw the same structure once more, as another example.`)}
${step(7, 'Next structure', `Press ${ui('Another structure')} for the next one. Your answer to the structure before is already saved.`)}
</ol>
<p class="goal">Aim: 100 structures drawn.</p>
</div>
</div>
</section>

<section>
<div class="grid">
${figure('shot3', S.shot3)}
<div>
<h2>Example of step 5</h2>
<p>The second line of C=O was left out (circled), so the drawing is C–OH, not the structure asked, and the page read it as drawn. The drawing is wrong, so ${ui("I've made a mistake")} was pressed. The button then reads “Marked as my mistake (click to undo)”; press it again to undo. Press ${ui('Draw again')} to draw the structure once more if you wish.</p>
<p>When your drawing is right but the page reads another structure (for example a short second line of C=O read as a single bond), do not press it: that drawing is kept as an error of the page.</p>
</div>
</div>
<p class="note">Screenshots of drawing page ${PAGE}. “Your name” stands for the name or code your page shows.</p>
</section>
</body>
</html>
`;
}

(async () => {
  if (!fs.existsSync(path.join(root, 'rdkit', 'RDKit_minimal.js'))) throw new Error('rdkit/ is missing: npm run setup');
  fs.mkdirSync(out, { recursive: true });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 1500 }, deviceScaleFactor: 2, colorScheme: 'light' });
    const S = await shots(await ctx.newPage(), 'http://localhost:' + server.address().port + '/draw.html');
    fs.writeFileSync(path.join(out, 'index.html'), html(S));
    console.log('draw_guide/ written: index.html, shot1.png, shot2.png, shot3.png (drawing page ' + PAGE + ')');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
