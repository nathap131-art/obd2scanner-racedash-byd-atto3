// ELM327 protocol, BYD Atto 3 decoding and the links to the adapter.
// Only reading commands are ever sent: AT setup, 0100, service 22 and service 19.

const uuid16 = (s) => `0000${s}-0000-1000-8000-00805f9b34fb`;
const NUS = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const SERVICES = [
  uuid16('fff0'), uuid16('ffe0'), uuid16('18f0'), NUS,
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', '49535343-fe7d-4ae5-8fa9-9fafd205e455',
];
// service: [notify, write]
const KNOWN = {
  [uuid16('fff0')]: [uuid16('fff1'), uuid16('fff2')],
  [uuid16('ffe0')]: [uuid16('ffe1'), uuid16('ffe1')],
  [uuid16('18f0')]: [uuid16('2af0'), uuid16('2af1')],
  [NUS]: ['6e400003-b5a3-f393-e0a9-e50e24dcca9e', '6e400002-b5a3-f393-e0a9-e50e24dcca9e'],
};
const SPP = '00001101-0000-1000-8000-00805f9b34fb';
const BMS = '7E7';
const ALLOWED = /^(AT[A-Z0-9 ]+|0100|22[0-9A-F]{4}|1902FF)$/;

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Bytes after the marker, or null. Handles single frames and numbered ISO-TP lines. */
export function payload(raw, marker) {
  if (!raw) return null;
  const bytes = (hex) => (hex.match(/../g) || []).map((b) => parseInt(b, 16));
  let length = -1, joined = '', index = 0;
  for (const part of raw.toUpperCase().replace(/SEARCHING\.*/g, '\r').split(/[\r\n>]+/)) {
    const line = part.replace(/\s+/g, '');
    if (/^[0-9A-F]{3}$/.test(line)) {
      length = parseInt(line, 16);
    } else if (/^[0-9A-F]:[0-9A-F]+$/.test(line)) {
      if (parseInt(line[0], 16) !== index % 16) return null;
      joined += line.slice(2);
      index++;
    } else if (line.startsWith(marker) && /^([0-9A-F]{2})+$/.test(line)) {
      return bytes(line.slice(marker.length));
    }
  }
  if (!index || length < 0 || length * 2 > joined.length) return null;
  joined = joined.slice(0, length * 2);
  return joined.startsWith(marker) ? bytes(joined.slice(marker.length)) : null;
}

const word = (p) => (p && p.length >= 2 ? p[0] + p[1] * 256 : null);
const within = (v, min, max) => (v !== null && v >= min && v <= max ? v : null);

export const decode = {
  soc(p) {
    const w = word(p);
    const v = w === null ? null : within(w / 100, -5, 105);
    return v === null ? null : Math.max(0, Math.min(100, v));
  },
  voltage: (p) => within(word(p), 200, 1000),
  current(p) {
    const w = word(p);
    return w === null ? null : within((w - 5000) / 10, -600, 1000);
  },
  temp: (p) => (p && p.length ? within(p[0] - 40, -40, 80) : null),
  millivolts: (p) => within(word(p), 1000, 5000),
  limitKw(p) {
    const w = within(word(p), 0, 3000);
    return w === null ? null : w / 10;
  },
  count: word,
  codes(p) {
    if (!p || !p.length || (p.length - 1) % 4) return null;
    const list = [];
    for (let i = 1; i < p.length; i += 4) {
      list.push(p.slice(i, i + 3).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase());
    }
    return list;
  },
};

export function consumption(base, km, tripPer100) {
  const start = base >= 8 && base <= 35 ? base : 15;
  if (km < 1 || tripPer100 === null || tripPer100 < 7 || tripPer100 > 50) return start;
  return start + (tripPer100 - start) * (km / (10 + km));
}
export const rangeKm = (soc, capacity, per100) => (soc === null ? null : (soc * capacity) / per100);
export function hoursTo(soc, target, capacity, kw) {
  if (soc === null || kw === null || kw < 0.3) return null;
  return soc >= target ? 0 : (((target - soc) / 100) * capacity) / kw;
}

