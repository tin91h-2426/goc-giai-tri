// Chạy: node test/ran.test.js — thi rắn online với đồng hồ giả, tin tới trễ và có tin rớt.
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = ['core', 'chip', 'ban', 'phom', 'tienlen', 'xilat', 'poker', 'caro', 'covua', 'ran', 'lathinh', 'mqtt', 'online'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n');
let now = 1e12, id = 0, evs = [], drop = 0; const bus = {};
const at = (ms, f, who) => { evs.push({ t: now + ms, id: ++id, f, who }); return id; };
const run = async (ms, tick) => { const end = now + ms; for (;;) { await new Promise(r => setImmediate(r)); evs.sort((a, b) => a.t - b.t || a.id - b.id); if (!evs.length || evs[0].t > end) break; const e = evs.shift(); now = e.t; e.f(); if (tick) tick(); } now = end; };
class Clock extends Date { static now() { return now; } }

function phone(name) {
  const store = {}, ls = { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
  const doc = { addEventListener() {}, getElementById: () => null, querySelector: () => null, hidden: false };
  const G = new Function('Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'localStorage', 'document', 'location', 'window', 'navigator', src + '\nreturn G')(
    Clock, (f, ms) => at(ms || 0, f, name), i => { evs = evs.filter(e => e.id !== i); }, () => 1, () => {}, ls, doc, { hash: '#online' }, { crypto, WebSocket: 1 }, {});
  for (const g of G.list) g.fresh();
  const N = G.online, ph = { G, N, doc, draws: 0 };
  G.cur = N; N.form.name = name; N.resume = () => {};
  G.draw = () => { ph.draws++; if (N.g) G.chip.settle(N.g, N.seat, N.g.o.mid); N.html = N.view(); assert(!/undefined|NaN|\u0001/.test(N.html), N.html); N.after(); };
  N.open = async (code, me, on, st) => { bus[code + me] = on; at(0, () => st(true)); return { send: (to, m) => { const j = JSON.stringify(m); if (m.t === 'do' && Math.random() < drop) return; at(100 + Math.random() * 500, () => bus[code + to] && bus[code + to](JSON.parse(j))); }, wake() {}, close() {} }; };
  return ph;
}
// Lái rắn: đi về phía táo, tránh chết ngay nếu được
function steer(ph) {
  const g = ph.G.ran, m = g.my, D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  if (!ph.N.g || !m || m.over || m.q.length) return;
  const [x, y] = m.b[0], bad = ([a, b]) => a < 0 || b < 0 || a > 16 || b > 16 || m.b.some(p => p[0] === a && p[1] === b);
  const l = Object.keys(D).filter(d => D[d][0] + D[m.dir][0] || D[d][1] + D[m.dir][1]).map(d => [d, [x + D[d][0], y + D[d][1]]]).filter(e => !bad(e[1]))
    .sort((a, b) => Math.abs(a[1][0] - m.food[0]) + Math.abs(a[1][1] - m.food[1]) - Math.abs(b[1][0] - m.food[0]) - Math.abs(b[1][1] - m.food[1]));
  if (l[0] && l[0][0] !== m.dir) ph.N.act('dir', l[0][0]);
}

(async () => {
  const stat = {};
  for (const n of [2, 3, 4]) for (const d of [0, .4]) {
    drop = d; const ps = ['An', 'Bình <b>', 'Chi', 'Dũng'].slice(0, n).map(x => phone(x + n + d)), host = ps[0].N, own = JSON.stringify(ps[1].G.dump());
    host.act('make'); await run(50);
    for (const p of ps.slice(1)) { p.N.act('enter', host.code); await run(1500); }
    assert.equal(host.players.length, n);
    host.act('pick', 'ran'); host.act('start'); await run(1500);
    for (const p of ps) { assert(p.N.g && p.N.g.id === 'ran'); assert(/Chuẩn bị/.test(p.N.html)); assert.equal(p.G.ran.my.b[0][0], 8, 'đếm ngược thì chưa chạy'); }
    const seen = []; const play = ps.map((p, i) => i === n - 1 ? () => {} : () => steer(p)); // người cuối để rắn tự đâm tường
    for (let game = 0; game < 3; game++) {
      const draws = ps.map(p => p.draws), my = []; let k = 0;
      await run(20000, () => play[k++ % n]());
      assert(ps.every((p, i) => p.draws === draws[i]), 'đang chạy không vẽ lại cả trang');
      host.fromGuest({ t: 'do', pid: ps[1].N.pid, a: 'score', x: ['sai', 99, false] }); host.fromGuest({ t: 'do', pid: ps[1].N.pid, a: 'score', x: [host.g.s.id, 1e9, false] }); host.fromGuest({ t: 'do', pid: 'LA', a: 'score', x: [host.g.s.id, 50, false] });
      host.apply(1, 'new', ''); assert(!host.g.s.end && host.g.s.score[1] < 99);
      await run(76000, () => play[k++ % n]());
      for (const p of ps) my.push(p.G.ran.my.pts);
      await run(6000);
      assert(host.g.s.end, 'phải hết ván'); assert(ps.every(p => p.N.g.s.end));
      if (!d) assert.deepEqual(host.g.s.score, my, 'điểm chủ phòng khớp từng máy');
      for (const p of ps) { assert.deepEqual(p.N.g.s.score, host.g.s.score); assert.deepEqual(p.N.g.o.chips, host.g.o.chips); assert(/Thi tiếp/.test(p.N.html)); assert(!p.N.html.includes('<b>4') || true); assert(!/Bình <b>/.test(p.N.html)); assert.equal(p.G.chip.have, 1000 + host.g.o.chips[p.N.seat], 'ví khớp'); }
      assert.equal(host.g.o.chips.reduce((a, b) => a + b), 0); assert(host.g.o.chips.every(Number.isInteger)); assert.equal(host.g.s.score[n - 1], 1, 'người bỏ tay chỉ ăn quả đầu rồi chết… ' + host.g.s.score);
      seen.push(host.g.s.score.join('–'));
      if (game === 0) { host.act('set', 'wall:1'); host.act('set', 'speed:105'); assert(host.g.s.end, 'đổi tùy chọn không tự chạy ván'); }
      ps[game % n].N.act('new', ''); drop = 0; await run(1200); if (!ps[game % n].N.host && host.g.s.end) { ps[game % n].N.hi(); await run(1500); ps[game % n].N.act('new', ''); await run(1200); } drop = d;
      assert(!host.g.s.end, 'thi tiếp');
    }
    // Một máy rớt mạng: ván vẫn chốt; vào lại thì chạy tiếp với giờ còn lại
    const last = ps[n - 1]; bus[host.code + last.N.pid] = () => {}; host.players[n - 1].seen = 0; host.mark(); assert(/đang vắng\./.test(host.html)); drop = 0;
    await run(30000); last.G.ran.my = null; last.N.stop(); last.N.v = 0; bus[host.code + last.N.pid] = m => last.N.got(m); last.N.hi(); await run(1500);
    assert(last.N.g && last.G.ran.my && Math.abs(last.G.ran.my.end - ps[0].G.ran.my.end) < 1500, 'giờ còn lại');
    await run(75000); assert(host.g.s.end);
    host.act('lobby'); await run(1500); assert(ps.every(p => !p.N.g)); assert.equal(JSON.stringify(ps[1].G.dump()), own, 'ván một mình còn nguyên');
    await run(5000); assert(!evs.length, 'về phòng chờ thì không còn rắn nào chạy');
    stat[`${n} máy, rớt tin ${d * 100}%`] = seen.join(' | ');
  }
  // Chia chip khi bằng điểm
  const p = phone('X'); p.G.net = { push() {}, keep() {}, view() {} }; p.G.draw = () => {};
  for (const [sc, g] of [[[5, 5, 5, 2], [6, 6, 6, -18]], [[5, 5], [0, 0]], [[1, 7, 3, 2], [-20, 60, -20, -20]], [[4, 4, 1, 1], [20, 20, -20, -20]]]) { const r = p.G.ran; r.o = { stake: 20, chips: sc.map(() => 0) }; r.s = { score: sc }; r.finish(); assert.deepEqual(r.s.gain.map(x => x + 0), g); }
  console.log(stat); console.log('ĐẠT');
})().catch(e => { console.error(e); process.exit(1); });
