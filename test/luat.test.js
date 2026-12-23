// Chạy: node test/luat.test.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = ['core', 'chip', 'ban', 'phom', 'tienlen', 'xilat', 'poker', 'caro', 'covua', 'ran', 'lathinh', 'mqtt', 'online'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n');
const G = new Function('setTimeout', 'clearTimeout', 'localStorage', 'document', src + '\nreturn G')(() => 0, () => {}, { getItem() {}, setItem() {}, removeItem() {} }, { addEventListener() {}, getElementById: () => null });
G.draw = G.save = () => {};
const C = t => t.trim().split(/\s+/).map(x => (['A','2','3','4','5','6','7','8','9','10','J','Q','K'].indexOf(x.slice(0, -1))) * 4 + 'bcrh'.indexOf(x.slice(-1)));
const uniq = a => new Set(a).size === a.length;

// Phỏm
{
  const { solve, canEat, canDrop, isU, fits } = G.phom.rules;
  assert.deepEqual(solve(C('7b 7c 7r 8b 9b Kh')).dead.length, 3);
  assert.equal(solve(C('7b 7c 7r 7h 8b 9b')).dead.length, 0, '7b sang sảnh');
  assert.equal(solve(C('Qb Kb Ab')).melds.length, 0, 'A không nối K');
  assert(canEat(C('5h 6h'), [], C('7h')[0])); assert(!canEat(C('5h 6r'), [], C('7h')[0]));
  assert(!canDrop(C('5h 6h 7h Kb'), C('7h'), C('5h')[0])); assert(canDrop(C('5h 6h 7h Kb'), C('7h'), C('Kb')[0]));
  assert(isU(C('Ab Ac Ar 4h 5h 6h 9b 9c 9r Kh'), [])); assert(!isU(C('Ab Ac Ar 4h 5h 6h 9b 9c Qr Kh'), []));
  assert(fits(C('4h 5h 6h'), C('7h')[0])); assert(!fits(C('4h 5h 6h'), C('8h')[0])); assert(fits(C('9b 9c 9r'), C('9h')[0]));
}
// Tiến lên
{
  const { kind, beats } = G.tienlen.rules, b = (x, y) => beats(kind(C(x)), kind(C(y)));
  assert.equal(kind(C('Kb Ah 2c')), null); assert.equal(kind(C('Qb Kb Ah')).t, 'sanh'); assert.equal(kind(C('Ab 2b 3b')), null);
  assert.equal(kind(C('3b 4b')), null); assert.equal(kind(C('3b 3c 4b 4c 5b 5c')).t, 'thong'); assert.equal(kind(C('3b 3c 4b 4c')), null);
  assert(b('3h', '3b')); assert(!b('Kh', 'Ab')); assert(b('2b', 'Ah')); assert(b('4b 5b 6h', '4c 5c 6b')); assert(!b('4b 5b 6b 7b', '3c 4c 5c'));
  assert(b('3b 3c 3r 3h', '2h')); assert(b('3b 3c 3r 3h', '2h 2r')); assert(!b('3b 3c 3r 3h', 'Ah'));
  assert(b('3b 3c 4b 4c 5b 5c', '2h')); assert(!b('3b 3c 4b 4c 5b 5c', '2h 2b')); assert(b('3b 3c 4b 4c 5b 5c 6b 6c', '9b 9c 9r 9h'));
  assert(b('3b 3c 3r 3h', '9b 9c 10b 10c Jb Jc'));
}
// Xì lát
{
  const { val, kind, result } = G.xilat.rules, r = (x, y) => result(C(x), C(y));
  assert.equal(val(C('Ab 9b')), 20); assert.equal(val(C('Ab 5b 9b')), 15); assert.equal(val(C('Ab 5b Kb')), 16); assert.equal(val(C('Ab 2b 3b 4b')), 10);
  assert.equal(kind(C('Ab Ac')), 5); assert.equal(kind(C('Ab Kc')), 4); assert.equal(kind(C('2b 3b 4b 5b 6b')), 3); assert.equal(kind(C('Kb Qb 2b')), 0);
  assert.equal(r('Ab Ac', 'Ab Kc'), 3); assert.equal(r('Kb 9b', 'Ab Kc'), -2); assert.equal(r('Kb 9b', 'Kc 8c'), 1); assert.equal(r('Kb Qb 5b', 'Kc Qc 4c'), 0);
}
// Caro
{
  const { winLine } = G.caro.rules, n = 12, mk = (xs, os) => { const b = Array(144).fill(0); xs.forEach(i => b[i] = 1); os.forEach(i => b[i] = 2); return { n, b, m: [...xs, ...os] }; };
  assert(winLine(mk([2, 3, 4, 5, 6], []), 4, 0)); assert(!winLine(mk([2, 3, 4, 5], []), 4, 0)); assert(!winLine(mk([9, 10, 11, 12, 13], []), 11, 0), 'không vắt hàng');
  assert(!winLine(mk([2, 3, 4, 5, 6], [1, 7]), 4, 1)); assert(winLine(mk([2, 3, 4, 5, 6], [1, 7]), 4, 0)); assert(winLine(mk([0, 1, 2, 3, 4], [5]), 4, 1));
  const { think } = G.caro.rules;
  assert([49, 54].includes(think(mk([50, 51, 52, 53], [60, 73, 90]), 1, 0)), 'ăn ngay'); assert([49, 54].includes(think(mk([50, 51, 52, 53], [60, 73]), 2, 0)), 'chặn 4');
}
// Poker
{
  const { best, title, chance } = G.poker.rules, T = t => title(best(C(t))), v = t => best(C(t));
  for (const [t, n] of [['Ab Kb Qb Jb 10b 2h 3h', 'Thùng phá sảnh'], ['Ab 2b 3b 4b 5b Kh Kc', 'Thùng phá sảnh'], ['9b 9c 9r 9h 2b 3b 4b', 'Tứ quý'], ['9b 9c 9r 4h 4b 3b 3c', 'Cù lũ'], ['9b 9c 9r 4h 4b 4c Kb', 'Cù lũ'], ['Ab Jb 9b 4b 2b Kh Qh', 'Thùng'],
    ['Ab 2c 3r 4h 5b 9b 9c', 'Sảnh'], ['Qb Kc Ar 2h 3b 7b 8c', 'Mậu thầu'], ['9b 9c 9r 2h 4b 6b Kc', 'Sám cô'], ['9b 9c 4r 4h Kb Kc 2b', 'Hai đôi'], ['9b 9c 2r 4h 6b Jc Kb', 'Đôi']]) assert.equal(T(t), n, t);
  assert(v('Ab 2c 3r 4h 5b') < v('2b 3c 4r 5h 6b')); assert(v('Kb Kc Qr Qh 2b') > v('Kr Kh Jr Jh Ab')); assert(v('9b 9c 9r 4h 4b') > v('8b 8c 8r Ah Ab')); assert.equal(v('Ab Kc 9r 8h 7b'), v('Ac Kr 9h 8b 7c')); assert(v('9b 9c Ar 3h 2b') > v('9r 9h Kr Qh Jb'));
  const p = chance(C('Ab Ac'), [], 1, 1500); assert(p > .8 && p < .9, 'AA ' + p); const q = chance(C('7b 2c'), [], 1, 1500); assert(q > .29 && q < .41, '72 ' + q);
}
// Cờ vua: đếm số thế cờ sau n nước, so với số đã biết
{
  const { pos, legal, make, check, dead } = G.covua.rules, fen = f => { const [b, w, c, e] = f.split(' '); return { b: [...b.replace(/\//g, '').replace(/\d/g, d => '.'.repeat(d))], w: w === 'w', c: c === '-' ? '' : c, ep: e === '-' ? -1 : 'abcdefgh'.indexOf(e[0]) + (8 - e[1]) * 8, h: 0 }; };
  const perft = (P, d) => { const l = legal(P); return d === 1 ? l.length : l.reduce((t, m) => t + perft(make(P, m), d - 1), 0); };
  assert.equal(perft(pos(), 3), 8902);
  assert.equal(perft(fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -'), 3), 97862);
  assert.equal(perft(fen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -'), 4), 43238);
  assert.equal(perft(fen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -'), 3), 9467);
  assert.equal(perft(fen('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -'), 3), 62379);
  assert(dead(fen('8/8/4k3/8/8/3KB3/8/8 w - -').b)); assert(!dead(fen('8/8/4k3/8/8/3KP3/8/8 w - -').b));
  const g = G.covua; g.o.mode = 'two'; g.fresh();
  for (const m of ['53-45-', '12-28-', '54-38-', '3-39-']) g.act('move', m); assert.equal(g.s.win, 2); assert.equal(g.s.why, 'chiếu hết'); g.act('undo'); assert.equal(g.s.win, 0); assert.equal(g.s.m.length, 3);
  g.fresh(); for (let i = 0; i < 2; i++) for (const m of ['62-45-', '6-21-', '45-62-', '21-6-']) g.act('move', m); assert.equal(g.s.win, 3); assert(/lặp/.test(g.s.why));
  for (const lv of ['mid', 'hard']) { const m = G.covua.rules.think(fen('6k1/5ppp/8/8/8/8/8/R5K1 w - -'), lv, [], 400); assert.deepEqual(m.slice(0, 2), [56, 0], 'chiếu hết 1 nước'); }
  assert.equal(G.covua.rules.think(fen('4k3/8/8/3q4/4P3/8/8/4K3 w - -'), 'hard', [], 300)[1], 27, 'ăn hậu');
}
// Máy tự đánh, kiểm tra bất biến; mọi trạng thái đều vẽ được
const stat = {};
const run = (id, o, n, step, over, check) => {
  const g = G[id]; let max = 0, slow = 0;
  Object.assign(g.o, o); if (g.fix) g.fix('n');
  for (let k = 0; k < n; k++) {
    g.fresh(); let t = 0;
    while (!over(g.s)) { assert(++t < 20000, id + ' kẹt ' + JSON.stringify(g.s)); const a = performance.now(); step(g); slow = Math.max(slow, performance.now() - a); check(g); if (k < 5) assert(!/undefined|NaN/.test(g.view()), id); }
    assert(!/undefined|NaN/.test(g.view()), id); max = Math.max(max, t);
  }
  stat[id + JSON.stringify(o)] = `${n} ván, dài nhất ${max} bước, bước chậm nhất ${slow.toFixed(0)}ms`;
};
for (const seats of [2, 3, 4]) {
  let u = 0;
  run('phom', { seats, humans: 1 }, 400, g => g.bot(), s => { if (s.end && /ù!/.test(s.end.text)) u++; return s.end; }, g => {
    const s = g.s, all = [...s.deck, ...s.p.flatMap(p => [...p.out, ...(p.laid ? [...p.laid.flat(), ...p.dead] : p.h)])];
    assert(uniq(all)); if (!s.end || !/ù!/.test(s.end.text)) assert.equal(all.length, 52, 'đủ 52 lá');
    s.p.forEach(p => p.eaten.forEach(c => assert(solveOk(p, c))));
    assert.equal(g.o.score.reduce((a, b) => a + b), 0);
  });
  stat['ù ' + seats] = u;
  run('tienlen', { seats, humans: 1 }, 400, g => {
    const s = g.s, c = G.tienlen.rules.choose(s.h[s.turn], s.table && G.tienlen.rules.kind(s.table), s.must, g.danger());
    assert(c || s.table, 'mở vòng phải đánh'); if (c) g.put(c); else g.skip();
  }, s => s.end, g => { assert.equal(g.o.score.reduce((a, b) => a + b), 0); assert(g.s.end || g.s.h[g.s.turn].length, 'lượt của người hết bài'); });
}
function solveOk(p, c) { return p.laid ? p.laid.flat().includes(c) : G.phom.rules.solve(p.h, p.eaten).melds.flat().includes(c); }
run('xilat', { n: 4 }, 2000, g => {
  const s = g.s; if (s.turn < s.p.length) g.act(G.xilat.rules.val(s.p[s.turn]) < 16 ? 'hit' : 'stay');
  else { const live = s.p.some(h => [2, 3].includes(G.xilat.rules.kind(h))); if (live && s.d.length < 5 && G.xilat.rules.val(s.d) < 16) s.d.push(s.deck.pop()); else g.settle(); }
}, s => s.res, () => {});
for (const seats of [2, 3, 4]) {
  let sd = 0;
  run('poker', { seats, humans: 1 }, 60, g => g.bot(), s => { if (s.end && s.show) sd++; return s.end; }, g => { const s = g.s; assert.equal(g.o.score.reduce((a, b) => a + b), 0); assert(s.put.every(x => x <= s.stake * 20 && x >= 0)); assert(uniq([...s.deck, ...s.board, ...s.h.flat()]) && s.deck.length + s.board.length + 2 * seats === 52); if (s.end && s.show) assert.equal(s.board.length, 5); });
  stat['poker so bài ' + seats] = sd + '/60';
}
run('poker', { seats: 4, humans: 1 }, 1500, g => { const r = g.raises(g.s.turn), x = Math.random(); g.play(x < .1 ? 'fold' : x < .4 && r.length ? 'raise' : 'call', r[Math.floor(Math.random() * r.length)]); }, s => s.end, g => assert.equal(g.o.score.reduce((a, b) => a + b), 0));
const w = [0, 0, 0];
run('caro', { mode: 'two', size: 15 }, 60, g => g.play(G.caro.rules.think(g.s, g.s.turn, g.s.turn === 2)), s => { if (s.win) w[s.win - 1]++; return s.win; }, () => {});
stat['caro khó–dễ–hòa'] = w.join('–');
run('lathinh', { n: 2, vs: 0, pairs: 15 }, 50, g => { if (g.s.up.length === 2) g.close(); g.act('flip', Math.floor(Math.random() * 30)); }, s => s.got.length === s.c.length, () => {});
const v = [0, 0, 0];
run('lathinh', { n: 1, vs: 1, pairs: 10 }, 200, g => { const s = g.s; if (s.up.length === 2) return g.close(); if (s.turn === 1) { const a = s.got.length + s.up.length; g.act('flip', '0'); assert.equal(s.got.length + s.up.length, a, 'không lật hộ máy'); return g.bot(); }
  g.act('flip', Math.floor(Math.random() * 20)); }, s => { const e = s.got.length === s.c.length; if (e) v[Math.sign(s.score[0] - s.score[1]) + 1]++; return e; }, () => {});
stat['lật hình đánh bừa: thua–hòa–thắng'] = v.join('–');
{ const { think, make, legal, pos, check } = G.covua.rules; let r = 0; // máy vừa phải thắng máy dễ
  for (let k = 0; k < 4; k++) { let P = pos(), n = 0; while (legal(P).length && n++ < 160) P = make(P, think(P, P.w === (k % 2 === 0) ? 'mid' : 'easy')); if (!legal(P).length && check(P)) r += P.w === (k % 2 === 0) ? -1 : 1; } stat['cờ vua vừa trừ dễ'] = r; }
{ // Rắn
  const g = G.ran; g.fresh(); g.s.food = [9, 8]; g.step(); assert.equal(g.s.b.length, 4);
  g.turn('left'); assert.equal(g.s.q.length, 0, 'không quay đầu'); for (let i = 0; i < 20; i++) if (!g.step()) break; assert(g.s.over);
  g.o.wall = 0; g.fresh(); g.s.food = [0, 0]; for (let i = 0; i < 40; i++) assert(g.step()); assert(g.view());
}
{ // Ví chip
  const c = G.chip, g = G.xilat; g.o.n = 1; g.o.score = [0, 0, 0, 0]; c.reset(g);
  const a = c.have; g.o.score[0] = 40; c.settle(g, 0, ''); c.settle(g, 0, ''); assert.equal(c.have, a + 40, 'cộng đúng một lần');
  g.o.score[0] = -60; c.settle(g, 0, ''); assert.equal(c.have, a - 60);
  g.o.score = [0, 0, 0, 0]; c.reset(g); c.settle(g, 0, ''); assert.equal(c.have, a - 60, 'xóa thắng thua không đổi ví');
  c.settle({ id: 'x', o: { score: [0, 30] } }, 1, 'M1'); assert.equal(c.have, a - 30); c.settle({ id: 'x', o: { score: [0, 0] } }, 1, 'M2'); assert.equal(c.have, a - 30, 'lượt online mới tính từ 0');
  g.o.score[0] = -99999; c.settle(g, 0, ''); assert.equal(c.have, 0, 'ví không âm');
  g.o.bet = 500; c.fit(g, 'bet'); assert.equal(g.o.bet, 10); c.take('help'); assert.equal(c.have, 500); c.take('help'); assert.equal(c.have, 500);
  c.take('day'); c.take('day'); assert.equal(c.have, 700, 'quà ngày một lần');
  assert.equal(c.fmt(1234567), '1.234.567'); assert.equal(c.fmt(200), '200');
  G.caro.o.mode = 'hard'; G.caro.o.side = 1; G.caro.o.size = 12; G.caro.fresh(); const k = G.caro.o.chips[0];
  for (const i of [0, 20, 1, 30, 2, 40, 3, 50, 4]) G.caro.play(i); assert.equal(G.caro.o.chips[0], k + 50); G.caro.undo(); assert.equal(G.caro.o.chips[0], k);
}
console.log(stat); console.log('ĐẠT');
