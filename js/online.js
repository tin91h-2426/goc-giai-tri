// Chơi online: máy chủ phòng giữ ván thật và chạy luật; máy khách chỉ nhận phần được phép thấy và gửi nước đi.
{
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', KEEP = 3 * 3600e3, AWAY = 20000;
const rnd = (n, abc) => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => abc[x % abc.length]).join('');
const copy = x => JSON.parse(JSON.stringify(x));
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const clean = t => String(t || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 14);

// Mỗi trò: nước đi được gửi, lượt của ghế nào, ván xong chưa, và che phần không được thấy
const RULE = {
  phom: { do: ['pull', 'eat', 'drop'], turn: s => s.turn, over: s => !!s.end, hide(s, me) { s.deck.fill(-1); s.p.forEach((p, i) => { if (i !== me) p.h.fill(-1); }); } },
  tienlen: { do: ['put', 'skip'], turn: s => s.turn, over: s => s.end, hide(s, me) { s.h.forEach((h, i) => { if (i !== me) h.fill(-1); }); } },
  xilat: { do: ['hit', 'stay'], turn: s => s.turn, over: s => !!s.res, hide(s) { s.deck.fill(-1); if (s.turn < s.p.length) s.d[1] = -1; } },
  caro: { do: ['cell'], turn: s => s.turn - 1, over: s => !!s.win, hide() {} },
  poker: { do: ['fold', 'call', 'raise'], turn: s => s.turn, over: s => !!s.end, always: true, hide(s, me) { s.deck.fill(-1); s.h.forEach((h, i) => { if (i !== me && !(s.show && !s.fold[i])) h.fill(-1); }); } },
  covua: { do: ['move', 'resign'], turn: s => (s.turn - 1) ^ s.flip, over: s => !!s.win, hide() {} },
  lathinh: { do: ['flip'], turn: s => s.turn, over: s => s.got.length === s.c.length, hide(s) { s.c = s.c.map((c, i) => s.up.includes(i) || s.got.includes(i) ? c : -1); } },
  ran: { do: [], turn: () => -1, over: s => s.end, hide() {} } // chạy cùng lúc, báo điểm qua 'score'
};

const SEATED = ['phom', 'tienlen', 'poker'];

