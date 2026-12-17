/* Hesap motoru testleri. Çalıştırmak için: node test/calc.test.js
   Örnek maaş 30.000 TL (saat ücreti 133,33 · mesai saati 200 · günlük 1.000). */
'use strict';
const assert = require('assert');
const C = require('../js/calc.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + e.message); process.exitCode = 1; }
}
function data(opts) {
  const d = C.emptyData();
  d.settings.salaries = opts && opts.salaries || [{ from: '2026-01-01', bank: 30000, cash: 0 }];
  Object.assign(d.settings, opts && opts.settings || {});
  return d;
}
function put(d, iso, inT, outT, extra) {
  d.days[iso] = Object.assign({ in: inT, out: outT, brk: null, type: 'auto', paid: 0, note: '' }, extra || {});
}
const MON = '2026-12-14'; // 14–20 Aralık 2026, tatil yok
const at = i => C.addDays(MON, i);
const h = min => min / 60;
const tl = x => Math.round(x * 100) / 100;

function testWeek(outs) {
  const d = data();
  outs.forEach(([i, o]) => put(d, at(i), '08:30', o));
  return C.computeWeek(d, MON);
}

console.log('İstenen dört örnek (giriş 08.30):');
test('1) Pzt-Sal-Per 17.30, Çar-Cum-Cmt 22.00 → 58,5 sa, 13,5 mesai', () => {
  const w = testWeek([[0, '17:30'], [1, '17:30'], [3, '17:30'], [2, '22:00'], [4, '22:00'], [5, '22:00']]);
  assert.strictEqual(h(w.totals.net), 58.5);
  assert.strictEqual(h(w.totals.otWorked), 13.5);
  assert.strictEqual(tl(w.totals.full.legal), 2700); // 30.000 TL maaşla
});
test('2) geç günler 00.00 → 64,5 sa, 19,5 mesai', () => {
  const w = testWeek([[0, '17:30'], [1, '17:30'], [3, '17:30'], [2, '00:00'], [4, '00:00'], [5, '00:00']]);
  assert.strictEqual(h(w.totals.net), 64.5);
  assert.strictEqual(h(w.totals.otWorked), 19.5);
  assert.strictEqual(tl(w.totals.full.legal), 3900);
});
test('3) sadece Çar-Cum-Cmt 00.00 → 40,5 sa, 7,5 mesai (11 saat kuralı)', () => {
  const w = testWeek([[2, '00:00'], [4, '00:00'], [5, '00:00']]);
  assert.strictEqual(h(w.totals.net), 40.5);
  assert.strictEqual(h(w.totals.otWorked), 7.5);
  assert.strictEqual(w.method, '11');
  assert.strictEqual(tl(w.totals.full.legal), 1500);
});
test('4) sadece pazar 08.30-17.30 → 1,5 günlük + 0,5 sa mesai', () => {
  const w = testWeek([[6, '17:30']]);
  assert.strictEqual(h(w.totals.net), 8);
  assert.strictEqual(h(w.totals.otWorked), 0.5);
  assert.strictEqual(tl(w.totals.full.legal), 1600); // 1,5 x 1.000 + 0,5 sa x 200
});

console.log('Mola tablosu:');
test('sınırlar: 4 sa→15, 7,5 sa→30, 11 sa→60, 11-13 arası→90, 13 sa ve üstü→120', () => {
  const S = C.DEFAULT_SETTINGS;
  const cases = [[1, 15], [240, 15], [241, 30], [450, 30], [451, 60], [660, 60], [661, 90], [779, 90], [780, 120], [1000, 120]];
  cases.forEach(([g, m]) => assert.strictEqual(C.autoBreak(g, S), m, g + ' dk'));
});
test('elle girilen mola otomatiğin yerine geçer', () => {
  const d = data(); put(d, at(0), '08:30', '17:30', { brk: 30 });
  const day = C.computeDay(d, at(0));
  assert.strictEqual(day.brk, 30); assert.strictEqual(day.brkAuto, 60); assert.strictEqual(h(day.net), 8.5);
});

console.log('Yuvarlama:');
test('30 dk\'ya kadar artık yarım saat, fazlası 1 saat', () => {
  [[0, 0], [1, 30], [30, 30], [31, 60], [60, 60], [61, 90], [810, 810], [815, 840], [845, 870]]
    .forEach(([a, b]) => assert.strictEqual(C.roundOT(a), b, a + ' dk'));
});

