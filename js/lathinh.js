// Lật hình: tìm hai lá giống nhau, 1–4 người.
G.add({
  id: 'lathinh', name: 'Lật hình', desc: 'Nhớ chỗ, tìm cặp, thi với máy',
  art: G.back() + G.card(47) + G.back(),
  o: { n: 1, vs: 1, pairs: 10, best: {}, chips: [0, 0, 0, 0], stake: 20 }, s: null, soft: ['stake'],

  fresh() {
    const c = G.deck().slice(0, this.o.pairs);
    this.s = { c: G.shuffle([...c, ...c]), up: [], got: [], turn: 0, score: Array(this.o.n === 1 && this.o.vs ? 2 : this.o.n).fill(0), vs: this.o.n === 1 && !!this.o.vs, seen: [], tries: 0, stake: this.o.stake };
  },
  who(i) { return G.net ? G.seat(null, i) : this.s.vs ? ['Bạn', 'Máy'][i] : 'Người ' + (i + 1); },
  // Máy nhớ được chừng 2/3 số lá từng lật (s.seen)
  bot() {
    const s = this.s, free = s.c.map((_, i) => i).filter(i => !s.got.includes(i) && !s.up.includes(i)), know = free.filter(i => s.seen.includes(i));
    const any = l => l[Math.floor(Math.random() * l.length)], fresh = free.filter(i => !s.seen.includes(i));
    const hit = s.up.length ? know.find(i => s.c[i] === s.c[s.up[0]]) : know.find(i => know.some(j => j !== i && s.c[j] === s.c[i]));
    this.flip(hit !== undefined ? hit : any(fresh.length ? fresh : free));
  },
  resume() {
    const s = this.s;
    // Online: người vắng thì chuyển lượt
    if (s.up.length === 2 || (G.net && s.got.length < s.c.length && !G.human(this.o, s.turn))) G.later(() => { this.close(); this.resume(); }, 1100);
    else if (s.vs && s.turn === 1 && s.got.length < s.c.length) G.later(() => { this.bot(); G.save(); }, 750);
  },
  pay() {
    const s = this.s, c = this.o.chips, top = Math.max(...s.score);
    if (!G.net) { if (s.vs) { if (s.score[0] > s.score[1]) c[0] += this.o.pairs * 4; } else if (this.o.n === 1) c[0] += this.o.pairs * 2; return; }
    // Online: người thua trả mức cược, chia đều cho người thắng; phần lẻ bỏ
    const win = s.score.map(x => x === top), k = win.filter(Boolean).length, each = Math.floor(s.stake / k);
    win.forEach((x, i) => { c[i] += x ? each * (s.score.length - k) : -each * k; });
  },
  close() { const s = this.s; s.up = []; s.turn = (s.turn + 1) % s.score.length; G.draw(); G.save(); },
  act(a, v) {
    const s = this.s, i = +v;
    if (a !== 'flip' || s.got.includes(i) || s.up.includes(i) || (s.vs && (s.turn === 1 || s.up.length === 2))) return;
    this.flip(i);
  },
  flip(i) {
    const s = this.s;
    if (s.up.length === 2) { clearTimeout(G.timer); s.up = []; s.turn = (s.turn + 1) % s.score.length; }
    s.up.push(i);
    if (s.vs && !s.seen.includes(i) && Math.random() < .66) s.seen.push(i);
    if (s.up.length === 2) {
      s.tries++;
      if (s.c[s.up[0]] === s.c[s.up[1]]) {
        s.got.push(...s.up); s.up = []; s.score[s.turn]++;
        if (s.got.length === s.c.length) this.pay();
        const b = this.o.best, k = this.o.pairs;
        if (s.got.length === s.c.length && s.score.length === 1) b[k] = Math.min(b[k] || 999, s.tries);
      }
    }
    G.draw(); this.resume();
  },
  view() {
    const { s, o } = this, one = s.score.length === 1, end = s.got.length === s.c.length, top = Math.max(...s.score), win = s.score.flatMap((x, i) => x === top ? [this.who(i)] : []);
    const msg = end ? (one ? `Xong sau ${s.tries} lượt lật, được ${o.pairs * 2} chip!` : win.length > 1 ? `Hòa: ${win.join(', ')}.` : `${win[0]} thắng${s.vs && win[0] === 'Bạn' ? `, được ${o.pairs * 4} chip` : ''}!`) : one ? `Đã lật ${s.tries} lượt.` : `Lượt ${this.who(s.turn)}.`;
    return `<div class="opt" style="padding:0"><p class="msg" aria-live="polite">${msg}</p><p class="dim">${one ? `Kỷ lục: ${o.best[o.pairs] ? o.best[o.pairs] + ' lượt' : 'chưa có'}` : s.score.map((x, i) => `${this.who(i)}: ${x}`).join(' · ')}</p></div>
      <div class="mem" style="grid-template-columns:repeat(${o.pairs > 10 ? 6 : o.pairs > 6 ? 5 : 4},minmax(0,1fr))">${s.c.map((c, i) => {
        const open = s.got.includes(i) || s.up.includes(i);
        return `<button data-a="flip" data-v="${i}" class="c ${open ? (c % 4 > 1 ? 'red ' : '') + (s.got.includes(i) ? 'done' : '') : 'back'}" aria-label="Lá ${i + 1}${open ? ': ' + G.spoken(c) : ', đang úp'}">${open ? `<b>${G.nm(c)}</b><i>${G.sy(c)}</i>` : ''}</button>`;
      }).join('')}</div>
      ${end ? `<div class="bar">${G.btn('new', 'Chơi lại')}</div>` : ''}
      ${G.net ? G.chip.row(this, 'stake') : ''}
      ${G.panel(G.opt('Số người chơi', 'n', [[1, 1], [2, 2], [3, 3], [4, 4]], o.n) + (o.n === 1 ? G.opt('Đấu với máy', 'vs', [[1, 'Có'], [0, 'Không']], o.vs) : '') + G.opt('Số cặp', 'pairs', [[6, 6], [10, 10], [15, 15]], o.pairs),
        ['Mỗi lượt lật hai lá. Giống nhau (cùng số, cùng chất) thì được cặp đó và lật tiếp.', 'Khác nhau thì lá úp lại, tới người kế.', 'Thắng máy được 4 chip mỗi cặp trên bàn, thua không mất. Chơi một mình lật hết được 2 chip mỗi cặp. Online: người thua trả mức cược cho người thắng.'])}`;
  }
});
