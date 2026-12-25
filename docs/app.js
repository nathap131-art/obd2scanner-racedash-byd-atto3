import { DemoLink, Elm, consumption, decode, hoursTo, pickBle, pickSerial, rangeKm, sleep } from './obd.js';

const $ = (id) => document.getElementById(id);
const FULL_KW = 150;
const MAX_KMH = 180;
const START = 150;
const SWEEP = 240;
const STALE = 8000;

const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (e) { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ } },
};
const settings = { capacity: 60.48, per100: 15, invert: false, ...store.get('racedash.settings', {}) };
const emptyTrip = () => ({ km: 0, kwh: 0, at: 0 });
let trip = store.get('racedash.trip', emptyTrip());
if (Date.now() - trip.at > 30 * 60000) trip = emptyTrip();

let elm = null;
let link = null;
let demo = false;
let session = 0;
let state = 'off'; // off, connecting, on, retry
let note = '';
const car = { soc: null, volts: null, amps: null, kw: null, temp: null, aux: null, at: 0 };
const gps = { speed: null, at: 0, last: null, error: '' };
let watch = null;
let wakeLock = null;

// ---------- drawing ----------
const SVG = 'http://www.w3.org/2000/svg';
function add(parent, name, attributes, text) {
  const e = document.createElementNS(SVG, name);
  for (const k in attributes) e.setAttribute(k, attributes[k]);
  if (text !== undefined) e.textContent = text;
  parent.append(e);
  return e;
}
const point = (r, kmh) => {
  const a = ((START + (SWEEP * kmh) / MAX_KMH) * Math.PI) / 180;
  return [Math.cos(a) * r, Math.sin(a) * r];
};
(function buildGauge() {
  const g = $('ticks');
  const [x0, y0] = point(212, 0);
  const [x1, y1] = point(212, MAX_KMH);
  const arc = `M${x0} ${y0}A212 212 0 1 1 ${x1} ${y1}`;
  $('track').setAttribute('d', arc);
  $('progress').setAttribute('d', arc);
  for (let v = 0; v <= MAX_KMH; v += 5) {
    const major = v % 30 === 0;
    const [ax, ay] = point(major ? 180 : 192, v);
    const [bx, by] = point(202, v);
    add(g, 'line', { x1: ax, y1: ay, x2: bx, y2: by, class: major ? 'major' : 'minor' });
    if (major) {
      const [tx, ty] = point(156, v);
      add(g, 'text', { x: tx, y: ty + 8 }, v);
    }
  }
  for (let i = 0; i < 20; i++) $('soc-bar').append(document.createElement('i'));
  for (let i = 0; i < 50; i++) $('power-bar').append(document.createElement('i'));
}());

const put = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
const num = (v, digits, unit) => (v === null ? '—' : v.toFixed(digits) + unit);
const clock = (h) => {
  const m = Math.ceil(h * 60);
  return m >= 60 ? `${Math.floor(m / 60)} ชม. ${m % 60} นาที` : `${m} นาที`;
};