/** One command at a time over a link that has write(text), close(), onText and onClose. */
export class Elm {
  constructor(link) {
    this.link = link;
    this.buffer = '';
    this.header = null;
    this.queue = Promise.resolve();
    this.closed = false;
    this.late = false;
    link.onText = (text) => {
      this.buffer += text.replace(/\0/g, '');
      if (this.wake && this.buffer.includes('>')) this.wake();
    };
    link.onClose = () => {
      this.closed = true;
      if (this.wake) this.wake();
      if (this.onClose) this.onClose();
    };
  }

  send(command, timeout = 2000, header = null) {
    const run = this.queue.then(async () => {
      if (header && header !== this.header) {
        const reply = await this.raw(`ATSH ${header}`, 1000);
        if (!/\bOK\b/i.test(reply || '')) return null;
        this.header = header;
      }
      return this.raw(command, timeout);
    });
    this.queue = run.catch(() => {});
    return run;
  }

  async raw(command, timeout) {
    if (!ALLOWED.test(command)) throw new Error(`blocked command ${command}`);
    if (this.closed) return null;
    // A reply that arrives after its timeout must not be taken for the next one.
    if (this.late) await sleep(400);
    this.late = false;
    this.buffer = '';
    if (command === 'ATZ') this.header = null;
    const answered = new Promise((resolve) => {
      const timer = setTimeout(() => { this.late = true; resolve(false); }, timeout);
      this.wake = () => { clearTimeout(timer); resolve(this.buffer.includes('>')); };
    });
    try {
      await this.link.write(`${command}\r`);
    } catch (e) {
      this.wake();
      await answered;
      this.wake = null;
      return null;
    }
    const ok = await answered;
    this.wake = null;
    return ok ? this.buffer.slice(0, this.buffer.indexOf('>')) : null;
  }

  async start() {
    let hello = await this.send('ATZ', 3000);
    if (!hello) hello = await this.send('ATZ', 3000);
    if (!hello || !hello.trim() || hello.trim() === '?') throw new Error('กล่อง OBD ไม่ตอบสนอง');
    for (const c of ['ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATSP0']) await this.send(c);
    await this.send('0100', 8000);
  }

  async read(did, decoder, timeout) {
    const command = did.startsWith('19') ? did : `22${did}`;
    const marker = did.startsWith('19') ? '5902' : `62${did}`;
    return decoder(payload(await this.send(command, timeout, BMS), marker));
  }

  async aux() {
    const m = /(\d{1,2}\.\d+)\s*V/i.exec((await this.send('ATRV', 1000)) || '');
    return m ? parseFloat(m[1]) : null;
  }

  close() {
    this.closed = true;
    return this.link.close();
  }
}

export async function pickBle() {
  return new BleLink(await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES }));
}
export async function pickSerial() {
  return new SerialLink(await navigator.serial.requestPort({ allowedBluetoothServiceClassIds: [SPP] }));
}

class BleLink {
  constructor(device) {
    this.device = device;
    this.lost = () => { if (!this.closing && this.onClose) this.onClose(); };
  }

  async open() {
    this.closing = false;
    const server = await this.device.gatt.connect();
    try {
      const [notify, write] = await this.find(server);
      this.write_ = write;
      const decoder = new TextDecoder('latin1');
      this.notify = notify;
      this.receive = (e) => { if (this.onText) this.onText(decoder.decode(e.target.value)); };
      notify.addEventListener('characteristicvaluechanged', this.receive);
      await notify.startNotifications();
    } catch (e) {
      this.closing = true;
      this.device.gatt.disconnect();
      throw e;
    }
    this.device.addEventListener('gattserverdisconnected', this.lost);
  }

