// Poker Texas Hold'em. Mỗi ván ai cũng vào bàn với cùng số chip (20 lần mù lớn) nên không cần pot phụ.
{
const CAP = 20, NAMES = ['Mậu thầu', 'Đôi', 'Hai đôi', 'Sám cô', 'Sảnh', 'Thùng', 'Cù lũ', 'Tứ quý', 'Thùng phá sảnh'];
const hi = c => G.r(c) === 1 ? 14 : G.r(c);

// Điểm một bộ 5 lá: loại bài rồi tới các hạng để so, số lớn hơn là mạnh hơn
function five(h) {
  const n = {}; for (const c of h) n[hi(c)] = (n[hi(c)] || 0) + 1;
  const g = Object.keys(n).map(Number).sort((a, b) => n[b] - n[a] || b - a), m = g.map(r => n[r]);
  const flush = h.every(c => G.su(c) === G.su(h[0]));
  let top = g.length === 5 && g[0] - g[4] === 4 ? g[0] : g.length === 5 && g[0] === 14 && g[1] === 5 ? 5 : 0;
  const t = top && flush ? 8 : m[0] === 4 ? 7 : m[0] === 3 && m[1] === 2 ? 6 : flush ? 5 : top ? 4 : m[0] === 3 ? 3 : m[0] === 2 && m[1] === 2 ? 2 : m[0] === 2 ? 1 : 0;
  const r = top ? [top] : g;
  return [0, 1, 2, 3, 4].reduce((v, i) => v * 15 + (r[i] || 0), t);
}
function best(h) {
  let v = 0;
  const go = (i, p) => { if (p.length === 5) v = Math.max(v, five(p)); else for (; i <= h.length - 5 + p.length; i++) go(i + 1, [...p, h[i]]); };
  go(0, []);
  return v;
}
const title = v => NAMES[Math.floor(v / 15 ** 5)];

// Ước lượng cơ hội thắng k đối thủ bằng cách chia thử nhiều lần, chỉ dựa vào bài mình và bài chung
function chance(mine, board, k, times = 120) {
  const rest = [...Array(52).keys()].filter(c => !mine.includes(c) && !board.includes(c)); let w = 0;
  for (let t = 0; t < times; t++) {
    const need = 5 - board.length + 2 * k;
    for (let i = 0; i < need; i++) { const j = i + Math.floor(Math.random() * (rest.length - i)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const b = [...board, ...rest.slice(2 * k, need)], me = best([...mine, ...b]); let tie = 1, ok = true;
    for (let i = 0; i < k && ok; i++) { const v = best([rest[2 * i], rest[2 * i + 1], ...b]); if (v > me) ok = false; else if (v === me) tie++; }
    if (ok) w += 1 / tie;
  }
  return w / times;
}

G.add({
  id: 'poker', name: 'Poker', desc: "Texas Hold'em, đấu 1–3 máy",
  art: G.card(3) + G.card(51) + G.card(47),
  o: { seats: 4, humans: 1, score: [0, 0, 0, 0], stake: 10, dealer: 0 }, s: null, soft: ['stake'], cap: CAP,
  rules: { five, best, title, chance },

  fix() { this.o.humans = Math.min(this.o.humans, this.o.seats); this.o.score = [0, 0, 0, 0]; this.o.dealer = 0; },
  fresh() {
    G.chip.fit(this, 'stake', CAP);
    const n = this.o.seats, d = G.deck(), D = this.o.dealer = (this.o.dealer + 1) % n, sb = n === 2 ? D : (D + 1) % n, bb = (sb + 1) % n, big = this.o.stake;
    const z = () => Array(n).fill(0);
    const s = this.s = { h: Array.from({ length: n }, () => d.splice(0, 2)), deck: d, board: [], bet: z(), put: z(), fold: z(), acted: z(), D, turn: bb, cur: big, minr: big, stake: big, end: null, show: false, last: Array(n).fill(''), log: '', eye: this.o.humans > 1 ? -1 : 0, cover: false };
    this.pay(sb, big / 2); this.pay(bb, big);
    s.log = `${G.seat(this.o, sb)} đặt mù ${big / 2}, ${G.seat(this.o, bb)} đặt mù ${big}.`;
    this.next();
  },
  pay(i, n) { const s = this.s; s.bet[i] += n; s.put[i] += n; },
  left(i) { return this.s.stake * CAP - this.s.put[i]; },
  pot() { return this.s.put.reduce((a, b) => a + b, 0); },
  // Các mức tố hợp lệ, tính theo tổng cược của mình trong vòng này
  raises(i) {
    const s = this.s, all = s.bet[i] + this.left(i), min = s.cur + s.minr, call = s.cur - s.bet[i], pot = this.pot() + call;
    if (all <= s.cur) return [];
    const r5 = x => Math.round(x / 5) * 5, l = [min, r5(s.cur + pot / 2), r5(s.cur + pot)].filter(x => x >= min && x < all);
    return [...new Set([...l, all])].sort((a, b) => a - b);
  },
  resume() {
    const s = this.s;
    if (s.end || G.human(this.o, s.turn)) return;
    G.later(() => { this.bot(); G.draw(); G.save(); this.resume(); }, !G.net && this.o.humans === 1 && s.fold[0] ? 450 : 900);
  },
  bot() {
    const s = this.s, i = s.turn, k = s.fold.filter(f => !f).length - 1, p = chance(s.h[i], s.board, k), fair = 1 / (k + 1);
    const call = Math.min(s.cur - s.bet[i], this.left(i)), odds = call / (this.pot() + call), r = this.raises(i), x = Math.random();
    const strong = p > fair * 1.55 || p > .8, hot = s.cur > s.stake * 6;
    if (r.length && ((strong && x < (hot ? .3 : .65)) || (!call && x < .07))) return this.play('raise', p > .85 && x < .15 ? r[r.length - 1] : r[Math.min(r.length > 1 ? r.length - 2 : 0, x < .3 ? 1 : 0)]);
    if (!call || p > odds + (hot ? .08 : .02)) return this.play('call');
    this.play('fold');
  },
  play(a, v) {
    const s = this.s, i = s.turn, w = G.seat(this.o, i), call = Math.min(s.cur - s.bet[i], this.left(i));
    if (a === 'fold') { s.fold[i] = 1; s.last[i] = 'Bỏ bài'; }
    else if (a === 'call') { this.pay(i, call); s.last[i] = call ? `Theo ${call}` : 'Xem'; }
    else {
      v = +v; if (!this.raises(i).includes(v)) return;
      this.pay(i, v - s.bet[i]); s.minr = Math.max(s.minr, v - s.cur); s.cur = v; s.acted.fill(0); s.last[i] = `Tố tới ${v}`;
    }
    if (!this.left(i)) s.last[i] = 'Tất tay';
    s.acted[i] = 1; s.log = `${w}: ${s.last[i].toLowerCase()}.`; this.next();
  },
  next() {
    const s = this.s, n = s.h.length, live = s.h.map((_, i) => i).filter(i => !s.fold[i]);
    if (live.length === 1) return this.finish(live, false);
    for (let k = 1; k <= n; k++) {
      const j = (s.turn + k) % n;
      if (!s.fold[j] && this.left(j) && (!s.acted[j] || s.bet[j] < s.cur)) { if (s.board.length || s.cur > s.bet[j] || live.length > 1) { s.turn = j; return G.pass(this, j); } }
    }
    if (s.board.length === 5) return this.finish(live, true);
    // Vòng mới; nếu tất cả đã tất tay thì lật hết bài chung
    const run = live.filter(i => this.left(i)).length < 2;
    do s.board.push(...s.deck.splice(0, s.board.length ? 1 : 3)); while (run && s.board.length < 5);
    if (run) return this.finish(live, true);
    s.bet.fill(0); s.acted.fill(0); s.cur = 0; s.minr = s.stake; s.last = s.last.map((t, i) => s.fold[i] ? t : ''); s.turn = s.D;
    this.next();
  },
  finish(live, show) {
    const s = this.s, pot = this.pot(), v = live.map(i => show ? best([...s.h[i], ...s.board]) : 1), top = Math.max(...v), win = live.filter((_, k) => v[k] === top);
    win.sort((a, b) => (a - s.D - 1 + 4) % 4 - (b - s.D - 1 + 4) % 4);
    const each = Math.floor(pot / win.length);
    s.gain = s.put.map(x => -x); win.forEach((i, k) => { s.gain[i] += each + (k ? 0 : pot - each * win.length); });
    s.gain.forEach((x, i) => { this.o.score[i] += x; });
    s.show = show; s.cover = false;
    s.end = { win, text: `${win.map(i => G.seat(this.o, i)).join(', ')} ${win.length > 1 ? 'chia' : 'ăn'} ${pot} chip${show ? ' với ' + title(top).toLowerCase() : ', mọi người đã bỏ bài'}.` };
  },
  act(a, v) {
    const s = this.s;
    if (a === 'open') s.cover = false;
    else if (s.end || s.cover || s.turn >= this.o.humans) return;
    else if (['fold', 'call', 'raise'].includes(a)) this.play(a, v);
    G.draw(); this.resume();
  },
  view() {
    const { s, o } = this, me = Math.max(0, s.eye), mine = !s.end && s.turn === me;
    const opts = G.panel(G.seatOpts(o) + (s.end || G.net ? '' : G.chip.row(this, 'stake', CAP)), [
      'Mỗi người 2 lá riêng, dùng chung 5 lá trên bàn. Ai ghép được bộ 5 lá mạnh nhất thì ăn cả pot; bằng nhau thì chia.',
      'Mạnh dần: mậu thầu, đôi, hai đôi, sám cô, sảnh, thùng, cù lũ, tứ quý, thùng phá sảnh.',
      'Có 4 vòng cược: trước khi lật bài, sau 3 lá chung, sau lá thứ 4, sau lá thứ 5.',
      'Xem: không thêm chip. Theo: đặt bằng người trước. Tố: đặt cao hơn. Bỏ: thôi ván này.',
      `Mức cược là mù lớn, mù nhỏ bằng nửa. Mỗi ván mất tối đa ${CAP} lần mức cược.`,
      'Chữ D là người chia bài, đổi sau mỗi ván.'], true);
    if (s.cover) return G.cover(o, me) + opts;
    const seat = i => {
      const open = s.show && !s.fold[i];
      return `<section class="seat ${!s.end && s.turn === i ? 'now' : ''} ${s.fold[i] ? 'out' : ''}"><h3><span>${G.seat(o, i)}${s.D === i ? ' <span class="dealer" title="Chia bài">D</span>' : ''}</span></h3>
        <div class="cs">${s.h[i].map(c => open ? G.card(c, 'm') : G.back('m')).join('')}</div>
        <p class="dim">${open ? title(best([...s.h[i], ...s.board])) + '<br>' : ''}${s.end ? `${G.pts(s.gain[i])} chip` : `${s.last[i] || (s.turn === i ? 'Đang nghĩ…' : 'Chờ')}<br>Đã đặt ${s.put[i]}`}</p></section>`;
    };
    const call = Math.min(s.cur - s.bet[me], this.left(me)), all = s.bet[me] + this.left(me), r = mine ? this.raises(me) : [];
    const msg = s.end ? s.end.text : mine ? (call ? `Lượt bạn: theo ${call} chip, tố hay bỏ?` : 'Lượt bạn: xem hay tố?') : `${G.seat(o, s.turn)} đang nghĩ…`;
    const now = s.board.length ? title(best([...s.h[me], ...s.board])) : G.r(s.h[me][0]) === G.r(s.h[me][1]) ? 'Đôi' : '';
    return `<div class="seats row">${s.h.map((_, i) => i === me ? '' : seat(i)).join('')}</div>
      <div class="mid felt"><div class="cs">${[0, 1, 2, 3, 4].map(k => k < s.board.length ? G.card(s.board[k], 'big') : '<span class="c big slot"></span>').join('')}</div><p class="pot">${G.chip.coin} Pot ${G.chip.fmt(this.pot())}</p></div>
      <p class="msg" aria-live="polite">${msg}</p>
      <div class="mine ${s.fold[me] ? 'out' : ''}"><div class="cs">${s.h[me].map(c => G.card(c, 'big')).join('')}</div><p>${s.D === me ? '<span class="dealer" title="Chia bài">D</span> ' : ''}<b>${s.fold[me] ? 'Đã bỏ bài' : now}</b><br><span class="dim">Đã đặt ${s.put[me]}, còn ${this.left(me)}<br>${s.end ? `Ván này ${G.pts(s.gain[me])} chip` : `Thắng thua ${G.pts(o.score[me])} chip`}</span></p></div>
      ${s.end ? `<div class="bar">${G.btn('new', 'Chia ván tiếp')}</div>${G.chip.row(this, 'stake', CAP)}` : s.fold[me] ? '' : `
      <div class="bar">${G.btn('call', call ? `Theo ${call}` : 'Xem', !mine)}${G.btn('fold', 'Bỏ bài', !mine, true)}</div>
      <div class="bar">${r.map(x => G.btn('raise', x === all ? `Tất tay ${x}` : `Tố tới ${x}`, false, true, x)).join('')}</div>`}
      ${opts}`;
  }
});
}
