// Lật hình: tìm hai lá giống nhau, 1–4 người.
G.add({
  id: 'lathinh', name: 'Lật hình', desc: 'Nhớ chỗ, tìm cặp, 1–4 người',
  art: G.back() + G.card(47) + G.back(),
  o: { n: 1, pairs: 10, best: {} }, s: null,

  fresh() {
    const c = G.deck().slice(0, this.o.pairs);
    this.s = { c: G.shuffle([...c, ...c]), up: [], got: [], turn: 0, score: Array(this.o.n).fill(0), tries: 0 };
  },
  who: i => G.net ? G.seat(null, i) : 'Người ' + (i + 1),
  resume() {
    const s = this.s;
    // Online: người vắng thì chuyển lượt
    if (s.up.length === 2 || (G.net && s.got.length < s.c.length && !G.human(this.o, s.turn))) G.later(() => { this.close(); this.resume(); }, 1100);
  },
  close() { const s = this.s; s.up = []; s.turn = (s.turn + 1) % s.score.length; G.draw(); G.save(); },
  act(a, v) {
    const s = this.s, i = +v;
    if (a !== 'flip' || s.got.includes(i) || s.up.includes(i)) return;
    if (s.up.length === 2) { clearTimeout(G.timer); s.up = []; s.turn = (s.turn + 1) % s.score.length; }
    s.up.push(i);
    if (s.up.length === 2) {
      s.tries++;
      if (s.c[s.up[0]] === s.c[s.up[1]]) {
        s.got.push(...s.up); s.up = []; s.score[s.turn]++;
        const b = this.o.best, k = this.o.pairs;
        if (s.got.length === s.c.length && this.o.n === 1) b[k] = Math.min(b[k] || 999, s.tries);
      }
    }
    G.draw(); this.resume();
  },
  view() {
    const { s, o } = this, end = s.got.length === s.c.length, top = Math.max(...s.score), win = s.score.flatMap((x, i) => x === top ? [this.who(i)] : []);
    const msg = end ? (o.n === 1 ? `Xong sau ${s.tries} lượt lật!` : win.length > 1 ? `Hòa: ${win.join(', ')}.` : `${win[0]} thắng!`) : o.n === 1 ? `Đã lật ${s.tries} lượt.` : `Lượt ${this.who(s.turn)}.`;
    return `<div class="opt" style="padding:0"><p class="msg" aria-live="polite">${msg}</p><p class="dim">${o.n === 1 ? `Kỷ lục: ${o.best[o.pairs] ? o.best[o.pairs] + ' lượt' : 'chưa có'}` : s.score.map((x, i) => `${this.who(i)}: ${x}`).join(' · ')}</p></div>
      <div class="mem" style="grid-template-columns:repeat(${o.pairs > 10 ? 6 : o.pairs > 6 ? 5 : 4},minmax(0,1fr))">${s.c.map((c, i) => {
        const open = s.got.includes(i) || s.up.includes(i);
        return `<button data-a="flip" data-v="${i}" class="c ${open ? (c % 4 > 1 ? 'red ' : '') + (s.got.includes(i) ? 'done' : '') : 'back'}" aria-label="Lá ${i + 1}${open ? ': ' + G.spoken(c) : ', đang úp'}">${open ? `<b>${G.nm(c)}</b><i>${G.sy(c)}</i>` : ''}</button>`;
      }).join('')}</div>
      ${end ? `<div class="bar">${G.btn('new', 'Chơi lại')}</div>` : ''}
      ${G.panel(G.opt('Số người chơi', 'n', [[1, 1], [2, 2], [3, 3], [4, 4]], o.n) + G.opt('Số cặp', 'pairs', [[6, 6], [10, 10], [15, 15]], o.pairs),
        ['Mỗi lượt lật hai lá. Giống nhau (cùng số, cùng chất) thì được cặp đó và lật tiếp.', 'Khác nhau thì lá úp lại, tới người kế.'])}`;
  }
});