  async find(server) {
    const services = await server.getPrimaryServices();
    let fallback = null;
    for (const s of services) {
      const chars = await s.getCharacteristics();
      const known = KNOWN[s.uuid];
      if (known) {
        const pair = known.map((id) => chars.find((c) => c.uuid === id));
        if (pair[0] && pair[1]) return pair;
      }
      const n = chars.find((c) => c.properties.notify || c.properties.indicate);
      const w = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse);
      if (n && w && !fallback) fallback = [n, w];
    }
    if (!fallback) throw new Error('อุปกรณ์นี้ไม่ใช่กล่อง OBD แบบ BLE ที่รู้จัก');
    return fallback;
  }

  async write(text) {
    const data = new TextEncoder().encode(text);
    for (let i = 0; i < data.length; i += 20) {
      const chunk = data.slice(i, i + 20);
      if (!this.write_.properties.write && this.write_.writeValueWithoutResponse) await this.write_.writeValueWithoutResponse(chunk);
      else if (this.write_.writeValueWithResponse) await this.write_.writeValueWithResponse(chunk);
      else await this.write_.writeValue(chunk);
    }
  }

  close() {
    this.closing = true;
    this.device.removeEventListener('gattserverdisconnected', this.lost);
    if (this.notify) this.notify.removeEventListener('characteristicvaluechanged', this.receive);
    if (this.device.gatt.connected) this.device.gatt.disconnect();
  }
}

class SerialLink {
  constructor(port) {
    this.port = port;
  }

  async open() {
    this.closing = false;
    await this.port.open({ baudRate: 38400 });
    this.writer = this.port.writable.getWriter();
    this.reader = this.port.readable.getReader();
    this.pump = this.listen(this.reader);
  }

  async listen(reader) {
    const decoder = new TextDecoder('latin1');
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (this.onText) this.onText(decoder.decode(value));
      }
    } catch (e) {
      // The adapter went away; reported below.
    }
    reader.releaseLock();
    if (!this.closing) {
      await this.release();
      if (this.onClose) this.onClose();
    }
  }

  write(text) {
    return this.writer.write(new TextEncoder().encode(text));
  }

  async release() {
    try { this.writer.releaseLock(); } catch (e) { /* already released */ }
    try { await this.port.close(); } catch (e) { /* already closed */ }
  }

  async close() {
    this.closing = true;
    try { await this.reader.cancel(); } catch (e) { /* already closed */ }
    await this.pump;
    await this.release();
  }
}

/** Answers like an Atto 3 so the page can be tried without a car. */
export class DemoLink {
  constructor() {
    this.began = Date.now();
    this.soc = 72;
  }

  open() { return Promise.resolve(); }
  close() { clearTimeout(this.timer); return Promise.resolve(); }

  /** A two-minute loop: drive for 95 s, then charge. */
  scene() {
    const t = ((Date.now() - this.began) / 1000) % 120;
    const speed = t < 95 ? Math.max(0, 62 + 42 * Math.sin(t / 7 - 1.4) + 9 * Math.sin(t / 2.3)) * Math.min(1, t / 6, (95 - t) / 8) : 0;
    const kw = t < 95 ? speed * 0.19 + 34 * Math.cos(t / 7 - 1.4) * (speed / 80) : -82;
    return { speed, kw };
  }

  write(text) {
    const reply = this.reply(text.trim());
    this.timer = setTimeout(() => this.onText && this.onText(`${reply}\r\r>`), 45);
    return Promise.resolve();
  }

  reply(c) {
    if (c === 'ATZ') return 'ELM327 v1.5';
    if (c === 'ATRV') return '13.8V';
    if (c.startsWith('AT')) return 'OK';
    if (c === '0100') return '4100BE3FA813';
    if (c === '1902FF') return '5902FF';
    const le = (v) => [v & 255, (v >> 8) & 255].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const one = (v) => v.toString(16).padStart(2, '0').toUpperCase();
    const did = c.slice(2);
    const { kw } = this.scene();
    this.soc = Math.max(20, Math.min(95, this.soc - kw / 40000));
    const table = {
      '1FFC': le(Math.round(this.soc * 100)), '0008': le(410), '0009': le(Math.round(5000 + (kw * 10000) / 410)), '0032': one(72),
      '002B': le(3312), '002D': le(3321), '002F': one(68), '0031': one(75), '000A': le(882), '000B': le(143), '0011': le(5210), '0012': le(4980),
    };
    if (table[did]) return `62${did}${table[did]}`;
    const offset = parseInt(did, 16) - 0x16c;
    if (offset >= 0 && offset < 80) {
      const m = offset >> 3;
      return `62${did}${{ 1: le(3310 + m), 3: le(3319 + (m % 4)), 5: one(74), 7: one(69) }[offset & 7] || '01'}`;
    }
    return '7F2231';
  }
}
