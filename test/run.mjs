import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { tilePng } from './tilepng.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(dir, 'out');
fs.mkdirSync(out, { recursive: true });
await build({ entryPoints: [path.join(dir, 'entry.tsx')], bundle: true, outdir: out, format: 'iife',
  loader: { '.css': 'css' }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'error' });
fs.writeFileSync(path.join(out, 'index.html'),
  '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<link rel="stylesheet" href="entry.css"><style>html,body,#root{margin:0;height:100%}</style></head>' +
  '<body><div id="root"></div><script src="entry.js"></script></body></html>');

// MapLibre GL JS v6 needs its worker and shared module served as separate files.
for (const file of ['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs']) {
  fs.copyFileSync(path.resolve('node_modules/maplibre-gl/dist', file), path.join(out, file));
}

const results = []; let failed = 0;
const check = (name, ok, detail = '') => { results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); if (!ok) failed++; };

const candidateBrowsers = [
  process.env.CHROME_PATH,
  '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
const executablePath = candidateBrowsers.find((candidate) => fs.existsSync(candidate));
const browser = await chromium.launch({
  ...(executablePath ? { executablePath } : { channel: 'chrome' }),
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 }, hasTouch: true });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

const reqs = []; // {z,y,x}
await page.route('https://mock.tiles/t/*/*/*', (route) => {
  const [z, y, x] = new URL(route.request().url()).pathname.split('/').slice(2).map(Number);
  reqs.push({ z, y, x });
  route.fulfill({ status: 200, contentType: 'image/png', body: tilePng(z, y, x) });
});
await page.route('https://mock.tiles/dem/*/*/*', (route) => {
  const [z, x, y] = new URL(route.request().url()).pathname.split('/').slice(2).map(Number);
  route.fulfill({ status: 200, contentType: 'image/png', body: tilePng(z, y, x) });
});
const srv = http.createServer((q, r) => { const f = path.join(out, q.url === '/' ? 'index.html' : q.url.split('?')[0]);
  fs.readFile(f, (e, d) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': /\.m?js$/.test(f) ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }), r.end(d))); });
await new Promise((resolve, reject) => { srv.once('error', reject); srv.listen(0, '127.0.0.1', resolve); });
const failedReqs = []; page.on('requestfailed', (q) => failedReqs.push(q.url()));
await page.goto(`http://127.0.0.1:${srv.address().port}/`);
await page.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 20000 });
const idle = () => page.evaluate(() => new Promise((r) => { const m = window.__map; const f = () => (m.isMoving() || !m.areTilesLoaded()) ? setTimeout(f, 80) : r(); setTimeout(f, 50); }));
const st = () => page.evaluate(() => { const m = window.__map, c = m.getCenter(); return { lng: c.lng, lat: c.lat, z: m.getZoom(), maxZ: m.getMaxZoom() }; });
const btn = (label) => page.click(`button[aria-label="${label}"]`);
await idle();

const H = { lng: 39.48389, lat: 13.47628, z: 16.65 };
let s = await st();
check('WebGL canvas present', await page.locator('canvas.maplibregl-canvas').count() === 1);
check('Opens at campus', Math.abs(s.lng - H.lng) < 1e-4 && Math.abs(s.lat - H.lat) < 1e-4 && Math.abs(s.z - H.z) < 0.01, `lng ${s.lng.toFixed(4)}, lat ${s.lat.toFixed(4)}, zoom ${s.z}`);
const tileAt = (z, lng, lat) => { const n = 2 ** z, r = lat * Math.PI / 180;
  return { x: Math.floor((lng + 180) / 360 * n), y: Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n) }; };
const z0 = Math.max(...reqs.map((r) => r.z)); const t0 = tileAt(z0, H.lng, H.lat);
check('Requests real XYZ tiles for the campus (URL order z/y/x)', reqs.some((r) => r.z === z0 && r.x === t0.x && r.y === t0.y), `level ${z0}, tile y=${t0.y} x=${t0.x}, ${reqs.length} tiles so far`);