function render() {
  const live = Date.now() - car.at < STALE && state === 'on';
  const v = (x) => (live ? x : null);
  const speed = Date.now() - gps.at < 5000 ? gps.speed : null;
  const per100 = consumption(settings.per100, trip.km, trip.km >= 0.5 && trip.kwh > 0 ? (trip.kwh / trip.km) * 100 : null);
  const soc = v(car.soc);
  const kw = v(car.kw);
  const range = rangeKm(soc, settings.capacity, per100);

  const link_ = { off: ['ยังไม่ได้ต่อ OBD', ''], connecting: ['กำลังเชื่อมต่อ', 'wait'], retry: ['กำลังต่อใหม่', 'wait'], on: live ? ['OBD พร้อม', 'ok'] : ['รอข้อมูลจากรถ', 'wait'] }[state];
  put('obd-text', link_[0]);
  $('obd').dataset.s = link_[1];
  put('gps-text', speed !== null ? 'GPS พร้อม' : gps.error || 'รอ GPS');
  $('gps').dataset.s = speed !== null ? 'ok' : watch !== null || demo ? 'wait' : '';

  put('soc', soc === null ? '—' : `${Math.round(soc)}%`);
  $('left').classList.toggle('low', soc !== null && soc < 15);
  const lit = soc === null ? 0 : Math.round(soc / 5);
  [...$('soc-bar').children].forEach((e, i) => e.classList.toggle('on', i < lit));
  put('range', range === null ? '—' : `${Math.round(range)} km`);

  const ratio = speed === null ? 0 : Math.min(1, speed / MAX_KMH);
  put('speed', speed === null ? '—' : String(Math.round(speed)));
  $('progress').style.strokeDashoffset = 1 - ratio;
  $('needle').setAttribute('transform', `rotate(${START + SWEEP * ratio})`);

  put('kw', num(kw, 1, ' kW'));
  const on = kw === null || Math.abs(kw) < 0.3 ? 0 : Math.min(25, Math.ceil((Math.abs(kw) / FULL_KW) * 25));
  [...$('power-bar').children].forEach((e, i) => {
    e.className = kw > 0 && i >= 25 && i < 25 + on ? 'use' : kw < 0 && i < 25 && i >= 25 - on ? 'regen' : '';
  });

  const charging = kw !== null && kw < -0.3 && !(speed > 3);
  put('temp', num(v(car.temp), 0, ' °C'));
  put('trip', num(trip.km, 1, ' km'));
  put('volts', num(v(car.volts), 0, ' V'));
  put('aux', num(v(car.aux), 1, ' V'));
  $('charge').hidden = !charging;
  if (charging) {
    const parts = [80, 100].filter((t) => soc !== null && soc < t).map((t) => `ถึง ${t}% อีก ${clock(hoursTo(soc, t, settings.capacity, -kw))}`);
    put('charge', `กำลังชาร์จ${parts.length ? ' · ' : ''}${parts.join(' · ')}`);
  }
  $('demo-badge').hidden = !demo;
  put('connect-open', state === 'off' ? 'เชื่อมต่อ' : 'หยุดเชื่อมต่อ');
  put('note', note);
  $('note').hidden = !note;
}

// ---------- GPS and trip ----------
function meters(a, b) {
  const rad = Math.PI / 180;
  const x = (b.longitude - a.longitude) * rad * Math.cos(((a.latitude + b.latitude) / 2) * rad);
  return Math.hypot(x, (b.latitude - a.latitude) * rad) * 6371000;
}
function moved(kmh) {
  const now = Date.now();
  const seconds = (now - gps.at) / 1000;
  if (gps.at && seconds > 0 && seconds < 10 && kmh >= 2) {
    trip.km += (kmh * seconds) / 3600;
    trip.at = now;
  }
  gps.speed = kmh;
  gps.at = now;
}
function startGps() {
  if (watch !== null) return;
  if (!navigator.geolocation) { gps.error = 'ไม่มี GPS'; return; }
  watch = navigator.geolocation.watchPosition((p) => {
    if (demo || p.coords.accuracy > 50) return;
    gps.error = '';
    let speed = p.coords.speed;
    if (speed === null || Number.isNaN(speed) || speed < 0) speed = null; // iPhone reports -1 when unknown
    if (speed === null && gps.last) {
      const dt = (p.timestamp - gps.last.t) / 1000;
      speed = dt > 0 && dt < 10 ? meters(gps.last.c, p.coords) / dt : null;
    }
    gps.last = { t: p.timestamp, c: { latitude: p.coords.latitude, longitude: p.coords.longitude } };
    if (speed !== null && speed >= 0 && speed < 70) moved(speed * 3.6);
  }, (e) => { gps.error = e.code === 1 ? 'ไม่ได้อนุญาต GPS' : ''; }, { enableHighAccuracy: true, maximumAge: 0 });
}
function stopGps() {
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  watch = null;
  Object.assign(gps, { speed: null, at: 0, last: null, error: '' });
}
async function keepAwake() {
  try {
    if (navigator.wakeLock && document.visibilityState === 'visible' && (!wakeLock || wakeLock.released)) wakeLock = await navigator.wakeLock.request('screen');
    if (state === 'off') releaseAwake();
  } catch (e) { /* low battery or unsupported */ }
}
function releaseAwake() {
  if (wakeLock) wakeLock.release().catch(() => {});
  wakeLock = null;
}

// ---------- connection ----------
function clearCar() {
  Object.assign(car, { soc: null, volts: null, amps: null, kw: null, temp: null, aux: null, at: 0 });
}

