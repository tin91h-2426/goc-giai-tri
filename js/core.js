// Khung chung. Mỗi trò đăng ký bằng G.add({id,name,desc,art,o,fresh,view,act,resume,...}).
//   o = tùy chọn + điểm (lưu lại), s = trạng thái ván (JSON thuần).
const G = {
  list: [], cur: null, timer: 0,
  net: null, // phòng online đang mượn một trò (js/online.js), null khi chơi một máy
  add(g) { this.list.push(g); this[g.id] = g; },

  // Một hẹn giờ duy nhất; rời trò là hủy.
  later(fn, ms) { if (this.net && !this.net.host) return; clearTimeout(this.timer); this.timer = setTimeout(fn, ms); },

  boot() {
    const start = d => {
      if (!d || !d.games) { try { d = JSON.parse(localStorage.getItem('giaitri') || '{}'); } catch (e) { d = {}; } }
      for (const g of this.list) {
        const old = d.games && d.games[g.id];
        if (old) { Object.assign(g.o, old.o); g.s = old.s; }
        if (!g.s) g.fresh();
      }
      this.route();
    };
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-a]');
      if (t && !t.disabled) this.act(t.dataset.a, t.dataset.v);
    });
    addEventListener('keydown', e => { if (this.cur && this.cur.key) this.cur.key(e); });
    addEventListener('hashchange', () => this.route());
    addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      if (this.cur && this.cur.pause) this.cur.pause();
      this.save();
    });
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => this.dump());
    if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
  },
  dump() { const games = {}; for (const g of this.list) { const { o, s } = this.net && this.net.g === g ? this.net.own : g; games[g.id] = { o, s }; } return { games }; },
  save() { try { localStorage.setItem('giaitri', JSON.stringify(this.dump())); } catch (e) { /* không lưu được thì thôi */ } },

  route() {
    clearTimeout(this.timer);
    const room = location.hash.match(/^#phong-(\w{6})$/), N = this.online;
    if (room && !N.code) N.form.code = room[1].toUpperCase();
    const next = room || location.hash === '#online' ? N : this.list.find(g => '#' + g.id === location.hash) || null;
    if (N.code && next !== N) N.leave('', true);
    if (next !== N) N.leaveHall();
    this.cur = next;
    this.draw(); scrollTo(0, 0);
    if (this.cur) this.cur.resume();
  },
  act(a, v) {
    const g = this.cur;
    if (a === 'go') { if (v === 'online' && g && this.online.RULE[g.id]) this.online.pick = g.id; location.hash = v; return; }
    if (a === 'gift') { this.chip.take(v); this.draw(); return; }
    if (!g) return;
    if (g === this.online) { g.act(a, v); this.save(); return; }
    if (a === 'new') { clearTimeout(this.timer); g.fresh(); this.draw(); g.resume(); }
    else if (a === 'set') {
      const [k, x] = v.split(':');
      if (String(g.o[k]) === x) return;
      g.o[k] = isNaN(x) ? x : +x;
      if (g.fix) { g.fix(k); this.chip.reset(g); }
      if (!(g.soft || []).includes(k)) { clearTimeout(this.timer); g.fresh(); }
      this.draw(); g.resume();
    }
    else if (a === 'zero') { g.o.score = g.o.score.map(() => 0); this.chip.reset(g); this.draw(); }
    else g.act(a, v);
    this.save();
  },
  draw() {
    const net = this.net, own = net ? net.g : this.cur;
    if (own && own.o && (net || this.chip.solo(own))) this.chip.settle(own, net ? net.seat : 0, net ? own.o.mid : '');
    const g = this.cur, top = document.getElementById('top'), app = document.getElementById('app');
    const f = document.activeElement, key = f && f.dataset && f.dataset.a ? `[data-a="${f.dataset.a}"][data-v="${f.dataset.v || ''}"]` : '';
    const open = [...app.querySelectorAll('details')].map(d => d.open), same = app.dataset.g === (g ? g.id : '');
    app.dataset.g = g ? g.id : '';
    document.body.classList.toggle('wide', !!g && ['phom', 'tienlen', 'xilat', 'poker'].includes(g.bg || g.id));
    document.body.style.background = g ? `var(--${g.bg || g.id})` : '';
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).backgroundColor;
    top.className = g ? 'in' : '';
    top.innerHTML = g && g.top ? `${g.top()}<div class="ttl"><h1>${g.name}</h1>${this.chip.purse()}</div>` : g
      ? `<button class="b alt" data-a="go" data-v="sanh">Sảnh</button><div class="ttl"><h1>${g.name}</h1>${this.chip.purse()}</div><button class="b" data-a="new" data-v="">Ván mới</button>`
      : `<h1>Góc giải trí</h1>${this.chip.purse()}${this.chip.gift()}`;
    app.innerHTML = g ? g.view()
      : `${this.online.can() ? '<button class="net" data-a="go" data-v="online"><h2>Chơi online</h2><p>Mỗi người một điện thoại: tạo phòng, hoặc vào phòng đang mở</p></button>' : ''}<h2>Chơi với máy hoặc một mình</h2><div class="hub">${this.list.map(g => `<button class="tile" style="background:var(--${g.id})" data-a="go" data-v="${g.id}"><span class="art">${g.art}</span><h2>${g.name}</h2><p>${g.desc}</p></button>`).join('')}</div>
         <p class="dim">Chip là chip ảo để chơi cho vui: không nạp được, không đổi ra tiền. Mỗi ngày nhận thêm ${this.chip.DAILY} chip; còn dưới 50 thì nhận ngay ${this.chip.HELP}.</p>`;
    if (same) app.querySelectorAll('details').forEach((d, i) => { d.open = !!open[i]; });
    if (key && same) { const e = document.querySelector(key); if (e) e.focus({ preventScroll: true }); }
    if (g && g.after) g.after();
  },

  // Hàng chọn: opt('Số ghế','seats',[[2,'2'],[3,'3']],o.seats)
  opt(label, k, list, cur) {
    if (this.net && !(this.net.host && ['size', 'block', 'pairs', 'speed', 'wall'].includes(k))) return '';
    return `<div class="opt"><span>${label}</span><div class="seg" role="group" aria-label="${label}">${list.map(([v, t]) =>
      `<button data-a="set" data-v="${k}:${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join('')}</div></div>`;
  },
  panel(opts, rules, zero) {
    if (this.net) zero = false;
    const on = !this.net && this.cur && this.online.RULE[this.cur.id] && this.online.can() ? '<button class="net small" data-a="go" data-v="online"><b>Chơi cùng bạn bè</b> Mỗi người một điện thoại</button>' : '';
    return `${on}${opts || zero ? `<details><summary>Tùy chọn</summary><div>${opts}${zero ? '<button class="b alt" data-a="zero" data-v="">Xóa thắng thua</button>' : ''}</div></details>` : ''}
      <details><summary>Luật chơi</summary><ul>${rules.map(r => `<li>${r}</li>`).join('')}</ul></details>`;
  },
  btn(a, t, off, alt, v = '') { return `<button class="b${alt ? ' alt' : ''}" data-a="${a}" data-v="${v}"${off ? ' disabled' : ''}>${t}</button>`; },

  // Bài: số 0..51, hạng 1..13 (A=1), chất 0♠ 1♣ 2♦ 3♥
  r: c => (c >> 2) + 1, su: c => c & 3,
  nm(c) { return ['A', 2, 3, 4, 5, 6, 7, 8, 9, 10, 'J', 'Q', 'K'][c >> 2]; },
  sy: c => ['♠', '♣', '♦', '♥'][c & 3] + '\uFE0E',
  label(c) { return this.nm(c) + this.sy(c); },
  spoken(c) { return this.nm(c) + ' ' + ['bích', 'chuồn', 'rô', 'cơ'][c & 3]; },
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  deck() { return this.shuffle([...Array(52).keys()]); },
  card(c, cls = '', a = '') {
    const at = a ? `button data-a="${a}" data-v="${c}" aria-label="${this.spoken(c)}" aria-pressed="${/\bon\b/.test(cls)}"` : 'span';
    return `<${at} class="c ${c % 4 > 1 ? 'red' : ''} ${cls}"><b>${this.nm(c)}</b><i>${this.sy(c)}</i></${a ? 'button' : 'span'}>`;
  },
  back: (cls = '') => `<span class="c back ${cls}"></span>`,

  // Ghế: các ghế đầu là người thật, còn lại là máy
  // Online thì để dấu \u0001i\u0001, mỗi máy tự thay bằng tên hoặc "Bạn"
  seat(o, i) { return this.net ? `\u0001${i}\u0001` : i < o.humans ? (o.humans === 1 ? 'Bạn' : 'Người ' + (i + 1)) : 'Máy ' + (i - o.humans + 1); },
  seatOpts(o) {
    return this.opt('Số ghế', 'seats', [[2, 2], [3, 3], [4, 4]], o.seats) +
      this.opt('Số người chuyền tay máy này', 'humans', [1, 2, 3, 4].filter(n => n <= o.seats).map(n => [n, n]), o.humans);
  },
  cover(o, i) {
    return `<div class="cover"><h2>Đưa máy cho ${this.seat(o, i)}</h2><p class="dim">Những người khác đừng nhìn màn hình.</p>${this.btn('open', 'Mở bài của tôi')}</div>`;
  },
  // Tới lượt người khác cầm máy thì che bài
  human(o, i) { return this.net ? !this.net.away[i] : i < o.humans; },
  pass(g, i) { if (this.net) return; const { o, s } = g; if (i < o.humans && s.eye !== i) { s.eye = i; s.cover = o.humans > 1; } },
  pts: n => (n > 0 ? '+' : '') + n
};
