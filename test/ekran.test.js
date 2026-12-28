/* Ekran testleri: gerçek tarayıcıda (Playwright + Chromium) çalışır.
   Çalıştırmak için: NODE_PATH=$(npm root -g) node test/ekran.test.js */
'use strict';
const { chromium } = require('playwright');
const V = /var V = '([^']+)'/.exec(require('fs').readFileSync(require('path').join(__dirname, '../sw.js'), 'utf8'))[1];
const http = require('http'), fs = require('fs'), path = require('path');
const KOK = path.join(__dirname, '..'), YOL = '/mesai-takip/';
const TUR = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let gecen = 0, kalan = 0, kok = '';
const ok = (ad, v, ek) => { if (v) { gecen++; console.log('  ✓ ' + ad); } else { kalan++; console.log('  ✗ ' + ad + (ek === undefined ? '' : '  →  ' + JSON.stringify(ek))); } };
const sunucu = http.createServer((q, r) => {
  let u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (u === '/ust.html') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end('<iframe src="' + YOL + '"></iframe>'); }
  if (!u.startsWith(YOL)) { r.writeHead(404); return r.end(); }
  u = u.slice(YOL.length) || 'index.html';
  fs.readFile(path.join(KOK, path.normalize(u)), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TUR[path.extname(u)] || 'application/octet-stream' }); r.end(b); });
});

const gun = (i, o, ek) => Object.assign({ in: i, out: o, brk: null, type: 'auto', paid: 0, note: '' }, ek || {});
const veri = o => ({ 'mesai-takip/v1': JSON.stringify(Object.assign({ app: 'mesai-takip', version: 1, settings: { startDate: '2025-02-03', salaries: [{ from: '2026-01-01', bank: 28075.5, cash: 12000 }], defaultIn: '08:30' }, days: {}, lastBackup: '2026-12-20', onboarded: true }, o || {})) });

