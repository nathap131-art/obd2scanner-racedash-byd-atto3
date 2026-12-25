// Browser tests for docs/: the page talks to test/elm.py through fake Web Bluetooth and Web Serial objects.
// Usage: node test/web.js   (needs playwright with chromium). Screenshots go to work/web/.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'work/web');
fs.mkdirSync(out, { recursive: true });

const types = { html: 'text/html', js: 'text/javascript', png: 'image/png', webmanifest: 'application/json' };
const site = http.createServer((q, r) => {
  const f = path.join(root, 'docs', q.url.split('?')[0].replace(/\/$/, '/index.html'));
  if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': types[f.split('.').pop()] || 'text/plain' });
  fs.createReadStream(f).pipe(r);
});

// Runs in the page before its scripts.
function fakes(kind) {
  const td = new TextDecoder(); const te = new TextEncoder();
  if (kind === 'ble') {
    let on = null; let device;
    const c = (uuid, properties) => Object.assign(new EventTarget(), { uuid, properties,
      startNotifications() { on = this; return Promise.resolve(); },
      writeValueWithResponse(d) { if (d.length > 20) throw new Error('chunk too long'); window.elmWrite(td.decode(d)); return Promise.resolve(); } });
    window.fromElm = (t) => { for (let i = 0; i < t.length; i += 20) { on.value = new DataView(te.encode(t.slice(i, i + 20)).buffer); on.dispatchEvent(new Event('characteristicvaluechanged')); } };
    const u = (s) => `0000${s}-0000-1000-8000-00805f9b34fb`;
    const chars = [c(u('fff1'), { notify: true }), c(u('fff2'), { write: true })];
    device = Object.assign(new EventTarget(), { gatt: { connected: false, connects: 0,
      connect() { this.connected = true; this.connects++; return Promise.resolve({ getPrimaryServices: () => Promise.resolve([{ uuid: u('fff0'), getCharacteristics: () => Promise.resolve(chars) }]) }); },
      disconnect() { this.connected = false; } } });
    window.device = device;
    Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: () => Promise.resolve(device) } });
  } else if (kind === 'serial') {
    let ctl;
    window.fromElm = (t) => ctl.enqueue(te.encode(t));
    window.lost = () => ctl.error(new Error('lost'));
    window.opens = 0;
    const port = { open() { window.opens++; this.readable = new ReadableStream({ start(x) { ctl = x; } }); this.writable = new WritableStream({ write(d) { window.elmWrite(td.decode(d)); } }); return Promise.resolve(); },
      close() { if (this.readable.locked || this.writable.locked) return Promise.reject(new Error('locked')); return Promise.resolve(); } };
    Object.defineProperty(navigator, 'serial', { value: { requestPort: () => Promise.resolve(port) } });
  } else {
    Object.defineProperty(navigator, 'bluetooth', { value: undefined });
    Object.defineProperty(navigator, 'serial', { value: undefined });
  }
}

let port = 35200;
async function open(browser, kind, view, query = '', options = {}) {
  const p = ++port; const state = path.join(out, `st${p}`);
  fs.writeFileSync(state, 'drive\n'); fs.rmSync(`${state}.log`, { force: true });
  const elm = spawn('python3', [path.join(__dirname, 'elm.py'), p, state]);
  let socket;
  for (let i = 0; i < 50 && !socket; i++) {
    socket = await new Promise((ok) => { const s = net.connect(p, '127.0.0.1', () => ok(s)); s.on('error', () => ok(null)); });
    if (!socket) await new Promise((ok) => setTimeout(ok, 100));
  }
  const context = await browser.newContext({ viewport: view, permissions: ['geolocation'], geolocation: { latitude: 13.7, longitude: 100.5, accuracy: 5 }, ...options });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.exposeFunction('elmWrite', (t) => { socket.write(t); });
  socket.on('data', (d) => page.evaluate((t) => window.fromElm && window.fromElm(t), d.toString()).catch(() => {}));
  await page.addInitScript(fakes, kind);
  page.setDefaultTimeout(15000);
  await page.goto(`http://127.0.0.1:${site.address().port}/${query}`);
  return { page, context, errors, set: (s) => fs.writeFileSync(state, `${s}\n`), log: () => fs.readFileSync(`${state}.log`, 'utf8'),
    async done() { assert.deepStrictEqual(errors, []); await context.close(); socket.destroy(); elm.kill(); } };
}
const text = (page, id, want) => page.waitForFunction(([i, w]) => document.getElementById(i).textContent.includes(w), [id, want], { timeout: 15000 });
const fits = async (page) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1), `page overflows at ${JSON.stringify(page.viewportSize())}`);

