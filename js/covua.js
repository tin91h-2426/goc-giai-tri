// Cờ vua đủ luật. Ô 0 = a8, 63 = h1. Quân trắng chữ hoa, đen chữ thường.
{
const START = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';
const white = p => p >= 'A' && p <= 'Z', KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const DI = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ST = [[1, 0], [-1, 0], [0, 1], [0, -1]], AL = [...DI, ...ST];
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const pos = () => ({ b: [...START], w: true, c: 'KQkq', ep: -1, h: 0 });

function hit(b, sq, byW) {
  const x = sq & 7, y = sq >> 3, is = (r, c, t) => r >= 0 && c >= 0 && r < 8 && c < 8 && b[r * 8 + c] === (byW ? t.toUpperCase() : t);
  const d = byW ? 1 : -1;
  if (is(y + d, x - 1, 'p') || is(y + d, x + 1, 'p')) return true;
  for (const [r, c] of KN) if (is(y + r, x + c, 'n')) return true;
  for (const [r, c] of AL) if (is(y + r, x + c, 'k')) return true;
  for (const [l, t] of [[DI, 'b'], [ST, 'r']]) for (const [r, c] of l)
    for (let i = y + r, j = x + c; i >= 0 && j >= 0 && i < 8 && j < 8; i += r, j += c) {
      const p = b[i * 8 + j]; if (p === '.') continue;
      if (white(p) === byW && (p.toLowerCase() === t || p.toLowerCase() === 'q')) return true;
      break;
    }
  return false;
}
const check = (P, w = P.w) => hit(P.b, P.b.indexOf(w ? 'K' : 'k'), !w);
// Nước đi [từ, tới, phong]; chưa xét vua mình có bị chiếu không
function gen(P) {
  const { b, w } = P, out = [];
  for (let f = 0; f < 64; f++) {
    const p = b[f]; if (p === '.' || white(p) !== w) continue;
    const x = f & 7, y = f >> 3, t = p.toLowerCase();
    if (t === 'p') {
      const d = w ? -1 : 1, add = to => { if (to >> 3 === (w ? 0 : 7)) for (const q of 'qrbn') out.push([f, to, q]); else out.push([f, to, '']); };
      if (b[f + 8 * d] === '.') { add(f + 8 * d); if (y === (w ? 6 : 1) && b[f + 16 * d] === '.') add(f + 16 * d); }
      for (const c of [-1, 1]) if (x + c >= 0 && x + c < 8) { const to = f + 8 * d + c; if (to === P.ep || (b[to] !== '.' && white(b[to]) !== w)) add(to); }
      continue;
    }
    const slide = t === 'b' || t === 'r' || t === 'q';
    for (const [r, c] of t === 'n' ? KN : t === 'b' ? DI : t === 'r' ? ST : AL)
      for (let i = y + r, j = x + c; i >= 0 && j >= 0 && i < 8 && j < 8; i += r, j += c) {
        const o = b[i * 8 + j]; if (o === '.' || white(o) !== w) out.push([f, i * 8 + j, '']);
        if (o !== '.' || !slide) break;
      }
    if (t === 'k' && f === (w ? 60 : 4) && !hit(b, f, !w)) {
      if (P.c.includes(w ? 'K' : 'k') && b[f + 1] === '.' && b[f + 2] === '.' && !hit(b, f + 1, !w)) out.push([f, f + 2, '']);
      if (P.c.includes(w ? 'Q' : 'q') && b[f - 1] === '.' && b[f - 2] === '.' && b[f - 3] === '.' && !hit(b, f - 1, !w)) out.push([f, f - 2, '']);
    }
  }
  return out;
}
const LOSE = { 0: 'q', 7: 'k', 56: 'Q', 63: 'K', 4: 'kq', 60: 'KQ' };
function make(P, [f, t, q]) {
  const b = P.b.slice(), p = b[f], k = p.toLowerCase(), eat = b[t] !== '.';
  b[t] = q ? (P.w ? q.toUpperCase() : q) : p; b[f] = '.';
  if (k === 'p' && t === P.ep) b[t + (P.w ? 8 : -8)] = '.';
  if (k === 'k' && Math.abs(t - f) === 2) { const r = t > f ? f + 3 : f - 4; b[(f + t) / 2] = b[r]; b[r] = '.'; }
  let c = P.c; for (const s of [f, t]) if (LOSE[s]) for (const z of LOSE[s]) c = c.replace(z, '');
  return { b, w: !P.w, c, ep: k === 'p' && Math.abs(t - f) === 16 ? (f + t) / 2 : -1, h: k === 'p' || eat ? 0 : P.h + 1 };
}
const legal = P => gen(P).filter(m => !check(make(P, m), P.w));
// Thế cờ để đếm lặp; ô bắt tốt qua đường chỉ tính khi thật sự bắt được
const keyOf = P => P.b.join('') + P.w + P.c + (P.ep >= 0 && legal(P).some(m => m[1] === P.ep && P.b[m[0]].toLowerCase() === 'p') ? P.ep : '');
function dead(b) {
  const l = b.map((p, i) => [p.toLowerCase(), (i >> 3) + (i & 7) & 1]).filter(x => x[0] !== '.' && x[0] !== 'k');
  return !l.length || (l.length === 1 && 'nb'.includes(l[0][0])) || (l.every(x => x[0] === 'b') && l.every(x => x[1] === l[0][1]));
}

// ── máy ──
function rate(P) {
  let v = 0, big = 0;
  for (const p of P.b) if (p !== '.' && !'pPkK'.includes(p)) big += VAL[p.toLowerCase()];
  for (let i = 0; i < 64; i++) {
    const p = P.b[i]; if (p === '.') continue;
    const w = white(p), k = p.toLowerCase(), y = w ? 7 - (i >> 3) : i >> 3, x = i & 7, mid = 6 - Math.abs(x - 3.5) - Math.abs((i >> 3) - 3.5);
    let s = VAL[k];
    if (k === 'p') s += [0, 0, 4, 10, 20, 40, 80, 0][y] + (x > 1 && x < 6 && y > 1 ? 9 * (y - 1 > 2 ? 2 : y - 1) : 0);
    else if (k === 'n') s += mid * 9 - 20; else if (k === 'b') s += mid * 5 - 10 + (y ? 8 : 0);
    else if (k === 'q') s += mid * 2; else if (k === 'r') s += y === 6 ? 18 : (x === 3 || x === 4) ? 6 : 0;
    else s += big > 2600 ? (y ? -28 * y : (x > 5 || x < 3) ? 22 : -6) : mid * 9;
    v += w ? s : -s;
  }
  return P.w ? v : -v;
}
let stopAt = 0, count = 0;
const order = (P, l) => l.map(m => [m, (P.b[m[1]] !== '.' ? 10 * VAL[P.b[m[1]].toLowerCase()] - VAL[P.b[m[0]].toLowerCase()] + 1000 : 0) + (m[2] === 'q' ? 900 : 0)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
function dig(P, d, a, b, ply) {
  if (!(++count & 255) && performance.now() > stopAt) throw 0;
  const chk = check(P);
  if (chk && ply < 12) d = Math.max(d, 1);
  if (d <= 0) { const s = rate(P); if (s >= b || ply > 14) return s; if (s > a) a = s; }
  let any = false, top = d <= 0 ? a : -1e6;
  for (const m of order(P, gen(P))) {
    if (d <= 0 && P.b[m[1]] === '.' && m[2] !== 'q') continue;
    const Q = make(P, m); if (check(Q, P.w)) continue;
    any = true;
    const v = -dig(Q, d - 1, -b, -a, ply + 1);
    if (v > top) top = v; if (v > a) a = v; if (a >= b) break;
  }
  if (!any && d > 0) return chk ? -1e5 + ply : 0;
  return top;
}
function think(P, level, keys = [], ms = 900) {
  const root = legal(P), noise = { easy: 130, mid: 25, hard: 4 }[level], max = { easy: 1, mid: 2, hard: 5 }[level];
  let l = root.map(m => ({ m, r: Math.random() * noise, v: 0 })); stopAt = performance.now() + ms;
  try {
    for (let d = 1; d <= max; d++) {
      const out = [];
      for (const x of l) {
        const Q = make(P, x.m);
        out.push({ ...x, v: (keys.length && keys.includes(keyOf(Q)) ? 0 : -dig(Q, d - 1, -1e6, 1e6, 1)) + x.r });
      }
      l = out.sort((a, b) => b.v - a.v);
      if (l[0].v > 9e4) break;
    }
  } catch (e) { if (e !== 0) throw e; }
  return l[0].m;
}

const BASE = '<path d="M10 40h25v-4H10z"/>', SHAPE = {
  p: '<circle cx="22.5" cy="14" r="6"/><path d="M16.500 20h12l-2.500 3c1 5 3 9 5 13H14c2-4 4-8 5-13z"/>',
  r: '<path d="M11 8h5.500v4H20V8h5v4h3.500V8H34v9l-4 3v12l3 4H12l3-4V20l-4-3z"/>',
  b: '<circle cx="22.500" cy="7" r="2.800"/><path d="M22.500 9.500c5.500 4 8.500 8.500 8.500 13 0 3-2 5-4.500 6l2.500 7.500H16l2.500-7.500c-2.500-1-4.500-3-4.500-6 0-4.500 3-9 8.500-13z"/><path d="M22.500 15v8M19 19h7" fill="none"/>',
  n: '<path d="M13 36c0-8 8-9 9-16-3 1-5 3-7 5-2 2-6 0-6-4 2-4 4-9 8-12l1-5 5 4c8 1 13 8 12 18 0 4-1 7 0 10z"/><circle cx="18.500" cy="15" r="1" class="dot"/>',
  q: '<path d="M7 13l5 15h21l5-15-7.500 8L29 9l-6.500 12L16 9l-1.500 12z"/><path d="M12 28h21l2 8H10z"/><circle cx="7" cy="12" r="2.500"/><circle cx="16" cy="8" r="2.500"/><circle cx="29" cy="8" r="2.500"/><circle cx="38" cy="12" r="2.500"/>',
  k: '<path d="M21 3h3v3.500h3.500v3H24V14h-3V9.500h-3.500v-3H21z"/><path d="M22.500 16c3-5 15-5 15 4 0 5-4 7-5 10l2 6h-24l2-6c-1-3-5-5-5-10 0-9 12-9 15-4z"/>'
};
const draw = p => `<svg class="pc ${white(p) ? 'pw' : 'pb'}" viewBox="0 0 45 45">${SHAPE[p.toLowerCase()]}${BASE}</svg>`;
const NAME = { p: 'tốt', r: 'xe', n: 'mã', b: 'tượng', q: 'hậu', k: 'vua' }, sqName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
const PRIZE = { easy: 20, mid: 50, hard: 150 };

G.add({
  id: 'covua', name: 'Cờ vua', desc: 'Đấu máy 3 mức, đủ luật',
  art: `<span class="men">${draw('N')}${draw('K')}${draw('q')}</span>`,
  o: { mode: 'easy', side: 1, score: [0, 0, 0], chips: [0, 0, 0, 0], stake: 20, flip: 1 }, s: null, soft: ['stake'],
  rules: { pos, legal, make, think, check, keyOf, dead },

  fix(k) { if (k === 'mode') this.o.score = [0, 0, 0]; },
  ai() { return G.net || this.o.mode === 'two' ? 0 : 3 - this.o.side; },
  fresh() {
    const P = pos();
    if (G.net) this.o.flip ^= 1; // online: đổi bên sau mỗi ván
    this.s = { P, turn: 1, m: [], keys: [keyOf(P)], win: 0, why: '', sel: -1, promo: null, stake: this.o.stake, prize: 0, flip: G.net ? this.o.flip : 0 };
  },
  seatOf: (s, side) => (side - 1) ^ (s.flip || 0),
  resume() {
    const s = this.s;
    if (s.win || (G.net ? G.human(this.o, this.seatOf(s, s.turn)) : s.turn !== this.ai())) return;
    G.later(() => { this.play(think(s.P, G.net ? 'mid' : this.o.mode, s.keys)); G.draw(); G.save(); this.resume(); }, 400);
  },
  play(m) {
    const s = this.s;
    s.P = make(s.P, m); s.m.push(m); s.keys.push(keyOf(s.P)); s.turn = s.P.w ? 1 : 2; s.sel = -1; s.promo = null;
    const k = s.keys[s.keys.length - 1];
    if (!legal(s.P).length) check(s.P) ? this.finish(3 - s.turn, 'chiếu hết') : this.finish(3, 'hết nước đi');
    else if (dead(s.P.b)) this.finish(3, 'không đủ quân để chiếu hết');
    else if (s.P.h >= 100) this.finish(3, '50 nước không ăn quân, không đi tốt');
    else if (s.keys.filter(x => x === k).length >= 3) this.finish(3, 'thế cờ lặp 3 lần');
  },
  finish(win, why) {
    const s = this.s, c = this.o.chips, ai = this.ai();
    s.win = win; s.why = why; this.o.score[win - 1]++;
    if (win === 3) return;
    if (G.net) { c[this.seatOf(s, win)] += s.stake; c[this.seatOf(s, 3 - win)] -= s.stake; }
    else if (ai && win !== ai) { s.prize = PRIZE[this.o.mode]; c[0] += s.prize; }
  },
  undo() {
    const s = this.s, ai = this.ai(); clearTimeout(G.timer);
    if (s.win) { this.o.score[s.win - 1]--; this.o.chips[0] -= s.prize; s.prize = 0; if (s.why === 'xin thua') { s.win = 0; return; } }
    const l = s.m.slice(0, -1); if (ai) while (l.length && l.length % 2 + 1 === ai) l.pop();
    s.win = 0; s.P = pos(); s.keys = [keyOf(s.P)]; s.m = l; s.sel = -1; s.promo = null;
    for (const m of l) { s.P = make(s.P, m); s.keys.push(keyOf(s.P)); }
    s.turn = s.P.w ? 1 : 2;
  },
  // Chạm một ô: chọn quân, hoặc trả về nước đi "từ-tới-phong"
  tap(i) {
    const s = this.s, p = s.P.b[i]; s.promo = null;
    if (s.win) return '';
    if (p !== '.' && white(p) === s.P.w) { s.sel = s.sel === i ? -1 : i; return ''; }
    const l = legal(s.P).filter(m => m[0] === s.sel && m[1] === i);
    if (l.length > 1) { s.promo = i; return ''; }
    if (!l.length) { s.sel = -1; return ''; }
    return `${s.sel}-${i}-`;
  },
  act(a, v) {
    const s = this.s;
    if (a === 'undo' && s.m.length && !G.net) this.undo();
    else if (a === 'sq' || a === 'promo') {
      if (s.turn === this.ai()) return;
      const m = a === 'sq' ? this.tap(+v) : `${s.sel}-${s.promo}-${v}`;
      if (m) return this.act('move', m);
    } else if (a === 'move' && !s.win) { const m = legal(s.P).find(m => m.join('-') === v); if (!m) return; this.play(m); }
    else if (a === 'resign' && !s.win && s.turn !== this.ai()) this.finish(3 - s.turn, 'xin thua');
    G.draw(); this.resume();
  },
  view() {
    const { s, o } = this, ai = this.ai(), L = t => t === 1 ? 'Trắng' : 'Đen', last = s.m[s.m.length - 1] || [], chk = !s.win || s.why === 'chiếu hết' ? check(s.P) : false;
    const who = t => G.net ? `${G.seat(o, this.seatOf(s, t))} (${L(t).toLowerCase()})` : ai ? (t === ai ? 'Máy' : 'Bạn') : L(t);
    const me = G.net ? (this.seatOf(s, 1) === G.net.seat ? 1 : 2) : o.mode === 'two' ? 1 : o.side, mine = !s.win && (G.net ? s.turn === me : s.turn !== ai);
    const msg = s.win === 3 ? `Hòa: ${s.why}.` : s.win ? `${who(s.win)} thắng (${s.why})${G.net ? `, ăn ${s.stake} chip` : s.prize ? `, được ${s.prize} chip` : ''}!`
      : `${chk ? 'Chiếu tướng! ' : ''}${ai && s.turn === ai ? 'Máy đang nghĩ…' : `Lượt ${ai ? 'bạn' : who(s.turn)}.`}`;
    const to = new Set(mine && s.sel >= 0 ? legal(s.P).filter(m => m[0] === s.sel).map(m => m[1]) : []);
    const cells = [...Array(64).keys()]; if (me === 2) cells.reverse();
    return `<div class="opt" style="padding:0"><p class="msg" aria-live="polite">${msg}</p><p class="dim">Trắng ${o.score[0]} · Đen ${o.score[1]} · hòa ${o.score[2]}</p></div>
      <div class="chess">${cells.map(i => { const p = s.P.b[i]; return `<button data-a="sq" data-v="${i}" class="${((i >> 3) + i) & 1 ? 'd' : 'l'}${last[0] === i || last[1] === i ? ' was' : ''}${s.sel === i ? ' on' : ''}${to.has(i) ? (p === '.' ? ' go' : ' eatable') : ''}${chk && p === (s.P.w ? 'K' : 'k') ? ' chk' : ''}" aria-label="${sqName(i)}${p === '.' ? '' : ` ${NAME[p.toLowerCase()]} ${white(p) ? 'trắng' : 'đen'}`}">${p === '.' ? '' : draw(p)}</button>`; }).join('')}</div>
      ${s.promo !== null && mine ? `<div class="mid"><p>Phong tốt thành:</p><div class="bar">${[...'qrbn'].map(q => `<button class="pick" data-a="promo" data-v="${q}" aria-label="${NAME[q]}">${draw(s.P.w ? q.toUpperCase() : q)}</button>`).join('')}</div></div>` : ''}
      <div class="bar">${s.win ? G.btn('new', 'Ván tiếp') : ''}${G.net ? '' : G.btn('undo', 'Đi lại', !s.m.length, true)}${s.win ? '' : G.btn('resign', 'Xin thua', !mine || s.m.length < 2, true)}</div>
      ${G.net ? G.chip.row(this, 'stake') : ''}
      ${G.panel(G.opt('Đối thủ', 'mode', [['easy', 'Máy dễ'], ['mid', 'Máy vừa'], ['hard', 'Máy khó'], ['two', '2 người']], o.mode) +
        (ai ? G.opt('Bạn cầm', 'side', [[1, 'Trắng, đi trước'], [2, 'Đen, đi sau']], o.side) : ''), [
        'Chạm quân rồi chạm ô muốn tới; ô đi được có chấm.',
        'Nhập thành: chạm vua rồi chạm ô cách hai ô về phía xe. Có bắt tốt qua đường và phong tốt.',
        'Chiếu hết là thắng. Hòa khi hết nước đi, thế cờ lặp 3 lần, 50 nước không ăn quân và không đi tốt, hoặc không đủ quân.',
        'Thắng máy dễ được 20 chip, vừa 50, khó 150; thua không mất. Online thì người thua trả mức cược, đổi bên mỗi ván.'], true)}`;
  }
});
}
