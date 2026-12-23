// Truyền tin giữa các máy qua máy chủ MQTT công cộng (WebSocket, MQTT 3.1.1, QoS 0).
// Nội dung được mã hóa AES-GCM bằng khóa sinh từ mã phòng nên máy chủ không đọc được.
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];

class Mqtt {
  constructor(url, topic, onMsg, onState) { Object.assign(this, { url, topic, onMsg, onState, ok: false, dead: false, buf: new Uint8Array(0) }); this.open(); }
  static str(s) { const b = new TextEncoder().encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  static packet(type, body) {
    const len = []; let n = body.length;
    do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n);
    const out = new Uint8Array(1 + len.length + body.length);
    out.set([type, ...len]); out.set(body, 1 + len.length);
    return out;
  }
  open() {
    if (this.dead) return;
    const ws = this.ws = new WebSocket(this.url, 'mqtt');
    ws.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0);
    const slow = setTimeout(() => ws.close(), 10000);
    const id = 'g' + Array.from(crypto.getRandomValues(new Uint8Array(8)), x => x.toString(16)).join('');
    ws.onopen = () => ws.send(Mqtt.packet(0x10, [...Mqtt.str('MQTT'), 4, 2, 0, 40, ...Mqtt.str(id)]));
    ws.onmessage = e => { if (ws === this.ws) this.read(new Uint8Array(e.data), slow); };
    ws.onclose = () => {
      clearTimeout(slow);
      if (ws !== this.ws) return;
      clearInterval(this.ping); this.ok = false; this.onState();
      if (!this.dead) this.retry = setTimeout(() => this.open(), 2000);
    };
  }
  read(add, slow) {
    const b = new Uint8Array(this.buf.length + add.length); b.set(this.buf); b.set(add, this.buf.length);
    let p = 0;
    for (;;) {
      let q = p + 1, len = 0, mul = 1, d;
      do { if (q >= b.length) { this.buf = b.slice(p); return; } d = b[q++]; len += (d & 127) * mul; mul *= 128; } while (d & 128);
      if (q + len > b.length) { this.buf = b.slice(p); return; }
      const type = b[p] >> 4, body = b.subarray(q, q + len);
      if (type === 2) {
        if (body[1]) { this.ws.close(); return; }
        this.ws.send(Mqtt.packet(0x82, [0, 1, ...Mqtt.str(this.topic), 0]));
        this.ping = setInterval(() => { if (this.ws.readyState === 1) this.ws.send(Mqtt.packet(0xC0, [])); }, 20000);
      } else if (type === 9) { clearTimeout(slow); this.ok = true; this.onState(); }
      else if (type === 3) this.onMsg(body.slice(2 + (body[0] << 8 | body[1])));
      p = q + len;
    }
  }
  send(topic, data) { if (this.ok && this.ws.readyState === 1) this.ws.send(Mqtt.packet(0x30, [...Mqtt.str(topic), ...data])); }
  // iPhone khóa màn hình là đứt mạng; mở lại thì nối ngay, không đợi hết hạn
  wake() { if (!this.ok || this.ws.readyState !== 1) { clearTimeout(this.retry); const w = this.ws; this.ws = null; this.ok = false; clearInterval(this.ping); w.close(); this.open(); } }
  close() { this.dead = true; clearTimeout(this.retry); clearInterval(this.ping); this.ws.close(); }
}

// Một "đường dây" của phòng: gửi tới hộp thư `to`, nhận ở hộp thư `me`. Gửi qua mọi máy chủ, lọc tin trùng.
async function openLine(code, me, onMsg, onState) {
  const enc = new TextEncoder(), base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('goc-giai-tri-1'), iterations: 150000 }, base, 384));
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const room = 'gocgiaitri/' + Array.from(bits.slice(32), x => x.toString(16).padStart(2, '0')).join('') + '/';
  const seen = new Set(), pre = Math.random().toString(36).slice(2); let n = 0;
  const get = async raw => {
    try {
      const m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12), additionalData: enc.encode(me) }, key, raw.slice(12))));
      if (seen.has(m.id)) return;
      seen.add(m.id); if (seen.size > 800) seen.delete(seen.values().next().value);
      onMsg(m.m);
    } catch (e) { /* tin lạ hoặc hỏng: bỏ qua */ }
  };
  const lines = BROKERS.map(u => new Mqtt(u, room + me, get, () => onState(lines.some(l => l.ok))));
  return {
    async send(to, m) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(to) }, key, enc.encode(JSON.stringify({ id: pre + n++, m }))));
      const all = new Uint8Array(12 + body.length); all.set(iv); all.set(body, 12);
      lines.forEach(l => l.send(room + to, all));
    },
    wake: () => lines.forEach(l => l.wake()),
    close: () => lines.forEach(l => l.close())
  };
}
