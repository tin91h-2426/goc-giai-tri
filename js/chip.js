// Ví chip: chip ảo để chơi, không nạp và không đổi ra tiền. Lưu riêng trên từng máy.
// Trò chơi chỉ ghi thắng thua vào o.score hoặc o.chips; ví lấy phần chênh từ lần trước.
{
const START = 1000, DAILY = 200, HELP = 500, LOW = 50;
const COLOR = { 10: '#2563c9', 20: '#1f8a4c', 50: '#d3202b', 100: '#22242b', 500: '#7a2fb0' };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
let w = { chip: START, day: '', paid: {} };
try { w = Object.assign(w, JSON.parse(localStorage.getItem('giaitri-vi') || '{}')); } catch (e) { /* ví mới */ }

G.chip = {
  START, DAILY, HELP,
  get have() { return w.chip; },
  save() { try { localStorage.setItem('giaitri-vi', JSON.stringify(w)); } catch (e) { /* bỏ qua */ } },
  fmt: n => String(n).replace(/\B(?=(\d{3})+$)/g, '.'),
  add(n) {
    const d = Math.max(-w.chip, n);
    w.chip += d; this.save();
    if (d) this.toast(d);
  },
  toast(d) {
    const t = document.getElementById('toast'); if (!t) return;
    t.textContent = `${d > 0 ? '+' : '−'}${this.fmt(Math.abs(d))} chip`;
    t.className = ''; void t.offsetWidth; t.className = d > 0 ? 'up' : 'down';
  },
  // Ghế `me` của trò g đang lời/lỗ bao nhiêu so với lần ghi trước; `mid` là mã lượt chơi online
  settle(g, me, mid) {
    const now = (g.o.chips || g.o.score)[me], key = mid ? 'net' : g.id, old = w.paid[key];
    const was = old && old.mid === (mid || '') ? old.n : 0;
    if (now === was && old) return;
    w.paid[key] = { mid: mid || '', n: now };
    if (now !== was) this.add(now - was); else this.save();
  },
  // Điểm vừa được đặt lại: ghi mốc mới, không tính vào ví
  reset(g) { w.paid[g.id] = { mid: '', n: (g.o.chips || g.o.score)[0] }; this.save(); },
  solo: g => !['two'].includes(g.o.mode) && (g.o.humans || g.o.n || 1) === 1,
  // Mức cược vừa túi khi chơi một mình
  fit(g, k, cap = 1) { if (!G.net && this.solo(g)) while (g.o[k] > 10 && g.o[k] * cap > w.chip) g.o[k] = [500, 100, 50, 20, 10].find(v => v < g.o[k]); },
  svg: v => `<svg class="chip" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="${COLOR[v]}"/><circle cx="32" cy="32" r="26" fill="none" stroke="#fff" stroke-width="9" stroke-dasharray="13.6 13.6"/><circle cx="32" cy="32" r="20.5" fill="${COLOR[v]}" stroke="#fff" stroke-width="2"/><text x="32" y="${v > 99 ? 38 : 39}" text-anchor="middle" font-size="${v > 99 ? 17 : 20}" font-weight="800" font-family="'Baloo 2',system-ui,sans-serif" fill="#fff">${v}</text></svg>`,
  coin: '<svg class="coin" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="#c99700"/><circle cx="32" cy="32" r="26" fill="none" stroke="#fff3c4" stroke-width="9" stroke-dasharray="13.6 13.6"/><circle cx="32" cy="32" r="18" fill="#ffd23f"/></svg>',
  // Hàng chip để chọn mức cược ván sau
  row(g, k, cap = 1) {
    if (G.net && !G.net.host) return `<p class="dim">Mức cược ván sau: ${g.o[k]} chip, do chủ phòng chọn.</p>`;
    const lim = !G.net && this.solo(g);
    return `<div class="bet"><span class="dim">Mức cược ván sau</span><div class="chips" role="group" aria-label="Mức cược ván sau">${[10, 20, 50, 100, 500].map(v =>
      `<button data-a="set" data-v="${k}:${v}" aria-label="Cược ${v} chip" aria-pressed="${v === g.o[k]}"${lim && v > 10 && v * cap > w.chip ? ' disabled' : ''}>${this.svg(v)}</button>`).join('')}</div></div>`;
  },
  purse() { return `<span class="purse" aria-label="Bạn có ${w.chip} chip">${this.coin}${this.fmt(w.chip)}</span>`; },
  gift() {
    if (w.chip < LOW) return `<button class="b" data-a="gift" data-v="help">Sắp hết chip, nhận ${HELP}</button>`;
    return w.day === today() ? '' : `<button class="b" data-a="gift" data-v="day">Nhận ${DAILY} chip hôm nay</button>`;
  },
  take(v) {
    if (v === 'help' && w.chip < LOW) this.add(HELP);
    else if (v === 'day' && w.day !== today()) { w.day = today(); this.add(DAILY); }
  }
};
}