(async () => {
  await new Promise(r => sunucu.listen(0, r)); kok = 'http://127.0.0.1:' + sunucu.address().port;
  const b = await chromium.launch(), hatalar = [];
  async function ac(o) {
    o = o || {};
    const c = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', colorScheme: o.tema || 'light', hasTouch: true, isMobile: true, acceptDownloads: true, serviceWorkers: o.sw ? 'allow' : 'block' });
    const p = await c.newPage();
    p.on('pageerror', e => hatalar.push((o.ad || '') + ' ' + e)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) hatalar.push((o.ad || '') + ' ' + m.text()); });
    if (o.saat) await p.clock.install({ time: new Date(o.saat) });
    if (o.kur) await p.addInitScript(o.kur);
    if (o.veri) await p.addInitScript(v => { if (!sessionStorage.getItem('kur')) { sessionStorage.setItem('kur', '1'); Object.keys(v).forEach(k => localStorage.setItem(k, v[k])); } }, o.veri);
    await p.goto(kok + YOL + (o.yol || '')); await p.evaluate(() => document.fonts.ready);
    return p;
  }
  const D = p => p.evaluate(() => JSON.parse(localStorage.getItem('mesai-takip/v1')));
  const yazi = (p, s) => p.locator(s).first().innerText();
  const git = (p, h) => p.evaluate(x => { location.hash = x; }, h);
  const bekle = p => p.evaluate(() => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))));
  const testler = [];
  const bolum = (ad, f) => testler.push([ad, f]);

  bolum('İlk açılış', async () => {
    const p = await ac({ ad: 'ilk', saat: '2026-12-28T09:00:00+03:00' });
    ok('karşılama görünür, alt menü gizli', /eline ne geçecek/.test(await yazi(p, 'h1')) && await p.locator('#nav').isHidden());
    await p.click('#obIleri'); await p.fill('#obBank', '28.075,50'); await p.fill('#obCash', '12 bin'); await p.click('#obIleri');
    await p.fill('#obIn', '830'); await p.click('#obIleri');
    ok('ay sonu tutarı görünür', /40\.075,50/.test(await yazi(p, '.buyuk')), await yazi(p, '.buyuk'));
    const d = await D(p); ok('maaş ve saat kaydedildi', d.settings.salaries[0].bank === 28075.5 && d.settings.salaries[0].cash === 12000 && d.settings.defaultIn === '08:30' && d.settings.salaries[0].from === '2026-01-01', d.settings);
    await p.click('#giris'); ok('“İşe geldim” saati yazar', (await D(p)).days['2026-12-28'].in === '09:00');
    await p.clock.setSystemTime(new Date('2026-12-29T01:12:00+03:00')); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await bekle(p);
    ok('gece yarısından sonra hâlâ dünkü gün', /Dün başlayan/.test(await yazi(p, '#bugun h2')));
    await p.click('#cikis'); const k = (await D(p)).days;
    ok('çıkış dünkü güne yazılır, gece parası eklenir', k['2026-12-28'].out === '01:12' && k['2026-12-28'].paid === 3000 && !k['2026-12-29'], k);
    ok('toplam 3.000 TL arttı', /43\.075,50/.test(await yazi(p, '.buyuk')));
    await p.click('#toast button'); ok('Geri al çalışır', (await D(p)).days['2026-12-28'].out === '');
    await p.context().close();
  });

  bolum('Gün kaydı', async () => {
    const p = await ac({ ad: 'gün', saat: '2026-12-26T12:00:00+03:00', veri: veri({ days: { '2026-12-21': gun('08:30', '17:30') } }), yol: '#/kayit/2026-12-23' });
    ok('giriş saati hazır gelir', await p.inputValue('#gGir') === '08:30');
    await p.fill('#gCik', '130'); await p.locator('#gCik').blur(); await bekle(p);
    ok('130 yazınca 01:30 olur', await p.inputValue('#gCik') === '01:30');
    ok('gece parası kendiliğinden gelir', await p.inputValue('#gPara') === '3.000');
    ok('15 saat çalışma, 2 saat mola', /15 saat/.test(await yazi(p, '#gSonuc')) && /2 saat mola/.test(await yazi(p, '#gSonuc')), await yazi(p, '#gSonuc'));
    const en = await p.evaluate(() => { const o = [...document.querySelectorAll('#gSerit .ort')].map(e => e.getBoundingClientRect()); const g = document.querySelector('#gSerit .gok').getBoundingClientRect(); return { sol: (o[0].right - g.left) / g.width, sag: (o[1].left - g.left) / g.width }; });
    ok('şerit 08:30’dan ertesi 01:30’a', Math.abs(en.sol - 150 / 1440) < .01 && Math.abs(en.sag - 1170 / 1440) < .01, en);
    await p.click('[data-m="-15"]'); await bekle(p); ok('mola elle azalır', await p.inputValue('#gMola') === '105'); await p.click('#gMolaO'); await bekle(p); ok('mola geri döner', await p.inputValue('#gMola') === '120');
    await p.fill('#gCik', '1730'); await p.locator('#gCik').blur(); await bekle(p); ok('erken çıkışta gece parası silinir', await p.inputValue('#gPara') === '');
    await p.fill('#gCik', '99'); await p.click('#gKaydet'); ok('yanlış saat uyarır, kaydetmez', await p.locator('#sheet[open]').count() === 1 && !(await D(p)).days['2026-12-23']);
    await p.click('#sheet .pd [data-kapat]'); await p.fill('#gCik', '22:00'); await p.fill('#gNot', 'sayım'); await p.click('#gKaydet'); await bekle(p);
    ok('kaydedince listeye döner', /#\/kayit\/2026-12\/2026-12-23/.test(p.url())); const r = (await D(p)).days['2026-12-23']; ok('kayıt doğru', r.in === '08:30' && r.out === '22:00' && r.note === 'sayım' && r.paid === 0 && r.type === 'auto', r);
    await git(p, '#/kayit/2026-12-24'); await p.fill('#gCik', '18:00'); await git(p, '#/ozet'); await p.waitForSelector('#toast:not([hidden])');
    ok('kaydetmeden çıkınca hatırlatır', /24 Aralık kaydedilmedi/.test(await yazi(p, '#toast'))); await p.click('#toast button'); await bekle(p); ok('tek dokunuşla kaydeder', (await D(p)).days['2026-12-24'].out === '18:00');
    await git(p, '#/kayit/2026-12-22'); await p.locator('input[value=izin]').check({ force: true }); await bekle(p); ok('izin seçilince saatler gizlenir', await p.locator('#gSaatler').isHidden()); await p.click('#gKaydet'); await bekle(p); ok('izin kaydedilir', (await D(p)).days['2026-12-22'].type === 'izin');
    await git(p, '#/kayit/2026-12-22'); await p.click('#gSil'); await p.click('#sheet [data-c="1"]'); await bekle(p); await p.waitForFunction(() => !JSON.parse(localStorage.getItem('mesai-takip/v1')).days['2026-12-22']); ok('silme onayla olur', true);
    await p.waitForSelector('#toast:not([hidden])'); await p.click('#toast button'); ok('silinen geri gelir', (await D(p)).days['2026-12-22'].type === 'izin');
    await p.context().close();
  });

  bolum('Haftayı toplu gir', async () => {
    const p = await ac({ ad: 'hafta', saat: '2026-12-26T12:00:00+03:00', veri: veri(), yol: '#/kayit/hafta/2026-12-16' });
    ok('hafta pazartesiden başlar', /hafta\/2026-12-14/.test(p.url()), p.url());
    await p.click('#tDoldur'); ok('hafta içi doldurulur, pazar boş kalır', await p.inputValue('[data-t="5"][data-k="out"]') === '17:30' && await p.inputValue('[data-t="6"][data-k="out"]') === '');
    await p.fill('[data-t="2"][data-k="out"]', '0130'); await p.locator('[data-t="2"][data-k="out"]').blur(); await bekle(p);
    ok('sonuç canlı', /55 saat/.test(await yazi(p, '#tSonuc')) && /3\.000 TL/.test(await yazi(p, '#tSonuc')), await yazi(p, '#tSonuc'));
    await p.click('#tKaydet'); await bekle(p); const d = (await D(p)).days; ok('altı gün kaydedildi', Object.keys(d).length === 6 && d['2026-12-16'].paid === 3000, Object.keys(d));
    await p.click('#toast button'); ok('hafta geri alınır', Object.keys((await D(p)).days).length === 0);
    await p.context().close();
  });

  bolum('Haftalık giriş tek tek yazılan günü ezmez', async () => {
    const p = await ac({ ad: 'hafta2', saat: '2026-12-16T12:00:00+03:00', veri: veri(), yol: '#/kayit/hafta/2026-12-14' }), H = '#/kayit/hafta/2026-12-14', al = (i, k) => p.inputValue('[data-t="' + i + '"][data-k="' + k + '"]');
    await git(p, '#/kayit/2026-12-14'); await p.fill('#gCik', '19:00'); await p.click('#gKaydet'); await bekle(p); await git(p, H); await bekle(p);
    ok('sonradan yazılan gün haftada görünür', await al(0, 'in') === '08:30' && await al(0, 'out') === '19:00', [await al(0, 'in'), await al(0, 'out')]);
    await p.fill('[data-t="1"][data-k="in"]', '08:30'); await p.fill('[data-t="1"][data-k="out"]', '17:30');
    await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('mesai-takip/v1')); d.days['2026-12-16'] = { in: '09:00', out: '18:00', brk: null, type: 'auto', paid: 0, note: '' }; localStorage.setItem('mesai-takip/v1', JSON.stringify(d)); window.dispatchEvent(new StorageEvent('storage', { key: 'mesai-takip/v1' })); }); await bekle(p);
    ok('başka sekmede yazılan gün gelir, elle yazılan satır durur', await al(2, 'in') === '09:00' && await al(1, 'out') === '17:30', [await al(2, 'in'), await al(1, 'out')]);
    await p.click('#tKaydet'); await bekle(p); const d = (await D(p)).days; ok('üç gün de duruyor', d['2026-12-14'].out === '19:00' && d['2026-12-15'].out === '17:30' && d['2026-12-16'].in === '09:00' && Object.keys(d).length === 3, d);
    await git(p, H); await p.fill('[data-t="3"][data-k="in"]', '08:30'); await git(p, '#/ozet'); await p.waitForSelector('#toast:not([hidden])');
    ok('kaydetmeden çıkınca hafta hatırlatılır', /14–20 Aralık haftası kaydedilmedi/.test(await yazi(p, '#toast')), await yazi(p, '#toast')); await git(p, H); await bekle(p); ok('geri dönünce yazılan durur', await al(3, 'in') === '08:30');
    await git(p, '#/ozet'); await p.waitForSelector('#toast:not([hidden])'); await p.click('#toast button'); await bekle(p); ok('tek dokunuşla kaydedilir', (await D(p)).days['2026-12-17'].in === '08:30' && Object.keys((await D(p)).days).length === 4);
    await git(p, H); await p.fill('[data-t="0"][data-k="in"]', ''); await p.fill('[data-t="0"][data-k="out"]', ''); await p.click('#tKaydet'); await bekle(p); ok('elle boşaltılan gün silinir, öbürleri durur', !(await D(p)).days['2026-12-14'] && Object.keys((await D(p)).days).length === 3, (await D(p)).days);
    await p.context().close();
  });

  bolum('Ay dönümü', async () => {
    const don = async (p, saat) => { await p.clock.setSystemTime(new Date(saat)); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await bekle(p); };
    await Promise.all(['', '#/ozet/2026-12'].map(async yol => {
      const p = await ac({ ad: 'ay ' + yol, saat: '2026-12-31T22:00:00+03:00', veri: veri(), yol: yol }); await don(p, '2027-01-01T08:00:00+03:00');
      ok('1 Ocak’ta açık kalan uygulama Ocak’a geçer' + (yol ? ' (adreste ay varken)' : ''), /Ocak 2027/.test(await yazi(p, 'header.ust h1')) && await p.locator('#giris').count() === 1, await yazi(p, 'header.ust h1'));
      await p.click('[aria-label="Önceki ay"]'); await bekle(p); await don(p, '2027-01-01T09:00:00+03:00'); ok('sonra Aralık’a bakılabilir' + (yol ? ' (adreste ay varken)' : ''), /Aralık 2026/.test(await yazi(p, 'header.ust h1')), await yazi(p, 'header.ust h1'));
      await p.context().close();
    }));
    const p = await ac({ ad: 'ay eski', saat: '2026-12-31T23:59:00+03:00', veri: veri({ days: { '2026-12-31': gun('08:30', '') } }) }); await p.clock.runFor(95000); await bekle(p);
    ok('ekran açıkken gece yarısı: Ocak gelir, dün başlayan gün sürer', /Ocak 2027/.test(await yazi(p, 'header.ust h1')) && /Dün başlayan/.test(await yazi(p, '#bugun h2')), await yazi(p, 'header.ust h1'));
    await git(p, '#/ozet/2026-11'); await bekle(p); await don(p, '2027-02-01T08:00:00+03:00'); ok('eski bir aya bakarken ay dönerse yer değişmez', /Kasım 2026/.test(await yazi(p, 'header.ust h1')), await yazi(p, 'header.ust h1'));
    await p.context().close();
  });

  bolum('Gece yarısından sonra ikinci çıkış', async () => {
    const p = await ac({ ad: 'ikinci çıkış', saat: '2026-12-17T01:15:00+03:00', veri: veri({ days: { '2026-12-16': gun('08:30', '23:50') } }) });
    ok('düğme dünkü çıkışı söyler', /Dünkü çıkışı şimdiye al/.test(await yazi(p, '#bugun')), await yazi(p, '#bugun')); await p.click('#cikis'); await p.waitForSelector('#sheet[open]'); ok('önce sorar', /23:50/.test(await yazi(p, '#sheet')) && /01:15/.test(await yazi(p, '#sheet')));
    await p.click('#sheet [data-c="0"]'); await p.waitForFunction(() => !document.querySelector('#sheet[open]')); ok('vazgeçince hiçbir şey değişmez', JSON.stringify((await D(p)).days) === JSON.stringify({ '2026-12-16': gun('08:30', '23:50') }), (await D(p)).days);
    await p.click('#cikis'); await p.click('#sheet [data-c="1"]'); await p.waitForFunction(() => JSON.parse(localStorage.getItem('mesai-takip/v1')).days['2026-12-16'].out === '01:15'); const d = (await D(p)).days; ok('çıkış dünkü güne yazılır, bugüne kayıt açılmaz', d['2026-12-16'].paid === 3000 && !d['2026-12-17'], d);
    await p.context().close();
    const z = await ac({ ad: 'izinli çıkış', saat: '2026-12-17T18:00:00+03:00', veri: veri({ days: { '2026-12-17': gun('', '', { type: 'izin' }) } }), yol: '?hizli=cikis' });
    await z.waitForSelector('#sheet[open]'); await z.click('#sheet [data-c="1"]'); await z.waitForFunction(() => JSON.parse(localStorage.getItem('mesai-takip/v1')).days['2026-12-17'].out); const r = (await D(z)).days['2026-12-17']; ok('izinli günde çıkış sorulur, gün çalışmaya döner', r.type === 'auto' && r.in === '08:30' && r.out === '18:00', r);
    await z.context().close();
  });

  bolum('Bordro, ekler ve maaş', async () => {
    const p = await ac({ ad: 'bordro', saat: '2026-12-26T12:00:00+03:00', veri: veri(), yol: '#/bordro' });
    ok('brüt 33.030, bankaya 28.075,50', /33\.030/.test(await yazi(p, '.pus')) && /28\.075,50 TL/.test(await yazi(p, '.pus .top')));
    await p.fill('#bYatan', '28.075,50'); ok('yatan tutuyor', /Tutuyor/.test(await yazi(p, '#bSonuc'))); await p.fill('#bYatan', '27000'); ok('eksik yatan söylenir', /1\.075,50 TL eksik/.test(await yazi(p, '#bSonuc')), await yazi(p, '#bSonuc'));
    await p.click('#bEkler'); await p.fill('#ekEk', '1.500'); await p.fill('#ekAv', '2 bin'); await p.click('[data-adet="ekUc"][data-d="1"]'); await p.click('#ekKaydet'); await p.waitForFunction(() => !document.querySelector('#sheet[open]')); await bekle(p);
    const m = (await D(p)).months['2026-12']; ok('ekler kaydedildi, yatan korunur', m.ek === 1500 && m.avans === 2000 && m.ucretsiz === 1 && m.yatan === 27000, m);
    await git(p, '#/ozet'); await bekle(p); ok('toplam 38.239,65', /38\.239,65/.test(await yazi(p, '.buyuk')), await yazi(p, '.buyuk'));   // 28.075,50+12.000+1.500−2.000−1.335,85
    const satir = await p.$$eval('.dok b', L => L.map(e => parseFloat(e.textContent.replace(/\./g, '').replace(',', '.').replace('−', '-'))).reduce((a, x) => a + x, 0)); ok('satırların toplamı büyük tutara eşit', Math.abs(satir - 38239.65) < .01, satir);
    await git(p, '#/ayarlar/maas/yeni'); await bekle(p); ok('2027 önerisi hazır', /36\.521,10/.test(await yazi(p, '#mForm .cip')) && await p.inputValue('#mFrom') === '2027-01-01'); await p.click('#mForm .cip button'); await p.fill('#mCash', ''); await p.click('#mKaydet'); await bekle(p);
    const s = (await D(p)).settings.salaries; ok('yeni maaş eklenir, eskisi durur', s.length === 2 && s[1].from === '2027-01-01' && s[1].bank === 36521.1 && s[0].bank === 28075.5, s);
    await git(p, '#/ozet/2027-01'); await bekle(p); ok('Ocak 2027 yeni maaşla', /36\.521,10/.test(await yazi(p, '.buyuk')) && /Ocak’ta eline geçecek/.test(await yazi(p, '.tutar')), await yazi(p, '.tutar'));
    await p.click('[data-mk="brut"]').catch(() => {}); await git(p, '#/ayarlar/maas'); await p.click('#mYeni'); await p.click('[data-mk="brut"]'); await p.fill('#mBank', '80 bin'); await p.fill('#mFrom', '2027-07-01'); await p.click('#mKaydet'); await bekle(p);
    ok('brüt maaş kaydedilir, neti yazar', /80\.000 TL brüt/.test(await yazi(p, '.liste')) && /Net /.test(await yazi(p, '.liste')), await yazi(p, '.liste'));
    const [dl] = await Promise.all([p.waitForEvent('download'), git(p, '#/bordro/2026-12').then(() => bekle(p)).then(() => p.click('#bPdf'))]); ok('PDF iner', /maas-mesai-2026-12\.pdf/.test(dl.suggestedFilename()));
    const [cs] = await Promise.all([p.waitForEvent('download'), p.click('#bCsv')]); ok('Excel iner', /maas-mesai-2026-12\.csv/.test(cs.suggestedFilename()));
    await p.context().close();
  });

  bolum('Maaş Hesaplama’dan taşıma', async () => {
    const eski = JSON.stringify({ v: 2, sal: { 2026: '44.040', 2027: '' }, ref: 'net', flat: '3.000', mp: 'cash', ws: '08:30', we: '17:30', br: '60', wd: '6', cut: '00:00', mm: { '2026-11': { n: 4, d: 1, bon: '1.000', adv: '', paid: '43.000', src: 'manual' } }, log: { '2026-12-10': '01:10' } });
    const p = await ac({ ad: 'taşıma', saat: '2026-12-26T12:00:00+03:00', veri: { 'maas-v2': eski } });
    ok('karşılama atlanır, bilgi gelir', /47\.040/.test(await yazi(p, '.buyuk')) && /buraya taşındı/.test(await yazi(p, '.isler')), await yazi(p, '.tutar'));
    ok('eski kayda dokunulmaz', await p.evaluate(() => localStorage.getItem('maas-v2')) === eski);
    await git(p, '#/ozet/2026-11'); await bekle(p); ok('Kasım: 44.040 + 4×3.000 + 1.000 − 1.468', /55\.572/.test(await yazi(p, '.buyuk')), await yazi(p, '.buyuk'));
    await p.reload(); await bekle(p); const d = await D(p); ok('ikinci açılışta yeniden eklenmez', Object.keys(d.days).length === 1 && d.months['2026-11'].gece === 4 && d.maasAlindi === true);
    await p.context().close();
  });

  bolum('Yedek', async () => {
    const p = await ac({ ad: 'yedek', saat: '2026-12-26T12:00:00+03:00', veri: veri({ days: { '2026-12-21': gun('08:30', '22:00'), '2026-12-22': gun('08:30', '17:30') }, lastBackup: '' }), yol: '#/ayarlar/yedek' });
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#yAl')]); const y = fs.readFileSync(await dl.path(), 'utf8'); ok('yedek iner, tarih yazılır', /maas-mesai-yedek-2026-12-26\.json/.test(dl.suggestedFilename()) && (await D(p)).lastBackup === '2026-12-26');
    await p.click('#ySil'); await p.click('#sheet [data-c="1"]'); await p.waitForFunction(() => !Object.keys(JSON.parse(localStorage.getItem('mesai-takip/v1')).days).length); ok('hepsi silinir', true);
    await git(p, '#/ayarlar/yedek'); await p.setInputFiles('#yDosya', { name: 'y.json', mimeType: 'application/json', buffer: Buffer.from(y) }); await p.click('#sheet [data-c="1"]'); await p.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem('mesai-takip/v1')).days).length === 2); ok('yedek geri yüklenir', (await D(p)).settings.salaries[0].cash === 12000);
    await bekle(p); await git(p, '#/ayarlar/yedek'); await p.setInputFiles('#yDosya', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await p.waitForSelector('#sheet[open]'); ok('yabancı dosya reddedilir', /okunamadı/.test(await yazi(p, '#sheet')));
    await p.click('#sheet .pd [data-kapat]'); await p.waitForFunction(() => !document.querySelector('#sheet[open]'));
    const ortak = JSON.stringify({ app: 'ay-sonu', v: 1, veri: { 'mesai-takip/v1': JSON.stringify(Object.assign(JSON.parse(y), { days: { '2026-12-01': gun('08:30', '17:30') } })) } });
    await p.setInputFiles('#yDosya', { name: 'o.json', mimeType: 'application/json', buffer: Buffer.from(ortak) }); await p.click('#sheet [data-c="1"]'); await p.waitForFunction(() => JSON.parse(localStorage.getItem('mesai-takip/v1')).days['2026-12-01']); ok('Ay Sonu’nun ortak yedeği de okunur', true);
    await p.context().close();
  });

  bolum('Yedeği gönder', async () => {
    const kur = () => { navigator.canShare = () => true; navigator.share = d => window.vazgec ? Promise.reject(new DOMException('iptal', 'AbortError')) : d.files[0].text().then(t => { window.giden = t; }); };
    const p = await ac({ ad: 'gönder', saat: '2026-12-26T12:00:00+03:00', kur: kur, veri: veri({ days: { '2026-12-21': gun('08:30', '22:00') }, lastBackup: '' }), yol: '#/ayarlar/yedek' });
    await p.evaluate(() => { window.vazgec = true; }); await p.click('#yAl'); await bekle(p); ok('vazgeçilen gönderme yedek sayılmaz', (await D(p)).lastBackup === '' && /Hiç yedek almadın/.test(await yazi(p, 'main')), (await D(p)).lastBackup);
    await p.evaluate(() => { window.vazgec = false; }); await p.click('#yAl'); await p.waitForFunction(() => JSON.parse(localStorage.getItem('mesai-takip/v1')).lastBackup); await bekle(p);
    ok('gönderilince tarih yazılır', (await D(p)).lastBackup === '2026-12-26' && /bugün/.test(await yazi(p, 'main')) && JSON.parse(await p.evaluate(() => window.giden)).lastBackup === '2026-12-26');
    await p.context().close();
  });

  bolum('Taşma ve hata: bütün ekranlar, dört genişlik', async () => {
    const buyuk = veri({ settings: { startDate: '2025-02-03', salaries: [{ from: '2026-01-01', bank: 1428075.55, cash: 1212000.75 }, { from: '2026-07-01', kind: 'brut', bank: 2428075.55, cash: 0 }], defaultIn: '08:30', lateAmount: 123456.78 }, months: { '2026-12': { gece: 12, ucretsiz: 3, ek: 123456.5, avans: 98765.25, yatan: 123456 } },
      days: { '2026-12-01': gun('08:30', '01:30', { paid: 123456.78 }), '2026-12-06': gun('08:30', '23:59', { paid: 99999.99, note: 'çokuzunbirnotçokuzunbirnotçokuzunbirnotçokuzunbirnotçokuzunbirnot' }), '2026-12-22': gun('', '', { type: 'izin' }), '2026-12-23': gun('08:30', ''), '2026-12-24': gun('08:30', '02:47', { paid: 123456.78 }) } });
    const yollar = ['#/ozet', '#/ozet/2026-11', '#/ozet/2024-01', '#/kayit', '#/kayit/2026-12-24', '#/kayit/2026-10-29', '#/kayit/hafta/2026-12-21', '#/bordro', '#/bordro/2026-01', '#/ayarlar', '#/ayarlar/maas', '#/ayarlar/maas/yeni', '#/ayarlar/is', '#/ayarlar/gece', '#/ayarlar/tatil', '#/ayarlar/kural', '#/ayarlar/yedek', '#/ayarlar/gorunum', '#/ayarlar/nasil', '#/hosgeldin'];
    await Promise.all([[320, 'light', 'n'], [360, 'dark', 'b'], [390, 'light', 'n'], [412, 'dark', 'n']].map(async ([w, tema, boy]) => {
      const v = JSON.parse(buyuk['mesai-takip/v1']); v.settings.yazi = boy;
      const p = await ac({ ad: w + ' ' + tema, w: w, h: 760, tema: tema, saat: '2026-12-26T23:12:00+03:00', veri: { 'mesai-takip/v1': JSON.stringify(v) } }), kotu = [];
      for (const y of yollar) {
        await git(p, y); await bekle(p); await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
        const t = await p.evaluate(() => { const W = document.documentElement.clientWidth, L = []; if (document.documentElement.scrollWidth > W) L.push('sayfa ' + document.documentElement.scrollWidth); document.querySelectorAll('main *,nav *').forEach(e => { if (e.closest('.gok,.gk-et') || !e.offsetParent) return; const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1)) L.push(e.tagName + '.' + e.className + ' ' + Math.round(r.right)); if (e.children.length === 0 && e.textContent.trim() && !e.matches('.q') && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'auto' && getComputedStyle(e).display !== 'inline' && e.tagName !== 'OPTION') L.push('kırpık ' + e.tagName + '.' + e.className + ' ' + e.textContent.slice(0, 20) + ' ' + e.scrollWidth + '>' + e.clientWidth + ' (' + (e.parentElement.className || e.parentElement.tagName) + ')'); }); return L.slice(0, 4); });
        if (t.length) kotu.push(y + ': ' + t.join(' | '));
      }
      ok(w + ' px ' + tema + (boy === 'b' ? ' büyük yazı' : '') + ': taşma yok', !kotu.length, kotu); await p.context().close();
    }));
  });

  bolum('Dokunma alanı ve okunurluk', async () => {
    const p = await ac({ ad: 'dokunma', saat: '2026-12-26T12:00:00+03:00', veri: veri({ days: { '2026-12-21': gun('08:30', '22:00'), '2026-12-23': gun('08:30', '') } }) }), kucuk = [];
    for (const y of ['#/ozet', '#/kayit', '#/kayit/2026-12-24', '#/bordro', '#/ayarlar', '#/ayarlar/maas', '#/ayarlar/tatil']) {
      await git(p, y); await bekle(p);
      kucuk.push(...await p.evaluate(y => [...document.querySelectorAll('main button,main a,nav a')].filter(e => e.offsetParent && !e.closest('p')).map(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e, '::after'), ek = s.content !== 'none' && s.position === 'absolute' ? 12 : 0; return { y, t: (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 24), h: Math.round(r.height + ek), w: Math.round(r.width + ek) }; }).filter(x => x.h < 30 || x.w < 30), y));
    }
    ok('bütün düğmeler en az 30 px', !kucuk.length, kucuk.slice(0, 6));
    const adsiz = await p.evaluate(() => [...document.querySelectorAll('button,a,input')].filter(e => e.offsetParent && !(e.getAttribute('aria-label') || e.textContent.trim() || (e.id && document.querySelector('label[for="' + e.id + '"]')) || e.closest('label'))).length); ok('adsız düğme yok', adsiz === 0, adsiz);
    await p.context().close();
  });

  bolum('İnternetsiz açılma ve onarım', async () => {
    const p = await ac({ ad: 'sw', sw: true, veri: veri() });
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller);
    await p.evaluate(async () => { const c = await caches.open('mesai-takip-v2'); await c.put('x', new Response('eski')); await caches.open('gaz-takip-v9'); await caches.open('odeme-takibi-v16'); });
    await p.context().setOffline(true); await p.reload(); ok('internetsiz açılır', /40\.075,50/.test(await yazi(p, '.buyuk')));
    await p.context().setOffline(false); await p.evaluate(v => caches.delete(v), V); await p.reload(); await p.waitForFunction(async v => { const c = await caches.open(v); return (await c.keys()).length >= 17; }, V, { timeout: 8000 }).then(() => ok('silinen önbellek kendini onarır', true), () => ok('silinen önbellek kendini onarır', false));
    await p.context().setOffline(true); await p.reload(); ok('onarımdan sonra yine internetsiz açılır', /40\.075,50/.test(await yazi(p, '.buyuk')));
    ok('başka uygulamaların dosyalarına dokunmaz', await p.evaluate(async () => { const k = await caches.keys(); return k.includes('gaz-takip-v9') && k.includes('odeme-takibi-v16'); }));
    await p.context().close();
  });

  bolum('Ay Sonu ekranıyla bağ', async () => {
    const p = await ac({ ad: 'özet', veri: veri(), saat: '2026-12-26T12:00:00+03:00' });
    const o = await p.evaluate(() => JSON.parse(localStorage.getItem('ozet/maas-mesai'))); ok('özet yazılır', o.v === 1 && o.gun === '2026-12-26' && o.aylar['2026-12'].toplam === 40075.5 && o.bos === false, o);
    await p.evaluate(() => localStorage.removeItem('ozet/maas-mesai')); await p.goto(kok + '/ust.html'); await p.waitForFunction(() => localStorage.getItem('ozet/maas-mesai')); ok('gizli çerçevede açılınca özeti tazeler', true);
    const q = await p.context().newPage(); await q.goto(kok + YOL); await q.waitForSelector('.buyuk'); await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('mesai-takip/v1')); d.settings.salaries[0].cash = 0; localStorage.setItem('mesai-takip/v1', JSON.stringify(d)); });
    await q.waitForFunction(() => /28\.075,50/.test(document.querySelector('.buyuk').textContent)); ok('başka yerden yüklenen yedek hemen görünür', true);
    await p.context().close();
  });

  const sec = process.argv[2];
  await Promise.all(testler.filter(t => !sec || t[0].includes(sec)).map(async ([ad, f]) => { try { await f(); } catch (e) { kalan++; console.log('  ✗ ' + ad + ': ' + String(e.message || e).split('\n').slice(0, 4).join(' ')); } }));
  ok('sayfa hatası yok', !hatalar.length, hatalar.slice(0, 5));
  console.log('\n' + (kalan ? 'HATA: ' + kalan + ' test kaldı, ' : 'Hepsi geçti: ') + gecen + ' test');
  await b.close(); sunucu.close(); process.exit(kalan ? 1 : 0);
})();
