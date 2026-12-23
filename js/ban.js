// Bàn chữ nhật dùng chung cho các trò bài: mình ngồi cạnh dưới, người khác theo chiều kim đồng hồ.
{
const COLOR = ['#c8871e', '#2f6fd0', '#b03a56', '#5b8f3a'];
const FACE = {
  man: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.500" r="4.500"/><path d="M3 22c0-6 4-8 9-8s9 2 9 8z"/></svg>',
  bot: '<svg viewBox="0 0 24 24"><path d="M11 2h2v4h-2z"/><path fill-rule="evenodd" d="M6 6h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zm2.500 4.500a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zm7 0a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zM8.500 16v1.500h7V16z"/></svg>'
};
Object.assign(G, {
  // Ghế quanh bàn nhìn từ ghế `me`
  around(me, n) { const l = Array.from({ length: n - 1 }, (_, k) => (me + 1 + k) % n), [a, b, c] = l; return n === 2 ? { top: a } : n === 3 ? { left: a, right: b } : { left: a, top: b, right: c }; },
  plate(name, sub, { i = 0, bot = false, dealer = false } = {}) {
    return `<div class="plate"><span class="av" style="background:${COLOR[i]}">${bot ? FACE.bot : FACE.man}</span><div><b>${name}</b><small>${sub}</small></div>${dealer ? '<span class="dealer" title="Người chia bài">D</span>' : ''}</div>`;
  },
  who_(o, i, sub, dealer) { return this.plate(this.seat(o, i), sub, { i, bot: !this.human(o, i), dealer }); },
  spot: (html, now, out) => `<section class="st${now ? ' now' : ''}${out ? ' out' : ''}">${html}</section>`,
  fan(n) { return `<div class="fan" aria-label="Còn ${n} lá">${Array.from({ length: Math.min(n, 5) }, () => this.back('m')).join('')}<span class="num">${n}</span></div>`; },
  net_: n => n > 0 ? `lời ${n} chip` : n < 0 ? `lỗ ${-n} chip` : 'hòa vốn',
  money(n) { return n ? `<span class="money">${this.chip.coin}${this.chip.fmt(n)}</span>` : ''; },
  table({ at = {}, pot = '', board = '', me = '' }) {
    return `<div class="rim"><div class="tb">${['left', 'top', 'right'].map(k => at[k] ? `<div class="p-${k}">${at[k]}</div>` : '').join('')}<div class="p-pot">${pot}</div><div class="p-board">${board}</div><div class="p-me">${me}</div></div></div>`;
  },
  // Vị trí → HTML cho mọi ghế trừ mình
  ring(me, n, f) { const a = this.around(me, n), r = {}; for (const k in a) r[k] = f(a[k]); return r; }
});
}
