// Cờ caro: 5 quân liên tiếp. Quân 1 = X, 2 = O.
{
const X = '<svg class="x" viewBox="0 0 100 100"><path d="M18 18 82 82M82 18 18 82"/></svg>';
const O = '<svg class="o" viewBox="0 0 100 100"><circle cx="50" cy="50" r="34"/></svg>';
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
// Thế cờ trên một đường, điểm từ cao xuống thấp
const PAT = [['xxxxx', 1e6], ['.xxxx.', 1e5], ['xxxx.', 2e4], ['.xxxx', 2e4], ['xxx.x', 2e4], ['x.xxx', 2e4], ['xx.xx', 2e4],
  ['..xxx.', 6e3], ['.xxx..', 6e3], ['.xx.x.', 5e3], ['.x.xx.', 5e3], ['xxx..', 600], ['..xxx', 600], ['x.xx.', 500], ['.xx.x', 500], ['xx.x.', 500], ['.x.xx', 500],
  ['..xx..', 400], ['.xx..', 200], ['..xx.', 200], ['.x.x.', 150], ['xx...', 40], ['...xx', 40], ['..x..', 20], ['.x..', 8], ['..x.', 8]];

const at = (s, r, c) => r < 0 || c < 0 || r >= s.n || c >= s.n ? -1 : s.b[r * s.n + c];
function winLine(s, i, block) {
  const p = s.b[i], r = Math.floor(i / s.n), c = i % s.n;
  for (const [dr, dc] of DIRS) {
    const line = [i]; let a = 1, b = 1;
    for (; at(s, r + dr * a, c + dc * a) === p; a++) line.push((r + dr * a) * s.n + c + dc * a);
    for (; at(s, r - dr * b, c - dc * b) === p; b++) line.push((r - dr * b) * s.n + c - dc * b);
    const shut = at(s, r + dr * a, c + dc * a) === 3 - p && at(s, r - dr * b, c - dc * b) === 3 - p;
    if (line.length >= 5 && !(block && shut)) return line;
  }
  return null;
}
const rate = t => { const f = PAT.find(([p]) => t.includes(p)); return f ? f[1] : 0; };
function gain(s, i, p) {
  const r = Math.floor(i / s.n), c = i % s.n; let t = 0, big = 0;
  for (const [dr, dc] of DIRS) {
    let l = '';
    for (let k = -5; k <= 5; k++) { const v = k ? at(s, r + dr * k, c + dc * k) : p; l += v === p ? 'x' : v === 0 ? '.' : 'o'; }
    const d = rate(l) - rate(l.slice(0, 5) + '.' + l.slice(6));
    t += d; if (d >= 4500) big++;
  }
  return big > 1 ? t + 3e4 : t;
}
function think(s, p, easy) {
  const mid = Math.floor(s.n / 2) * (s.n + 1);
  if (!s.m.length) return mid;
  const near = new Set();
  for (const m of s.m) { const r = Math.floor(m / s.n), c = m % s.n; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (at(s, r + y, c + x) === 0) near.add((r + y) * s.n + c + x); }
  if (!near.size) return s.b.indexOf(0);
  const l = [...near].map(i => { const a = gain(s, i, p), d = gain(s, i, 3 - p); return { i, v: a >= 1e6 ? 1e8 : a + d * (easy ? .5 : .92) + Math.random() * (easy ? 80 : 3) }; }).sort((a, b) => b.v - a.v);
  if (!easy || l[0].v >= 1e8) return l[0].i;
  const top = l.slice(0, 4).filter(x => x.v >= l[0].v * .4);
  return top[Math.floor(Math.random() * top.length)].i;
}

G.add({
  id: 'caro', name: 'Cờ caro', desc: 'Đấu máy dễ hoặc khó',
  art: `<svg viewBox="0 0 170 108"><path d="M57 0V108M113 0V108M0 54H170" stroke="#fff6" stroke-width="3"/><g fill="none" stroke-width="10" stroke-linecap="round"><path d="M15 14 41 40M41 14 15 40M72 68 98 94M98 68 72 94M129 14 155 40M155 14 129 40" stroke="#ffd23f"/><circle cx="85" cy="27" r="14" stroke="#fff"/><circle cx="28" cy="81" r="14" stroke="#fff"/></g></svg>`,
  o: { mode: 'hard', side: 1, size: 12, block: 0, sure: 0, score: [0, 0, 0], chips: [0, 0, 0, 0], stake: 20 }, s: null, soft: ['sure', 'stake'],
  rules: { winLine, think },

  fix(k) { if (k === 'mode') this.o.score = [0, 0, 0]; },
  ai() { return this.o.mode === 'two' ? 0 : 3 - this.o.side; },
  fresh() { const n = this.o.size; this.s = { n, b: Array(n * n).fill(0), m: [], turn: 1, win: 0, stake: this.o.stake, prize: 0, line: [], ghost: -1 }; },
  resume() {
    const s = this.s;
    if (s.win || (G.net ? G.human(this.o, s.turn - 1) : s.turn !== this.ai())) return;
    G.later(() => { this.play(think(s, s.turn, this.o.mode === 'easy')); G.draw(); G.save(); }, 350);
  },
  play(i) {
    const s = this.s;
    s.b[i] = s.turn; s.m.push(i); s.ghost = -1;
    const l = winLine(s, i, this.o.block);
    if (l) { s.line = l; s.win = s.turn; } else if (s.m.length === s.b.length) s.win = 3;
    if (s.win && s.win < 3) {
      const c = this.o.chips, ai = this.ai();
      if (G.net) { c[s.win - 1] += s.stake; c[2 - s.win] -= s.stake; }
      else if (ai && s.win !== ai) { s.prize = this.o.mode === 'easy' ? 10 : 50; c[0] += s.prize; }
    }
    if (s.win) this.o.score[s.win - 1]++; else s.turn = 3 - s.turn;
  },
  undo() {
    const s = this.s, ai = this.ai();
    clearTimeout(G.timer);
    if (s.win) { this.o.score[s.win - 1]--; this.o.chips[0] -= s.prize || 0; s.prize = 0; }
    do { s.b[s.m.pop()] = 0; s.turn = s.m.length % 2 + 1; } while (s.m.length && s.turn === ai);
    s.win = 0; s.line = []; s.ghost = -1;
  },
  act(a, v) {
    const s = this.s, i = +v;
    if (a === 'undo' && s.m.length) this.undo();
    else if (a === 'cell') {
      if (s.win || s.b[i] || s.turn === this.ai()) return;
      if (this.o.sure && s.ghost !== i) s.ghost = i; else this.play(i);
    }
    G.draw(); this.resume();
  },
  view() {
    const { s, o } = this, ai = this.ai(), q = p => p === 1 ? X : O, L = p => p === 1 ? 'X' : 'O', win = new Set(s.line), last = s.m[s.m.length - 1];
    const who = p => G.net ? `${G.seat(o, p - 1)} (${L(p)})` : L(p);
    const msg = s.win === 3 ? 'Hòa, hết chỗ.' : s.win ? (ai ? (s.win === ai ? 'Máy thắng.' : `Bạn thắng, được ${s.prize || 0} chip!`) : `${who(s.win)} thắng${G.net ? ` ${s.stake} chip` : ''}!`)
      : ai ? (s.turn === ai ? 'Máy đang nghĩ…' : `Lượt bạn, cầm ${L(s.turn)}.`) : `Lượt ${who(s.turn)}.`;
    return `<div class="opt" style="padding:0"><p class="msg" aria-live="polite">${msg}</p><p class="dim">X thắng ${o.score[0]} · O thắng ${o.score[1]} · hòa ${o.score[2]}</p></div>
      <div class="board" style="grid-template:repeat(${s.n},minmax(0,1fr)) / repeat(${s.n},minmax(0,1fr))">${s.b.map((v, i) =>
        `<button data-a="cell" data-v="${i}" class="${win.has(i) ? 'win' : i === last ? 'last' : i === s.ghost ? 'ghost' : ''}" aria-label="Hàng ${Math.floor(i / s.n) + 1} cột ${i % s.n + 1}${v ? ' ' + L(v) : ''}">${v ? q(v) : i === s.ghost ? q(s.turn) : ''}</button>`).join('')}</div>
      <div class="bar">${s.win ? G.btn('new', 'Ván tiếp') : ''}${G.net ? '' : G.btn('undo', 'Đi lại', !s.m.length, true)}</div>
      ${G.net ? G.chip.row(this, 'stake') : ''}
      ${G.panel(G.opt('Đối thủ', 'mode', [['easy', 'Máy dễ'], ['hard', 'Máy khó'], ['two', '2 người']], o.mode) +
        (ai ? G.opt('Bạn cầm', 'side', [[1, 'X, đi trước'], [2, 'O, đi sau']], o.side) : '') +
        G.opt('Cỡ bàn', 'size', [[12, '12 × 12'], [15, '15 × 15']], o.size) +
        G.opt('Chặn 2 đầu', 'block', [[0, 'Tắt'], [1, 'Bật']], o.block) +
        G.opt('Chạm 2 lần mới đánh', 'sure', [[0, 'Tắt'], [1, 'Bật']], o.sure), [
        'Ai có 5 quân liên tiếp theo hàng ngang, dọc hoặc chéo trước là thắng.',
        'Thắng máy dễ được 10 chip, máy khó 50 chip, thua không mất. Online thì người thua trả mức cược.',
        'Bật chặn 2 đầu: hàng 5 bị đối thủ chặn cả hai đầu thì chưa thắng. Mép bàn không tính là chặn.'], true)}`;
  }
});
}
