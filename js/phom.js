// Phỏm (tá lả): mỗi ghế đánh 4 lượt, lượt cuối hạ phỏm và gửi bài.
{
const TURNS = 4;
const sum = h => h.reduce((t, c) => t + G.r(c), 0);

function melds(h) {
  const out = [];
  for (let r = 1; r <= 13; r++) {
    const g = h.filter(c => G.r(c) === r);
    if (g.length >= 3) out.push(g);
    if (g.length === 4) g.forEach(x => out.push(g.filter(c => c !== x)));
  }
  for (let su = 0; su < 4; su++) for (let r = 1; r <= 11; r++) {
    const run = [];
    for (let k = r; k <= 13; k++) {
      const c = (k - 1) * 4 + su;
      if (!h.includes(c)) break;
      run.push(c);
      if (run.length >= 3) out.push([...run]);
    }
  }
  return out;
}
// Chia bài thành phỏm sao cho phần lẻ ít nhất; mọi cây đã ăn phải nằm trong phỏm. Không chia được: null.
function solve(h, eaten = [], cost = sum) {
  let best = null;
  const all = melds(h);
  const go = (rest, from, used) => {
    if (eaten.every(c => !rest.includes(c))) {
      const v = cost(rest);
      if (!best || v < best.v) best = { v, melds: [...used], dead: rest };
    }
    for (let i = from; i < all.length; i++)
      if (all[i].every(c => rest.includes(c))) go(rest.filter(c => !all[i].includes(c)), i + 1, [...used, all[i]]);
  };
  go(h, 0, []);
  return best;
}
const canEat = (h, eaten, c) => !!solve([...h, c], [...eaten, c]);
const canDrop = (h, eaten, c) => !eaten.includes(c) && !!solve(h.filter(x => x !== c), eaten);
const isU = (h, eaten) => { const r = solve(h, eaten, d => d.length); return r && r.dead.length <= 1 ? r : null; };

// Bài lẻ còn cơ thành phỏm thì đáng giữ hơn
function botDrop(h, eaten) {
  const val = rest => solve(rest, eaten, d => d.reduce((t, c) => {
    const near = rest.filter(x => x !== c && (G.r(x) === G.r(c) || (G.su(x) === G.su(c) && Math.abs(G.r(x) - G.r(c)) <= 2))).length;
    return t + G.r(c) - near * 3.5;
  }, 0)).v;
  let best = -1, bv = Infinity;
  for (const c of h) if (canDrop(h, eaten, c)) { const v = val(h.filter(x => x !== c)); if (v < bv) { bv = v; best = c; } }
  return best;
}
function fits(m, c) {
  if (G.r(m[0]) === G.r(m[1])) return G.r(c) === G.r(m[0]);
  const rs = m.map(G.r);
  return G.su(c) === G.su(m[0]) && (G.r(c) === Math.min(...rs) - 1 || G.r(c) === Math.max(...rs) + 1);
}

G.add({
  id: 'phom', name: 'Phỏm', desc: 'Đấu 1–3 máy, ăn cây, gửi bài, ù',
  art: G.card(26, '') + G.card(27, '') + G.card(24, ''),
  o: { seats: 4, humans: 1, score: [0, 0, 0, 0], first: 0, stake: 10 }, s: null, soft: ['stake'],
  rules: { solve, canEat, canDrop, isU, botDrop, fits, TURNS },

  fix() { this.o.humans = Math.min(this.o.humans, this.o.seats); this.o.score = [0, 0, 0, 0]; this.o.first = 0; },
  fresh() {
    G.chip.fit(this, 'stake');
    const n = this.o.seats, d = G.deck(), first = this.o.first % n;
    this.s = {
      p: Array.from({ length: n }, (_, i) => ({ h: d.splice(0, i === first ? 10 : 9), eaten: [], out: [], laid: null, turns: 0, dead: null })),
      deck: d, turn: first, phase: 'drop', last: null, sel: -1, eye: this.o.humans > 1 ? -1 : 0, cover: false, end: null, log: '', order: [], stake: this.o.stake
    };
    G.pass(this, first);
    this.checkU();
  },
  resume() {
    const s = this.s;
    if (s.end || G.human(this.o, s.turn)) return;
    G.later(() => { this.bot(); G.draw(); G.save(); this.resume(); }, 750);
  },
  bot() {
    const s = this.s, p = s.p[s.turn];
    if (s.phase === 'draw') { if (s.last && canEat(p.h, p.eaten, s.last.c)) this.eat(); else this.pull(); }
    else this.drop(botDrop(p.h, p.eaten));
  },
  get stake() { return this.s.stake || 10; },
  pay(from, to, k) { this.o.score[from] -= k * this.stake; this.o.score[to] += k * this.stake; },
  pull() { const s = this.s; s.p[s.turn].h.push(s.deck.pop()); s.phase = 'drop'; s.log = `${G.seat(this.o, s.turn)} bốc bài.`; this.checkU(); },
  eat() {
    const s = this.s, p = s.p[s.turn], { c, by } = s.last;
    p.h.push(c); p.eaten.push(c); s.p[by].out.pop();
    const k = s.p[by].turns === TURNS ? 4 : 1;
    this.pay(by, s.turn, k);
    s.log = `${G.seat(this.o, s.turn)} ăn ${G.label(c)} của ${G.seat(this.o, by)} (+${k * this.stake} chip).`;
    s.last = null; s.phase = 'drop'; this.checkU();
  },
  checkU() {
    const s = this.s, i = s.turn, p = s.p[i];
    if (p.h.length < 10) return;
    const u = isU(p.h, p.eaten);
    if (!u) return;
    p.laid = u.melds; p.dead = u.dead;
    s.p.forEach((_, j) => { if (j !== i) this.pay(j, i, 5); });
    this.finish(i, `${G.seat(this.o, i)} ù! Mỗi người trả ${5 * this.stake} chip.`);
  },
  drop(c) {
    const s = this.s, i = s.turn, p = s.p[i];
    p.h = p.h.filter(x => x !== c); p.out.push(c); p.turns++;
    s.last = { c, by: i }; s.sel = -1; s.log = `${G.seat(this.o, i)} đánh ${G.label(c)}.`;
    if (p.turns === TURNS) this.lay(i);
    s.turn = (i + 1) % s.p.length; s.phase = 'draw';
    if (s.p[s.turn].turns === TURNS) return this.settle();
    G.pass(this, s.turn);
  },
  lay(i) {
    const s = this.s, p = s.p[i], r = solve(p.h, p.eaten);
    p.laid = r.melds.map(m => [...m]); p.dead = r.dead; s.order.push(i);
    if (!p.laid.length) return;
    for (let again = true; again;) {
      again = false;
      for (const c of p.dead) {
        const m = s.p.flatMap((q, j) => j !== i && q.laid || []).find(m => fits(m, c));
        if (m) { m.push(c); m.sort((a, b) => a - b); p.dead = p.dead.filter(x => x !== c); again = true; break; }
      }
    }
  },
  settle() {
    const s = this.s, mom = i => !s.p[i].laid.length;
    const rank = [...s.order].sort((a, b) => (mom(a) - mom(b)) || (mom(a) ? 0 : sum(s.p[a].dead) - sum(s.p[b].dead)) || s.order.indexOf(a) - s.order.indexOf(b));
    rank.forEach((i, k) => { if (k) this.pay(i, rank[0], mom(i) ? 4 : k); });
    this.finish(rank[0], `${G.seat(this.o, rank[0])} nhất ván này.`);
  },
  finish(win, text) { const s = this.s; s.end = { win, text }; s.cover = false; this.o.first = win; },

  act(a, v) {
    const s = this.s, p = s.p[s.turn];
    if (a === 'open') s.cover = false;
    else if (s.end || s.cover || s.turn >= this.o.humans) return;
    else if (a === 'pick') s.sel = s.sel === +v ? -1 : +v;
    else if (a === 'pull' && s.phase === 'draw') this.pull();
    else if (a === 'eat' && s.phase === 'draw' && s.last && canEat(p.h, p.eaten, s.last.c)) this.eat();
    else if (a === 'drop' && s.phase === 'drop' && s.sel >= 0 && canDrop(p.h, p.eaten, s.sel)) this.drop(s.sel);
    G.draw(); this.resume();
  },
  view() {
    const { s, o } = this, me = Math.max(0, s.eye), mine = !s.end && s.turn === me && me < o.humans;
    const seat = (p, i) => {
      const mom = p.laid && !p.laid.length;
      const state = p.dead ? (mom ? 'móm' : `lẻ ${sum(p.dead)} điểm`) : `${p.h.length} lá`;
      const dead = p.dead || (s.end ? p.h : null);
      return `<section class="seat ${!s.end && s.turn === i ? 'now' : ''}"><h3><span>${G.seat(o, i)}</span><span>${G.pts(o.score[i])}</span></h3>
        <p class="dim">${state}${p.eaten.length ? ` · đã ăn ${p.eaten.map(c => G.label(c)).join(' ')}` : ''}</p>
        ${p.laid && p.laid.length ? `<div class="cs">${p.laid.map(m => `<span class="cs tight">${m.map(c => G.card(c, 'm')).join('')}</span>`).join('')}</div>` : ''}
        ${s.end && dead && dead.length ? `<p class="dim">Bài lẻ</p><div class="cs">${dead.map(c => G.card(c, 'm')).join('')}</div>` : ''}
        ${!s.end && p.out.length ? `<p class="dim">Đã đánh</p><div class="cs">${p.out.map(c => G.card(c, 'm')).join('')}</div>` : ''}</section>`;
    };
    const opts = G.panel(G.seatOpts(o) + (s.end || G.net ? '' : G.chip.row(this, 'stake')), [
      'Phỏm là 3–4 lá cùng số, hoặc từ 3 lá liên tiếp cùng chất. A nhỏ nhất, K lớn nhất.',
      'Tới lượt: bốc một lá hoặc ăn lá vừa đánh nếu ghép được phỏm, rồi đánh ra một lá.',
      'Mỗi người đánh 4 lượt. Đánh xong lượt 4, máy tự hạ phỏm và gửi bài lẻ giúp bạn.',
      'Ít điểm lẻ nhất là thắng. Nhì trả 1 lần mức cược, ba trả 2, bét trả 3, móm (không có phỏm) trả 4.',
      'Bị ăn trả 1 lần mức cược, bị ăn ở lượt cuối trả 4. Ù được mỗi người trả 5.',
      'Bản này không tính chuyển lượt khi ăn, tái gửi và luật đền.'], true);
    if (s.cover) return G.cover(o, me) + opts;
    const p = s.p[me], r = solve(p.h, p.eaten) || { melds: [], dead: p.h };
    const order = [...r.melds.flat(), ...[...r.dead].sort((a, b) => a - b)], inMeld = new Set(r.melds.flat());
    let msg = s.end ? s.end.text : s.turn !== me ? `${G.seat(o, s.turn)} đang nghĩ…`
      : s.phase === 'draw' ? 'Lượt bạn: bốc hoặc ăn.' : s.sel >= 0 && !canDrop(p.h, p.eaten, s.sel) ? 'Lá này phải giữ cho phỏm đã ăn.' : 'Chọn một lá để đánh.';
    return `${s.end ? `<p class="msg" aria-live="polite">${msg}</p><div class="bar">${G.btn('new', 'Chia ván tiếp')}</div>${G.chip.row(this, 'stake')}` : ''}<div class="seats ${s.end ? "" : "row"}">${s.p.map((q, i) => i === me && !s.end ? '' : seat(q, i)).join('')}</div>
      ${s.end ? '' : `<div class="mid"><div>${G.back()}<p class="dim">Còn ${s.deck.length} lá</p></div>${s.last ? `<div>${G.card(s.last.c)}<p class="dim">Vừa đánh</p></div>` : ''}</div>`}
      <p class="dim">${s.log}</p>${s.end ? '' : `<p class="msg" aria-live="polite">${msg}</p>`}
      ${s.end ? '' : `
      <div class="bar">${s.phase === 'draw' && mine
        ? G.btn('pull', 'Bốc bài') + G.btn('eat', s.last ? `Ăn ${G.label(s.last.c)}` : 'Ăn', !s.last || !canEat(p.h, p.eaten, s.last.c), true)
        : G.btn('drop', 'Đánh', !mine || s.sel < 0 || !canDrop(p.h, p.eaten, s.sel))}</div>
      ${p.dead ? '' : `<div class="hand">${order.map(c => G.card(c, (c === s.sel ? 'on ' : '') + (inMeld.has(c) ? 'eat' : ''), 'pick')).join('')}</div>
      <p class="dim">Viền vàng là lá đã vào phỏm. ${G.seat(o, me)}: ${G.pts(o.score[me])} chip, cược ${this.stake}, bài lẻ ${sum(r.dead)}, đã đánh ${p.turns}/4 lượt.</p>`}
      ${p.dead ? seat(p, me) : p.out.length ? `<div><p class="dim">Bạn đã đánh</p><div class="cs">${p.out.map(c => G.card(c, 'm')).join('')}</div></div>` : ''}`}
      ${opts}`;
  }
});
}