async function connect(pick, isDemo) {
  note = '';
  let chosen;
  try {
    chosen = await pick();
  } catch (e) {
    if (e.name !== 'NotFoundError' && e.name !== 'AbortError') note = `เปิดหน้าต่างเลือกอุปกรณ์ไม่ได้: ${e.message}`;
    render();
    return;
  }
  $('connect').close();
  await disconnect();
  const mine = ++session;
  link = chosen;
  demo = isDemo;
  if (demo) trip = emptyTrip();
  else startGps();
  state = 'connecting';
  render();
  keepAwake();
  let failures = 0;
  let everLive = false;
  while (mine === session) {
    try {
      await link.open();
      if (mine !== session) { await link.close(); return; }
      elm = new Elm(link);
      await elm.start();
      if (mine !== session) return;
      state = 'on';
      note = '';
      everLive = true;
      failures = 0;
      await poll(elm, mine);
    } catch (e) {
      if (mine !== session) return;
      note = e.message;
    }
    if (mine !== session) return;
    try { await link.close(); } catch (e) { /* already closed */ }
    failures++;
    if (failures > (everLive ? 10 : 2)) {
      const why = note;
      await disconnect();
      note = `ต่อกล่อง OBD ไม่ได้${why ? `: ${why}` : ''}`;
      render();
      return;
    }
    state = 'retry';
    render();
    await sleep(Math.min(15000, 1500 * failures));
  }
}

async function disconnect() {
  session++;
  const old = elm || link;
  elm = null;
  link = null;
  if (demo) trip = store.get('racedash.trip', emptyTrip());
  else saveTrip();
  demo = false;
  state = 'off';
  note = '';
  clearCar();
  clearHealth();
  stopGps();
  releaseAwake();
  render();
  if (old) try { await old.close(); } catch (e) { /* already closed */ }
}

async function poll(e, mine) {
  let last = 0;
  for (let i = 0; mine === session && !e.closed; i++) {
    const volts = await e.read('0008', decode.voltage);
    const amps = await e.read('0009', decode.current);
    if (mine !== session) return;
    const now = Date.now();
    if (volts !== null && amps !== null) {
      car.volts = volts;
      car.amps = settings.invert ? -amps : amps;
      car.kw = (volts * car.amps) / 1000;
      car.at = now;
      const hours = last ? (now - last) / 3600000 : 0;
      // Energy counts toward consumption only for a drive, not while parked and charging.
      if (hours < 10 / 3600 && gps.speed > 3) trip.kwh += car.kw * hours;
      last = now;
    }
    if (i % 5 === 0) {
      const soc = await e.read('1FFC', decode.soc);
      const temp = await e.read('0032', decode.temp);
      if (mine !== session) return;
      if (soc !== null) { car.soc = soc; car.at = Date.now(); }
      if (temp !== null) car.temp = temp;
    }
    if (i % 20 === 0) {
      const aux = await e.aux();
      if (mine !== session) return;
      if (aux !== null) car.aux = aux;
    }
    note = Date.now() - car.at > STALE ? 'กล่องตอบแล้ว แต่ยังไม่ได้ข้อมูลจากรถ เปิดรถเป็น ON/READY' : '';
    if (!demo && i % 10 === 0) saveTrip();
    await sleep(150);
  }
}
function saveTrip() {
  if (trip.km > 0) store.set('racedash.trip', trip);
}

