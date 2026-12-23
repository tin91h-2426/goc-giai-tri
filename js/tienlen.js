// Tiến lên miền Nam. Sức lá w(c): 3♠ nhỏ nhất = 0, 2♥ lớn nhất = 51.
{
const w = c => ((c >> 2) + 11) % 13 * 4 + (c & 3), rk = c => w(c) >> 2, TWO = 12;
const srt = h => [...h].sort((a, b) => w(a) - w(b));

// Nhận dạng bộ: {t,n,top} hoặc null
function kind(cs) {
  const h = srt(cs), n = h.length, r = h.map(rk), top = n ? w(h[n - 1]) : 0;
  if (!n) return null;
  if (r.every(x => x === r[0]) && n <= 4) return { t: ['', 'don', 'doi', 'ba', 'tu'][n], n, top };
  if (r[n - 1] === TWO) return null;
  if (n >= 3 && r.every((x, i) => x === r[0] + i)) return { t: 'sanh', n, top };
  if (n >= 6 && n % 2 === 0 && r.every((x, i) => x === r[0] + (i >> 1))) return { t: 'thong', n, top };
  return null;
}
function beats(a, b) {
  if (!b) return true;
  if (a.t === b.t && a.n === b.n) return a.top > b.top;
  const heo = b.top >= TWO * 4;
  if (a.t === 'thong' && a.n >= 8) return (heo && (b.t === 'don' || b.t === 'doi')) || b.t === 'tu' || (b.t === 'thong' && a.n > b.n);
  if (a.t === 'tu') return (heo && (b.t === 'don' || b.t === 'doi')) || (b.t === 'thong' && b.n === 6);
  return a.t === 'thong' && heo && b.t === 'don';
}
function combos(hand) {
  const g = Array.from({ length: 13 }, () => []), out = [];
  srt(hand).forEach(c => g[rk(c)].push(c));
  const pairs = x => x.flatMap((a, i) => x.slice(i + 1).map(b => [a, b]));
  g.forEach(x => {
    x.forEach(c => out.push([c])); out.push(...pairs(x));
    if (x.length === 3) out.push([...x]);
    if (x.length === 4) { out.push([...x]); x.forEach(c => out.push(x.filter(y => y !== c))); }
  });
  for (let a = 0; a < TWO; a++) {
    let run = [], dbl = [];
    for (let b = a; b < TWO && g[b].length; b++) {
      if (b - a >= 2) g[b].forEach(c => out.push([...run, c]));
      run = [...run, g[b][0]];
    }
    for (let b = a; b < TWO && g[b].length > 1; b++) {
      if (b - a >= 2) pairs(g[b]).forEach(p => out.push([...dbl, ...p]));
      dbl = [...dbl, g[b][0], g[b][1]];
    }
  }
  return out;
}
const legal = (hand, table, must) => combos(hand).filter(c => beats(kind(c), table) && (must < 0 || c.includes(must)));

// Máy: đánh bộ thấp, dài, hạn chế xé đôi/sảnh và giữ heo, hàng tới khi cần
function choose(hand, table, must, danger) {
  const all = legal(hand, table, must);
  if (!all.length) return null;
  const win = all.find(c => c.length === hand.length);
  if (win) return win;
  const cnt = Array(13).fill(0); hand.forEach(c => cnt[rk(c)]++);
  const cost = c => {
    const k = kind(c), bomb = k.t === 'tu' || k.t === 'thong';
    let v = k.top - (table ? 0 : c.length * 9);
    if (k.top >= TWO * 4) v += 40;
    if (bomb) v += table ? 0 : 60;
    if (k.t === 'don' || k.t === 'doi') v += (cnt[rk(c[0])] - c.length) * 12;
    if (k.t === 'sanh') v += c.reduce((t, x) => t + (cnt[rk(x)] - 1) * 4, 0);
    if (danger && k.t === 'don') v += table ? -k.top * 2 : 50 - k.top;
    return v;
  };
  const best = all.reduce((a, b) => cost(b) < cost(a) ? b : a), k = kind(best);
  if (table && !danger && hand.length > 5 && k.top >= TWO * 4 && table.top < 40 && Math.random() < .75) return null;
  return best;
}
const PRIZE = { 2: [2, -2], 3: [2, 0, -2], 4: [2, 1, -1, -2] } /* lần mức cược */;
const NAME = { don: 'Lá lẻ', doi: 'Đôi', ba: 'Ba lá', tu: 'Tứ quý', sanh: 'Sảnh', thong: 'Đôi thông' };

G.add({
  id: 'tienlen', name: 'Tiến lên', desc: 'Miền Nam, đấu 1–3 máy, chặt heo',
  art: G.card(5) + G.card(6) + G.card(7),
  o: { seats: 4, humans: 1, score: [0, 0, 0, 0], stake: 10 }, s: null, soft: ['stake'],
  rules: { w, kind, beats, combos, legal, choose },

  fix() { this.o.humans = Math.min(this.o.humans, this.o.seats); this.o.score = [0, 0, 0, 0]; },
  fresh() {
    G.chip.fit(this, 'stake');
    const d = G.deck(), h = Array.from({ length: this.o.seats }, () => srt(d.splice(0, 13)));
    const low = srt(h.map(x => x[0]))[0], turn = h.findIndex(x => x[0] === low);
    this.s = { h, turn, must: low, table: null, by: -1, passed: [], done: [], sel: [], eye: this.o.humans > 1 ? -1 : 0, cover: false, end: false, stake: this.o.stake, log: `${G.seat(this.o, turn)} có ${G.label(low)}, đánh trước.` };
    G.pass(this, turn);
  },
  danger() { const s = this.s; return s.h.some((x, i) => i !== s.turn && x.length && x.length <= 2); },
  resume() {
    const s = this.s;
    if (s.end || G.human(this.o, s.turn)) return;
    G.later(() => {
      const c = choose(s.h[s.turn], s.table && kind(s.table), s.must, this.danger());
      if (c) this.put(c); else this.skip();
      G.draw(); G.save(); this.resume();
    }, 800);
  },
  put(c) {
    const s = this.s, i = s.turn, k = kind(c);
    const chop = s.table && k.t !== kind(s.table).t;
    s.h[i] = s.h[i].filter(x => !c.includes(x));
    s.table = srt(c); s.by = i; s.must = -1; s.sel = [];
    s.log = `${G.seat(this.o, i)} ${chop ? 'chặt bằng' : 'đánh'} ${NAME[k.t].toLowerCase()}${s.h[i].length ? '' : ' và hết bài'}.`;
    if (!s.h[i].length) {
      s.done.push(i);
      if (s.done.length === s.h.length - 1) {
        s.done.push(s.h.findIndex(x => x.length));
        s.done.forEach((p, r) => { this.o.score[p] += PRIZE[s.h.length][r] * (s.stake || 10); });
        s.end = true; s.cover = false; return;
      }
    }
    this.next();
  },
  skip() { const s = this.s; s.passed.push(s.turn); s.sel = []; s.log = `${G.seat(this.o, s.turn)} bỏ lượt.`; this.next(); },
  next() {
    const s = this.s, n = s.h.length;
    let j = s.turn;
    for (let k = 0; k < n; k++) {
      j = (j + 1) % n;
      if (j === s.by) break;
      if (s.h[j].length && !s.passed.includes(j)) { s.turn = j; return G.pass(this, j); }
    }
    // Hết người đỡ: người đánh sau cùng mở vòng mới, đã hết bài thì người kế
    j = s.by;
    while (!s.h[j].length) j = (j + 1) % n;
    s.table = null; s.passed = []; s.turn = j; G.pass(this, j);
  },
  ok() {
    const s = this.s, k = kind(s.sel);
    return !!k && beats(k, s.table && kind(s.table)) && (s.must < 0 || s.sel.includes(s.must));
  },
  act(a, v) {
    const s = this.s;
    if (a === 'open') s.cover = false;
    else if (s.end || s.cover || s.turn >= this.o.humans) return;
    else if (a === 'pick') s.sel = s.sel.includes(+v) ? s.sel.filter(x => x !== +v) : [...s.sel, +v];
    else if (a === 'put' && this.ok()) this.put(s.sel);
    else if (a === 'skip' && s.table) this.skip();
    else if (a === 'hint') { const c = legal(s.h[s.turn], s.table && kind(s.table), s.must).length && choose(s.h[s.turn], s.table && kind(s.table), s.must, true); s.sel = c || []; if (!c) s.log = 'Không có bộ nào đỡ được, nên bỏ lượt.'; }
    G.draw(); this.resume();
  },
  view() {
    const { s, o } = this, me = Math.max(0, s.eye), mine = !s.end && s.turn === me;
    const place = i => { const k = s.done.indexOf(i); return k < 0 ? '' : ['Nhất', 'Nhì', 'Ba', 'Bét'][s.end && k === s.h.length - 1 ? 3 : k]; };
    const opts = G.panel(G.seatOpts(o) + (s.end || G.net ? '' : G.chip.row(this, 'stake')), [
      'Thứ tự lá: 3 nhỏ nhất, 2 (heo) lớn nhất. Cùng số thì bích &lt; chuồn &lt; rô &lt; cơ.',
      'Đánh lá lẻ, đôi, ba lá, tứ quý, sảnh từ 3 lá (không có heo), từ 3 đôi thông.',
      'Đỡ bằng cùng loại, cùng số lá và lớn hơn. Bỏ lượt là nghỉ tới hết vòng.',
      '3 đôi thông chặt một heo. Tứ quý chặt một heo, đôi heo, 3 đôi thông. 4 đôi thông chặt được cả tứ quý.',
      'Ai giữ lá nhỏ nhất đánh trước và phải đánh kèm lá đó.',
      'Bốn ghế: nhất ăn 2 lần mức cược, nhì ăn 1, ba mất 1, bét mất 2. Bản này không tính tới trắng, thối heo và phạt chặt.'], true);
    if (s.cover) return G.cover(o, me) + opts;
    const msg = s.end ? `${G.seat(o, s.done[0])} về nhất!` : !mine ? (s.h[me].length ? '' : 'Bạn đã hết bài. ') + `${G.seat(o, s.turn)} đang nghĩ…`
      : s.must >= 0 ? `Lượt bạn: đánh bộ có ${G.label(s.must)}.` : s.table ? 'Lượt bạn: đỡ hoặc bỏ lượt.' : 'Lượt bạn: đánh bộ nào cũng được.';
    const small = h => `<div class="cs">${h.map(c => G.card(c, 'm')).join('')}</div>`;
    const seat = i => { const h = s.h[i], done = place(i); return G.spot(G.who_(o, i, G.net_(o.score[i])) + (h.length ? (s.end ? small(h) : G.fan(h.length)) : '') +
      `<p class="act">${done ? 'Về ' + done.toLowerCase() : s.passed.includes(i) ? 'Bỏ lượt' : s.turn === i ? 'Đang nghĩ…' : ''}</p>`, !s.end && s.turn === i, !s.end && s.passed.includes(i)); };
    return `${G.table({
      at: G.ring(me, s.h.length, seat),
      pot: s.end ? `<p class="print">${msg}</p>` : `<p class="lbl">${s.table ? `${G.seat(o, s.by)} đánh` : 'Vòng mới'}</p>${G.money(s.stake || 10)}`,
      board: s.table ? `<div class="cs ${s.table.length > 5 ? 'tight' : ''}">${s.table.map(c => G.card(c, 'play')).join('')}</div>` : '<div class="cs"><span class="c play slot"></span></div>',
      me: s.end || !s.h[me].length ? seat(me) : G.spot(`${G.who_(o, me, G.net_(o.score[me]))}<div class="hand">${s.h[me].map(c => G.card(c, s.sel.includes(c) ? 'on' : '', 'pick')).join('')}</div>`, mine)
    })}
      <div class="ctl">${s.end ? `<div class="bar">${G.btn('new', 'Chia ván tiếp')}</div>${G.chip.row(this, 'stake')}` : `<p class="msg" aria-live="polite">${msg}</p>
      ${s.h[me].length ? `<div class="bar">${G.btn('put', 'Đánh', !mine || !this.ok())}${G.btn('skip', 'Bỏ lượt', !mine || !s.table, true)}${G.btn('hint', 'Gợi ý', !mine, true)}</div>` : ''}
      <p class="dim">${s.log}</p>`}</div>
      ${opts}`;
  }
});
}
