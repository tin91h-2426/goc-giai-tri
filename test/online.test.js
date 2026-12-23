// Chạy: node test/online.test.js
// Mỗi "điện thoại" là một bản game riêng, nối nhau bằng mạng giả trong bộ nhớ.
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = ['core', 'phom', 'tienlen', 'xilat', 'caro', 'ran', 'lathinh', 'mqtt', 'online'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n');
const IDS = ['phom', 'tienlen', 'xilat', 'caro', 'lathinh'];
const bus = {}, queue = [];

function phone(name) {
  const t = { fn: null }, store = {};
  const ls = { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
  const G = new Function('setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'localStorage', 'document', 'location', 'window', 'navigator', src + '\nreturn G')(
    f => { t.fn = f; return 1; }, () => { t.fn = null; }, () => 1, () => {}, ls, { addEventListener() {} }, { hash: '#online' }, { crypto, WebSocket: 1 }, {});
  for (const g of G.list) g.fresh();
  const N = G.online;
  G.cur = N; N.form.name = name;
  G.draw = () => { N.html = N.view(); assert(!/undefined|NaN|\u0001/.test(N.html), N.html.match(/.{40}(undefined|NaN|\u0001).{20}/)?.[0]); N.after(); };
  N.open = async (code, me, on, st) => { bus[code + me] = on; setImmediate(() => st(true)); return { send: (to, m) => queue.push([code + to, JSON.stringify(m)]), wake() {}, close() { } }; };
  return { G, N, t, store };
}
const flush = () => { while (queue.length) { const [to, m] = queue.shift(); bus[to]?.(JSON.parse(m)); } };
const sleep = () => new Promise(r => setImmediate(() => setImmediate(r)));

// Người chơi tự động: chỉ dùng dữ liệu máy mình thấy
function move(ph) {
  const { G, N } = ph, g = N.g, s = g.s, R = G[g.id].rules;
  if (g.id === 'phom') {
    const p = s.p[N.seat];
    if (s.phase === 'draw') return N.act(s.last && R.canEat(p.h, p.eaten, s.last.c) ? 'eat' : 'pull', '');
    s.sel = R.botDrop(p.h, p.eaten); return N.act('drop', '');
  }
  if (g.id === 'tienlen') { const c = R.choose(s.h[N.seat], s.table && R.kind(s.table), s.must, false); s.sel = c || []; return N.act(c ? 'put' : 'skip', ''); }
  if (g.id === 'xilat') return N.act(R.val(s.p[N.seat]) < 16 ? 'hit' : 'stay', '');
  if (g.id === 'caro') { const i = String(R.think(s, s.turn, false)); N.act('cell', i); return N.act('cell', i); }
  const free = s.c.map((_, i) => i).filter(i => !s.got.includes(i) && !s.up.includes(i));
  N.act('flip', String(free[Math.floor(Math.random() * free.length)]));
}
// Không máy nào được nhận bài của người khác
function secret(ph) {
  const { N } = ph, g = N.g, s = g.s;
  if (N.host || N.RULE[g.id].over(s)) return;
  if (g.id === 'phom') { assert(s.deck.every(c => c === -1)); s.p.forEach((p, i) => assert(i === N.seat ? !p.h.includes(-1) : p.h.every(c => c === -1))); }
  if (g.id === 'tienlen') s.h.forEach((h, i) => assert(i === N.seat ? !h.includes(-1) : h.every(c => c === -1)));
  if (g.id === 'xilat' && s.turn < s.p.length) { assert.equal(s.d[1], -1); assert(s.deck.every(c => c === -1)); }
  if (g.id === 'lathinh') s.c.forEach((c, i) => assert(s.up.includes(i) || s.got.includes(i) || c === -1));
}

(async () => {
  const stat = {};
  for (const n of [2, 3, 4]) {
    const ps = ['An', 'Bình <b>', 'Chi', 'Dũng'].slice(0, n).map(phone), host = ps[0].N;
    const mineBefore = JSON.stringify(ps[1].G.dump());
    host.act('make'); await sleep();
    for (const p of ps.slice(1)) { p.N.form.code = host.code.toLowerCase(); p.N.act('join'); await sleep(); p.N.hi(); flush(); }
    assert.equal(host.players.length, n); assert.equal(ps[1].N.players.length, n); assert(!ps[1].N.html.includes('<b>'), 'tên phải được làm sạch');
    for (const id of IDS) {
      if (id === 'caro' && n !== 2) { host.act('pick', id); host.act('start'); assert(!host.g); continue; }
      host.act('pick', id); host.act('bots', String(Math.min(1, 4 - n))); host.act('start'); flush();
      let steps = 0, games = 0;
      while (games < 25) {
        assert(++steps < 60000, 'kẹt ' + id);
        ps.forEach(secret);
        const R = host.RULE[id], s = host.g.s;
        for (const p of ps.slice(1)) assert.deepEqual([p.N.g.o.score, R.turn(p.N.g.s), R.over(p.N.g.s)], [host.g.o.score, R.turn(s), R.over(s)], 'lệch ván');
        if (R.over(s)) { games++; ps[games % n].N.act('new', ''); flush(); assert(!R.over(host.g.s) || id === 'xilat' || id === 'phom', 'chia ván mới'); continue; }
        const turn = R.turn(s), busy = id === 'lathinh' && s.up.length === 2;
        if (turn < n && turn < (s.p || s.h || s.score || [0, 0]).length && !busy) {
          // Người không tới lượt đánh bừa: không được đổi gì
          const other = ps[(turn + 1) % n], was = JSON.stringify(host.g.s, (k, v) => k === 'sel' || k === 'ghost' ? 0 : v);
          for (const [a, x] of [['pull'], ['drop'], ['skip'], ['hit'], ['stay'], ['cell', '5'], ['flip', '3'], ['fresh'], ['undo'], ['constructor']]) other.N.host ? host.apply(0, a, x, 1) : other.N.line.send('chu', { t: 'do', pid: other.N.pid, a, x, sel: 1, v: other.N.v });
          flush(); assert.equal(JSON.stringify(host.g.s, (k, v) => k === 'sel' || k === 'ghost' ? 0 : v), was, 'đánh ngoài lượt ' + id);
          move(ps[turn]); flush();
        } else { const f = ps[0].t.fn; assert(f, 'chờ máy mà không có hẹn giờ: ' + id); ps[0].t.fn = null; f(); flush(); }
      }
      assert(ps.slice(1).every(p => !p.t.fn), 'máy khách không tự chạy ván');
      stat[`${n} máy ${id}`] = `${games} ván, ${steps} bước`;

      if (n === 3) { // Chi mất mạng giữa ván: máy đánh thay; vào lại bằng "Vào lại phòng"
        host.act('new', ''); while (host.RULE[id].over(host.g.s)) host.act('new', ''); flush();
        host.players[2].seen = 0; host.mark(); flush(); assert.equal(host.away[2], true); assert(ps[1].N.html.includes('Chi đang vắng'));
        for (let k = 0; k < 400 && !host.RULE[id].over(host.g.s); k++) {
          const t = host.RULE[id].turn(host.g.s);
          if (t < 2 && !(id === 'lathinh' && host.g.s.up.length === 2)) move(ps[t]); else { const f = ps[0].t.fn; assert(f, 'không ai đánh thay ' + id); ps[0].t.fn = null; f(); }
          flush();
        }
        ps[2].N.v = 0; ps[2].N.hi(); flush(); assert.equal(host.away[2], false); assert.equal(ps[2].N.seat, 2);
      }
      if (n === 2) { // Chủ phòng bị tải lại trang giữa ván
        const s = JSON.stringify(host.g.s.b || host.g.s.p || host.g.s.h || host.g.s.c);
        host.leave('', true); assert(!host.g); host.act('back'); await sleep(); flush();
        assert.equal(JSON.stringify(host.g.s.b || host.g.s.p || host.g.s.h || host.g.s.c), s); ps[1].N.hi(); flush(); assert(ps[1].N.g);
      }
      host.act('lobby'); flush(); assert(ps.every(p => !p.N.g));
    }
    assert.equal(JSON.stringify(ps[1].G.dump()), mineBefore, 'ván một mình phải còn nguyên');
    host.act('quit'); flush(); assert(ps.slice(1).every(p => !p.N.code && /đã đóng/.test(p.N.note)));
  }
  console.log(stat); console.log('ĐẠT');
})().catch(e => { console.error(e); process.exit(1); });