const tests = {
  async ble(b) {
    const t = await open(b, 'ble', { width: 1280, height: 640 });
    await t.page.click('#ble');
    await text(t.page, 'obd-text', 'OBD พร้อม');
    await text(t.page, 'kw', '51.6 kW'); await text(t.page, 'soc', '52%'); await text(t.page, 'range', '210 km'); await text(t.page, 'temp', '32 °C'); await text(t.page, 'aux', '13.4 V');
    await t.page.click('#menu-open'); await t.page.click('#read-health');
    await text(t.page, 'health', '9 mV (3.312–3.321 V)'); await text(t.page, 'health', '28–35 °C'); await text(t.page, 'health', '88.2 kW'); await text(t.page, 'health', '143'); await text(t.page, 'health', 'ไม่มีรหัส');
    await t.page.screenshot({ path: `${out}/health.png` });
    await t.page.click('#read-modules'); await text(t.page, 'health', 'โมดูล 10'); await text(t.page, 'health', '3319–3329 mV · 29–34 °C');
    await t.page.click('#menu .x');
    t.set('charge'); await text(t.page, 'kw', '-6.9 kW'); await text(t.page, 'charge', 'ถึง 80% อีก 2 ชม.');
    for (const [width, height] of [[1280, 640], [860, 390], [360, 640], [412, 860]]) { await t.page.setViewportSize({ width, height }); await fits(t.page); await t.page.screenshot({ path: `${out}/charge-${width}.png` }); }
    await t.page.evaluate(() => { device.gatt.connected = false; device.dispatchEvent(new Event('gattserverdisconnected')); });
    await text(t.page, 'obd-text', 'กำลังต่อใหม่'); await text(t.page, 'obd-text', 'OBD พร้อม');
    assert.strictEqual(await t.page.evaluate(() => device.gatt.connects), 2);
    t.set('dead'); await text(t.page, 'note', 'ON/READY'); await text(t.page, 'soc', '—');
    const sent = new Set(t.log().trim().split('\n'));
    for (const c of sent) assert(/^(AT.*|0100|22[0-9A-F]{4}|1902FF)$/.test(c), c);
    await t.page.click('#connect-open'); await text(t.page, 'obd-text', 'ยังไม่ได้ต่อ');
    const n = t.log().length; await t.page.waitForTimeout(1000); assert.strictEqual(t.log().length, n);
    await t.done();
  },
  async classic(b) {
    const t = await open(b, 'serial', { width: 412, height: 860 });
    await t.page.click('#classic');
    await text(t.page, 'kw', '51.6 kW');
    await t.page.evaluate(() => window.lost());
    await text(t.page, 'obd-text', 'กำลังต่อใหม่'); await text(t.page, 'kw', '51.6 kW');
    assert.strictEqual(await t.page.evaluate(() => window.opens), 2);
    await t.page.click('#connect-open'); await text(t.page, 'obd-text', 'ยังไม่ได้ต่อ');
    await t.done();
  },
  async demo(b) {
    for (const [name, width, height] of [['phone', 412, 860], ['phone-land', 860, 390], ['tablet', 1280, 800], ['tablet-port', 800, 1280], ['small', 360, 640]]) {
      const t = await open(b, 'none', { width, height }, '?demo', { deviceScaleFactor: 2 });
      await t.page.waitForFunction(() => Number(document.getElementById('speed').textContent) > 20, null, { timeout: 15000 });
      await text(t.page, 'obd-text', 'OBD พร้อม');
      assert(await t.page.isVisible('#demo-badge'));
      await fits(t.page);
      await t.page.screenshot({ path: `${out}/demo-${name}.png` });
      await t.done();
    }
  },
  async iphone(b) {
    const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const t = await open(b, 'none', { width: 390, height: 760 }, '', { userAgent: ua, deviceScaleFactor: 2 });
    assert(await t.page.isVisible('#help-apple')); assert(await t.page.isDisabled('#ble')); assert(!(await t.page.isVisible('#classic')));
    await t.page.screenshot({ path: `${out}/iphone.png` });
    await t.done();
  },
  async parser(b) {
    const t = await open(b, 'none', { width: 800, height: 600 });
    const r = await t.page.evaluate(async () => {
      const { payload, decode } = await import('./obd.js');
      return [payload('62 1F FC 50 14\r\r', '621FFC'), payload('SEARCHING...\r621FFC5014', '621FFC'), payload('NO DATA', '621FFC'), payload('6200085401', '621FFC'),
        decode.codes(payload('00B\r0:5902FF0A1B2C\r1:010D0E0F020000', '5902')), payload('00B\r1:010D0E0F020000', '5902'), decode.voltage([1, 0]), decode.soc([255, 255])];
    });
    assert.deepStrictEqual(r, [[80, 20], [80, 20], null, null, ['0A1B2C', '0D0E0F'], null, null, null]);
    await t.done();
  },
};
(async () => {
  await new Promise((ok) => site.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch();
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(tests);
  const results = await Promise.all(names.map((n) => tests[n](browser).then(() => { console.log('PASS', n); return true; }, (e) => { console.log('FAIL', n, e.stack); return false; })));
  await browser.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})();