let n = reqs.length; await btn('Zoom in'); await idle(); s = await st();
check('+ button zooms in by 0.5', Math.abs(s.z - (H.z + 0.5)) < 0.01, `zoom ${s.z.toFixed(2)}`);
check('Zoom requests native imagery tiles only through level 19', Math.max(...reqs.map((r) => r.z)) <= 19, `highest source tile level ${Math.max(...reqs.map((r) => r.z))}`);
await btn('Zoom out'); await btn('Zoom out'); await idle(); s = await st();
check('− button zooms out', Math.abs(s.z - (H.z - 0.5)) < 0.01, `zoom ${s.z.toFixed(2)}`);
check('Zoom out loads coarser overview tiles', reqs.some((r) => r.z < z0), `levels seen: ${[...new Set(reqs.map((r) => r.z))].sort((a, b) => a - b).join(',')}`);
await btn('Return to campus'); await idle(); s = await st();
check('Recenter restores zoom', Math.abs(s.z - H.z) < 0.01);

n = reqs.length; const z1 = s.z;
await page.mouse.move(500, 350); await page.mouse.wheel(0, -600); await page.waitForTimeout(900); await idle(); s = await st();
check('Mouse-wheel zoom', s.z > z1 + 0.1, `zoom ${z1} → ${s.z.toFixed(2)}`);
await btn('Return to campus'); await idle();

const before = await st(); n = reqs.length;
await page.mouse.move(500, 350); await page.mouse.down(); await page.mouse.move(180, 180, { steps: 20 }); await page.mouse.up();
await idle(); s = await st();
check('Click-drag pans (drag left/up moves view east/south)', s.lng > before.lng && s.lat < before.lat, `lng ${before.lng.toFixed(4)} → ${s.lng.toFixed(4)}, lat ${before.lat.toFixed(4)} → ${s.lat.toFixed(4)}`);
check('Panning requests new tiles', reqs.length > n, `${reqs.length - n} new tiles`);
await btn('Return to campus'); await idle(); s = await st();
check('Recenter returns to campus after drag', Math.abs(s.lng - H.lng) < 1e-4 && Math.abs(s.lat - H.lat) < 1e-4);

const cdp = await ctx.newCDPSession(page); const z2 = (await st()).z;
const tp = (type, a, b) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x: 500 - a, y: 350, id: 1 }, { x: 500 + a, y: 350, id: 2 }].slice(0, b) });
await tp('touchStart', 40, 2); for (let a = 40; a <= 160; a += 15) await tp('touchMove', a, 2); await tp('touchEnd', 160, 0); await idle();
check('Pinch-to-zoom (touch)', (await st()).z > z2 + 0.3, `zoom ${z2} → ${(await st()).z.toFixed(2)}`);

await page.evaluate(() => window.__map.jumpTo({ zoom: 25 })); await idle(); s = await st();
check('2D zoom reaches level 20 while imagery requests stop at native level 19', Math.abs(s.z - 20) < 0.01 && Math.max(...reqs.map((r) => r.z)) <= 19, `map zoom ${s.z}, max tile level requested ${Math.max(...reqs.map((r) => r.z))}`);
await btn('Switch to 3D view'); await idle(); s = await st();
const layers3d = await page.evaluate(() => ({ twoD: window.__map.getLayoutProperty('satellite-2d', 'visibility'), threeD: window.__map.getLayoutProperty('satellite-3d', 'visibility') }));
check('3D switch uses the same high-detail imagery layer and zoom cap', s.maxZ === 20 && layers3d.threeD === 'visible' && layers3d.twoD === 'none', JSON.stringify({ maxZ: s.maxZ, ...layers3d }));
await btn('Switch to 2D view'); await idle(); s = await st();
const layers2d = await page.evaluate(() => ({ twoD: window.__map.getLayoutProperty('satellite-2d', 'visibility'), threeD: window.__map.getLayoutProperty('satellite-3d', 'visibility') }));
check('2D switch restores overhead imagery and keeps the same zoom cap', s.maxZ === 20 && layers2d.twoD === 'visible' && layers2d.threeD === 'none', JSON.stringify({ maxZ: s.maxZ, ...layers2d }));
check('Attribution visible', /Esri/.test(await page.locator('.maplibregl-ctrl-attrib').innerText()), (await page.locator('.maplibregl-ctrl-attrib').innerText()).replace(/\s+/g, ' '));
check('No console/page errors', errors.length === 0, errors.slice(0, 2).join(' | '));