// ---------- battery health ----------
function clearHealth() {
  $('health').replaceChildren();
}
function row(name, value) {
  const d = document.createElement('div');
  const a = document.createElement('dt');
  const b = document.createElement('dd');
  a.textContent = name;
  b.textContent = value;
  d.append(a, b);
  $('health').append(d);
}
async function readHealth(modules) {
  const e = elm;
  const mine = session;
  if (!e || state !== 'on') { put('health-note', 'เชื่อมต่อ OBD ก่อนอ่านค่า'); return; }
  $('read-health').disabled = $('read-modules').disabled = true;
  put('health-note', 'กำลังอ่าน…');
  try {
    clearHealth();
    let any = false;
    const show = (name, value, ready) => { any = any || ready; row(name, ready ? value : 'รถไม่ตอบ'); };
    if (modules) {
      for (let m = 0; m < 10; m++) {
        const at = (o) => (0x16c + m * 8 + o).toString(16).toUpperCase().padStart(4, '0');
        const r = [await e.read(at(1), decode.millivolts), await e.read(at(3), decode.millivolts), await e.read(at(5), decode.temp), await e.read(at(7), decode.temp)];
        if (mine !== session) return;
        const [v1, v2] = r;
        show(`โมดูล ${m + 1}`, `${v1}–${v2} mV${r[2] !== null && r[3] !== null ? ` · ${Math.min(r[2], r[3])}–${Math.max(r[2], r[3])} °C` : ''}`, v1 !== null && v2 !== null);
      }
    } else {
      const lo = await e.read('002B', decode.millivolts);
      const hi = await e.read('002D', decode.millivolts);
      const cold = await e.read('002F', decode.temp);
      const hot = await e.read('0031', decode.temp);
      const limit = await e.read('000A', decode.limitKw);
      const count = await e.read('000B', decode.count);
      const into = await e.read('0011', decode.count);
      const out = await e.read('0012', decode.count);
      const codes = await e.read('1902FF', decode.codes);
      if (mine !== session) return;
      show('ความต่างแรงดันเซลล์', `${hi - lo} mV (${(lo / 1000).toFixed(3)}–${(hi / 1000).toFixed(3)} V)`, lo !== null && hi !== null);
      show('อุณหภูมิเซลล์', `${cold}–${hot} °C`, cold !== null && hot !== null);
      show('กำลังชาร์จที่ BMS รับได้ตอนนี้', `${(limit ?? 0).toFixed(1)} kW`, limit !== null);
      show('จำนวนครั้งที่ชาร์จ', `${count} ครั้ง`, count !== null);
      show('พลังงานสะสม เข้า / ออก', `${into} / ${out} kWh`, into !== null && out !== null);
      show('รหัสแจ้งเตือน BMS', codes && codes.length ? codes.join(', ') : 'ไม่มีรหัส', codes !== null);
    }
    put('health-note', any ? `อ่านเมื่อ ${new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}` : 'เปิดรถเป็น ON/READY แล้วลองใหม่');
  } finally {
    if (mine !== session) put('health-note', '');
    $('read-health').disabled = $('read-modules').disabled = false;
  }
}

// ---------- controls ----------
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const hasBle = Boolean(navigator.bluetooth && navigator.bluetooth.requestDevice);
const hasSerial = Boolean(navigator.serial && navigator.serial.requestPort);
$('ble').disabled = !hasBle;
$('classic').hidden = apple;
$('classic').disabled = !hasSerial;
$('help-apple').hidden = !apple || hasBle;
$('help-android').hidden = apple || (hasBle && hasSerial);
$('page-url').textContent = location.href.split(/[?#]/)[0];

$('ble').onclick = () => connect(pickBle, false);
$('classic').onclick = () => connect(pickSerial, false);
$('demo').onclick = () => connect(() => new DemoLink(), true);
$('connect-open').onclick = () => (state === 'off' ? $('connect').showModal() : disconnect());
$('menu-open').onclick = () => $('menu').showModal();
document.querySelectorAll('dialog').forEach((d) => {
  d.querySelector('.x').onclick = () => d.close();
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
});
$('read-health').onclick = () => readHealth(false);
$('read-modules').onclick = () => readHealth(true);
$('reset').onclick = () => { trip = emptyTrip(); if (!demo) store.set('racedash.trip', trip); render(); $('menu').close(); };
$('full').hidden = !document.documentElement.requestFullscreen;
$('full').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
  $('menu').close();
};
$('capacity').value = String(settings.capacity);
$('per100').value = settings.per100;
$('invert').checked = settings.invert;
const saveSettings = () => { store.set('racedash.settings', settings); render(); };
$('capacity').onchange = (e) => { settings.capacity = Number(e.target.value); saveSettings(); };
$('per100').onchange = (e) => {
  const v = Number(e.target.value);
  if (v >= 8 && v <= 35) settings.per100 = v;
  e.target.value = settings.per100;
  saveSettings();
};
$('invert').onchange = (e) => { settings.invert = e.target.checked; saveSettings(); };

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state !== 'off') keepAwake();
  else if (!demo) saveTrip();
});
setInterval(() => {
  if (demo && link) moved(link.scene().speed);
  render();
}, 250);
render();

if (new URLSearchParams(location.search).has('demo')) $('demo').click();
else $('connect').showModal();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