console.log('Saat yazımı:');
test('830, 1745, 8, 8.30, 17,45, 24:00', () => {
  assert.strictEqual(C.normTime('830'), '08:30');
  assert.strictEqual(C.normTime('1745'), '17:45');
  assert.strictEqual(C.normTime('8'), '08:00');
  assert.strictEqual(C.normTime('8.30'), '08:30');
  assert.strictEqual(C.normTime('8.3'), '08:30');
  assert.strictEqual(C.normTime('17,45'), '17:45');
  assert.strictEqual(C.normTime('24:00'), '00:00');
  assert.strictEqual(C.normTime('25:00'), null);
  assert.strictEqual(C.normTime('abc'), null);
});
test('çıkış girişten küçükse ertesi gün', () => {
  const d = data(); put(d, at(0), '08:30', '01:30');
  const day = C.computeDay(d, at(0));
  assert.strictEqual(day.nextDay, true); assert.strictEqual(h(day.gross), 17);
});

console.log('Geç çıkış (01.00):');
test('01:30 → evet, 01:00 → hayır, 23:00 → hayır', () => {
  const d = data();
  put(d, at(0), '08:30', '01:30'); put(d, at(1), '08:30', '01:00'); put(d, at(2), '08:30', '23:00');
  assert.strictEqual(C.computeDay(d, at(0)).late, true);
  assert.strictEqual(C.computeDay(d, at(1)).late, false);
  assert.strictEqual(C.computeDay(d, at(2)).late, false);
});

console.log('Resmi tatil:');
test('1 Ocak 2027 (Cuma) 08.30-17.30 → +1 günlük, 0,5 sa mesai', () => {
  const d = data(); put(d, '2027-01-01', '08:30', '17:30');
  const w = C.computeWeek(d, C.mondayOf('2027-01-01'));
  const day = w.days.find(x => x.iso === '2027-01-01');
  assert.strictEqual(day.type, 'tatil');
  assert.strictEqual(h(w.totals.otWorked), 0.5);
  assert.strictEqual(tl(w.totals.full.legal), 1100);
});
test('28 Ekim (yarım gün) 08.30-17.30 → 13.00 sonrası tatil, +0,5 günlük', () => {
  const d = data(); put(d, '2026-10-28', '08:30', '17:30');
  const w = C.computeWeek(d, C.mondayOf('2026-10-28'));
  const day = w.days.find(x => x.iso === '2026-10-28');
  assert.strictEqual(day.type, 'yarim');
  assert.strictEqual(h(day.netReg), 4); assert.strictEqual(h(day.netSpec), 4);
  assert.strictEqual(day.specExcess, 15);               // 4 sa - 3,75 sa
  assert.strictEqual(h(w.totals.otWorked), 0.5);        // 15 dk → yarım saat
  assert.strictEqual(tl(w.totals.full.legal), 600);     // 500 + 100
});
test('28 Ekim sadece sabah çalışma → normal gün gibi, ek yok', () => {
  const d = data(); put(d, '2026-10-28', '08:30', '12:30');
  const day = C.computeDay(d, '2026-10-28');
  assert.strictEqual(day.netSpec, 0); assert.strictEqual(day.bonus, 0);
});
test('2027 bayramları listede; pazara denk gelen bayram "pazar" sayılır', () => {
  const d = data();
  assert.strictEqual(C.autoType(d, '2027-03-08'), 'yarim');
  assert.strictEqual(C.autoType(d, '2027-03-09'), 'tatil');
  assert.strictEqual(C.autoType(d, '2027-03-11'), 'tatil');
  assert.strictEqual(C.autoType(d, '2027-05-15'), 'yarim');
  assert.strictEqual(C.autoType(d, '2027-05-19'), 'tatil');
  assert.strictEqual(C.autoType(d, '2027-05-16'), 'pazar');
  assert.strictEqual(C.autoType(d, '2026-12-15'), 'normal');
});

