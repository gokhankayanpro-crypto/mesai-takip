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

console.log('Bordro ve ay sonu:');
const maas = (o, ym, m) => { const d = data({ salaries: [Object.assign({ from: '2025-01-01', kind: 'net', bank: 0, cash: 0 }, o)] }); if (m) d.months[ym] = C.cleanMonth(m); return C.monthPay(d, ym); };
test('asgari ücret: 2026 net 28.075,50 = brüt 33.030; 2027 net 36.521,10 = brüt 42.966; vergi yok', () => {
  [['2026-12', 28075.5, 33030], ['2027-01', 36521.1, 42966], ['2027-12', 36521.1, 42966]].forEach(([ym, net, brut]) => {
    const P = maas({ bank: net }, ym);
    assert.strictEqual(P.brut, brut); assert.strictEqual(P.banka, net); assert.strictEqual(P.toplam, net);
    assert.strictEqual(P.gelir, 0); assert.strictEqual(P.damga, 0); assert.strictEqual(P.asgariAlti, false);
    assert.strictEqual(maas({ kind: 'brut', bank: brut }, ym).banka, net);
  });
});
test('brütten nete, netten brüte aynı yere döner; kesintiler toplamı tutar', () => {
  let ilk = 0, son = 0;
  for (let m = 1; m <= 12; m++) {
    const ym = '2026-' + C.pad(m), P = maas({ kind: 'brut', bank: 80000 }, ym);
    if (m === 1) ilk = P.banka; son = P.banka;
    assert.strictEqual(C.r2(P.brut - P.sgk - P.issizlik - P.gelir - P.damga), P.banka);
    const p = C.yil(2026), a = C.maasSerisi(data({ salaries: [{ from: '2025-01-01', kind: 'brut', bank: 80000, cash: 0 }] }), 2026)[m];
    assert.ok(Math.abs(C.nettenBrute(P.banka, m, p, a.cp) - 80000) < 0.05, ym);
  }
  assert.ok(son < ilk, 'vergi dilimi yükselince yıl sonunda net düşer');
});
test('ücretsiz gün maaşın otuzda birini götürür; elden kısım da aynı oranda', () => {
  const P = maas({ bank: 28075.5, cash: 12000 }, '2026-12', { ucretsiz: 1 });
  assert.strictEqual(P.gun, 29); assert.strictEqual(P.banka, 27139.65); assert.strictEqual(P.elden, 11600); assert.strictEqual(P.kayip, 1335.85);
});
test('ek ödeme, avans, kaydı olmayan gece ve günlerin parası toplama girer', () => {
  const d = data({ salaries: [{ from: '2026-01-01', bank: 30000, cash: 10000 }] });
  put(d, at(0), '08:30', '01:30', { paid: 3000 });
  d.months['2026-12'] = C.cleanMonth({ gece: 2, ek: 1500, avans: 2000 });
  const P = C.monthPay(d, '2026-12');
  assert.strictEqual(P.mesai, 9000); assert.strictEqual(P.mesaiGun, 3);
  assert.strictEqual(P.toplam, 30000 + 10000 + 9000 + 1500 - 2000);
  assert.strictEqual(P.yatacak, 28000); assert.strictEqual(P.eldenToplam, 20500);
  d.settings.latePay = 'banka';
  const B = C.monthPay(d, '2026-12');
  assert.strictEqual(B.toplam, P.toplam); assert.strictEqual(B.yatacak, 37000); assert.strictEqual(B.eldenToplam, 11500);
});
test('işe ay ortasında giriş: yalnız çalışılan günler; önceki aylar boş', () => {
  const d = data({ salaries: [{ from: '2026-01-01', bank: 30000, cash: 0 }], settings: { startDate: '2026-12-16' } });
  const P = C.monthPay(d, '2026-12');
  assert.strictEqual(P.gun, 16); assert.ok(Math.abs(P.banka - 16000) < 400, String(P.banka));
  assert.strictEqual(C.monthPay(d, '2026-11').once, true); assert.strictEqual(C.monthPay(d, '2026-11').toplam, 0);
});
test('maaş yazılmadıysa yalnız mesai parası görünür', () => {
  const d = data({ salaries: [] }); d.settings.salaries = []; put(d, at(0), '08:30', '01:30', { paid: 3000 });
  const P = C.monthPay(d, '2026-12'); assert.strictEqual(P.maasVar, false); assert.strictEqual(P.toplam, 3000);
});
test('brüt maaşta mesai saatinin neti hesaplanır (asgari brütte vergi yalnız mesaiden)', () => {
  const d = data({ salaries: [{ from: '2026-01-01', kind: 'brut', bank: 33030, cash: 0 }] }), s = C.salaryOn(d, '2026-01-15');
  assert.strictEqual(s.bank, 28075.5);
  assert.ok(s.otBank < 28075.5 && s.otBank > 23000, String(s.otBank));
});
test('yeni yıl: asgari ücret %30,08 artıyor, maaş aynı oranda', () => {
  const Y = C.yeniYil(data({ salaries: [{ from: '2026-01-01', bank: 28075.5, cash: 10000 }] }), 2027);
  assert.strictEqual(C.r2((Y.oran - 1) * 100), 30.08); assert.strictEqual(Y.bank, 36521.1); assert.strictEqual(Y.cash, 13008.17); assert.strictEqual(Y.girildi, false);
  assert.strictEqual(C.yeniYil(data(), 2031), null);
});
test('normal hafta: 08.30-17.30, 6 gün = 48 saat, 3 saati mesai', () => {
  const S = Object.assign({}, C.DEFAULT_SETTINGS, { defaultIn: '08:30', defaultOut: '17:30', workDays: 6 }), H = C.normalHafta(S);
  assert.strictEqual(H.hafta, 48 * 60); assert.strictEqual(H.fazla, 180);
});