const N = {
  id: 'online', form: { name: '', code: '' }, host: false, code: '', pid: '', seat: 0,
  players: [], pick: 'tienlen', bots: 0, g: null, names: [], away: [], v: 0,
  hall: null, rooms: {}, open_: true, ban: [], // sảnh chung: danh sách phòng đang mở
  line: null, up: false, heard: 0, note: '', beat: 0, open: openLine, RULE,

  get name() { return this.g ? this.g.name : 'Chơi online'; },
  get bg() { return this.g ? this.g.id : 'online'; },
  can: () => !window.claude && !!(window.crypto && crypto.subtle && window.WebSocket),

  // ── sảnh chung: chủ phòng rao phòng, ai đang ở trang online đều thấy ──
  async enterHall() {
    if (this.hall || this.hallBusy || !this.can() || (this.code && !this.host)) return;
    this.hallBusy = true; this.rooms = {}; this.hallUp = false;
    const line = await this.open('SANH-CHUNG', 'sanh', m => this.heardHall(m), ok => {
      const was = this.hallUp; this.hallUp = ok;
      if (ok && !was) { if (this.code) this.shout(); else if (this.hall) this.hall.send('sanh', { t: 'ai' }); }
      this.paintHall();
    });
    this.hallBusy = false;
    if (G.cur !== this || (this.code && !this.host)) { line.close(); return; }
    this.hall = line;
    if (this.hallUp) { if (this.code) this.shout(); else line.send('sanh', { t: 'ai' }); }
    clearInterval(this.hallBeat); this.hallBeat = setInterval(() => { if (this.host && this.code) this.shout(); else this.paintHall(); }, 4000);
  },
  leaveHall() { clearInterval(this.hallBeat); if (this.hall) this.hall.close(); this.hall = null; this.rooms = {}; },
  shout(gone) {
    if (!this.hall || !this.host || !this.code || (!this.open_ && !gone)) return;
    this.hall.send('sanh', gone ? { t: 'dong', code: this.code } : { t: 'phong', code: this.code, name: this.players[0].name, n: this.players.length, pick: this.g ? this.g.id : this.pick, on: !!this.g });
  },
  heardHall(m) {
    if (this.host && this.code) { if (m.t === 'ai') this.shout(); return; }
    if (typeof m.code !== 'string' || !/^[A-Z0-9]{6}$/.test(m.code)) return;
    if (m.t === 'dong') delete this.rooms[m.code];
    else if (m.t === 'phong' && RULE[m.pick] && [1, 2, 3, 4].includes(m.n) && (this.rooms[m.code] || Object.keys(this.rooms).length < 50))
      this.rooms[m.code] = { name: clean(m.name) || 'Khách', n: m.n, pick: m.pick, on: !!m.on, at: Date.now() };
    this.paintHall();
  },
  hallList() {
    for (const c in this.rooms) if (Date.now() - this.rooms[c].at > 14000) delete this.rooms[c];
    const l = Object.entries(this.rooms).sort((a, b) => a[1].on - b[1].on || a[0].localeCompare(b[0]));
    if (!l.length) return `<li class="dim">${this.hallUp ? 'Chưa có phòng nào. Tạo phòng để người khác thấy và vào.' : 'Đang tìm phòng…'}</li>`;
    return l.map(([c, r]) => `<li><div><b>Phòng của ${esc(r.name)}</b><br><span class="dim">${G[r.pick].name} · ${r.n}/4 người${r.on ? ' · đang chơi' : ''}</span></div>${G.btn('enter', r.n > 3 ? 'Đầy' : r.on ? 'Vào chờ' : 'Vào', r.n > 3, r.on, c)}</li>`).join('');
  },
  // Chỉ vẽ lại danh sách để không làm mất chữ đang gõ
  paintHall() { const e = document.getElementById('rooms'); if (!e || this.code) return; const h = this.hallList(); if (h !== this.hallHtml) { this.hallHtml = h; e.innerHTML = h; } },

  // ── vào, ra phòng ──
  saved() { try { const r = JSON.parse(localStorage.getItem('giaitri-phong')); return r && Date.now() - r.at < KEEP ? r : null; } catch (e) { return null; } },
  keep() {
    if (!this.line) return;
    const r = { at: Date.now(), host: this.host, code: this.code, pid: this.pid };
    if (this.host) Object.assign(r, { v: this.v, players: this.players.map(({ pid, name }) => ({ pid, name })), pick: this.pick, bots: this.bots, gid: this.g && this.g.id, o: this.g && this.g.o, s: this.g && this.g.s, names: this.names, seats: this.seats });
    try { localStorage.setItem('giaitri-phong', JSON.stringify(r)); } catch (e) { /* bỏ qua */ }
  },
  forget() { try { localStorage.removeItem('giaitri-phong'); } catch (e) { /* bỏ qua */ } },
  async enter(host, code, pid) {
    Object.assign(this, { host, code, pid, v: 0, up: false, heard: 0, since: Date.now(), last: Date.now(), note: 'Đang kết nối…' });
    G.draw();
    if (!host) this.leaveHall();
    const line = await this.open(code, host ? 'chu' : pid, m => { if (this.line) this.got(m); }, ok => {
      const was = this.up; this.up = ok;
      if (ok && !was && !host) this.hi();
      if (ok !== was) this.redraw();
    });
    if (this.code !== code) { line.close(); return; }
    this.line = line; this.note = ''; this.keep();
    clearInterval(this.beat); this.beat = setInterval(() => this.tick(), 4000);
    if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {});
    this.redraw(); if (host && this.g) this.g.resume();
    if (host) { if (this.hall) this.shout(); else this.enterHall(); }
  },
  // Rời phòng; quiet = chỉ ngắt máy này, còn vào lại được
  leave(note = '', quiet) {
    this.shout(true);
    if (this.line) {
      const l = this.line;
      if (!quiet) {
        if (this.host) this.players.slice(1).forEach(p => l.send(p.pid, { t: 'end' })); else l.send('chu', { t: 'bye', pid: this.pid });
        this.forget();
      }
      setTimeout(() => l.close(), 600);
    }
    clearInterval(this.beat); clearTimeout(G.timer); this.stop();
    Object.assign(this, { line: null, code: '', players: [], up: false, note, ban: [] });
    if (!quiet) this.enterHall();
  },
  // Mượn trò g cho phòng, cất ván chơi một mình để trả lại sau
  take(g) { if (this.g === g) return; this.stop(); this.g = g; this.own = { o: g.o, s: g.s }; G.net = this; },
  stop() { if (this.g) Object.assign(this.g, this.own); this.g = null; G.net = null; },
  redraw() { if (G.cur === this) G.draw(); },

  // ── nhịp đều: báo còn sống, biết ai vắng ──
  hi() { if (this.line) this.line.send('chu', { t: 'hi', pid: this.pid, name: this.me(), v: this.v }); },
  me() { return clean(this.form.name) || 'Khách'; },
  tick() {
    const now = Date.now(), slept = now - this.last > 9000;
    this.last = now;
    if (!this.host) { if (slept) this.since = now; this.hi(); const lost = this.lost(); if (lost !== this.wasLost) { this.wasLost = lost; this.redraw(); } return; }
    if (slept) this.players.forEach(p => { p.seen = now; });
    this.mark();
  },
  lost() { return !this.up || Date.now() - Math.max(this.heard, this.since) > 14000; },
  mark() {
    if (!this.g) { const a = this.players.map(p => this.gone(p)).join(); if (a !== this.wasAway) { this.wasAway = a; this.redraw(); } return; }
    const a = this.names.map((_, i) => { const p = this.players.find(p => p.pid === this.seats[i]); return !p || this.gone(p); });
    if (a.join() === this.away.join()) return;
    this.away = a; this.redraw(); this.g.resume();
  },
  gone(p) { return p !== this.players[0] && (p.bye || Date.now() - p.seen > AWAY); },
  wake() { if (!this.line) { if (this.hall) this.hall.wake(); return; } this.last = this.since = Date.now(); this.players.forEach(p => { p.seen = Date.now(); }); this.line.wake(); if (this.hall) this.hall.wake(); this.hi(); this.redraw(); if (this.host && this.g) this.g.resume(); },

  // ── nhận tin ──
  got(m) { if (this.host) this.fromGuest(m); else this.fromHost(m); },
  fromGuest(m) {
    let p = this.players.find(p => p.pid === m.pid);
    if (m.t === 'hi' && typeof m.pid === 'string' && /^[A-Z0-9]{10}$/.test(m.pid)) {
      if (this.ban.includes(m.pid)) return this.line.send(m.pid, { t: 'end', why: 'Chủ phòng đã mời bạn ra.' });
      if (!p) {
        if (this.g || this.players.length >= 4) return this.line.send(m.pid, { t: 'no', why: this.g ? 'Phòng đang chơi dở. Đợi chủ phòng về phòng chờ, máy sẽ tự vào.' : 'Phòng đã đủ 4 người.' });
        p = { pid: m.pid, name: clean(m.name) || 'Khách', seen: Date.now() };
        this.players.push(p); this.keep(); this.shout(); this.redraw();
      }
      p.seen = Date.now(); p.bye = false; this.mark();
      if (m.v !== p.v) { p.last = ''; this.push(); } else this.line.send(p.pid, { t: 'ok' });
    } else if (!p) return;
    else if (m.t === 'bye') { if (this.g) { p.bye = true; this.mark(); } else { this.players = this.players.filter(x => x !== p); this.keep(); this.redraw(); } }
    else if (m.t === 'do' && this.g && this.g.id === 'ran' && m.a === 'score') this.g.tell(this.seats.indexOf(p.pid), m.x);
    else if (m.t === 'do' && this.g && m.v === p.v) this.apply(this.seats.indexOf(p.pid), m.a, m.x, m.sel);
  },
  fromHost(m) {
    const lost = this.wasLost; this.heard = Date.now(); this.wasLost = false;
    if (m.t === 'end') { this.leave(m.why === 'Chủ phòng đã mời bạn ra.' ? m.why : 'Chủ phòng đã đóng phòng.'); G.draw(); return; }
    if (m.t === 'no') { if (this.note !== m.why) { this.note = m.why; this.redraw(); } return; }
    if (m.t !== 'st' || m.v <= this.v) return;
    this.v = m.v; this.note = '';
    if (!m.gid) { clearTimeout(G.timer); this.stop(); this.players = m.players; }
    else {
      const g = G[m.gid], old = this.g === g ? g.s : {}, same = !lost && m.gid === 'ran' && old.id === m.s.id && old.end === m.s.end && this.away.join() === m.away.join();
      this.take(g);
      Object.assign(this, { seat: m.seat, names: m.names, away: m.away });
      g.o = m.o; g.s = m.s;
      if (same) return g.show();
      const hand = m.gid === 'phom' ? g.s.p[m.seat].h : m.gid === 'tienlen' ? g.s.h[m.seat] : [];
      if (m.gid === 'phom') g.s.sel = hand.includes(old.sel) ? old.sel : -1;
      if (m.gid === 'tienlen') g.s.sel = (old.sel || []).filter(c => hand.includes(c));
      if (m.gid === 'covua') { g.s.sel = -1; g.s.promo = null; }
      if (m.gid === 'caro') g.s.ghost = old.ghost >= 0 && !g.s.b[old.ghost] ? old.ghost : -1;
    }
    this.redraw();
  },

  // ── chủ phòng ──
  push() {
    if (!this.host || !this.line) return;
    for (const p of this.players.slice(1)) {
      let m;
      if (this.g) {
        const seat = this.seats.indexOf(p.pid), s = copy(this.g.s), r = RULE[this.g.id];
        if (r.always || !r.over(s)) r.hide(s, seat);
        delete s.eye; delete s.sel; delete s.ghost; delete s.promo;
        m = { gid: this.g.id, o: this.g.o, s, seat, names: this.names, away: this.away };
      } else m = { players: this.players.map(p => ({ name: p.name, off: this.gone(p) })) };
      const j = JSON.stringify(m);
      if (j === p.last) continue;
      p.last = j; p.v = this.v = Math.max(this.v + 1, Date.now());
      this.line.send(p.pid, { t: 'st', v: p.v, ...JSON.parse(j) });
    }
  },
  fit(id, n) { return ['caro', 'covua'].includes(id) ? n === 2 : n >= 2; },
  start() {
    this.players = this.players.filter(p => !this.gone(p));
    const g = G[this.pick], n = this.players.length;
    if (!this.fit(g.id, n)) return;
    this.take(g);
    const seats = SEATED.includes(g.id) ? Math.min(4, n + this.bots) : n;
    g.o = { ...copy(this.own.o), seats, humans: n, n, mode: 'two', vs: 0, sure: 1, first: 0, score: [0, 0, 0, 0], mid: rnd(8, ABC) };
    if (g.o.chips) g.o.chips = [0, 0, 0, 0];
    this.names = this.players.map(p => p.name); this.seats = this.players.map(p => p.pid);
    for (let i = n; i < seats; i++) { this.names.push('Máy ' + (i - n + 1)); this.seats.push(''); }
    this.seat = 0; this.away = this.names.map((_, i) => i >= n);
    g.fresh(); this.keep(); G.draw(); g.resume();
  },
  apply(seat, a, x, sel) {
    const g = this.g, s = g.s, r = RULE[g.id];
    if (a === 'new') { if (r.over(s)) { clearTimeout(G.timer); g.fresh(); G.draw(); g.resume(); this.keep(); } return; }
    if (r.over(s) || !r.do.includes(a) || r.turn(s) !== seat || seat < 0) return;
    const keep = s.sel; s.cover = false;
    if (g.id === 'caro') { if (s.b[x] !== 0) return; s.ghost = +x; }
    if (g.id === 'lathinh' && (!Number.isInteger(+x) || !(+x in s.c) || s.up.length === 2)) return;
    if (a === 'drop') { if (!s.p[seat].h.includes(sel)) return; s.sel = sel; }
    if (a === 'put') { if (!Array.isArray(sel) || new Set(sel).size !== sel.length || !sel.every(c => s.h[seat].includes(c))) return; s.sel = sel; }
    g.act(a, x);
    if (seat !== this.seat && g.s === s) {
      if (g.id === 'phom') s.sel = keep;
      if (g.id === 'tienlen') s.sel = keep;
      this.redraw();
    }
    this.keep();
  },

  // ── thao tác trên màn hình ──
  act(a, v) {
    const g = this.g;
    if (a === 'make') {
      if (!this.named()) return;
      const pid = rnd(10, ABC);
      this.players = [{ pid, name: this.me(), seen: Date.now() }]; this.enter(true, rnd(6, ABC), pid);
    } else if (a === 'join') {
      if (!this.named()) return;
      const c = this.form.code.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (c.length !== 6) { this.note = 'Mã phòng có 6 ký tự.'; G.draw(); return; }
      this.enter(false, c, rnd(10, ABC));
    } else if (a === 'enter') { if (this.named()) this.enter(false, v, rnd(10, ABC)); }
    else if (a === 'show') { this.open_ = v === '1'; if (!this.open_) this.shout(true); else this.shout(); G.draw(); }
    else if (a === 'kick' && this.host && !g) {
      const p = this.players[+v]; if (!p || !+v) return;
      this.ban.push(p.pid); this.line.send(p.pid, { t: 'end', why: 'Chủ phòng đã mời bạn ra.' });
      this.players = this.players.filter(x => x !== p); this.keep(); this.shout(); G.draw();
    }
    else if (a === 'back') this.back();
    else if (a === 'quit') { this.leave(); if (/^#phong-/.test(location.hash)) location.hash = 'online'; G.draw(); }
    else if (a === 'copy' || a === 'share') {
      const url = location.href.split('#')[0] + '#phong-' + this.code;
      const say = t => { this.note = t; this.redraw(); };
      if (a === 'share') navigator.share({ title: 'Góc giải trí', text: `Vào chơi với mình, mã phòng ${this.code}`, url }).catch(() => {});
      else navigator.clipboard.writeText(url).then(() => say('Đã chép link phòng.'), () => say(url));
    } else if (a === 'set' && g && this.host) {
      const [k, x] = v.split(':'); if (String(g.o[k]) === x) return;
      if (!['size', 'block', 'pairs', 'stake', 'bet', 'speed', 'wall'].includes(k)) return;
      g.o[k] = +x; if (!(g.soft || []).includes(k)) { clearTimeout(G.timer); g.fresh(); }
      G.draw(); g.resume(); this.keep();
    }    else if (a === 'pick' && !g) { this.pick = v; this.shout(); G.draw(); }
    else if (a === 'bots') { this.bots = +v; G.draw(); }
    else if (a === 'start' && this.host) this.start();
    else if (a === 'lobby' && this.host) { clearTimeout(G.timer); this.stop(); this.keep(); G.draw(); }
    else if (g && a === 'dir') { if (g.id === 'ran') g.turn(v); }
    else if (g) {
      if (a === 'pick' || a === 'hint') { if (a === 'pick' || RULE[g.id].turn(g.s) === this.seat) g.act(a, v); return; }
      if (g.id === 'caro' && a === 'cell' && g.s.ghost !== +v) { if (!g.s.win && !g.s.b[+v] && g.s.turn - 1 === this.seat) { g.s.ghost = +v; G.draw(); } return; }
      if (g.id === 'covua' && (a === 'sq' || a === 'promo')) {
        if (RULE.covua.turn(g.s) !== this.seat) return;
        const m = a === 'sq' ? g.tap(+v) : `${g.s.sel}-${g.s.promo}-${v}`;
        if (!m) { G.draw(); return; }
        a = 'move'; v = m;
      }
      if (this.host) this.apply(0, a, v, g.s.sel);
      else this.line.send('chu', { t: 'do', pid: this.pid, a, x: v, sel: g.s.sel, v: this.v });
    }
  },
  named() {
    if (clean(this.form.name)) { this.saveName(); return true; }
    this.note = 'Nhập tên của bạn trước đã.'; G.draw(); const e = document.getElementById('ten'); if (e) e.focus(); return false;
  },
  saveName() { try { localStorage.setItem('giaitri-ten', this.form.name); } catch (e) { /* bỏ qua */ } },
  back() {
    const r = this.saved(); if (!r) return;
    if (r.host) {
      this.players = r.players.map(p => ({ ...p, seen: Date.now() })); this.pick = r.pick; this.bots = r.bots;
      if (r.gid) { this.take(G[r.gid]); Object.assign(this.g, { o: r.o, s: r.s }); Object.assign(this, { names: r.names, seats: r.seats, seat: 0, away: r.seats.map(x => !x) }); }
    }
    this.enter(r.host, r.code, r.pid);
    if (r.host) this.v = (r.v || 0) + 1000; // số thứ tự không được lùi, kẻo máy khách bỏ qua tin mới
  },
  resume() { this.enterHall(); if (this.host && this.g) this.g.resume(); },
  after() { this.push(); if (this.g && this.g.after) this.g.after(); },
  key(e) { if (this.g && this.g.id === 'ran') this.g.key(e); },
  say(a, x) { if (this.line) this.line.send('chu', { t: 'do', pid: this.pid, a, x }); },
  fill(html) { return html.replace(/\u0001(\d)\u0001/g, (_, i) => +i === this.seat ? 'Bạn' : esc(this.names[i])); },

  top() {
    return this.g ? (this.host ? '<button class="b alt" data-a="lobby" data-v="">Phòng chờ</button>' : '<button class="b alt" data-a="quit" data-v="">Rời phòng</button>')
      : this.code ? `<button class="b alt" data-a="quit" data-v="">${this.host ? 'Đóng phòng' : 'Rời phòng'}</button>` : '<button class="b alt" data-a="go" data-v="sanh">Sảnh</button>';
  },
  view() {
    const note = this.note ? `<p class="msg" role="status">${esc(this.note)}</p>` : '';
    if (this.g) {
      this.g.s.eye = this.seat; this.g.s.cover = false;
      const bad = this.host ? (this.up ? '' : 'Mất mạng, đang nối lại…') : this.lost() ? 'Mất liên lạc với chủ phòng, đang nối lại…' : '';
      const off = this.names.filter((_, i) => this.away[i] && this.seats_(i));
      return (bad ? `<p class="warn" role="status">${bad}</p>` : off.length ? `<p class="warn" role="status">${off.map(esc).join(', ')} đang vắng${this.g.id === 'ran' ? '' : ', máy chơi thay'}.</p>` : '') +
        this.fill(this.g.view());
    }
    if (!this.code) {
      if (!this.can()) return '<p>Chơi online cần mở bằng trang web riêng của trò chơi (địa chỉ https).</p>';
      const r = this.saved();
      return `${note}${r ? `<div class="card"><h2>Phòng ${esc(r.code)} còn dở</h2>${G.btn('back', 'Vào lại phòng')}</div>` : ''}
        <div class="card"><label for="ten">Tên của bạn</label><input id="ten" maxlength="14" autocomplete="nickname" placeholder="Ví dụ: Nam" value="${esc(this.form.name)}"></div>
        <div class="card"><h2>Phòng đang mở</h2><ul class="who" id="rooms" aria-live="polite">${this.hallHtml = this.hallList()}</ul>${G.btn('make', 'Tạo phòng mới')}</div>
        <div class="card"><h2>Vào bằng mã</h2><label for="ma">Phòng ẩn thì nhập mã chủ phòng gửi</label><input id="ma" class="code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(this.form.code)}">${G.btn('join', 'Vào phòng', false, true)}</div>`;
    }
    const n = this.players.length, state = !this.up ? '<p class="warn" role="status">Đang nối mạng…</p>' : '';
    const list = `<div class="card"><h2>Trong phòng (${n}/4)</h2><ul class="who">${this.players.map((p, i) => `<li>${esc(p.name)}<span class="dim">${(this.host ? this.gone(p) : p.off) ? 'mất kết nối' : i ? '' : 'chủ phòng'}</span>${this.host && i ? `<button class="out-btn" data-a="kick" data-v="${i}">Mời ra</button>` : ''}</li>`).join('')}</ul></div>`;
    if (!this.host) return `${state}${note}${n ? list + '<p class="msg">Chờ chủ phòng chọn trò và bắt đầu.</p>'
      : note ? '' : `<p class="msg">${Date.now() - this.since > 10000 ? `Chưa thấy phòng ${esc(this.code)}. Kiểm tra lại mã, hoặc nhờ chủ phòng mở lại trò chơi.` : `Đang tìm phòng ${esc(this.code)}…`}</p>`}`;
    const ok = this.fit(this.pick, n), bots = SEATED.includes(this.pick);
    return `${state}<div class="card"><h2>${this.open_ ? 'Phòng đang hiện trong danh sách' : 'Phòng ẩn'}</h2><p>${this.open_ ? 'Người khác mở trò chơi trên điện thoại của họ, bấm Chơi online là thấy phòng này và vào.' : 'Chỉ người có mã hoặc link mới vào được.'}</p>
      <div class="seg">${[[1, 'Hiện với mọi người'], [0, 'Ẩn, chỉ vào bằng mã']].map(([x, t]) => `<button data-a="show" data-v="${x}" aria-pressed="${!!x === this.open_}">${t}</button>`).join('')}</div>
      <p class="dim">Mã phòng</p><p class="ma">${this.code}</p><div class="bar">${navigator.share ? G.btn('share', 'Gửi link') : ''}${G.btn('copy', 'Chép link', false, !!navigator.share)}</div></div>${note}${list}
      <div class="card"><h2>Chọn trò</h2><div class="seg">${Object.keys(RULE).map(id => `<button data-a="pick" data-v="${id}" aria-pressed="${id === this.pick}">${G[id].name}</button>`).join('')}</div>
      ${bots && n < 4 ? `<div class="opt"><span>Thêm máy</span><div class="seg">${[0, 1, 2, 3].filter(k => k + n <= 4).map(k => `<button data-a="bots" data-v="${k}" aria-pressed="${k === this.bots}">${k}</button>`).join('')}</div></div>` : ''}
      ${G.btn('start', 'Bắt đầu', !ok)}<p class="dim">${ok ? '' : !this.fit(this.pick, 3) ? `${G[this.pick].name} cần đúng 2 người.` : 'Cần ít nhất 2 người trong phòng.'}</p></div>
      <p class="dim">Chủ phòng giữ trò chơi mở trên màn hình; tắt màn hình thì ván tạm dừng.</p>`;
  },
  seats_(i) { return !/^Máy \d$/.test(this.names[i]); }
};
G.online = N;
try { N.form.name = localStorage.getItem('giaitri-ten') || ''; } catch (e) { /* bỏ qua */ }
document.addEventListener('input', e => { if (e.target.id === 'ten') N.form.name = e.target.value; if (e.target.id === 'ma') N.form.code = e.target.value; });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ma') N.act('join'); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) N.wake(); });
}
