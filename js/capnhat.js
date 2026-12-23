// Tự cập nhật: so số bản trong index.html trên mạng với bản đang mở, mới hơn thì tải lại lúc rảnh tay.
// Ván đang chơi một máy đã được lưu nên tải lại xong chơi tiếp; đang trong phòng online thì đợi rời phòng.
{
const no = h => +(/<meta name="ban" content="(\d+)">/.exec(h) || [])[1] || 0;
const mine = +(document.querySelector('meta[name=ban]') || {}).content || 0, page = location.href.split('#')[0];
let next = 0, busy = false, last = 0;
const free = () => !G.online.code && !(G.cur === G.ran && G.ran.s.run) && !/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName) && !document.hidden;
G.update = {
  async check() {
    if (busy || next || !mine || Date.now() - last < 5000) return this.go();
    busy = true; last = Date.now();
    try { const n = no(await (await fetch(page, { cache: 'reload' })).text()); if (n > mine) next = n; } catch (e) { /* mất mạng, lần sau xem lại */ }
    busy = false; this.go();
  },
  go() {
    if (!next || !free()) return;
    // Mỗi bản chỉ tự tải lại một lần, tránh lặp mãi nếu máy vẫn nhận bản cũ
    try { if (+sessionStorage.getItem('giaitri-ban') >= next) return; sessionStorage.setItem('giaitri-ban', next); } catch (e) { return; }
    G.save(); location.reload();
  }
};
if (!window.claude && /^http/.test(location.protocol)) {
  G.update.check();
  setInterval(() => { if (!document.hidden) G.update.check(); }, 60000);
  setInterval(() => G.update.go(), 3000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) G.update.check(); });
  addEventListener('pageshow', e => { if (e.persisted) G.update.check(); });
  addEventListener('online', () => G.update.check());
}
}