console.log('Maaş Hesaplama’dan alma:');
const eski = () => ({ v: 2, sal: { 2026: '44.040', 2027: '57.300' }, ref: 'net', flat: '2.500', mp: 'cash', ws: '09:00', we: '18:00', br: '60', wd: '5', cut: '00:00',
  mm: { '2026-10': { n: 4, d: 1, bon: '1.000', adv: '500', paid: '43.000', src: 'manual' }, '2026-12': { n: 2, src: 'log' } }, log: { '2026-12-10': '01:10', '2026-12-11': '17:30', '2026-10-05': '02:00' } });
test('boş uygulamaya maaş, saatler, ay ekleri ve çıkışlar gelir', () => {
  const d = C.emptyData(), r = C.maasAktar(d, eski());
  assert.deepStrictEqual(r, { maas: 2, gun: 3, ay: 1 });
  assert.deepStrictEqual(d.settings.salaries, [{ from: '2026-01-01', kind: 'net', bank: 44040, cash: 0 }, { from: '2027-01-01', kind: 'net', bank: 57300, cash: 0 }]);
  assert.strictEqual(d.settings.defaultIn, '09:00'); assert.strictEqual(d.settings.defaultOut, '18:00'); assert.strictEqual(d.settings.workDays, 5); assert.strictEqual(d.settings.lateAmount, 2500); assert.strictEqual(d.settings.lateTime, '01:00');
  assert.deepStrictEqual(d.months['2026-10'], { gece: 4, ucretsiz: 1, ek: 1000, avans: 500, yatan: 43000 });
  assert.strictEqual(d.days['2026-12-10'].paid, 2500); assert.strictEqual(d.days['2026-12-11'].paid, 0);
  assert.strictEqual(d.days['2026-10-05'].paid, 0, 'elle sayılan ayda gece parası iki kez yazılmaz');
});
test('var olan kaydın ve maaşın üstüne yazılmaz; ikinci kez alınınca değişmez', () => {
  const d = data({ salaries: [{ from: '2026-01-01', bank: 28075.5, cash: 12000 }], settings: { defaultIn: '08:30' } });
  put(d, '2026-12-10', '08:30', '23:00', { paid: 1000, note: 'kendi kaydım' });
  C.maasAktar(d, eski());
  assert.strictEqual(d.settings.salaries.length, 1); assert.strictEqual(d.settings.salaries[0].bank, 28075.5);
  assert.deepStrictEqual(d.days['2026-12-10'], { in: '08:30', out: '23:00', brk: null, type: 'auto', paid: 1000, note: 'kendi kaydım' });
  const bir = JSON.stringify(d); assert.deepStrictEqual(C.maasAktar(d, eski()), { maas: 0, gun: 0, ay: 0 }); assert.strictEqual(JSON.stringify(d), bir);
});
test('MAASYEDEK yazısı okunur, başka yazı reddedilir', () => {
  const yazi = 'MAASYEDEK:' + Buffer.from(unescape(encodeURIComponent(JSON.stringify(eski()))), 'latin1').toString('base64');
  assert.deepStrictEqual(C.maasYedegi('yedeğim\n' + yazi), eski()); assert.strictEqual(C.maasYedegi('merhaba'), null); assert.strictEqual(C.maasYedegi('MAASYEDEK:bozuk'), null);
});
test('eski Mesai Takip yedeği açılır; yeni alanlar tamamlanır, ay ekleri korunur', () => {
  const n = C.normalizeData({ app: 'mesai-takip', version: 1, settings: { salaries: [{ from: '2026-01-01', bank: '28.075,50', cash: 0 }] }, days: {}, onboarded: true });
  assert.deepStrictEqual(n.settings.salaries[0], { from: '2026-01-01', kind: 'net', bank: 28075.5, cash: 0 });
  assert.strictEqual(n.settings.defaultOut, '17:30'); assert.strictEqual(n.settings.latePay, 'elden'); assert.deepStrictEqual(n.months, {});
  n.months['2026-12'] = { gece: 1, ucretsiz: 0, ek: 5, avans: 0, yatan: 0 }; n.settings.latePay = 'banka';
  const iki = C.normalizeData(JSON.parse(JSON.stringify(n)));
  assert.deepStrictEqual(iki.months, n.months); assert.strictEqual(iki.settings.latePay, 'banka');
  assert.deepStrictEqual(C.normalizeData(JSON.parse(JSON.stringify(iki))), iki);
});
test('Ay Sonu özeti: geçen aydan iki ay sonrasına, tutarlar ay hesabıyla aynı', () => {
  const d = data({ salaries: [{ from: '2026-01-01', bank: 30000, cash: 5000 }] }); put(d, at(0), '08:30', '01:30', { paid: 3000 });
  const o = C.ozet(d, '2026-12-27');
  assert.deepStrictEqual(Object.keys(o.aylar), ['2026-11', '2026-12', '2027-01', '2027-02']);
  assert.strictEqual(o.aylar['2026-12'].toplam, 38000); assert.strictEqual(o.aylar['2026-12'].banka, 30000); assert.strictEqual(o.aylar['2026-12'].elden, 8000); assert.strictEqual(o.bos, false);
  assert.strictEqual(C.ozet(C.emptyData(), '2026-12-27').bos, true);
});

console.log(process.exitCode ? '\nHATA VAR' : '\nHepsi geçti: ' + passed + ' test');
