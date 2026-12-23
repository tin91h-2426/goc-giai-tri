// Rắn săn mồi: vuốt trên bàn, bấm nút hoặc dùng phím mũi tên.
// Online: mỗi máy tự chạy rắn của mình trong cùng một khoảng giờ và báo số táo; máy chủ phòng giữ bảng điểm và chốt ván.
{
const TIME = 90000, READY = 3000, GRACE = 3000, REBORN = 1500; // ms
const baby = () => ({ b: [[8, 8], [7, 8], [6, 8]], dir: 'right', q: [], food: [12, 8], over: false });
const N = 17, D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const KEY = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
const arrow = (d, deg) => `<button data-a="dir" data-v="${d}" aria-label="${{ up: 'Lên', down: 'Xuống', left: 'Trái', right: 'Phải' }[d]}"><svg viewBox="0 0 20 20" style="transform:rotate(${deg}deg)"><path d="M10 3 18 16H2z"/></svg></button>`;

G.add({
  id: 'ran', name: 'Rắn săn mồi', desc: 'Một mình, hoặc online thi ăn táo',
  art: `<svg viewBox="0 0 170 108"><path d="M14 84h44q16 0 16-16V44q0-16 16-16h34" fill="none" stroke="#a6e05a" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/><circle cx="122" cy="22" r="4" fill="#14330f"/><circle cx="122" cy="35" r="4" fill="#14330f"/><circle cx="153" cy="30" r="12" fill="#ff5a48"/><path d="M153 19q1-8 8-9" stroke="#fff" stroke-width="3" fill="none"/></svg>`,
  o: { speed: 150, wall: 1, best: 0, stake: 20, chips: [0] }, s: null,
  TIME, READY, my: null, tm: 0,
  get soft() { return G.net ? ['stake', 'speed', 'wall'] : ['stake']; },
  get w() { return G.net ? this.my : this.s; }, // con rắn trên máy này

  fresh() {
    this.s = G.net ? { id: Math.random().toString(36).slice(2), score: Array(this.o.n).fill(0), fin: Array(this.o.n).fill(false), left: READY + TIME, gain: null, end: false } : { ...baby(), run: false };
  },
  resume() { if (G.net) this.sync(); else if (this.s.run) this.loop(); },
  pause() { if (this.s.run) { this.s.run = false; clearTimeout(G.timer); G.draw(); } },
  loop() { G.later(() => { if (this.step()) { this.paint(); this.loop(); } else { G.draw(); G.save(); } }, Math.max(70, this.o.speed - this.s.b.length)); },
  // ── thi online ──
  sync() {
    const s = this.s;
    if (s.end) return;
    if (!this.my || this.my.id !== s.id) this.my = { ...baby(), id: s.id, pts: s.score[G.net.seat] || 0, end: Date.now() + s.left, sent: 0 };
    if (!this.tm) this.tm = setTimeout(() => this.race(), 0);
  },
  race() {
    clearTimeout(this.tm); this.tm = 0;
    const m = this.my, s = this.s, net = G.net, now = Date.now();
    if (!net || net.g !== this || !m || m.id !== s.id || s.end) return;
    const left = m.end - now; let wait = 200;
    if (left > 0 && left <= TIME && !document.hidden) {
      if (m.over) { if (now >= m.back) Object.assign(m, baby(), { food: [Math.floor(Math.random() * N), (9 + Math.floor(Math.random() * (N - 1))) % N] }); } // táo không nằm ngay hàng rắn mọc lại
      else if (!this.step()) m.back = now + REBORN;
      wait = Math.max(70, this.o.speed - m.b.length);
    }
    if (net.host) { s.left = Math.max(0, left); this.tell(net.seat, [s.id, m.pts, left <= 0]); if (left <= 0 && (left < -GRACE || s.fin.every((f, i) => f || net.away[i]))) return this.finish(); }
    else if ((s.score[net.seat] !== m.pts || s.fin[net.seat] !== left <= 0) && (m.was !== m.pts || now - m.sent > 1000)) { m.sent = now; m.was = m.pts; net.say('score', [s.id, m.pts, left <= 0]); }
    this.paint(); this.clock();
    this.tm = setTimeout(() => this.race(), wait);
  },
  // Chủ phòng nhận số táo của ghế i
  tell(i, x) {
    const s = this.s;
    if (!Array.isArray(x) || x[0] !== s.id || s.end || !(i in s.score) || !Number.isInteger(x[1]) || x[1] < s.score[i] || x[1] > TIME / 70) return;
    if (x[1] === s.score[i] && !!x[2] === s.fin[i]) return;
    s.score[i] = x[1]; s.fin[i] = !!x[2]; this.show(); G.net.push(); G.net.keep();
  },
  finish() {
    const { s, o } = this, top = Math.max(...s.score), win = s.score.filter(x => x === top).length, lose = s.score.length - win;
    const each = lose ? Math.floor(o.stake * lose / win) : 0; // người thua góp, người nhất chia đều
    s.gain = s.score.map(x => x === top ? each : -each * win / lose);
    s.gain.forEach((x, i) => { o.chips[i] += x; }); s.end = true; s.left = 0;
    G.draw(); G.net.keep();
  },
  board() {
    const { s } = this, top = Math.max(...s.score);
    return s.score.map((x, i) => `<li class="${x && x === top ? 'first' : ''}"><span>${G.seat(this.o, i)}</span><b>${x}</b>${s.gain ? `<small>${G.pts(s.gain[i])} chip</small>` : ''}</li>`).join('');
  },
  // Chỉ thay bảng điểm, không vẽ lại cả trang để khỏi đứt tay đang vuốt
  show() { const e = document.getElementById('race'); if (e) e.innerHTML = G.net.fill(this.board()); },
  time() { const l = this.my ? this.my.end - Date.now() : this.s.left; return l > TIME ? 'Chuẩn bị…' : l > 0 ? `Còn ${Math.ceil(l / 1000)} giây` : 'Hết giờ, đang chốt điểm…'; },
  clock() { const e = document.getElementById('clock'), t = this.time(); if (e && e.textContent !== t) e.textContent = t; },
  viewRace() {
    const { s, o } = this; this.sync();
    const opts = s.end ? G.opt('Tốc độ', 'speed', [[220, 'Chậm'], [150, 'Vừa'], [105, 'Nhanh']], o.speed) + G.opt('Đụng tường', 'wall', [[1, 'Thua'], [0, 'Đi xuyên']], o.wall) : '';
    const top = Math.max(...s.score), win = s.score.flatMap((x, i) => x === top ? [i] : []);
    return `<ul class="race" id="race">${this.board()}</ul>${s.end
      ? `<p class="msg" role="status">${win.length === s.score.length ? 'Hòa, không ai mất chip.' : `${win.map(i => G.seat(o, i)).join(', ')} nhất với ${top} táo.`}</p><div class="bar" style="justify-content:center">${G.btn('new', 'Thi tiếp')}</div>${G.chip.row(this, 'stake')}`
      : `<p class="msg" id="clock">${this.time()}</p><canvas aria-label="Bàn chơi rắn của bạn"></canvas><div class="pad"><span></span>${arrow('up', 0)}<span></span>${arrow('left', -90)}${arrow('down', 180)}${arrow('right', 90)}</div>`}
      ${G.panel(opts, ['Mọi người chạy cùng lúc trong 90 giây, mỗi người một bàn riêng.', 'Ai ăn nhiều táo nhất thì ăn mức cược của từng người còn lại. Bằng điểm thì chia đều.', 'Rắn chết thì mọc lại sau 1,5 giây, giữ nguyên số táo.', 'Tốc độ, đụng tường và mức cược do chủ phòng chọn giữa hai ván.'])}`;
  },
  step() {
    const s = this.w;
    if (s.q.length) s.dir = s.q.shift();
    let [x, y] = [s.b[0][0] + D[s.dir][0], s.b[0][1] + D[s.dir][1]];
    if (!this.o.wall) { x = (x + N) % N; y = (y + N) % N; }
    const eat = x === s.food[0] && y === s.food[1], body = eat ? s.b : s.b.slice(0, -1);
    if (x < 0 || y < 0 || x >= N || y >= N || body.some(p => p[0] === x && p[1] === y)) { s.run = false; s.over = true; return false; }
    s.b = [[x, y], ...body];
    if (eat) {
      if (G.net) s.pts++; else { this.o.chips[0] += 2; this.o.best = Math.max(this.o.best, s.b.length - 3); }
      const free = [];
      for (let i = 0; i < N * N; i++) if (!s.b.some(p => p[0] === i % N && p[1] === Math.floor(i / N))) free.push([i % N, Math.floor(i / N)]);
      if (!free.length) { s.run = false; s.over = true; return false; }
      s.food = free[Math.floor(Math.random() * free.length)];
    }
    return true;
  },
  turn(d) {
    const s = this.w; if (!s || s.over) return;
    const from = s.q.length ? s.q[s.q.length - 1] : s.dir;
    if (D[d][0] + D[from][0] || D[d][1] + D[from][1]) { if (d !== from && s.q.length < 3) s.q.push(d); } else return;
    if (!G.net && !s.run) { s.run = true; G.draw(); this.loop(); }
  },
  key(e) { const d = KEY[e.key]; if (d) { e.preventDefault(); this.turn(d); } },
  act(a, v) {
    if (a === 'dir') return this.turn(v);
    if (a === 'run' && !this.s.over) { if (this.s.run) return this.pause(); this.s.run = true; G.draw(); this.loop(); }
  },
  after() {
    const c = document.querySelector('canvas'); let p = null;
    if (!c) return;
    c.width = c.height = N * 40;
    c.onpointerdown = e => { p = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); };
    c.onpointermove = e => {
      if (!p) return;
      const x = e.clientX - p[0], y = e.clientY - p[1];
      if (Math.max(Math.abs(x), Math.abs(y)) < 22) return;
      this.turn(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up'));
      p = [e.clientX, e.clientY];
    };
    c.onpointerup = c.onpointercancel = () => { p = null; };
    this.paint();
  },
  paint() {
    const cv = document.querySelector('canvas'), s = this.w;
    if (!cv || !s) return;
    const g = cv.getContext('2d'), u = cv.width / N;
    for (let i = 0; i < N * N; i++) { g.fillStyle = i % 2 ? '#1c4a1f' : '#205324'; g.fillRect(i % N * u, Math.floor(i / N) * u, u, u); }
    const dot = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x * u, y * u, r * u, 0, 7); g.fill(); };
    dot(s.food[0] + .5, s.food[1] + .55, .38, '#ff5a48'); dot(s.food[0] + .4, s.food[1] + .42, .09, '#ffd9d2');
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = u * .72; g.strokeStyle = '#a6e05a'; g.beginPath();
    s.b.forEach(([x, y], i) => { const o = s.b[i - 1], far = !o || Math.abs(o[0] - x) + Math.abs(o[1] - y) > 1; g[far ? 'moveTo' : 'lineTo']((x + .5) * u, (y + .5) * u); if (far) g.lineTo((x + .5) * u, (y + .5) * u); });
    g.stroke();
    const [hx, hy] = s.b[0], [dx, dy] = D[s.dir];
    dot(hx + .5, hy + .5, .43, s.over ? '#e0a040' : '#c4f27c');
    for (const k of [-.17, .17]) dot(hx + .5 + dx * .13 + dy * k, hy + .5 + dy * .13 + dx * k, .075, '#14330f');
    const t = document.getElementById('apple'); if (t) t.textContent = s.b.length - 3;
    if (!G.net) return;
    const l = s.end - Date.now(), say = l > TIME ? Math.ceil((l - TIME) / 1000) : l <= 0 ? 'Hết giờ' : s.over ? 'Mọc lại…' : '';
    if (say) { g.fillStyle = '#0009'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${typeof say === 'number' ? 220 : 90}px "Baloo 2",system-ui,sans-serif`; g.fillText(say, cv.width / 2, cv.height / 2); }
  },
  view() {
    if (G.net) return this.viewRace();
    const { s, o } = this;
    return `<div class="opt" style="padding:0"><p class="msg" aria-live="polite">${s.over ? 'Hết ván!' : s.run ? 'Đang chơi' : 'Vuốt hoặc bấm mũi tên để chạy.'}</p><p class="msg"><span id="apple">${s.b.length - 3}</span> táo <span class="dim">· kỷ lục ${o.best}</span></p></div>
      <canvas aria-label="Bàn chơi rắn"></canvas>
      <div class="pad"><span></span>${arrow('up', 0)}<span></span>${arrow('left', -90)}${arrow('down', 180)}${arrow('right', 90)}</div>
      <div class="bar" style="justify-content:center">${s.over ? G.btn('new', 'Chơi lại') : G.btn('run', s.run ? 'Tạm dừng' : 'Chạy')}</div>
      ${G.panel(G.opt('Tốc độ', 'speed', [[220, 'Chậm'], [150, 'Vừa'], [105, 'Nhanh']], o.speed) + G.opt('Đụng tường', 'wall', [[1, 'Thua'], [0, 'Đi xuyên']], o.wall),
        ['Mỗi quả táo được 2 chip.', 'Ăn táo để dài thêm. Rắn càng dài chạy càng nhanh.', 'Cắn vào thân là thua. Đụng tường thua hay đi xuyên tùy bạn chọn.'])}`;
  }
});
}