console.log('Diğer kurallar:');
test('11 saat kuralı tek günde: 08.30-02.00 → net 15,5, mesai 4,5', () => {
  const w = testWeek([[0, '02:00']]);
  assert.strictEqual(h(w.totals.net), 15.5); assert.strictEqual(h(w.totals.otWorked), 4.5);
  assert.strictEqual(tl(w.totals.full.legal), 900);
});
test('sözleşmede dahil: haftalık mesaiden 5,2 saat düşülür', () => {
  const d = data({ settings: { contractIncluded: true } });
  [[0, '17:30'], [1, '17:30'], [3, '17:30'], [2, '22:00'], [4, '22:00'], [5, '22:00']].forEach(([i, o]) => put(d, at(i), '08:30', o));
  const w = C.computeWeek(d, MON);
  assert.strictEqual(h(w.totals.otWorked), 13.5);
  assert.strictEqual(h(w.totals.otPaid), 8.3);
  assert.strictEqual(tl(w.totals.full.legal), 1660);
});
test('elden dahil / sadece banka ayrı hesaplanır', () => {
  const d = data({ salaries: [{ from: '2026-01-01', bank: 30000, cash: 15000 }] });
  [[0, '17:30'], [1, '17:30'], [3, '17:30'], [2, '22:00'], [4, '22:00'], [5, '22:00']].forEach(([i, o]) => put(d, at(i), '08:30', o));
  const w = C.computeWeek(d, MON);
  assert.strictEqual(tl(w.totals.bank.legal), 2700);
  assert.strictEqual(tl(w.totals.full.legal), 4050);
});
test('maaş değişikliği: her gün o tarihteki maaşla', () => {
  const d = data({ salaries: [{ from: '2026-01-01', bank: 30000, cash: 0 }, { from: '2026-12-17', bank: 60000, cash: 0 }] });
  [[0, '17:30'], [1, '17:30'], [3, '17:30'], [2, '22:00'], [4, '22:00'], [5, '22:00']].forEach(([i, o]) => put(d, at(i), '08:30', o));
  const w = C.computeWeek(d, MON);
  // 45 saat Cuma (18 Aralık) dolar; mesainin tamamı yeni maaş döneminde: 13,5 x 400
  assert.strictEqual(tl(w.totals.full.legal), 5400);
});
test('işe giriş tarihinden önceki günler sayılmaz', () => {
  const d = data({ settings: { startDate: '2026-12-16' } });
  [0, 1, 2].forEach(i => put(d, at(i), '08:30', '17:30', { paid: 100 }));
  const w = C.computeWeek(d, MON);
  assert.strictEqual(h(w.totals.net), 8); assert.strictEqual(w.totals.paid, 100);
});
test('izin/rapor günü saat sayılmaz; çıkışı girilmeyen gün açık kalır', () => {
  const d = data(); put(d, at(0), '08:30', '17:30', { type: 'izin' }); put(d, at(1), '08:30', '');
  assert.strictEqual(C.computeDay(d, at(0)).net, 0);
  assert.strictEqual(C.computeDay(d, at(1)).open, true);
});
test('aylara bölünen hafta: iki ayın toplamı haftaya eşit', () => {
  const d = data(); const mon = '2026-11-30';
  for (let i = 0; i < 6; i++) put(d, C.addDays(mon, i), '08:30', '22:00');
  const w = C.computeWeek(d, mon);
  const nov = C.computePeriod(d, '2026-11-01', '2026-11-30').totals;
  const dec = C.computePeriod(d, '2026-12-01', '2026-12-31').totals;
  assert.strictEqual(nov.otWorked + dec.otWorked, w.totals.otWorked);
  assert.ok(Math.abs(nov.full.legal + dec.full.legal - w.totals.full.legal) < 1e-6);
});
test('yedek: normalizeData sayıları ve saatleri düzeltir, yabancı dosyayı reddeder', () => {
  const raw = data(); raw.days['2026-12-14'] = { in: '830', out: '1730', brk: '', type: 'x', paid: '3.000', note: 'a' };
  const n = C.normalizeData(JSON.parse(JSON.stringify(raw)));
  assert.deepStrictEqual(n.days['2026-12-14'], { in: '08:30', out: '17:30', brk: null, type: 'auto', paid: 3000, note: 'a' });
  assert.throws(() => C.normalizeData({ foo: 1 }));
});
test('para ve saat biçimi', () => {
  assert.strictEqual(C.fmtMoney(4050), '4.050');
  assert.strictEqual(C.fmtMoney(1333.333), '1.333,33');
  assert.strictEqual(C.fmtMoney(-150), '-150');
  assert.strictEqual(C.fmtHours(810), '13,5');
  assert.strictEqual(C.fmtHours(500), '8,33');
  assert.strictEqual(C.num('12.345'), 12345);
  assert.strictEqual(C.num('1,5'), 1.5);
});

console.log(process.exitCode ? '\nHATA VAR' : '\nHepsi geçti: ' + passed + ' test');
