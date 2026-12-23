// Xì lát: 1–4 người chơi với nhà cái là máy.
{
function val(h) {
  let set = [0];
  for (const c of h) {
    const r = G.r(c), v = r === 1 ? (h.length <= 3 ? [1, 10, 11] : [1]) : [Math.min(r, 10)];
    set = [...new Set(set.flatMap(x => v.map(y => x + y)))];
  }
  const ok = set.filter(x => x <= 21);
  return ok.length ? Math.max(...ok) : Math.min(...set);
}
// 5 xì bàng, 4 xì lát, 3 ngũ linh, 2 thường, 0 quắc
function kind(h) {
  const r = h.map(G.r);
  if (h.length === 2 && r[0] === 1 && r[1] === 1) return 5;
  if (h.length === 2 && r.includes(1) && Math.max(...r) >= 10) return 4;
  if (val(h) > 21) return 0;
  return h.length === 5 ? 3 : 2;
}
const MUL = [1, 1, 1, 2, 2, 3];
// Số lần cược người chơi được (+) hoặc mất (−)
function result(p, d) {
  const a = kind(p), b = kind(d);
  if (a !== b) return a > b ? MUL[a] : -MUL[b];
  return a === 2 ? Math.sign(val(p) - val(d)) : 0;
}
const say = h => ({ 5: 'Xì bàng', 4: 'Xì lát', 3: 'Ngũ linh', 0: `Quắc (${val(h)})` })[kind(h)] || val(h) + ' điểm';

G.add({
  id: 'xilat', name: 'Xì lát', desc: 'Đấu nhà cái là máy',
  art: G.card(0) + G.card(51),
  o: { n: 1, bet: 20, score: [0, 0, 0, 0] }, s: null, soft: ['bet'],
  rules: { val, kind, result },

  fix(k) { if (k === 'n') this.o.score = [0, 0, 0, 0]; },
  name_(i) { return G.net ? G.seat(this.o, i) : this.o.n === 1 ? 'Bạn' : 'Người ' + (i + 1); },
  fresh() {
    G.chip.fit(this, 'bet');
    const d = G.deck();
    this.s = { p: Array.from({ length: this.o.n }, () => d.splice(0, 2)), d: d.splice(0, 2), deck: d, turn: 0, bet: this.o.bet, res: null };
    if (kind(this.s.d) >= 4) this.settle(); else this.skip();
  },
  skip() { const s = this.s; while (s.turn < s.p.length && kind(s.p[s.turn]) >= 4) s.turn++; },
  resume() {
    const s = this.s;
    if (!s.res && s.turn < s.p.length && !G.human(this.o, s.turn)) G.later(() => { this.act(val(s.p[s.turn]) < 16 ? 'hit' : 'stay'); G.save(); }, 800);
    if (s.res || s.turn < s.p.length) return;
    G.later(() => {
      const live = s.p.some(h => kind(h) === 2 || kind(h) === 3);
      if (live && s.d.length < 5 && val(s.d) < 16) s.d.push(s.deck.pop()); else this.settle();
      G.draw(); G.save(); this.resume();
    }, 800);
  },
  settle() { const s = this.s; s.turn = s.p.length; s.res = s.p.map(h => result(h, s.d) * s.bet); s.res.forEach((x, i) => { this.o.score[i] += x; }); },
  act(a) {
    const s = this.s, h = s.p[s.turn];
    if (s.res || !h) return;
    if (a === 'hit') { h.push(s.deck.pop()); if (h.length === 5 || val(h) > 21) { s.turn++; this.skip(); } }
    else if (a === 'stay' && val(h) >= 16) { s.turn++; this.skip(); }
    G.draw(); this.resume();
  },
  view() {
    const { s, o } = this, h = s.p[s.turn], open = !h, wait = open || (G.net && s.turn !== G.net.seat);
    const msg = s.res ? (o.n === 1 ? (s.res[0] > 0 ? `Bạn thắng ${s.res[0]} chip!` : s.res[0] < 0 ? `Bạn thua ${-s.res[0]} chip.` : 'Hòa.') : 'Xong ván, xem chip từng người.')
      : open ? 'Nhà cái đang rút…' : `${o.n === 1 ? 'Lượt bạn' : this.name_(s.turn)}: ${val(h) < 16 ? 'chưa đủ 16, phải rút.' : 'rút thêm hay dằn?'}`;
    const box = (x, hide) => `<div class="cs">${x.map((c, i) => hide && i ? G.back('big') : G.card(c, 'big')).join('')}</div>`;
    return `${G.table({
      at: { top: G.spot(G.plate('Nhà cái', open ? say(s.d) : 'Chờ', { i: 2, bot: true }) + box(s.d, !open), open && !s.res) },
      pot: `<p class="print">Xì bàng ăn 3 · Xì lát, ngũ linh ăn 2</p>${G.money(s.bet)}`,
      me: `<div class="many n${s.p.length}">${s.p.map((x, i) => G.spot(G.plate(this.name_(i), G.net_(o.score[i]), { i }) + box(x) +
        `<p class="act">${say(x)}${s.res ? ` · ${s.res[i] ? G.pts(s.res[i]) + ' chip' : 'hòa'}` : ''}</p>`, i === s.turn)).join('')}</div>`
    })}
      <div class="ctl"><p class="msg" aria-live="polite">${msg}</p>
      <div class="bar">${s.res ? G.btn('new', 'Chia ván tiếp') : G.btn('hit', 'Rút bài', wait) + G.btn('stay', 'Dằn', wait || val(h) < 16, true)}</div>
      ${G.chip.row(this, 'bet')}</div>
      ${G.panel(G.opt('Số người chơi', 'n', [[1, 1], [2, 2], [3, 3], [4, 4]], o.n), [
        'Gần 21 điểm nhất mà không vượt là thắng. J, Q, K tính 10.',
        'A tính 1, 10 hoặc 11 khi có tới 3 lá; từ 4 lá trở lên A tính 1.',
        'Dưới 16 điểm phải rút tiếp. Tối đa 5 lá. Nhà cái rút tới khi đủ 16.',
        'Xì bàng (hai lá A) ăn gấp 3. Xì lát (A với 10, J, Q, K) và ngũ linh (5 lá không quá 21) ăn gấp 2.',
        'Cùng loại bài đặc biệt, bằng điểm hoặc cùng quắc thì hòa.'], true)}`;
  }
});
}