await page.setViewportSize({ width: 390, height: 844 }); await idle();
await btn('Return to campus'); await idle(); s = await st();
const mobileFit = await page.evaluate(() => {
  const map = window.__map;
  const corners = [[39.4770,13.4708],[39.4770,13.4816],[39.4910,13.4708],[39.4910,13.4816]];
  return { zoom: map.getZoom(), points: corners.map((point) => { const p = map.project(point); return { x: p.x, y: p.y }; }) };
});
const mobileCampusFits = mobileFit.points.every((point) => point.x >= 22 && point.x <= 368 && point.y >= 86 && point.y <= 592);
check('Mobile 2D home camera fits the full campus envelope below the header and above the bottom sheet', mobileCampusFits && mobileFit.zoom < 15.5, JSON.stringify(mobileFit));

const mobilePanBounds = await page.evaluate(() => {
  const bounds = window.__map.getMaxBounds();
  return bounds ? {
    west: bounds.getWest(),
    south: bounds.getSouth(),
    east: bounds.getEast(),
    north: bounds.getNorth(),
  } : null;
});
const mobileBoundsContainCampus = Boolean(
  mobilePanBounds &&
  mobilePanBounds.west < 39.4770 &&
  mobilePanBounds.south < 13.4708 &&
  mobilePanBounds.east > 39.4910 &&
  mobilePanBounds.north > 13.4816
);
check(
  'Mobile view keeps a bounded pan area that contains the whole campus',
  mobileBoundsContainCampus,
  JSON.stringify(mobilePanBounds)
);

const mobilePanAttempt = await page.evaluate(() => {
  const map = window.__map;
  const bounds = map.getMaxBounds();
  if (!bounds) return null;
  const east = bounds.getEast();
  map.jumpTo({ center: [east + 1, map.getCenter().lat] });
  return { east, centerLng: map.getCenter().lng };
});
check(
  'Mobile panning is constrained at the configured east boundary',
  Boolean(mobilePanAttempt && mobilePanAttempt.centerLng <= mobilePanAttempt.east + 1e-6),
  JSON.stringify(mobilePanAttempt)
);

await btn('Return to campus');
await idle();
await page.setViewportSize({ width: 1000, height: 700 });
await idle();

const desktopPanBounds = await page.evaluate(() => {
  const bounds = window.__map.getMaxBounds();
  return bounds ? [
    bounds.getWest(), bounds.getSouth(),
    bounds.getEast(), bounds.getNorth(),
  ] : null;
});
const desktopBoundaryRestored = Boolean(
  desktopPanBounds &&
  Math.abs(desktopPanBounds[0] - 39.4770) < 1e-6 &&
  Math.abs(desktopPanBounds[1] - 13.4708) < 1e-6 &&
  Math.abs(desktopPanBounds[2] - 39.4910) < 1e-6 &&
  Math.abs(desktopPanBounds[3] - 13.4816) < 1e-6
);
check(
  'Returning to desktop restores the exact campus pan boundary',
  desktopBoundaryRestored,
  JSON.stringify(desktopPanBounds)
);

await btn('Return to campus');
await idle();
await page.screenshot({ path: path.join(out, 'shot.png') });
await browser.close(); srv.close();
console.log(results.join('\n')); console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED'); process.exit(failed ? 1 : 0);
