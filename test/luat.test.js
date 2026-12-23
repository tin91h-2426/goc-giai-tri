// Chạy: node test/luat.test.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = ['core', 'phom', 'tienlen', 'xilat', 'caro', 'ran', 'lathinh', 'mqtt', 'online'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n');
const G = new Function('setTimeout', 'clearTimeout', 'localStorage', 'document', src + '\nreturn G')(() => 0, () => {}, { getItem() {}, setItem() {}, removeItem() {} }, { addEventListener() {} });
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
const w = [0, 0, 0];
run('caro', { mode: 'two', size: 15 }, 60, g => g.play(G.caro.rules.think(g.s, g.s.turn, g.s.turn === 2)), s => { if (s.win) w[s.win - 1]++; return s.win; }, () => {});
stat['caro khó–dễ–hòa'] = w.join('–');
run('lathinh', { n: 2, pairs: 15 }, 50, g => { if (g.s.up.length === 2) g.close(); g.act('flip', Math.floor(Math.random() * 30)); }, s => s.got.length === s.c.length, () => {});
{ // Rắn
  const g = G.ran; g.fresh(); g.s.food = [9, 8]; g.step(); assert.equal(g.s.b.length, 4);
  g.turn('left'); assert.equal(g.s.q.length, 0, 'không quay đầu'); for (let i = 0; i < 20; i++) if (!g.step()) break; assert(g.s.over);
  g.o.wall = 0; g.fresh(); g.s.food = [0, 0]; for (let i = 0; i < 40; i++) assert(g.step()); assert(g.view());
}
console.log(stat); console.log('ĐẠT');
