/* Maaş ve Mesai: arayüz. Bilgiler yalnızca bu telefonda (localStorage) saklanır. */
(function () {
  'use strict';
  const C = window.MesaiCalc, R = window.MesaiReports;
  const KEY = 'mesai-takip/v1', OZET = 'ozet/maas-mesai', ESKI = 'maas-v2';
  const app = document.getElementById('app'), dlg = document.getElementById('sheet');
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ================= Simgeler ================= */
  const IC = {
    sol: '<path d="m14.5 6-6 6 6 6"/>', sag: '<path d="m9.5 6 6 6-6 6"/>', asagi: '<path d="m6 9.5 6 6 6-6"/>', geri: '<path d="M20 12H5M11 6l-6 6 6 6"/>',
    kapat: '<path d="M6 6l12 12M18 6 6 18"/>', soru: '<path d="M9.2 9.2a2.9 2.9 0 0 1 5.6 1c0 2-2.8 2.4-2.8 4.3"/><path d="M12 18.2v.1"/>',
    saat: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', uyari: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.3v.1"/>',
    kalkan: '<path d="M12 3 5 6v5.5c0 4.2 3 7.8 7 9.5 4-1.7 7-5.3 7-9.5V6z"/>', telefon: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    cop: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>', kalem: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/>', arti: '<path d="M12 5v14M5 12h14"/>',
    indir: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>', yukle: '<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>',
    paylas: '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1"/>',
    dosya: '<path d="M6.5 3h7.5l4.5 4.5V20a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M13.5 3v5h5M9 13h6M9 17h4"/>',
    tablo: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/>',
    para: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v.01M18 14.5v.01"/>',
    ay: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>', bayrak: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    kural: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.3"/><circle cx="9" cy="17" r="2.3"/>',
    goz: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    hesap: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>',
    ekran: '<path d="M4 5h7v7H4zM13 5h7v4h-7zM13 12h7v7h-7zM4 15h7v4H4z"/>', giris: '<path d="M10 17l5-5-5-5M15 12H3M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5"/>',
    cikis: '<path d="M15 17l5-5-5-5M20 12H9M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5"/>', tamam: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', yil: '<path d="M4 19 10 12l4 4 6-9M15 7h5v5"/>'
  };
  const ic = n => '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>';

  /* ================= Veri ================= */
  let D = load(), tasindi = null;
  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { /* gizli sekme */ }
    if (raw) {
      try { return C.normalizeData(JSON.parse(raw)); }
      catch (e) {
        try { localStorage.setItem(KEY + '/bozuk-' + Date.now(), raw); } catch (e2) { /* yer yok */ }
        setTimeout(() => uyar('Kayıtların okunamadı', 'Bozuk kopya telefonda saklandı. Yedeğin varsa Ayarlar, Yedek bölümünden geri yükle.'), 300);
      }
    }
    return C.emptyData();
  }
  let kaliciIstendi = false;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(D)); }
    catch (e) { uyar('Kaydedilemedi', 'Telefonda yer kalmamış olabilir. Biraz yer açıp yeniden dene.'); return false; }
    ozetYaz();
    if (!kaliciIstendi && navigator.storage && navigator.storage.persist) { kaliciIstendi = true; navigator.storage.persist().catch(() => {}); }
    return true;
  }
  function ozetYaz() {   // Ay Sonu ekranı için; telefondan çıkmaz
    try { localStorage.setItem(OZET, JSON.stringify(Object.assign(C.ozet(D, today()), { at: Date.now() }))); } catch (e) { /* yer yok */ }
  }
  // Maaş Hesaplama'daki bilgiler bir kez alınır; onun kaydına dokunulmaz
  function eskiyiAl() {
    if (D.maasAlindi) return;
    let o = null;
    try { o = JSON.parse(localStorage.getItem(ESKI) || 'null'); } catch (e) { /* okunamadı */ }
    if (!o || typeof o !== 'object') return;
    const r = C.maasAktar(D, o);
    D.maasAlindi = true;
    if (r.maas || r.gun || r.ay) { D.onboarded = true; tasindi = r; }
    save();
  }
  const S = () => D.settings;
  function gorunum() {
    const t = S().theme || 'auto', de = document.documentElement;
    de.setAttribute('data-theme', t);
    if (S().yazi === 'b') de.setAttribute('data-yazi', 'b'); else de.removeAttribute('data-yazi');
    $$('meta[name="theme-color"]').forEach(m => {
      const koyu = (m.getAttribute('media') || '').includes('dark');
      m.setAttribute('content', t === 'dark' || (t === 'auto' && koyu) ? '#0c1130' : '#edf1f7');
    });
  }
  const titre = () => { try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) { /* yok */ } };

  /* ================= Yardımcılar ================= */
  const today = () => C.todayISO();
  const saatSimdi = () => { const d = new Date(); return C.pad(d.getHours()) + ':' + C.pad(d.getMinutes()); };
  const dkSimdi = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const ymOf = iso => iso.slice(0, 7);
  function ayEkle(ym, k) { const t = +ym.slice(0, 4) * 12 + +ym.slice(5) - 1 + k; return Math.floor(t / 12) + '-' + C.pad(t % 12 + 1); }
  const AYDA = ['Ocak’ta', 'Şubat’ta', 'Mart’ta', 'Nisan’da', 'Mayıs’ta', 'Haziran’da', 'Temmuz’da', 'Ağustos’ta', 'Eylül’de', 'Ekim’de', 'Kasım’da', 'Aralık’ta'];
  const ayAdi = ym => C.MONTHS[+ym.slice(5) - 1];
  const n = x => C.fmtNum(x);
  const tl = x => C.fmtMoney(x) + ' TL';
  const yarim = min => Math.round(min) % 30 === 0;                       // 6,5 saat ama 44 saat 50 dk
  const sa = min => yarim(min) ? C.fmtHours(min) + ' saat' : sure(min);
  const saK = min => yarim(min) ? C.fmtHours(min) + ' sa' : C.fmtHM(min);
  const gunAy = iso => +iso.slice(8) + ' ' + C.MONTHS[+iso.slice(5, 7) - 1];
  const gunKisa = iso => gunAy(iso) + ' ' + C.DAY_NAMES[C.weekday(iso)];
  function aralik(a, b) { return a.slice(0, 7) === b.slice(0, 7) ? +a.slice(8) + '–' + gunAy(b) : gunAy(a) + ' – ' + gunAy(b); }
  const izinMi = t => t === 'izin' || t === 'rapor';
  const ozelMi = t => t === 'pazar' || t === 'tatil' || t === 'yarim';
  const turAdi = t => ({ normal: 'Normal gün', pazar: 'Pazar', tatil: 'Resmî tatil', yarim: 'Yarım gün tatil', izin: 'İzin', rapor: 'Rapor' }[t] || t);
  const dkYaz = min => Math.floor(min / 60) + ':' + C.pad(min % 60);
  function dkOku(str) {
    const s = String(str || '').trim(); if (!s) return null;
    const m = s.match(/^(\d{1,2})[:.](\d{2})$/); if (m) return +m[1] * 60 + +m[2];
    const v = C.num(s, NaN); return isFinite(v) ? Math.round(v * 60) : null;
  }

  /* ================= Gökyüzü: saatin rengi ================= */
  const GOK = [[360, 249, 201, 160], [450, 191, 225, 245], [720, 124, 195, 238], [930, 181, 216, 226], [1050, 248, 211, 107], [1110, 244, 176, 76], [1185, 238, 135, 72],
    [1245, 214, 92, 96], [1275, 190, 74, 112], [1350, 142, 76, 156], [1440, 74, 69, 155], [1500, 38, 44, 112], [1620, 22, 27, 73], [1740, 43, 47, 107], [1800, 231, 156, 134]];
  function gokRgb(m) {
    m = ((m - 360) % 1440 + 1440) % 1440 + 360;
    for (let i = 1; i < GOK.length; i++) if (m <= GOK[i][0]) {
      const a = GOK[i - 1], b = GOK[i], t = (m - a[0]) / (b[0] - a[0]);
      return [1, 2, 3].map(j => Math.round(a[j] + (b[j] - a[j]) * t));
    }
    return GOK[0].slice(1);
  }
  const gokRenk = m => 'rgb(' + gokRgb(m).join(',') + ')';
  function gokYazi(m) {
    const l = gokRgb(m).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    return .2126 * l[0] + .7152 * l[1] + .0722 * l[2] > .19 ? '#0a0d22' : '#fff';
  }
  function gokSer(a, b, k) { k = k || Math.max(2, Math.round((b - a) / 40)); return 'linear-gradient(90deg,' + Array.from({ length: k + 1 }, (_, i) => gokRenk(a + (b - a) * i / k)).join(',') + ')'; }
  const YILDIZ = [[1235, 22, 1], [1290, 46, 1], [1312, 14, 0], [1345, 62, 1], [1372, 30, 0], [1400, 12, 1], [1418, 50, 0], [1452, 24, 0], [1475, 66, 1], [1498, 40, 0], [1530, 16, 0], [1552, 56, 1], [1580, 32, 0], [1606, 70, 1], [1630, 20, 0], [1662, 48, 1], [1690, 28, 0], [1722, 60, 1]];
  /* o: {a, b: çalışılan aralık (dk, gün başından), simdi, isaret: [[dk, yazı, kalın]]} */
  function serit(o) {
    const w0 = o.a != null && o.a < 360 ? Math.floor(o.a / 60) * 60 : 360, x = t => Math.max(0, Math.min(100, (t - w0) / 14.4)), yz = v => v.toFixed(2) + '%';
    let h = '<div class="gok" aria-hidden="true" style="background:' + gokSer(w0, w0 + 1440, 48) + '">';
    YILDIZ.forEach(s => { h += '<i class="yz' + (s[2] ? ' k' : '') + '" style="left:' + yz(x(s[0])) + ';top:' + s[1] + '%"></i>'; });
    if (o.a == null) h += '<i class="ort" style="left:0;right:0"></i>';
    else {
      h += '<i class="ort" style="left:0;width:' + yz(x(o.a)) + '"></i><i class="ort" style="left:' + yz(x(o.b)) + ';right:0"></i>';
      h += '<i class="kn" style="left:' + yz(x(o.a)) + '"></i>';
      if (o.simdi == null) h += '<i class="kn" style="left:' + yz(x(o.b)) + '"></i>';
    }
    (o.isaret || []).forEach(m => { if (!m[2]) h += '<i class="im" style="left:' + yz(x(m[0])) + '"></i>'; });
    if (o.simdi != null) {
      const g = o.simdi >= 390 && o.simdi < 1110, p = ((o.simdi - (g ? 390 : 1110)) % 1440 + 1440) % 1440 / 720;
      h += '<i class="cis ' + (g ? 'gun' : 'ay') + '" style="left:' + yz(Math.max(6, Math.min(94, x(o.simdi)))) + ';top:' + (72 - Math.sin(Math.min(1, p) * Math.PI) * 42).toFixed(0) + '%"></i>';
    }
    h += '</div><div class="gk-et">';
    const son = [];
    (o.isaret || []).slice().sort((a, b) => (b[2] ? 1 : 0) - (a[2] ? 1 : 0)).forEach(m => {
      const v = x(m[0]); if (son.some(s => Math.abs(s - v) < 11)) return; son.push(v);
      h += '<span class="' + (m[2] ? 'b ' : '') + (v < 7 ? 'sol' : v > 93 ? 'sag' : '') + '" style="left:' + yz(v) + '">' + m[1] + '</span>';
    });
    return h + '</div>';
  }
  const mutlak = (t, a) => { const m = C.parseTime(t); return m == null ? null : m <= a ? m + 1440 : m; };
  function isaretler(a) {   // normal çıkış ve gece parası saati
    const s = S(), L = [], o = mutlak(s.defaultOut, a), g = mutlak(s.lateTime, a);
    if (o != null) L.push([o, s.defaultOut]);
    if (g != null && s.lateAmount) L.push([g, '★ ' + s.lateTime]);
    return L;
  }

  /* ================= Pencere ================= */
  let acik = false, sonra = null;
  function pencere(o) {
    dlg.innerHTML = '<div class="pb"><h2 id="sheetT">' + esc(o.t) + '</h2><button type="button" class="yuv" data-kapat aria-label="Kapat">' + ic('kapat') + '</button></div><div class="pi anl">' + o.h + '</div>' +
      (o.d ? '<div class="pd' + (o.ikili ? ' ikili' : '') + '">' + o.d + '</div>' : '');
    if (!acik) { acik = true; history.pushState({ p: 1 }, ''); dlg.showModal(); }
    $('.pi', dlg).scrollTop = 0;
  }
  function kapat(f) { if (!acik) { if (f) f(); return; } sonra = f || null; history.back(); }
  window.addEventListener('popstate', () => { if (!acik) return; acik = false; dlg.close(); const f = sonra, c = sorCevap; sonra = null; sorCevap = null; if (f) f(); else if (c) c(false); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); kapat(); });
  dlg.addEventListener('click', e => { if (e.target === dlg) kapat(); });
  let sorCevap = null;
  function sor(t, m, evet, o) {
    o = o || {};
    return new Promise(res => {
      pencere({ t: t, h: '<p>' + m + '</p>', ikili: true, d: '<button type="button" class="btn bos" data-c="0">' + (o.hayir || 'Vazgeç') + '</button><button type="button" class="btn' + (o.tehlike ? ' kirmizi' : '') + '" data-c="1">' + evet + '</button>' });
      sorCevap = res;
      $$('[data-c]', dlg).forEach(b => { b.onclick = () => { const v = b.dataset.c === '1'; sorCevap = null; kapat(() => res(v)); }; });
    });
  }
  function uyar(t, m) { pencere({ t: t, h: '<p>' + m + '</p>', d: '<button type="button" class="btn" data-kapat>Tamam</button>' }); }
  let YARDIM = {}, sira = 0;
  function q(t, h) { const id = 'y' + (++sira); YARDIM[id] = { t: t, h: h }; return '<button type="button" class="q" data-y="' + id + '" aria-label="' + esc(t) + ' nedir?">?</button>'; }
  document.addEventListener('click', e => {
    const y = e.target.closest('[data-y]'); if (y) { const p = YARDIM[y.dataset.y]; if (p) pencere({ t: p.t, h: p.h, d: '<button type="button" class="btn" data-kapat>Anladım</button>' }); return; }
    if (e.target.closest('[data-kapat]')) { kapat(); return; }
    const g = e.target.closest('[data-git]'); if (g) { e.preventDefault(); const h = g.dataset.git; kapat(() => git(h)); }
  });

  let tSay = null;
  function bildir(m, ad, f) {
    const t = $('#toast'), b = $('button', t);
    $('span', t).textContent = m; b.hidden = !ad;
    if (ad) { b.textContent = ad; b.onclick = () => { t.hidden = true; f(); }; }
    t.hidden = false; clearTimeout(tSay); tSay = setTimeout(() => { t.hidden = true; }, ad ? 7000 : 3500);
  }

  /* Dosya indir, paylaş */
  function indir(ad, tur, veri) {
    const u = URL.createObjectURL(new Blob([veri], { type: tur })), a = document.createElement('a');
    a.href = u; a.download = ad; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000);
  }
  function paylasilir(ad, tur) { try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], ad, { type: tur })] })); } catch (e) { return false; } }
  // Söz verir: true gönderildi (ya da telefona indi), false vazgeçildi
  function dosyaPaylas(ad, tur, veri) { return navigator.share({ files: [new File([veri], ad, { type: tur })], title: ad }).then(() => true, e => { if (e && e.name === 'AbortError') return false; indir(ad, tur, veri); return true; }); }
  async function yaziPaylas(t, m) {
    if (navigator.share) { try { await navigator.share({ title: t, text: m }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(m); bildir('Kopyalandı. İstediğin yere yapıştırabilirsin.'); }
    catch (e) { pencere({ t: t, h: '<textarea readonly rows="10">' + esc(m) + '</textarea><p class="not">Yazıyı basılı tutup kopyala.</p>' }); }
  }

  /* ================= Yönlendirme ================= */
  const V = {};
  let secili = ymOf(today()), sonGun = today();
  // Açık kalan uygulamada gün dönünce: “bu ay”a bakılıyorsa yeni aya geçilir
  function gunDondu() {
    const t = today(); if (t === sonGun) return;
    const eski = ymOf(sonGun), bu = ymOf(t), r = yol(); sonGun = t;
    if (eski === bu || (secili !== eski && secili <= bu)) return;
    secili = bu; if (ayMi(r.a) && r.a !== bu && !r.b) adres('#/' + r.ad);
  }
  function yol() {
    const p = (location.hash || '#/ozet').replace(/^#\/?/, '').split('/');
    const eski = { dokum: 'kayit', rapor: 'bordro' }[p[0]];         // önceki sürümün adresleri
    if (eski) return { ad: eski, a: p[1] || '', b: p[2] || '' };
    if (p[0] === 'nasil') return { ad: 'ayarlar', a: 'nasil', b: '' };
    return { ad: p[0] || 'ozet', a: p[1] || '', b: p[2] || '' };
  }
  function git(h) { if (location.hash === h) ciz(); else location.hash = h; }
  const adres = h => history.replaceState(history.state, '', h);
  const ayMi = s => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
  function ciz() {
    gunDondu();
    let r = yol();
    if (!D.onboarded && (S().salaries.length || Object.keys(D.days).length)) { D.onboarded = true; save(); }
    if (!D.onboarded && r.ad === 'ozet') r = { ad: 'hosgeldin', a: '', b: '' };
    if (!V[r.ad]) r = { ad: 'ozet', a: '', b: '' };
    YARDIM = {};
    const tam = r.ad === 'hosgeldin' || (r.ad === 'kayit' && (C.isISO(r.a) || r.a === 'hafta')) || (r.ad === 'kayit' && r.a === 'gun');
    $('#nav').hidden = tam; app.className = tam ? 'tam' : ''; document.body.classList.toggle('tamacik', tam);
    $$('.nav a').forEach(a => { if (a.dataset.tab === r.ad) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (ayMi(r.a)) secili = r.a;
    V[r.ad](r);
  }
  window.addEventListener('hashchange', () => { ciz(); window.scrollTo(0, 0); });

  /* ================= Ortak parçalar ================= */
  function ayBasligi(sekme, ek) {
    const bu = ymOf(today());
    return '<header class="ust"><h1><button type="button" data-aylar aria-label="Ay seç: ' + C.fmtMonth(secili) + '">' + C.fmtMonth(secili) + ic('asagi') + '</button></h1>' + (ek || '') +
      '<a class="yuv" href="#/' + sekme + '/' + ayEkle(secili, -1) + '" aria-label="Önceki ay">' + ic('sol') + '</a><a class="yuv" href="#/' + sekme + '/' + ayEkle(secili, 1) + '" aria-label="Sonraki ay">' + ic('sag') + '</a></header>' +
      (secili !== bu ? '<button type="button" class="simdi" data-git="#/' + sekme + '/' + bu + '">Bu aya dön</button>' : '');
  }
  function aylariBagla(sekme) {
    const b = $('[data-aylar]', app); if (!b) return;
    b.onclick = () => {
      const bu = ymOf(today()), cache = {}, son = secili > bu ? secili : bu, L = [];
      for (let i = 0; i < 13; i++) { const ym = ayEkle(son, -i); L.push([ym, C.monthPay(D, ym, cache)]); }
      const eb = Math.max(1, ...L.map(x => x[1].toplam));
      pencere({ t: 'Aylar', h: '<p class="not">Her ay eline geçen tutar. Bir aya dokun, o ay açılsın.</p><ul class="aylar">' + L.map(([ym, P]) =>
        '<li' + (ym === secili ? ' aria-current="true"' : '') + '><button type="button" data-git="#/' + sekme + '/' + ym + '"><span>' + ayAdi(ym).slice(0, 3) + ' ' + ym.slice(0, 4) + '</span>' +
        (P.toplam > 0 ? '<i style="width:' + (P.toplam / eb * 100).toFixed(1) + '%"></i>' : '<small class="not">' + (P.once ? 'işe girmeden önce' : 'bilgi yok') + '</small>') + '<b>' + (P.toplam > 0 ? C.fmtMoney(P.toplam) : '') + '</b></button></li>').join('') + '</ul>' });
    };
  }
  function altBaslik(t, geri, ek) { return '<header class="ust"><a class="yuv" href="' + geri + '" aria-label="Geri">' + ic('geri') + '</a><h1>' + t + '</h1>' + (ek || '') + '</header>'; }
  const uyariYazisi = () => '<p class="disc">Tahmini hesaptır, hukuki danışmanlık değildir. Ücretsiz bilgi: ALO 170.</p>';
  function alan(o) {
    return '<div class="al"><div class="lb"><label for="' + o.id + '">' + o.l + '</label>' + (o.q ? q(o.qt || o.l, o.q) : '') + '</div>' + o.i + (o.ip ? '<p class="ip"' + (o.ipId ? ' id="' + o.ipId + '"' : '') + '>' + o.ip + '</p>' : '') + '</div>';
  }
  const para = (id, v, y) => '<input type="text" class="para" id="' + id + '" inputmode="decimal" autocomplete="off" placeholder="' + (y || '0') + '" value="' + esc(v ? C.fmtMoney(v) : '') + '">';
  const saatG = (id, v, y) => '<input type="text" class="saat" id="' + id + '" inputmode="numeric" autocomplete="off" placeholder="' + (y || '08:30') + '" value="' + esc(v) + '">';
  function paraOku(v) {      // "44 bin", "44.040", "28.075,50"
    let s = String(v == null ? '' : v).toLowerCase().replace(/tl|₺|\s/g, ''), k = 1; if (!s) return 0;
    if (/bin$/.test(s)) { k = 1000; s = s.slice(0, -3); }
    const x = C.num(s, NaN); return isFinite(x) && x >= 0 ? C.r2(x * k) : NaN;
  }

  /* ================= KARŞILAMA ================= */
  let ob = null;
  V.hosgeldin = () => {
    const s = S();
    ob = ob || { adim: 0, bank: '', cash: '', kind: 'net', giris: s.defaultIn || '08:30', cikis: s.defaultOut || '17:30', start: s.startDate || '' };
    let h = '<div class="kars1">';
    if (ob.adim === 0) {
      h += '<div class="gok" aria-hidden="true" style="background:' + gokSer(360, 1800, 48) + '">' + YILDIZ.map(y => '<i class="yz' + (y[2] ? ' k' : '') + '" style="left:' + ((y[0] - 360) / 14.4).toFixed(1) + '%;top:' + y[1] + '%"></i>').join('') + '<i class="cis gun" style="left:38%;top:38%"></i><i class="cis ay" style="left:79%;top:30%"></i></div>' +
        '<h1>Ay sonunda eline ne geçecek?</h1><p>Maaşını bir kez yaz, işe gelirken ve çıkarken tek dokunuşla kaydet. Mesai, pazar ve tatil hakkın kendiliğinden hesaplansın.</p>' +
        '<div class="bosluk"></div><button type="button" class="btn iri gen" id="obIleri">Başla</button><div class="yazililar"><button type="button" class="yazili" id="obAtla">Sonra doldururum</button><button type="button" class="yazili" id="obYedek">Yedeğim var</button></div><p class="not" style="text-align:center">Bilgilerin yalnızca bu telefonda durur.</p>';
    } else {
      h += '<div class="ilerle" role="img" aria-label="Adım ' + ob.adim + ', toplam 2">' + [1, 2].map(i => '<i class="' + (i <= ob.adim ? 'on' : '') + '"></i>').join('') + '</div>';
      if (ob.adim === 1) h += '<h1>Maaşın ne kadar?</h1><p>Eline geçen aylık tutarı yaz. Bankaya ve elden verileni ayır.</p>' +
        alan({ id: 'obBank', l: 'Bankaya yatan (TL)', i: '<input type="text" class="para" id="obBank" inputmode="decimal" autocomplete="off" placeholder="28.075,50" value="' + esc(ob.bank) + '">' }) +
        alan({ id: 'obCash', l: 'Elden verilen (TL)', i: '<input type="text" class="para" id="obCash" inputmode="decimal" autocomplete="off" placeholder="yoksa boş bırak" value="' + esc(ob.cash) + '">' });
      else h += '<h1>Çalışma saatlerin?</h1><p>Geçmiş günleri girerken ve gününü izlerken kullanılır.</p><div class="saatler" style="margin-top:1rem"><div><label class="not" for="obIn">Giriş</label>' + saatG('obIn', ob.giris) + '</div><div><label class="not" for="obOut">Normal çıkış</label>' + saatG('obOut', ob.cikis, '17:30') + '</div></div>' +
        alan({ id: 'obStart', l: 'İşe giriş tarihin', i: '<input type="date" id="obStart" value="' + esc(ob.start) + '">', ip: 'Bilmiyorsan boş bırak. Toplamlar bu günden başlar.' });
      h += '<div class="bosluk"></div><div class="ikili"><button type="button" class="btn bos" id="obGeri">Geri</button><button type="button" class="btn" id="obIleri">' + (ob.adim === 2 ? 'Bitir' : 'Devam') + '</button></div>';
    }
    app.innerHTML = h + '</div>';
    const al = () => { [['obBank', 'bank'], ['obCash', 'cash'], ['obIn', 'giris'], ['obOut', 'cikis'], ['obStart', 'start']].forEach(([id, k]) => { const e = $('#' + id); if (e) ob[k] = e.value; }); };
    if ($('#obAtla')) $('#obAtla').onclick = () => { D.onboarded = true; save(); ob = null; git('#/ozet'); };
    if ($('#obYedek')) $('#obYedek').onclick = () => { D.onboarded = true; save(); ob = null; git('#/ayarlar/yedek'); };
    if ($('#obGeri')) $('#obGeri').onclick = () => { al(); ob.adim--; ciz(); };
    $('#obIleri').onclick = () => {
      al();
      if (ob.adim === 1 && (!isFinite(paraOku(ob.bank)) || !isFinite(paraOku(ob.cash)))) return uyar('Tutar anlaşılmadı', 'Tutarı sayı olarak yaz. Örnek: 28.075,50');
      if (ob.adim === 2 && (!C.normTime(ob.giris) || !C.normTime(ob.cikis))) return uyar('Saat anlaşılmadı', 'Saati 08:30 ya da 830 gibi yaz.');
      if (ob.adim < 2) { ob.adim++; ciz(); return; }
      const bk = paraOku(ob.bank), cs = paraOku(ob.cash), from = C.isISO(ob.start) ? ob.start : today().slice(0, 4) + '-01-01';
      if (C.isISO(ob.start)) s.startDate = ob.start;
      if (bk + cs > 0) { s.salaries = s.salaries.filter(x => x.from !== from); s.salaries.push({ from: from, kind: 'net', bank: bk, cash: cs }); C.sortSalaries(s); }
      s.defaultIn = C.normTime(ob.giris); s.defaultOut = C.normTime(ob.cikis);
      D.onboarded = true; save(); ob = null; titre(); git('#/ozet'); bildir('Hazırsın. İşe gelince “İşe geldim”e dokun.');
    };
  };

  /* ================= ÖZET ================= */
  let donem = 'w', kurulum = null;
  const kurulu = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const bosKayit = () => ({ in: '', out: '', brk: null, type: 'auto', paid: 0, note: '' });
  function sure(min) { min = Math.round(min); const h = Math.floor(min / 60), m = min % 60; return (h ? h + ' saat' : '') + (h && m ? ' ' : '') + (m || !h ? m + ' dk' : ''); }

  // Bugün işte mi? Gece yarısını geçen çalışma için öğlene kadar dünkü kayda bakılır.
  function bugunDurum() {
    const t = today(), rec = D.days[t], y = C.addDays(t, -1), ry = D.days[y];
    if (rec && izinMi(rec.type)) return { k: 'izin', iso: t, rec: rec };
    if (rec && rec.in && !rec.out) return { k: 'iste', iso: t, rec: rec };
    if (ry && ry.in && !ry.out && !izinMi(ry.type) && !(rec && rec.in) && dkSimdi() < 720) return { k: 'iste', iso: y, rec: ry, dun: true };
    if (rec && rec.in && rec.out) return { k: 'bitti', iso: t, rec: rec };
    return { k: 'yok', iso: t, rec: rec };
  }
  function bugunKarti() {
    const st = bugunDurum(), s = S(), t = today(), dy = C.computeDay(D, st.iso), simdi = dkSimdi();
    const bas = C.DAY_NAMES[C.weekday(t)] + ', ' + gunAy(t);
    let ser, durum = '', cumle = '', dug = '', alt = '';
    const dunku = D.days[C.addDays(t, -1)], dunBitti = simdi < 360 && dunku && dunku.in && dunku.out && !izinMi(dunku.type);
    const ozel = dy.holiday && dy.type !== 'normal' ? esc(dy.holiday.name) + '. ' : '';
    if (st.k === 'iste') {
      const a = C.parseTime(st.rec.in), now = simdi + (st.dun ? 1440 : 0), el = Math.max(0, now - a), net = Math.max(0, el - C.autoBreak(el, s));
      const nr = mutlak(s.defaultOut, a), gc = mutlak(s.lateTime, a);
      ser = serit({ a: a, b: Math.max(a, now), simdi: now, isaret: [[a, st.rec.in, true]].concat(isaretler(a)) });
      durum = C.fmtHM(el) + ' oldu';
      if (nr != null && now < nr) cumle = 'Normal çıkışına <b>' + sure(nr - now) + '</b> var.';
      else if (gc != null && s.lateAmount && now <= gc) cumle = C.fmtMoney(s.lateAmount) + ' TL gece parasına <b>' + sure(gc - now + 1) + '</b> var.';
      else if (gc != null && s.lateAmount) cumle = 'Saat ' + s.lateTime + ' geçti: çıkarken <b>' + C.fmtMoney(s.lateAmount) + ' TL</b> gece paran yazılacak.';
      else cumle = 'Moladan sonra <b>' + sure(net) + '</b> çalıştın.';
      if (net > s.dailyLimit * 60) cumle += ' Günlük ' + n(s.dailyLimit) + ' saati geçtin.';
      dug = '<button type="button" class="btn iri gen altin" id="cikis">' + ic('cikis') + 'Çıkıyorum</button>';
      alt = '<button type="button" class="yazili" data-git="#/kayit/' + st.iso + '">Girişi düzelt</button>';
    } else if (st.k === 'bitti') {
      ser = serit({ a: dy.inMin, b: dy.exitAbs, isaret: [[dy.inMin, st.rec.in, true], [dy.exitAbs, st.rec.out, true]] });
      durum = 'Bitti';
      cumle = 'Mola düşünce <b>' + sa(dy.net) + '</b> çalıştın.' + (dy.paid ? ' Mesai paran <b>' + tl(dy.paid) + '</b>.' : '');
      dug = '<button type="button" class="btn gen ikinci" data-git="#/kayit/' + t + '">Kaydı aç</button>';
      alt = '<button type="button" class="yazili" id="cikis">Çıkışı şimdiye al</button>';
    } else if (st.k === 'izin') {
      ser = serit({ simdi: simdi, isaret: [] });
      durum = st.rec.type === 'izin' ? 'İzinlisin' : 'Raporlusun';
      cumle = 'Bugünün saati hesaba girmez.';
      dug = '<button type="button" class="btn gen ikinci" data-git="#/kayit/' + t + '">Kaydı aç</button>';
    } else {
      const g = C.parseTime(s.defaultIn), basl = g == null ? 510 : g;
      ser = serit({ simdi: simdi < 360 ? simdi + 1440 : simdi, isaret: isaretler(basl) });
      cumle = ozel + (dy.type === 'pazar' ? 'Bugün çalışırsan günlük ücretinin ' + n(s.sundayBonus) + ' katı ek hakkın olur.' : dy.type === 'tatil' ? 'Bugün çalışırsan ' + n(s.holidayBonus) + ' günlük ücret ek hakkın olur.' : dy.type === 'yarim' ? 'Saat ' + s.halfHolidayStart + ' sonrası tatil sayılır.' : 'Gelince dokun, girişin yazılsın.');
      dug = '<button type="button" class="btn iri gen altin" id="giris">' + ic('giris') + 'İşe geldim</button>';
      alt = '<button type="button" class="yazili" id="cikis">' + (dunBitti ? 'Dünkü çıkışı şimdiye al' : 'Girişi unuttum, çıkıyorum') + '</button><button type="button" class="yazili" data-git="#/kayit/' + t + '">Saati elle yaz</button>';
    }
    return '<section class="kart bugun" id="bugun">' + ser + '<div class="ic"><div class="bs"><h2>' + (st.dun ? 'Dün başlayan günün' : bas) + '</h2>' + (durum ? '<span class="dr">' + durum + '</span>' : '') + '</div><p class="cml">' + cumle + '</p>' + dug + (alt ? '<div class="alt">' + alt + '</div>' : '') + '</div></section>';
  }
  function bugunBagla() {
    const g = $('#giris'), c = $('#cikis');
    if (g) g.onclick = girisYaz;
    if (c) c.onclick = cikisYaz;
  }
  async function girisYaz() {
    const t = today(), now = saatSimdi(), r = D.days[t];
    if (r && r.in && !await sor('Giriş değişsin mi?', 'Bugün için giriş zaten <b>' + esc(r.in) + '</b>. <b>' + now + '</b> ile değiştirilsin mi?', 'Değiştir')) return;
    const eski = r ? Object.assign({}, r) : null;
    D.days[t] = Object.assign(bosKayit(), r || {}, { in: now });
    if (izinMi(D.days[t].type)) D.days[t].type = 'auto';
    if (!save()) return;
    titre(); ciz();
    bildir('Giriş ' + now + ' yazıldı. Kolay gelsin.', 'Geri al', () => { if (eski) D.days[t] = eski; else delete D.days[t]; save(); ciz(); });
  }
  async function cikisYaz() {
    const t = today(), now = saatSimdi(), st = bugunDurum(), rt = D.days[t], s = S();
    let iso = st.iso;
    if (st.k === 'bitti' && !await sor('Çıkış değişsin mi?', 'Bugün için çıkış zaten <b>' + esc(rt.out) + '</b>. <b>' + now + '</b> ile değiştirilsin mi?', 'Değiştir')) return;
    if (st.k === 'izin' && !await sor('Bugün çalıştın mı?', 'Bugün “' + turAdi(rt.type) + '” yazılı. Çalışma gününe çevrilip çıkış <b>' + now + '</b> yazılsın mı?', 'Yaz')) return;
    if (st.k === 'yok') {
      // Giriş yazılmamışsa: gece yarısından sonraki çıkış dünkü güne aittir. Dün kapanmışsa üstüne yazmadan önce sorulur
      if (dkSimdi() < 360) {
        iso = C.addDays(t, -1); const dun = D.days[iso];
        if (dun && izinMi(dun.type)) { if (!await sor('Dün çalıştın mı?', 'Dün “' + turAdi(dun.type) + '” yazılı. Çalışma gününe çevrilip çıkış <b>' + now + '</b> yazılsın mı?', 'Yaz')) return; }
        else if (dun && dun.in && dun.out && !await sor('Dünkü çıkış değişsin mi?', 'Dün için çıkış zaten <b>' + esc(dun.out) + '</b>. <b>' + now + '</b> ile değiştirilsin mi?', 'Değiştir')) return;
      }
    }
    if (!s.defaultIn && !(D.days[iso] && D.days[iso].in)) { gunYukle(iso); if (izinMi(f.type)) f.type = 'auto'; f.out = now; f.dirty = true; git('#/kayit/' + iso); bildir('Giriş saatini de yaz, sonra Kaydet’e bas.'); return; }
    const eski = D.days[iso] ? Object.assign({}, D.days[iso]) : null;
    const rec = D.days[iso] = Object.assign(bosKayit(), D.days[iso] || {});
    if (izinMi(rec.type)) rec.type = 'auto';
    if (!rec.in) rec.in = s.defaultIn;
    rec.out = now;
    let d = C.computeDay(D, iso), yazildi = false;
    if (d.late && !(+rec.paid > 0) && s.lateAmount) { rec.paid = s.lateAmount; yazildi = true; }
    if (!save()) return;
    titre(); ciz(); d = C.computeDay(D, iso);
    bildir('Çıkış ' + now + ' yazıldı: ' + sa(d.net) + ' çalıştın' + (yazildi ? ', ' + C.fmtMoney(rec.paid) + ' TL gece paran eklendi' : '') + '.', 'Geri al', () => { if (eski) D.days[iso] = eski; else delete D.days[iso]; save(); ciz(); });
  }

  /* Büyük tutarı satıra sığdırır */
  function sigdir() {
    const b = $('.tutar .buyuk', app); if (!b) return;
    b.style.setProperty('--fs', '5.4rem');
    const en = b.parentElement.clientWidth, w = b.scrollWidth, rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (w > en) b.style.setProperty('--fs', Math.max(2.2, 5.4 * en / w - .06).toFixed(2) + 'rem');
    void rem;
  }
  window.addEventListener('resize', sigdir);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sigdir);

  function parcalar(P) {   // çubuk ve satırlar: [sınıf, ad, küçük yazı, satır tutarı, çubuk payı]
    let kes = P.kayip + P.avans, b = P.maasBanka || 0, e = P.maasElden || 0, k = kes;
    const L = [], al = x => { const v = Math.min(x, k); k -= v; return x - v; };
    const bp = al(b), ep = al(e);
    if (b) L.push(['banka', 'Bankaya yatan maaş', '', b, bp]);
    if (e) L.push(['elden', 'Elden maaş', '', e, ep]);
    if (P.mesai) L.push(['mesai', 'Mesai parası', P.mesaiGun + ' gün', P.mesai, P.mesai]);
    if (P.ek) L.push(['ek', 'Ek ödeme', '', P.ek, P.ek]);
    if (P.girisGun) L.push(['eksi', 'İşe girmeden önceki günler', '', -C.r2((P.maas || 0) * (30 - P.girisGun) / 30), 0]);
    if (P.ucretsiz) L.push(['eksi', P.ucretsiz + ' ücretsiz gün', '', -C.r2(P.kayip - (P.girisGun ? C.r2((P.maas || 0) * (30 - P.girisGun) / 30) : 0)), 0]);
    if (P.avans) L.push(['eksi', 'Avans, kesinti', '', -P.avans, 0]);
    return { L: L, kes: kes };
  }
  function tutarBolumu(ym, P) {
    const bu = ymOf(today()), zaman = ym === bu ? 0 : ym > bu ? 1 : -1, s = S();
    if (P.once) return '<section class="tutar"><p class="et">' + C.fmtMonth(ym) + '</p><p class="nerede" style="margin-top:.6rem">Bu ay daha işe girmemiştin. İşe giriş tarihin ' + C.fmtDate(s.startDate) + '.</p></section>';
    const X = parcalar(P);
    let h = '<section class="tutar"><p class="et"><span>' + (zaman === 0 ? 'Bu ay eline geçecek' : zaman > 0 ? AYDA[+ym.slice(5) - 1] + ' eline geçecek' : AYDA[+ym.slice(5) - 1] + ' eline geçen') + '</span><button type="button" class="yazili" id="ekler" aria-label="Avans, ek ödeme ya da ücretsiz gün ekle">Avans, ek ödeme</button></p>' +
      '<p class="buyuk' + (P.toplam < 0 ? ' eksi' : '') + '">' + C.fmtMoney(P.toplam) + '<small>TL</small></p>';
    if (P.maasVar) {
      const ek = zaman < 0 ? ['yattı', 'verildi'] : ['yatacak', 'verilecek'];
      h += '<p class="nerede">' + (P.yatacak > 0 && P.eldenToplam > 0 ? 'Bankaya <b>' + tl(P.yatacak) + '</b>, elden <b>' + tl(P.eldenToplam) + '</b>.' : P.yatacak > 0 ? 'Hepsi bankaya ' + ek[0] + '.' : P.eldenToplam > 0 ? 'Hepsi elden ' + ek[1] + '.' : 'Bu ay için tutar yok.') + '</p>';
    } else h += '<p class="nerede">Şimdilik yalnız mesai paran. Maaşını yazınca toplam görünür.</p>';
    if (X.L.length) {
      h += '<div class="cubuk" role="img" aria-label="' + X.L.map(x => x[1] + ' ' + tl(x[3])).join(', ') + '">' + X.L.filter(x => x[4] > 0).map(x => '<i class="c-' + x[0] + '" style="flex-grow:' + x[4].toFixed(2) + '"></i>').join('') + (X.kes > 0 ? '<i class="c-eksi" style="flex-grow:' + X.kes.toFixed(2) + '"></i>' : '') + '</div>';
      h += '<ul class="dok">' + X.L.map(x => '<li><i class="r c-' + x[0] + '"></i><span>' + x[1] + (x[2] ? ' <small>' + x[2] + '</small>' : '') + '</span><b>' + C.fmtMoney(x[3]) + '</b></li>').join('') + '</ul>';
    }
    return h + '</section>';
  }

  function isler() {
    const s = S(), t = today(), L = [], keys = Object.keys(D.days).sort(), st = bugunDurum();
    const ekle = (c, m, d) => L.push('<li class="' + c + '"><div>' + m + (d ? '<div class="dd">' + d + '</div>' : '') + '</div></li>');
    if (tasindi) {
      const p = [tasindi.maas ? 'maaşın' : '', tasindi.gun ? tasindi.gun + ' çıkış kaydın' : '', tasindi.ay ? tasindi.ay + ' ayın ekleri' : ''].filter(Boolean);
      ekle('y', '<b>Maaş Hesaplama buraya taşındı.</b> ' + p.join(', ').replace(/^./, c => c.toLocaleUpperCase('tr')) + ' alındı; oradaki bilgiler de duruyor.', '<button type="button" id="tasTamam">Tamam</button>');
    }
    if (!s.salaries.length) ekle('', '<b>Maaşın yazılı değil.</b> Yazınca ay sonunda eline geçecek tutar ve mesai hakkın hesaplanır.', '<a href="#/ayarlar/maas">Maaşımı yaz</a>');
    const acik = keys.filter(k => { const r = D.days[k]; return r.in && !r.out && !izinMi(r.type) && !(st.k === 'iste' && st.iso === k) && k <= t; });
    if (acik.length) ekle('', '<b>' + (acik.length === 1 ? 'Bir günün' : acik.length + ' günün') + ' çıkışı yazılmamış.</b> Yazana kadar hesaba girmez.', acik.slice(-4).map(k => '<a href="#/kayit/' + k + '">' + gunAy(k) + '</a>').join(''));
    const y = +t.slice(0, 4) + (t.slice(5) >= '12-15' ? 1 : 0), Y = C.yeniYil(D, y);
    if (Y && Y.row && !Y.girildi && s.yeniYil !== y && (t.slice(5) >= '12-15' || t.slice(5) <= '02-10'))
      ekle('y', '<b>' + y + ' maaşın belli oldu mu?</b> Asgari ücret %' + n(C.r2((Y.oran - 1) * 100)) + ' artıyor. Maaşın aynı oranda artarsa <b class="nb">' + tl(Y.bank + (Y.kind === 'brut' ? 0 : Y.cash)) + (Y.kind === 'brut' ? ' brüt' : '') + '</b> olur.', '<a href="#/ayarlar/maas/yeni">Yeni maaşı yaz</a><button type="button" id="yyGec">Bir daha sorma</button>');
    const yt = C.computePeriod(D, t.slice(0, 4) + '-01-01', t.slice(0, 4) + '-12-31').totals;
    if (yt.otWorked > s.yearlyLimit * 60) ekle('k', '<b>Bu yıl ' + sa(yt.otWorked) + ' mesai yaptın.</b> Kanundaki yıllık sınır ' + n(s.yearlyLimit) + ' saat.');
    if (keys.length >= 3) {
      const lb = D.lastBackup, yas = lb ? Math.round((Date.parse(t) - Date.parse(lb)) / 864e5) : null;
      if (yas === null || yas >= 30) ekle('y', '<b>' + (yas === null ? 'Hiç yedek almadın.' : 'Son yedeğin ' + yas + ' gün önce.') + '</b> Telefon bozulursa kayıtların gitmesin.', '<a href="#/ayarlar/yedek">Yedek al</a>');
    }
    if (!kurulu && kurulum) ekle('y', '<b>Ana ekrana ekle.</b> Uygulama gibi açılır, internetsiz de çalışır.', '<button type="button" id="kurBtn">Ekle</button>');
    return L.length ? '<ul class="isler">' + L.join('') + '</ul>' : '';
  }
  function islerBagla() {
    const a = $('#tasTamam'), b = $('#yyGec'), c = $('#kurBtn');
    if (a) a.onclick = () => { tasindi = null; ciz(); };
    if (b) b.onclick = () => { const t = today(); S().yeniYil = +t.slice(0, 4) + (t.slice(5) >= '12-15' ? 1 : 0); save(); ciz(); };
    if (c) c.onclick = kur;
  }
  function kur() { if (!kurulum) return; kurulum.prompt(); kurulum.userChoice.finally(() => { kurulum = null; ciz(); }); }

  /* Mesai hakkın: hafta, ay ya da başından beri */
  const elleGece = (a, b) => Object.keys(D.months).reduce((t, ym) => t + (ym + '-28' >= a && ym + '-01' <= b ? (D.months[ym].gece || 0) * S().lateAmount : 0), 0);
  function hakYardim() {
    const s = S();
    return '<p><b>Hakkın:</b> kanuna göre almam gereken mesai parası. Haftada ' + n(s.weeklyLimit) + ' saati (ya da günde ' + n(s.dailyLimit) + ' saati) aşan her saat ' + n(s.otMultiplier) + ' katı ödenir; pazar ve resmî tatil çalışması için ayrıca ek vardır.</p>'.replace('almam', 'alman') +
      '<p><b>Aldığın:</b> gün gün yazdığın mesai paralarının toplamı.</p><p>Aradaki fark, sana eksik ya da fazla ödenen tutardır.</p>' +
      '<div class="orn"><b>Örnek:</b> Hakkın 5.000 TL, aldığın 3.000 TL ise sana 2.000 TL borçlular.</div><p class="not">Mesai haftalık hesaplanır. Hafta bitmeden sonuç değişebilir.</p>';
  }
  function hakBolumu(ym, P, cache) {
    const t = today(), bu = ym === ymOf(t), L = [];
    if (bu) { const mon = C.mondayOf(t), sun = C.addDays(mon, 6); L.push(['w', 'Bu hafta', C.computePeriod(D, mon, sun, cache).totals, 0]); }
    L.push(['m', bu ? 'Bu ay' : ayAdi(ym), P.totals, P.elleGece * S().lateAmount]);
    const keys = Object.keys(D.days).sort(), ilk = S().startDate || keys[0] || '', son = keys.length && keys[keys.length - 1] > t ? keys[keys.length - 1] : t;
    if (ilk && ilk <= son && (keys.length || !bu)) L.push(['a', 'Başından beri', C.computePeriod(D, ilk, son, cache).totals, elleGece(ilk, son)]);
    let c = L.find(x => x[0] === donem) || L.find(x => x[0] === 'm');
    const T = c[2], hak = T.full.legal, al = T.paid + c[3], fark = hak - al, eb = Math.max(hak, al, 1);
    let h = '<section class="bolum"><div class="bb"><h2>Mesai hakkın</h2>' + q('Mesai hakkın', hakYardim()) + '</div><div class="kart">';
    if (L.length > 1) h += '<div class="sec" role="group" aria-label="Dönem">' + L.map(x => '<button type="button" data-donem="' + x[0] + '" aria-pressed="' + (x === c) + '">' + x[1] + '</button>').join('') + '</div>';
    if (!hak && !al) h += '<p class="hk-s">Henüz mesai yok</p><p class="not" style="margin-top:.5rem">Haftada ' + n(S().weeklyLimit) + ' saati geçince ya da pazar, tatil çalışınca hakkın burada birikir.</p>';
    else {
      h += '<p class="hk-s' + (fark > .5 ? ' borc' : '') + '">' + (fark > .5 ? 'Sana ' + tl(fark) + ' borçlular' : fark < -.5 ? 'Hakkından ' + tl(-fark) + ' fazla almışsın' : 'Hakkın tam ödenmiş') + '</p>';
      h += '<div class="kars"><span class="a">Hakkın</span><span class="v"><i class="k-hak" style="flex:0 1 ' + (hak / eb * 62).toFixed(1) + '%"></i><b>' + tl(hak) + '</b></span><span class="a">Aldığın</span><span class="v"><i class="k-al" style="flex:0 1 ' + (al / eb * 62).toFixed(1) + '%"></i><b>' + tl(al) + '</b></span></div>';
      const elden = T.full.legal - T.bank.legal > .5;
      h += '<p class="not">' + (T.otWorked ? '<b>' + sa(T.otWorked) + '</b> mesain var.' : 'Mesai saatin yok; hakkın pazar ya da tatil ekinden geliyor.') + (elden ? ' Elden aldığın maaş sayılmazsa hakkın ' + tl(T.bank.legal) + '.' : '') + '</p>';
    }
    return h + '</div></section>';
  }

  /* Ayın kareleri: her gün, çıkış saatindeki gökyüzünün rengiyle */
  function takvim(ym) {
    const t = today(), s = S(), dim = +C.monthEnd(ym).slice(8), bas = (C.weekday(ym + '-01') + 6) % 7, st = bugunDurum();
    let h = '<div class="tkv">' + ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pa'].map(x => '<span class="h">' + x + '</span>').join('') + '<span></span>'.repeat(bas), gece = 0;
    for (let i = 1; i <= dim; i++) {
      const iso = ym + '-' + C.pad(i), d = C.computeDay(D, iso), r = D.days[iso];
      let c = 'g', stl = '', yz = '', ad = gunKisa(iso);
      if (r && izinMi(d.type)) { c += ' izin'; yz = d.type; ad += ', ' + d.type; }
      else if (r && d.open) { const is = st.k === 'iste' && st.iso === iso; c += ' acik'; yz = is ? 'işte' : 'çıkış?'; ad += is ? ', işte' : ', çıkış yazılmamış'; }
      else if (r && d.worked) { stl = 'background:' + gokRenk(d.outMin) + ';color:' + gokYazi(d.outMin); yz = C.normTime(r.out); ad += ', çıkış ' + yz + (d.paid ? ', mesai parası ' + tl(d.paid) : ''); }
      else if (iso > t) c += ' sonra';
      else { c += ' yok'; ad += ', kayıt yok'; }
      if (iso === t) c += ' bug';
      if (d.paid > 0) gece++;
      h += '<a class="' + c + '" href="#/kayit/' + iso + '" aria-label="' + ad + (d.holiday ? ', ' + esc(d.holiday.name) : '') + '"' + (stl ? ' style="' + stl + '"' : '') + '><i>' + i + '</i>' + (yz ? '<b>' + yz + '</b>' : '') + (d.paid > 0 ? '<span class="yl">★</span>' : '') + (!r && d.holiday ? '<span class="tt"></span>' : '') + '</a>';
    }
    h += '</div>';
    h += '<div class="aciklama"><div class="ser" style="background:' + gokSer(1020, 1590, 20) + '"></div><div class="st"><span>17:00’de çıktın</span><span>21:00</span><span>02:30</span></div><p class="not">Karenin rengi, işten çıktığın saatteki gökyüzü. ' + (gece ? '★ mesai parası aldığın gün.' : s.lateAmount ? '★ mesai parası aldığın günü gösterir.' : '') + ' Bir güne dokun, düzelt.</p></div>';
    return h;
  }

  V.ozet = () => {
    const ym = secili, bu = ymOf(today()), cache = {}, P = C.monthPay(D, ym, cache);
    let h = ayBasligi('ozet') + tutarBolumu(ym, P);
    if (ym === bu) h += bugunKarti() + isler();
    h += '<section class="bolum"><div class="bb"><h2>' + (ym === bu ? 'Bu ayın günleri' : ayAdi(ym) + ' günleri') + '</h2><a class="yazili" href="#/kayit/' + ym + '">Listeyi aç</a></div>' + takvim(ym) + '</section>';
    if (!P.once) h += hakBolumu(ym, P, cache);
    app.innerHTML = h + uyariYazisi();
    sigdir(); aylariBagla('ozet'); bugunBagla(); islerBagla();
    const e = $('#ekler'); if (e) e.onclick = () => ekPenceresi(ym);
    $$('[data-donem]').forEach(b => { b.onclick = () => { donem = b.dataset.donem; ciz(); }; });
  };
  // Saat ilerledikçe bugünün kartı yenilenir
  setInterval(() => { if (document.hidden || acik || yol().ad !== 'ozet') return; if (sonGun !== today()) { ciz(); return; } const b = $('#bugun'); if (b) { b.outerHTML = bugunKarti(); bugunBagla(); } }, 30000);

  /* Bir ayın elle yazılan ekleri */
  function adet(id, v, ad, eb) { return '<div class="adet"><button type="button" data-adet="' + id + '" data-d="-1" aria-label="' + ad + ' azalt">−</button><input type="text" id="' + id + '" inputmode="numeric" autocomplete="off" data-eb="' + eb + '" value="' + (v || 0) + '" aria-label="' + ad + '"><button type="button" data-adet="' + id + '" data-d="1" aria-label="' + ad + ' artır">+</button></div>'; }
  function adetBagla(k) { $$('[data-adet]', k).forEach(b => { b.onclick = () => { const i = $('#' + b.dataset.adet, k), v = Math.min(+i.dataset.eb, Math.max(0, Math.round(C.num(i.value, 0)) + +b.dataset.d)); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }; }); }
  function ekPenceresi(ym) {
    const M = D.months[ym] || {}, s = S();
    pencere({
      t: ayAdi(ym) + ' ayının ekleri',
      h: alan({ id: 'ekEk', l: 'Ek ödeme (TL)', i: para('ekEk', M.ek), ip: 'İkramiye, prim, yol parası gibi elden verilen ek para.' }) +
        alan({ id: 'ekAv', l: 'Avans ya da kesinti (TL)', i: para('ekAv', M.avans), ip: 'Önceden aldığın ya da maaşından kesilecek para.' }) +
        '<div class="al"><div class="yan"><label for="ekUc">Ücretsiz gün</label>' + adet('ekUc', M.ucretsiz, 'Ücretsiz gün', 30) + '</div><p class="ip">Gelmediğin ve parası kesilen gün. Bir günü maaşın otuzda biridir.</p></div>' +
        (s.lateAmount || M.gece ? '<div class="al"><div class="yan"><label for="ekGe">Kaydını tutmadığın gece</label>' + adet('ekGe', M.gece, 'Kaydı olmayan gece', 31) + '</div><p class="ip">Mesai parası aldığın ama gün olarak yazmadığın geceler. Her biri ' + tl(s.lateAmount) + ' eklenir. Yazdığın günleri burada sayma.</p></div>' : ''),
      d: '<button type="button" class="btn" id="ekKaydet">Kaydet</button>'
    });
    adetBagla(dlg);
    $('#ekKaydet').onclick = () => {
      const ek = paraOku($('#ekEk').value), av = paraOku($('#ekAv').value);
      if (!isFinite(ek) || !isFinite(av)) { [['ekEk', ek], ['ekAv', av]].forEach(([id, v]) => $('#' + id).classList.toggle('hata', !isFinite(v))); return; }
      const m = C.cleanMonth({ ek: ek, avans: av, ucretsiz: $('#ekUc').value, gece: $('#ekGe') ? $('#ekGe').value : 0, yatan: M.yatan });
      if (m) D.months[ym] = m; else delete D.months[ym];
      if (!save()) return;
      kapat(() => { ciz(); bildir('Kaydedildi.'); });
    };
  }

  /* ================= KAYIT ================= */
  V.kayit = r => {
    if (r.a === 'hafta') return toplu(r.b);
    if (r.a === 'gun') { adres('#/kayit/' + today()); return gunEkrani(today()); }
    if (C.isISO(r.a)) return gunEkrani(r.a);
    haftalar(secili, C.isISO(r.b) ? r.b : '');
  };

  function haftalar(ym, odak) {
    const t = today(), s = S(), from = C.monthStart(ym), to = C.monthEnd(ym), P = C.computePeriod(D, from, to), T = P.totals;
    let h = ayBasligi('kayit');
    h += '<p class="not">' + (T.workedDays ? '<b>' + T.workedDays + ' gün</b> çalıştın, mola düşünce <b>' + sa(T.net) + '</b>.' + (T.otWorked ? ' <b>' + sa(T.otWorked) + '</b> mesain var.' : '') : 'Bu ay için kayıt yok.') + (T.overDailyDays.length ? ' Kırmızı yazılan günlerde ' + n(s.dailyLimit) + ' saatlik günlük sınır aşılmış.' : '') + '</p>';
    h += '<div class="ikili" style="margin-top:.8rem"><a class="btn" href="#/kayit/' + (ymOf(t) === ym ? t : from) + '">' + ic('arti') + 'Gün ekle</a><a class="btn ikinci" href="#/kayit/hafta/' + C.mondayOf(ymOf(t) === ym ? t : from) + '">Haftayı gir</a></div>';
    P.weeks.slice().reverse().forEach(w => { if (w.monday <= t || w.days.some(d => d.rec)) h += haftaKarti(w, from, to, odak); });
    app.innerHTML = h + uyariYazisi();
    aylariBagla('kayit');
    if (odak) { const el = $('#w' + C.mondayOf(odak)); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 40); }
  }
  function haftaKarti(w, from, to, odak) {
    const s = S(), T = w.totals, t = today(), dolu = w.days.some(d => d.rec), fark = T.full.diff;
    let h = '<section class="hafta" id="w' + w.monday + '"><div class="hb"><div class="hs"><h2>' + aralik(w.monday, w.sunday) + '</h2>' + (dolu ? '<b>' + sa(T.net) + '</b>' : '') + '</div>';
    if (!dolu) return h + '<p class="not" style="margin-top:.2rem">Kayıt yok. <a href="#/kayit/hafta/' + w.monday + '">Bu haftayı gir</a></p></div></section>';
    const L = w.L, eb = Math.max(w.pool, L) || 1, yer = L / eb * 100, f = Math.max(0, w.pool - L);
    h += '<div class="sinir" role="img" aria-label="' + n(s.weeklyLimit) + ' saat sınırına giren çalışma ' + sa(w.pool) + '"><i class="' + (f ? 'n' : '') + '" style="width:' + (Math.min(w.pool, L) / eb * 100).toFixed(1) + '%"></i>' + (f ? '<i class="f" style="left:calc(' + yer.toFixed(1) + '% + 2px);width:calc(' + (f / eb * 100).toFixed(1) + '% - 2px)"></i>' : '') + '<u style="left:' + (yer > 99 ? 'calc(100% - 2px)' : yer.toFixed(1) + '%') + '"></u><em style="left:' + yer.toFixed(1) + '%;transform:translateX(' + (yer > 88 ? '-100%' : '-50%') + ')">' + n(s.weeklyLimit) + ' saat</em></div>';
    h += '<p class="not">' + (w.final + w.deduction ? '<b>' + sa(w.final + w.deduction) + '</b> mesain var. ' : f ? '' : 'Sınıra ' + sa(L - w.pool) + ' kaldı. ') + (T.full.legal || T.paid ? 'Hakkın <b>' + tl(T.full.legal) + '</b>, aldığın <b>' + tl(T.paid) + '</b>' + (fark > .5 ? '; <b>' + tl(fark) + '</b> eksik.' : fark < -.5 ? '; <b>' + tl(-fark) + '</b> fazla.' : '.') : '') + '</p></div>';
    w.days.forEach(d => { if (d.rec || (d.iso <= t && d.iso >= from && d.iso <= to)) h += gunSatiri(d, d.iso < from || d.iso > to); });
    return h + haftaHesabi(w, odak && C.mondayOf(odak) === w.monday) + '</section>';
  }
  function gunSatiri(d, dis) {
    const s = S(), wd = C.weekday(d.iso), r = d.rec, c = 'gs' + (wd === 0 ? ' pz' : '') + (d.holiday ? ' tt2' : '') + (dis ? ' disari' : '') + (r ? '' : ' bosg');
    const tar = '<span class="t"><b>' + +d.iso.slice(8) + '</b><small>' + C.DAY_SHORT[wd] + '</small></span>';
    if (!r) return '<a class="' + c + '" href="#/kayit/' + d.iso + '">' + tar + '<span class="o"><span class="st"><small>Kayıt yok' + (d.holiday ? ', ' + esc(d.holiday.name) : '') + '</small></span></span><span class="d" style="color:var(--yesil)">' + ic('arti') + '</span></a>';
    const ek = [];
    if (d.type !== 'normal' && !izinMi(d.type) && d.type !== 'pazar') ek.push(d.holiday ? esc(d.holiday.name) : turAdi(d.type));
    if (d.nextDay) ek.push('ertesi gün çıkış');
    if (d.excluded) ek.push('işe girişten önce');
    let o;
    if (izinMi(d.type)) o = '<span class="st">' + turAdi(d.type) + '</span>';
    else if (d.open) o = '<span class="st">' + esc(r.in) + ' giriş <small>çıkış yazılmamış</small></span>';
    else if (d.gross > 0) {
      const a = d.inMin, b = d.exitAbs, x = v => Math.max(0, Math.min(100, (v - 360) / 14.4)), l = x(a), g = Math.max(3, x(b) - l);
      o = '<span class="st">' + C.minToTime(a) + ' – ' + C.minToTime(b) + (ek.length ? '<small>' + ek.join(', ') + '</small>' : '') + '</span><span class="mini"><i style="left:' + l.toFixed(1) + '%;width:' + g.toFixed(1) + '%;background:' + gokSer(a, b) + '"></i></span>';
    } else o = '<span class="st"><small>Saat yazılmamış</small></span>';
    if (r.note) o += '<span class="nt">' + esc(r.note) + '</span>';
    return '<a class="' + c + '" href="#/kayit/' + d.iso + '">' + tar + '<span class="o">' + o + '</span><span class="d">' + (d.worked ? '<b' + (d.overDaily ? ' class="k"' : '') + '>' + saK(d.net) + '</b>' : '') + (d.otWorked ? '<small>' + saK(d.otWorked) + ' mesai</small>' : '') + (d.paid ? '<small class="p">' + tl(d.paid) + '</small>' : '') + '</span></a>';
  }
  function haftaHesabi(w, ac) {
    const s = S(), T = w.totals, st = (a, b, k, c) => '<li' + (c ? ' class="sonuc"' : '') + '><span>' + a + (k ? '<small>' + k + '</small>' : '') + '</span><b>' + b + '</b></li>';
    let h = '';
    h += st('Sınıra giren çalışma', sa(w.pool), 'Molalar düşülmüş. Pazar ve tatilin ilk ' + n(s.specialFree) + ' saati buraya girmez.');
    h += st(n(s.weeklyLimit) + ' saati aşan', sa(w.A), '');
    h += st('Günlerde ' + n(s.dailyLimit) + ' saati aşan', sa(w.B), 'Her günün ' + n(s.dailyLimit) + ' saatten fazlası toplanır.');
    h += st('Büyük olan', sa(w.base), 'Mesai, bu ikisinden büyük olanıdır.');
    if (w.direct) h += st('Pazar ve tatil fazlası', sa(w.direct), 'İlk ' + n(s.specialFree) + ' saatten sonrası.');
    if (w.roundDelta) h += st('Yarım saate yuvarlama', sa(w.roundDelta), '');
    if (w.deduction) h += st('Sözleşmede ücrete dahil', '−' + sa(w.deduction), '');
    h += st('Ödenecek mesai', sa(w.final), '', 1);
    h += st('Mesai tutarı', tl(T.full.ot), T.bank.ot !== T.full.ot ? 'Yalnız bankadaki maaşa göre ' + tl(T.bank.ot) : '');
    if (T.full.prem) h += st('Pazar ve tatil eki', tl(T.full.prem), '');
    h += st('Aldığın', tl(T.paid), '');
    h += st(T.full.diff < 0 ? 'Fazla aldığın' : 'Sana borçları', tl(Math.abs(T.full.diff)), '', 1);
    return '<details class="hsp"' + (ac ? ' open' : '') + '><summary>' + ic('hesap') + '<span>Bu haftanın hesabı</span>' + ic('asagi') + '</summary><ol class="adim">' + h + '</ol></details>';
  }

  /* ---------- Tek gün ---------- */
  let f = null;
  function gunYukle(iso) {
    const r = D.days[iso];
    f = { iso: iso, var: !!r, in: r ? r.in : (S().defaultIn || ''), out: r ? r.out : '', brk: r && r.brk != null ? r.brk : null, type: r ? r.type : 'auto',
      paid: r && +r.paid ? C.fmtMoney(r.paid) : '', paidEl: !!(r && +r.paid) || !!(r && r.out), note: r ? r.note : '', dirty: false };
  }
  function formKaydi(g) {
    return { in: C.normTime(g.in) || '', out: C.normTime(g.out) || '', brk: g.brk == null ? null : Math.max(0, Math.round(g.brk)), type: g.type, paid: paraOku(g.paid) || 0, note: String(g.note || '').trim() };
  }
  function gecici(g) { const d = Object.assign({}, D, { days: Object.assign({}, D.days) }); d.days[g.iso] = formKaydi(g); return d; }
  function formHatasi(g) {
    if (izinMi(g.type)) return null;
    const a = C.normTime(g.in), b = C.normTime(g.out);
    if (String(g.in).trim() && !a) return ['gGir', 'Giriş saati anlaşılmadı', 'Saati 08:30 ya da 830 gibi yaz.'];
    if (String(g.out).trim() && !b) return ['gCik', 'Çıkış saati anlaşılmadı', 'Saati 17:30 ya da 1730 gibi yaz.'];
    if (!isFinite(paraOku(g.paid))) return ['gPara', 'Tutar anlaşılmadı', 'Aldığın parayı sayı olarak yaz. Örnek: 3.000'];
    if (!a && (b || (!paraOku(g.paid) && !String(g.note).trim() && g.type === 'auto'))) return ['gGir', 'Giriş saati eksik', 'İşe girdiğin saati yaz.'];
    return null;
  }
  function gunKaydet(g) {
    const e = formHatasi(g); if (e) return e;
    const eski = D.days[g.iso]; D.days[g.iso] = formKaydi(g);
    if (!save()) { if (eski) D.days[g.iso] = eski; else delete D.days[g.iso]; return ['', '', '']; }
    g.dirty = false; return null;
  }
  function sikSaatler(k, yedek) {
    const c = {};
    Object.keys(D.days).sort().slice(-60).forEach(x => { const v = D.days[x][k]; if (v) c[v] = (c[v] || 0) + 1; });
    const L = Object.keys(c).filter(v => c[v] > 1).sort((a, b) => c[b] - c[a]).slice(0, 4);
    yedek.forEach(v => { if (v && L.length < 4 && !L.includes(v)) L.push(v); });
    const sk = t => { const m = C.parseTime(t); return k === 'out' && m < 360 ? m + 1440 : m; };
    return L.sort((a, b) => sk(a) - sk(b));
  }
  const turYardim = () => { const s = S(); return '<p><b>Kendisi bulsun:</b> pazar ve resmî tatiller tarihten anlaşılır.</p><p><b>Pazar:</b> çalışınca ' + n(s.sundayBonus) + ' günlük ücret ek hakkın olur.</p><p><b>Resmî tatil:</b> çalışınca ' + n(s.holidayBonus) + ' günlük ücret ek hakkın olur.</p><p><b>Yarım gün tatil:</b> arife gibi; ' + s.halfHolidayStart + ' sonrası tatil sayılır.</p><p><b>İzin, rapor:</b> o günün saati hesaba girmez, maaşın kesilmez.</p><div class="orn"><b>Örnek:</b> 29 Ekim’de çalıştıysan bir şey seçme, kendisi bulur. Yıllık izindeysen “İzin”i seç.</div>'; };
  function molaTablosu() {
    const s = S(), L = s.breaks.map((b, i) => [(i ? dkYaz(s.breaks[i - 1].upTo + 1) + ' – ' + dkYaz(b.upTo) : dkYaz(b.upTo) + ' ve altı'), b.min]);
    L.push([dkYaz((s.breaks.length ? s.breaks[s.breaks.length - 1].upTo : 0) + 1) + ' ve üstü', s.breakAbove]);
    return '<table class="tb"><tr><th>İşte kaldığın süre</th><th>Mola</th></tr>' + L.map(x => '<tr><td>' + x[0] + '</td><td>' + x[1] + ' dk</td></tr>').join('') + '</table>';
  }

  function gunEkrani(iso) {
    if (!f || f.iso !== iso) gunYukle(iso);
    secili = ymOf(iso);
    const s = S(), at = C.autoType(D, iso), hol = C.holidayOn(D, iso), t = today(), alt = [];
    if (iso === t) alt.push('bugün'); else if (iso === C.addDays(t, -1)) alt.push('dün');
    if (hol) alt.push(esc(hol.name));
    let h = '<header class="ust gunbas"><a class="yuv" href="#/kayit/' + ymOf(iso) + '/' + iso + '" aria-label="Listeye dön">' + ic('geri') + '</a><h1>' + gunAy(iso) + '<small>' + C.DAY_NAMES[C.weekday(iso)] + (alt.length ? ', ' + alt.join(', ') : '') + '</small></h1>' +
      '<a class="yuv" href="#/kayit/' + C.addDays(iso, -1) + '" aria-label="Önceki gün">' + ic('sol') + '</a><a class="yuv" href="#/kayit/' + C.addDays(iso, 1) + '" aria-label="Sonraki gün">' + ic('sag') + '</a></header>';
    h += '<section class="kart bugun" style="margin-top:.4rem"><div id="gSerit"></div><div class="ic"><div class="canli" id="gSonuc" aria-live="polite"></div></div></section>';
    const cip = (hd, L) => '<div class="cip">' + L.map(v => '<button type="button" data-hd="' + hd + '" data-v="' + v + '">' + v + '</button>').join('') + '</div>';
    h += '<section class="kart" style="margin-top:.85rem"><div id="gSaatler" class="saatler"><div><div class="lb al" style="padding:0 0 .4rem;border:0"><label for="gGir">Giriş</label></div>' + saatG('gGir', f.in) + cip('gGir', (iso === t ? ['Şimdi'] : []).concat(sikSaatler('in', [s.defaultIn, '08:30', '08:00']).slice(0, iso === t ? 1 : 2))) + '</div>' +
      '<div><div class="lb al" style="padding:0 0 .4rem;border:0"><label for="gCik">Çıkış</label></div>' + saatG('gCik', f.out, s.defaultOut) + cip('gCik', (iso === t ? ['Şimdi'] : []).concat(sikSaatler('out', [s.defaultOut, '20:00', '22:00', '00:00']).slice(0, iso === t ? 3 : 4))) + '</div></div>';
    h += '<div class="al" style="margin-top:1rem"><div class="lb"><label for="gPara">Bu gün için aldığın mesai parası (TL)</label>' + q('Aldığın mesai parası', '<p>O gün mesai için eline geçen para. Maaşına eklenir ve “aldığın” olarak hakkından düşülür.</p><div class="orn"><b>Örnek:</b> Gece kaldığın için ' + C.fmtMoney(s.lateAmount || 3000) + ' TL verdilerse ' + C.fmtMoney(s.lateAmount || 3000) + ' yaz.</div><p>Ay sonunda toplu verdilerse hepsini tek bir güne yazabilirsin.</p>') + '</div>' + para('gPara', 0) +
      '<div class="cip"><button type="button" data-pr="">Almadım</button>' + (s.lateAmount ? '<button type="button" data-pr="' + s.lateAmount + '">' + tl(s.lateAmount) + '</button>' : '') + '</div><p class="ip" id="gParaIp"></p></div>';
    h += '<div class="al" id="gMolaK"><div class="yan"><span class="lab">Mola</span>' + q('Mola', '<p>Mola, işte kaldığın süreye göre kendiliğinden düşülür:</p>' + molaTablosu() + '<div class="orn"><b>Örnek:</b> 08:30’da girip 17:30’da çıktın: 9 saat, 1 saat mola, 8 saat çalışma.</div><p>Farklı mola verdiysen eksi ve artı ile düzelt.</p>') + '<div class="adet dk"><button type="button" data-m="-15" aria-label="Molayı 15 dakika azalt">−15</button><input type="text" id="gMola" inputmode="numeric" autocomplete="off" aria-label="Mola, dakika"><button type="button" data-m="15" aria-label="Molayı 15 dakika artır">+15</button></div></div><p class="ip" id="gMolaIp"></p></div>';
    const turler = [['auto', at === 'normal' ? 'Normal gün' : turAdi(at)], ['izin', 'İzin'], ['rapor', 'Rapor']], diger = [['normal', 'Normal gün'], ['pazar', 'Pazar'], ['tatil', 'Resmî tatil'], ['yarim', 'Yarım gün tatil']].filter(x => x[0] !== at);
    h += '<div class="al"><div class="lb"><span class="lab">Gün türü</span>' + q('Gün türü', turYardim()) + '</div><div class="cip" role="radiogroup" aria-label="Gün türü">' + turler.concat(diger).map(o => '<label><input type="radio" name="gTur" value="' + o[0] + '"' + (f.type === o[0] || (o[0] === 'auto' && f.type === at) ? ' checked' : '') + '>' + o[1] + '</label>').join('') + '</div></div>';
    h += '<div class="al"><div class="lb"><label for="gNot">Not</label></div><textarea id="gNot" maxlength="2000" placeholder="Neden kaldın, kimler vardı?">' + esc(f.note) + '</textarea></div></section>';
    h += '<div class="kaydet"><div>' + (f.var ? '<button type="button" class="btn kirmizi" id="gSil" aria-label="Bu günün kaydını sil">' + ic('cop') + '</button>' : '') + '<button type="button" class="btn" id="gKaydet">Kaydet</button></div></div>';
    app.innerHTML = h + uyariYazisi();
    $('#gPara').value = f.paid;
    gunBagla(); gunSonucu();
  }
  function gunBagla() {
    const kirli = () => { f.dirty = true; gunSonucu(); };
    [['gGir', 'in'], ['gCik', 'out']].forEach(([id, k]) => {
      const e = $('#' + id);
      e.oninput = () => { f[k] = e.value; e.classList.remove('hata'); kirli(); };
      e.onblur = () => { const v = C.normTime(e.value); if (v) { e.value = f[k] = v; } e.classList.toggle('hata', !!e.value.trim() && !v); gunSonucu(); };
      e.onfocus = () => { try { e.select(); } catch (x) { /* yok */ } };
    });
    $$('[data-hd]').forEach(b => { b.onclick = () => { const v = b.dataset.v === 'Şimdi' ? saatSimdi() : b.dataset.v, e = $('#' + b.dataset.hd); e.value = v; e.classList.remove('hata'); f[b.dataset.hd === 'gGir' ? 'in' : 'out'] = v; titre(); kirli(); }; });
    $('#gPara').oninput = e => { f.paid = e.target.value; f.paidEl = true; e.target.classList.remove('hata'); kirli(); };
    $$('[data-pr]').forEach(b => { b.onclick = () => { f.paid = b.dataset.pr ? C.fmtMoney(+b.dataset.pr) : ''; f.paidEl = true; $('#gPara').value = f.paid; kirli(); }; });
    $('#gMola').oninput = e => { const v = C.num(e.target.value, NaN); f.brk = isFinite(v) && e.target.value.trim() ? v : null; kirli(); };
    $$('[data-m]').forEach(b => { b.onclick = () => { f.brk = Math.max(0, Math.round(C.num($('#gMola').value, 0)) + +b.dataset.m); kirli(); }; });
    $$('input[name=gTur]').forEach(e => { e.onchange = () => { f.type = e.value; kirli(); }; });
    $('#gNot').oninput = e => { f.note = e.target.value; f.dirty = true; };
    $('#gKaydet').onclick = () => {
      const g = f, e = gunKaydet(g);
      if (e) { if (e[1]) { const el = $('#' + e[0]); if (el) el.classList.add('hata'); uyar(e[1], e[2]); } return; }
      titre(); f = null; git('#/kayit/' + ymOf(g.iso) + '/' + g.iso);
      const d = C.computeDay(D, g.iso);
      bildir(gunAy(g.iso) + ' kaydedildi' + (d.worked ? ': ' + sa(d.net) + ' çalışma' : '') + '.', 'Sonraki gün', () => git('#/kayit/' + C.addDays(g.iso, 1)));
    };
    const sil = $('#gSil');
    if (sil) sil.onclick = async () => {
      const iso = f.iso, eski = D.days[iso];
      if (!await sor('Kayıt silinsin mi?', gunKisa(iso) + ' gününün kaydı silinecek.', 'Sil', { tehlike: true })) return;
      delete D.days[iso]; save(); f = null; git('#/kayit/' + ymOf(iso) + '/' + iso);
      bildir('Kayıt silindi.', 'Geri al', () => { D.days[iso] = eski; save(); ciz(); });
    };
  }
  function gunSonucu() {
    if (!f || !$('#gSonuc')) return;
    const s = S(), izin = izinMi(f.type);
    let td = gecici(f), d = C.computeDay(td, f.iso);
    // Gece parası: çıkış saati belli tutarı hak ettiriyorsa kendiliğinden yazılır
    if (!f.paidEl) { const v = d.late && s.lateAmount ? C.fmtMoney(s.lateAmount) : ''; if (v !== f.paid) { f.paid = v; $('#gPara').value = v; td = gecici(f); d = C.computeDay(td, f.iso); } }
    $('#gParaIp').innerHTML = !f.paidEl && f.paid ? 'Çıkış ' + esc(s.lateTime) + ' sonrası olduğu için kendiliğinden yazıldı.' : s.lateAmount ? 'Çıkış ' + esc(s.lateTime) + ' sonrasıysa ' + tl(s.lateAmount) + ' kendiliğinden yazılır.' : '';
    $$('[data-pr]').forEach(b => b.setAttribute('aria-pressed', String((paraOku(f.paid) || 0) === (+b.dataset.pr || 0))));
    $$('[data-hd]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === C.normTime(b.dataset.hd === 'gGir' ? f.in : f.out))));
    $('#gSaatler').hidden = izin; $('#gMolaK').hidden = izin;
    const mi = $('#gMola'); if (document.activeElement !== mi || f.brk == null) mi.value = d.gross > 0 ? d.brk : f.brk == null ? '' : f.brk;
    $('#gMolaIp').innerHTML = f.brk == null ? 'Süreye göre kendiliğinden düşülüyor.' : 'Elle yazdın; kendiliğinden ' + d.brkAuto + ' dk olurdu. <button type="button" class="yazili" id="gMolaO" style="padding:0">Geri dön</button>';
    if ($('#gMolaO')) $('#gMolaO').onclick = () => { f.brk = null; f.dirty = true; gunSonucu(); };
    let ser, h;
    if (izin) { ser = serit({ isaret: [] }); h = '<p class="es">' + turAdi(f.type) + ' günü. Saat sayılmaz, maaşın kesilmez.</p>'; }
    else if (d.inMin == null) { ser = serit({ isaret: isaretler(C.parseTime(s.defaultIn || '08:30')) }); h = '<p class="es">Giriş ve çıkışını yaz, hesabı burada gör.</p>'; }
    else if (d.open) { ser = serit({ a: d.inMin, b: d.inMin + 8, isaret: [[d.inMin, C.minToTime(d.inMin), true]].concat(isaretler(d.inMin)) }); h = '<p class="es">Çıkış yazılmadı. Böyle de kaydedebilirsin; çıkışı yazana kadar hesaba girmez.</p>'; }
    else {
      const w = C.computeWeek(td, C.mondayOf(f.iso)), x = w.days.find(z => z.iso === f.iso);
      ser = serit({ a: d.inMin, b: d.exitAbs, isaret: [[d.inMin, C.minToTime(d.inMin), true], [d.exitAbs, C.minToTime(d.outMin), true]].concat(isaretler(d.inMin)) });
      h = '<p class="es"><b' + (d.overDaily ? ' class="k"' : '') + '>' + sa(d.net) + '</b> çalışma</p><p class="not">' + sa(d.gross) + ' işte kaldın, ' + sure(d.brk) + ' mola düşüldü.' + (d.nextDay ? ' Çıkışın ertesi gün.' : '') + '</p>';
      const st = (a, b) => { h += '<div class="sat"><span>' + a + '</span><b>' + b + '</b></div>'; };
      if (d.overDaily) h += '<div class="kutu k" style="margin:.6rem 0 .5rem">Günde en çok ' + n(s.dailyLimit) + ' saat çalıştırılabilir. Bu gün sınırı aşmışsın.</div>';
      if (ozelMi(d.type)) st(turAdi(d.type) + ' eki', n(d.bonus) + ' günlük ücret');
      if (x.otWorked) st('Bu güne düşen mesai', sa(x.otWorked));
      st('Bu günün mesai hakkı', tl(x.full.legal));
      st('Bu hafta toplam', sa(w.totals.net));
    }
    if (d.excluded) h += '<div class="kutu u">Bu tarih, işe giriş tarihinden (' + C.fmtDate(s.startDate) + ') önce. Hesaba katılmaz.</div>';
    $('#gSerit').innerHTML = ser; $('#gSonuc').innerHTML = h;
  }
  // Kaydetmeden çıkılırsa yazılanlar kaybolmasın
  window.addEventListener('hashchange', () => {
    const r = yol(), h = th;
    if (topluKirli(h) && !h.soruldu && !(r.ad === 'kayit' && r.a === 'hafta' && C.isISO(r.b) && C.mondayOf(r.b) === h.mon)) {
      h.soruldu = true;
      setTimeout(() => bildir(aralik(h.mon, C.addDays(h.mon, 6)) + ' haftası kaydedilmedi.', 'Kaydet', () => { const e = topluKaydet(h); if (e) { th = h; git('#/kayit/hafta/' + h.mon); if (e.length) uyar('Düzeltilecek gün var', e.map(esc).join('<br>')); } else ciz(); }), 0);
    }
    if (!f || (r.ad === 'kayit' && r.a === f.iso)) return;
    const g = f; f = null;
    if (g.dirty) setTimeout(() => bildir(gunAy(g.iso) + ' kaydedilmedi.', 'Kaydet', () => { const e = gunKaydet(g); if (e) { f = g; git('#/kayit/' + g.iso); if (e[1]) uyar(e[1], e[2]); } else { ciz(); bildir('Kaydedildi.'); } }), 0);
  }, true);

  /* ---------- Haftayı toplu gir ---------- */
  // Satır: kayıttaki hâli (kay) ve elle değişti mi (elle). Dokunulmayan gün hiç yazılmaz.
  let th = null;
  const kayitHali = iso => JSON.stringify(D.days[iso] || null);
  function topluSatir(iso) { const r = D.days[iso]; return { iso: iso, in: r ? r.in : '', out: r ? r.out : '', type: r ? r.type : 'auto', kay: kayitHali(iso), elle: false }; }
  const topluKirli = h => !!h && h.L.some(x => x.elle);
  function toplu(arg) {
    const mon = C.mondayOf(C.isISO(arg) ? arg : today()), s = S();
    if (arg !== mon) adres('#/kayit/hafta/' + mon);
    if (!th || th.mon !== mon) th = { mon: mon, L: [0, 1, 2, 3, 4, 5, 6].map(i => topluSatir(C.addDays(mon, i))) };
    else th.L = th.L.map(x => x.elle && x.kay === kayitHali(x.iso) ? x : topluSatir(x.iso));   // gün başka ekranda değiştiyse yenisi gelir
    th.soruldu = false;
    let h = '<header class="ust gunbas"><a class="yuv" href="#/kayit/' + ymOf(C.addDays(mon, 3)) + '/' + mon + '" aria-label="Listeye dön">' + ic('geri') + '</a><h1>' + aralik(mon, C.addDays(mon, 6)) + '<small>haftayı toplu gir</small></h1><a class="yuv" href="#/kayit/hafta/' + C.addDays(mon, -7) + '" aria-label="Önceki hafta">' + ic('sol') + '</a><a class="yuv" href="#/kayit/hafta/' + C.addDays(mon, 7) + '" aria-label="Sonraki hafta">' + ic('sag') + '</a></header>';
    h += '<section class="kart' + (th.tur || th.L.some(x => x.type !== 'auto') ? ' turlu' : '') + '" id="tKart"><p class="not">Çalıştığın günlerin saatini yaz, çalışmadıklarını boş bırak. Mola ve gece parası kendiliğinden hesaplanır.</p><button type="button" class="btn gen ikinci kucuk" id="tDoldur" style="margin:.8rem 0 .4rem">Hafta içi günlere ' + esc(s.defaultIn || '08:30') + ' – ' + esc(s.defaultOut) + ' yaz</button>';
    th.L.forEach((x, i) => {
      const wd = C.weekday(x.iso), at = C.autoType(D, x.iso), hol = C.holidayOn(D, x.iso);
      h += '<div class="tsat' + (wd === 0 ? ' pz' : '') + '"><span class="t"><b>' + +x.iso.slice(8) + '</b><small>' + C.DAY_SHORT[wd] + '</small></span><input type="text" class="saat" inputmode="numeric" autocomplete="off" data-t="' + i + '" data-k="in" placeholder="giriş" value="' + esc(x.in) + '" aria-label="' + C.DAY_NAMES[wd] + ' giriş"><input type="text" class="saat" inputmode="numeric" autocomplete="off" data-t="' + i + '" data-k="out" placeholder="çıkış" value="' + esc(x.out) + '" aria-label="' + C.DAY_NAMES[wd] + ' çıkış">' +
        '<select data-t="' + i + '" data-k="type" aria-label="' + C.DAY_NAMES[wd] + ' gün türü">' + [['auto', hol ? hol.name : turAdi(at)], ['normal', 'Normal gün'], ['pazar', 'Pazar'], ['tatil', 'Resmî tatil'], ['yarim', 'Yarım gün tatil'], ['izin', 'İzin'], ['rapor', 'Rapor']].filter(o => o[0] === 'auto' || o[0] !== at || x.type === o[0]).map(o => '<option value="' + o[0] + '"' + (x.type === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></div>';
    });
    h += '<button type="button" class="yazili" id="tTur">İzin, rapor ya da tatil işaretle</button></section><section class="kart" style="margin-top:.85rem" id="tSonuc" aria-live="polite"></section><div class="kaydet"><div><button type="button" class="btn" id="tKaydet">Haftayı kaydet</button></div></div>';
    app.innerHTML = h + uyariYazisi();
    $$('[data-t]').forEach(e => {
      const al = () => { const x = th.L[+e.dataset.t]; if (x[e.dataset.k] !== e.value) { x[e.dataset.k] = e.value; x.elle = true; } topluSonuc(); };
      if (e.tagName === 'SELECT') e.onchange = al;
      else { e.oninput = al; e.onblur = () => { const v = C.normTime(e.value); if (v) e.value = v; e.classList.toggle('hata', !!e.value.trim() && !v); al(); }; }
    });
    $('#tTur').onclick = () => { th.tur = true; $('#tKart').classList.add('turlu'); $('#tKart select').focus(); };
    $('#tDoldur').onclick = () => {
      th.L.forEach((x, i) => { const at = x.type === 'auto' ? C.autoType(D, x.iso) : x.type; if (at === 'normal' && i < s.workDays && x.iso <= today() && !(x.in.trim() && x.out.trim())) { if (!x.in.trim()) x.in = s.defaultIn || '08:30'; if (!x.out.trim()) x.out = s.defaultOut; x.elle = true; } });
      $$('input[data-t]').forEach(e => { e.value = th.L[+e.dataset.t][e.dataset.k]; }); topluSonuc();
    };
    $('#tKaydet').onclick = () => {
      const m = th.mon, e = topluKaydet(th); if (e) { if (e.length) uyar('Düzeltilecek gün var', e.map(esc).join('<br>')); return; }
      git('#/kayit/' + ymOf(C.addDays(m, 3)) + '/' + m);
    };
    topluSonuc();
  }
  // Boş dönerse kaydedildi; dizi dönerse düzeltilecek satırlar
  function topluKaydet(h) {
    const td = Object.assign({}, D, { days: Object.assign({}, D.days) }), e = topluYaz(td, h); if (e.length) return e;
    const once = D.days; D.days = td.days; if (!save()) { D.days = once; return []; }
    if (th === h) th = null;
    titre(); bildir('Hafta kaydedildi.', 'Geri al', () => { D.days = once; save(); ciz(); });
    return null;
  }
  function topluYaz(td, h) {
    const e = [];
    h.L.forEach(x => {
      if (!x.elle) return;
      const a = C.normTime(x.in), b = C.normTime(x.out), eski = td.days[x.iso], izin = izinMi(x.type), ad = gunKisa(x.iso);
      if ((x.in.trim() && !a) || (x.out.trim() && !b)) { e.push(ad + ': saat anlaşılmadı.'); return; }
      if (!izin && b && !a) { e.push(ad + ': giriş saati eksik.'); return; }
      if (!izin && !a && !b) {
        if (eski && !eski.note && !+eski.paid && x.type === 'auto') delete td.days[x.iso];
        else if (eski) td.days[x.iso] = Object.assign({}, eski, { in: '', out: '', type: x.type });
        else if (x.type !== 'auto') td.days[x.iso] = Object.assign(bosKayit(), { type: x.type });
        return;
      }
      const r = td.days[x.iso] = Object.assign(bosKayit(), eski || {}, izin ? { type: x.type } : { in: a, out: b || '', type: x.type });
      if (!(eski && eski.out) && C.computeDay(td, x.iso).late && !(+r.paid > 0) && S().lateAmount) r.paid = S().lateAmount;
    });
    return e;
  }
  function topluSonuc() {
    const td = Object.assign({}, D, { days: Object.assign({}, D.days) }), e = topluYaz(td, th), w = C.computeWeek(td, th.mon), T = w.totals, k = $('#tSonuc');
    if (e.length) { k.innerHTML = '<p class="not"><b>Düzeltilecek:</b> ' + e.map(esc).join(' ') + '</p>'; return; }
    k.innerHTML = '<div class="canli"><p class="es" style="margin-top:0"><b>' + sa(T.net) + '</b> çalışma, <b>' + sa(w.final + w.deduction) + '</b> mesai</p><div class="sat"><span>Bu haftanın mesai hakkı</span><b>' + tl(T.full.legal) + '</b></div><div class="sat"><span>Aldığın</span><b>' + tl(T.paid) + '</b></div></div>';
  }

  /* ================= BORDRO ================= */
  const bordroYardim = p => '<p>Maaşından her ay kesilenler:</p><p><b>SGK payı (%14):</b> emeklilik ve sağlık sigortası. Kendi payındır; işverenin payı ayrıdır, senden kesilmez.</p><p><b>İşsizlik sigortası (%1):</b> işsiz kalırsan ödenek almanı sağlar.</p><p><b>Gelir vergisi:</b> yıl içinde kazandıkça oranı artar (%15, %20, %27…). Bu yüzden yıl sonuna doğru elindeki net düşebilir. Asgari ücret kadar kısımdan alınmaz.</p><p><b>Damga vergisi (binde 7,59):</b> asgari ücreti aşan kısımdan.</p>' +
    '<div class="orn"><b>Örnek:</b> ' + p.yil + ' yılında asgari ücret brüt ' + tl(p.mwG) + ', net ' + tl(p.mw) + '. Aradaki fark yalnız SGK ve işsizlik payıdır.</div>' + (p.tahmini ? '<p class="not">' + p.yil + ' yılının vergi dilimleri daha Resmî Gazete’de yayımlanmadı; burada tahmini dilimler kullanılıyor.</p>' : '');
  function bankaSonucu(P, y) {
    if (!(y > 0)) return '';
    const k = C.r2(y - P.yatacak);
    if (Math.abs(k) <= 5) return '<div class="kutu"><b>Tutuyor.</b> Yatan para, yatması gerekenle aynı.</div>';
    return k < 0 ? '<div class="kutu k"><b>' + tl(-k) + ' eksik yatmış.</b> Yatması gereken ' + tl(P.yatacak) + '. Bordronu iste, kesinti var mı bak.</div>' : '<div class="kutu u"><b>' + tl(k) + ' fazla yatmış.</b> Mesai, prim ya da ek ödeme bankadan verilmiş olabilir.</div>';
  }
  V.bordro = () => {
    const ym = secili, s = S(), t = today(), cache = {}, P = C.monthPay(D, ym, cache), y = +ym.slice(0, 4), p = C.yil(y), M = D.months[ym] || {};
    let h = ayBasligi('bordro');
    if (!P.maasVar) h += '<section class="kart"><h2>Maaşını yaz, bordronu gör</h2><p class="not" style="margin:.5rem 0 .9rem">Brütünü, kesintileri ve bankaya yatması gereken tutarı kuruşu kuruşuna çıkarır.</p><a class="btn gen" href="#/ayarlar/maas">Maaşımı yaz</a></section>';
    else if (P.once) h += '<section class="kart"><p>Bu ay daha işe girmemiştin.</p></section>';
    else {
      const st = (a, k, b, c) => '<div' + (c ? ' class="' + c + '"' : '') + '><dt>' + a + (k ? '<small>' + k + '</small>' : '') + '</dt><dd>' + b + '</dd></div>', mB = s.latePay === 'banka' ? P.mesai : 0;
      h += '<section class="pus"><div class="bb" style="margin:0"><h2>Bordro</h2>' + q('Kesintiler', bordroYardim(p)) + '</div><p class="not">' + (P.brutMaas ? 'Yazdığın brüt maaştan hesaplandı.' : 'Bankaya yatan net maaşından geriye doğru hesaplandı.') + (P.gun < 30 ? ' ' + P.gun + ' gün üzerinden.' : '') + '</p><dl style="margin-top:.6rem">';
      h += st('Brüt maaş', '', C.fmtMoney(P.brut)) + st('SGK payın', '', '−' + C.fmtMoney(P.sgk), 'eksi') + st('İşsizlik sigortası', '', '−' + C.fmtMoney(P.issizlik), 'eksi') + st('Gelir vergisi', '', (P.gelir ? '−' : '') + C.fmtMoney(P.gelir), P.gelir ? 'eksi' : '') + st('Damga vergisi', '', (P.damga ? '−' : '') + C.fmtMoney(P.damga), P.damga ? 'eksi' : '');
      if (mB) h += st('Mesai parası', '', C.fmtMoney(mB));
      if (P.avans) h += st('Avans, kesinti', '', '−' + C.fmtMoney(P.avans), 'eksi');
      h += '</dl><dl class="top">' + st('Bankaya yatacak', '', tl(P.yatacak)) + (P.eldenToplam ? st('Elden alacağın', '', tl(P.eldenToplam), 'alt') + st('Hepsi birlikte', '', tl(P.toplam), 'alt') : '') + '</dl></section>';
      if (P.asgariAlti) h += '<div class="kutu k">Bordrodaki maaşın asgari ücretin altında görünüyor. ' + y + ' yılında net asgari ücret ' + tl(P.asgariNet) + '.</div>';
      h += '<section class="bolum"><div class="bb"><h2>Yatan parayı kontrol et</h2>' + q('Yatan parayı kontrol et', '<p>Bankaya bu ay kaç lira yattığını yaz. Olması gerekenle karşılaştırırım.</p><div class="orn"><b>Örnek:</b> Yatması gereken 28.075,50, yatan 27.139,65 ise 935,85 TL eksiktir; bu bir ücretsiz gün kesintisidir.</div>') + '</div><div class="kart"><label class="not" for="bYatan">Bankaya yatan (TL)</label>' + para('bYatan', M.yatan, C.fmtMoney(P.yatacak)) + '<div id="bSonuc">' + bankaSonucu(P, M.yatan) + '</div></div></section>';
    }
    if (!P.once) {
      const ekler = [P.ek ? 'ek ödeme ' + tl(P.ek) : '', P.avans ? 'avans ' + tl(P.avans) : '', P.ucretsiz ? P.ucretsiz + ' ücretsiz gün' : '', P.elleGece ? P.elleGece + ' kaydı olmayan gece' : ''].filter(Boolean);
      h += '<ul class="liste" style="margin-top:1rem"><li><button type="button" class="m" id="bEkler">' + ic('para') + '<span>Avans, ek ödeme, ücretsiz gün<small>' + (ekler.length ? ekler.join(', ') : 'Bu ay için yazılmamış') + '</small></span>' + ic('sag') + '</button></li></ul>';
    }
    h += yeniYilBolumu(+t.slice(0, 4) + (t.slice(5) >= '12-01' ? 1 : 0));
    const yt = C.computePeriod(D, y + '-01-01', y + '-12-31', cache).totals, yz = Math.min(100, yt.otWorked / (s.yearlyLimit * 60) * 100), nh = C.normalHafta(s);
    h += '<section class="bolum"><h2>Çalışma sınırların</h2><div class="kart"><div class="sat2"><p>' + y + ' yılında <b>' + sa(yt.otWorked) + '</b> mesai yaptın. Kanundaki yıllık sınır ' + n(s.yearlyLimit) + ' saat.</p><div class="mini" style="height:.72rem;margin:.6rem 0 0"><i style="left:0;width:' + yz.toFixed(1) + '%;background:var(' + (yz >= 100 ? '--kirmizi' : '--m-mesai') + ')"></i></div></div>' +
      (nh && nh.hafta ? '<p style="margin-top:.9rem;padding-top:.9rem;border-top:1px solid var(--cizgi)">Normal haftan: ' + s.workDays + ' gün, günde ' + sa(nh.gun) + ', toplam <b>' + sa(nh.hafta) + '</b>. ' + (nh.fazla ? 'Kanuni hafta ' + n(s.weeklyLimit) + ' saat; her hafta <b>' + sa(nh.fazla) + '</b> kendiliğinden mesai olur.' : 'Kanuni ' + n(s.weeklyLimit) + ' saati geçmiyor.') + '</p>' : '') + '</div></section>';
    const cad = 'maas-mesai-' + ym + '.csv', pad2 = 'maas-mesai-' + ym + '.pdf', pp = paylasilir(pad2, 'application/pdf');
    h += '<section class="bolum"><h2>Belge al</h2><div class="kart"><p class="not" style="margin-bottom:.8rem">Aylık rapor: maaş, her günün saati, haftalık hesap ve notların.</p><div class="ikili"><button type="button" class="btn ikinci" id="bPdf">' + ic(pp ? 'paylas' : 'indir') + 'PDF</button><button type="button" class="btn ikinci" id="bCsv">' + ic('tablo') + 'Excel</button></div><button type="button" class="btn bos gen" id="bPay" style="margin-top:.6rem">' + ic('paylas') + 'Özeti yazı olarak paylaş</button></div></section>';
    app.innerHTML = h + uyariYazisi();
    aylariBagla('bordro');
    const e = $('#bEkler'); if (e) e.onclick = () => ekPenceresi(ym);
    const by = $('#bYatan');
    if (by) by.oninput = () => {
      const v = paraOku(by.value); by.classList.toggle('hata', !isFinite(v)); if (!isFinite(v)) return;
      const m = C.cleanMonth(Object.assign({}, D.months[ym], { yatan: v })); if (m) D.months[ym] = m; else delete D.months[ym];
      save(); $('#bSonuc').innerHTML = bankaSonucu(P, v);
    };
    $('#bPdf').onclick = () => { const b = R.buildPDF(D, ym, new Date()); if (pp) dosyaPaylas(pad2, 'application/pdf', b); else { indir(pad2, 'application/pdf', b); bildir('PDF indirildi: ' + pad2); } };
    $('#bCsv').onclick = () => { const b = R.buildCSV(D, ym); if (paylasilir(cad, 'text/csv')) dosyaPaylas(cad, 'text/csv', b); else { indir(cad, 'text/csv;charset=utf-8', b); bildir('Excel dosyası indirildi: ' + cad); } };
    $('#bPay').onclick = () => yaziPaylas(C.fmtMonth(ym), ozetYazisi(ym, P));
    $$('[data-yy]').forEach(b => { b.onclick = () => git('#/ayarlar/maas/yeni'); });
  };
  function ozetYazisi(ym, P) {
    const X = parcalar(P), T = P.totals, L = [C.fmtMonth(ym), 'Eline geçecek: ' + tl(P.toplam)];
    X.L.forEach(x => L.push(x[1] + (x[2] ? ' (' + x[2] + ')' : '') + ': ' + tl(x[3])));
    if (T.workedDays) L.push('Çalıştığın gün: ' + T.workedDays + ', toplam ' + sa(T.net) + ', mesai ' + sa(T.otWorked));
    if (T.full.legal) L.push('Mesai hakkın: ' + tl(T.full.legal) + ', aldığın: ' + tl(P.mesai));
    return L.concat('Tahmini hesaptır.').join('\n');
  }
  function yeniYilBolumu(y) {
    const Y = C.yeniYil(D, y); if (!Y) return '';
    const row = Y.row, yuz = n(C.r2((Y.oran - 1) * 100));
    let h = '<section class="bolum"><div class="bb"><h2>' + y + ' maaşın</h2>' + q(y + ' maaşın', '<p>' + y + ' yılında net asgari ücret <b>' + tl(Y.asgariNet) + '</b>, brüt <b>' + tl(Y.asgariBrut) + '</b> (%' + yuz + ' artış).</p>' + (Y.tahmini ? '<p>Gelir vergisi dilimleri yıl sonunda Resmî Gazete’de yayımlanır. O güne kadar burada tahmini dilimler kullanılır; asgari ücretten çok kazanıyorsan yıl içindeki netin biraz değişebilir.</p>' : '')) + '</div><div class="kart"><p>Asgari ücret <b>%' + yuz + '</b> artıyor: net <b class="nb">' + tl(Y.asgariNet) + '</b>.</p>';
    if (row) {
      const oa = C.monthPay(D, (y - 1) + '-01'), on = C.monthPay(D, y + '-01');
      if (Y.girildi && !oa.once) h += '<table class="tb" style="margin-top:.7rem"><tr><th></th><th>Ocak ' + (y - 1) + '</th><th>Ocak ' + y + '</th></tr><tr><td>Maaşın, net</td><td>' + C.fmtMoney(oa.maas) + '</td><td>' + C.fmtMoney(on.maas) + '</td></tr></table>' + (oa.maas ? '<p class="not">' + (on.maas >= oa.maas ? 'Zammın %' + n(C.r2((on.maas / oa.maas - 1) * 100)) + ', ' + tl(on.maas - oa.maas) + '.' : 'Maaşın ' + tl(oa.maas - on.maas) + ' azalmış görünüyor.') + '</p>' : '');
      else if (!Y.girildi) h += '<p style="margin-top:.5rem">Maaşın aynı oranda artarsa <b class="nb">' + tl(Y.kind === 'brut' ? Y.bank : Y.bank + Y.cash) + (Y.kind === 'brut' ? ' brüt' : '') + '</b> olur.</p><button type="button" class="btn gen ikinci" data-yy style="margin-top:.8rem">Yeni maaşı yaz</button>';
      if (Y.girildi && row && on.maasVar && on.asgariAlti) h += '<div class="kutu k">Yazdığın ' + y + ' maaşı asgari ücretin altında.</div>';
    }
    return h + '</div></section>';
  }

  /* ================= AYARLAR ================= */
  const maasOzeti = x => x ? (x.kind === 'brut' ? tl(x.bank) + ' brüt' : tl(x.bank) + (x.cash ? ' banka' : '')) + (x.cash ? ', ' + tl(x.cash) + ' elden' : '') : 'Yazılmamış';
  const SAYFA = {};
  V.ayarlar = r => {
    if (r.a && SAYFA[r.a]) { SAYFA[r.a](r.b); return; }
    const s = S(), x = C.salaryRow(D, today()), lb = D.lastBackup, H = D.holidays, y = today().slice(0, 4), sonraki = tatilListesi().find(z => z.date >= today());
    const li = (h, i, a, k) => '<li><a class="m" href="' + h + '">' + ic(i) + '<span>' + a + '<small>' + k + '</small></span>' + ic('sag') + '</a></li>';
    void H; void y;
    app.innerHTML = '<header class="ust"><h1>Ayarlar</h1></header><ul class="liste">' +
      li('#/ayarlar/maas', 'para', 'Maaşın', esc(maasOzeti(x))) +
      li('#/ayarlar/is', 'saat', 'Çalışma saatlerin', (s.defaultIn ? esc(s.defaultIn) + ' – ' : 'Çıkış ') + esc(s.defaultOut) + ', haftada ' + s.workDays + ' gün') +
      li('#/ayarlar/gece', 'ay', 'Gece parası', s.lateAmount ? esc(s.lateTime) + ' sonrası ' + tl(s.lateAmount) + (s.latePay === 'banka' ? ', bankaya' : ', elden') : 'Yok') +
      li('#/ayarlar/tatil', 'bayrak', 'Resmî tatiller', sonraki ? 'Sıradaki: ' + esc(sonraki.name) + ', ' + gunAy(sonraki.date) : 'Listeyi düzenle') +
      li('#/ayarlar/kural', 'kural', 'Hesap kuralları', n(s.weeklyLimit) + ' saat, ' + n(s.otMultiplier) + ' kat, mola tablosu') + '</ul><ul class="liste" style="margin-top:.85rem">' +
      li('#/ayarlar/yedek', 'kalkan', 'Yedek', lb ? 'Son yedek ' + C.fmtDate(lb) : 'Hiç alınmadı') +
      li('#/ayarlar/gorunum', 'goz', 'Görünüm', { auto: 'Telefonla aynı', light: 'Açık', dark: 'Koyu' }[s.theme] + (s.yazi === 'b' ? ', büyük yazı' : '')) +
      li('#/ayarlar/nasil', 'hesap', 'Nasıl hesaplanıyor?', 'Kurallar, örneklerle') + '</ul><ul class="liste" style="margin-top:.85rem">' +
      '<li><a class="m" href="../maas-hesaplama/">' + ic('ekran') + '<span>Ay Sonu<small>Maaş, ödemeler ve gaz faturası tek ekranda</small></span>' + ic('sag') + '</a></li>' +
      (!kurulu && kurulum ? '<li><button type="button" class="m" id="kurBtn">' + ic('telefon') + '<span>Ana ekrana ekle<small>Uygulama gibi açılır, internetsiz çalışır</small></span>' + ic('sag') + '</button></li>' : '') + '</ul>' +
      '<p class="not" style="margin-top:1.3rem;text-align:center">Hesap açılmaz, internete bilgi gönderilmez. Her şey bu telefonda durur.<br>Sürüm 3, Aralık 2026</p>';
    const k = $('#kurBtn'); if (k) k.onclick = kur;
  };
  const altEkran = (t, h, geri) => { app.innerHTML = altBaslik(t, geri || '#/ayarlar') + h; };

  /* Alanı kaydet: data-ayar="anahtar" data-tur="saat|tarih|para|sayi|ac" */
  function ayarBagla(sonra) {
    const s = S();
    $$('[data-ayar]', app).forEach(e => {
      e.onchange = () => {
        const k = e.dataset.ayar, t = e.dataset.tur; let v;
        if (t === 'ac') v = e.checked;
        else if (t === 'saat') { v = e.value.trim() ? C.normTime(e.value) : ''; if (v === null || (v === '' && k !== 'defaultIn')) { uyar('Saat anlaşılmadı', 'Saati 08:30 ya da 830 gibi yaz.'); e.value = s[k]; return; } e.value = v; }
        else if (t === 'tarih') v = e.value;
        else if (t === 'para') { v = paraOku(e.value); if (!isFinite(v)) { uyar('Tutar anlaşılmadı', 'Sayı olarak yaz. Örnek: 3.000'); e.value = C.fmtMoney(s[k]); return; } e.value = C.fmtMoney(v); }
        else if (t === 'metin') v = e.value;
        else { v = C.num(e.value, NaN); if (!isFinite(v) || v < 0 || (v === 0 && (k === 'hourlyDivisor' || k === 'dailyDivisor'))) { uyar('Sayı anlaşılmadı', 'Geçerli bir sayı yaz.'); e.value = n(s[k]); return; } e.value = n(v); }
        s[k] = v; if (save()) bildir('Kaydedildi.');
        if (sonra) sonra(k);
      };
    });
  }
  const acKapa = (id, k, v) => '<span class="dugme"><input type="checkbox" id="' + id + '" data-ayar="' + k + '" data-tur="ac"' + (v ? ' checked' : '') + '><span></span></span>';

  /* Maaş */
  let mf = null;
  SAYFA.maas = b => {
    const s = S(), t = today(), L = s.salaries, su = C.salaryRow(D, t);
    if (b === 'yeni') {
      const y = +t.slice(0, 4) + (t.slice(5) >= '12-01' ? 1 : 0), Y = C.yeniYil(D, y);
      mf = { i: -1, from: y + '-01-01', kind: su ? su.kind : 'net', bank: '', cash: su && su.cash ? C.fmtMoney(su.cash) : '', oneri: Y && Y.row ? Y : null };
      adres('#/ayarlar/maas');
    }
    if (!L.length && !mf) mf = { i: -1, from: s.startDate || t.slice(0, 4) + '-01-01', kind: 'net', bank: '', cash: '' };
    let h = '';
    if (L.length) h += '<ul class="liste">' + L.slice().reverse().map(x => {
      const i = L.indexOf(x), g = C.salaryOn(D, x.from), ob = g.otBank === undefined ? g.bank : g.otBank;
      return '<li class="sr"><div>' + (x === su ? '<small>Şu anki maaşın</small>' : '') + '<b>' + tl(x.kind === 'brut' ? x.bank : x.bank + x.cash) + (x.kind === 'brut' ? ' brüt' : '') + '</b><small>' + (x.kind === 'brut' ? 'Net ' + tl(g.bank) + (x.cash ? ', elden ' + tl(x.cash) : '') + '. ' : x.cash ? tl(x.bank) + ' banka, ' + tl(x.cash) + ' elden. ' : '') + C.fmtDate(x.from) + ' tarihinden. Mesai saatin ' + tl(C.rates(s, ob + x.cash).ot) + '.</small></div><button type="button" class="ib" data-md="' + i + '" aria-label="' + C.fmtDate(x.from) + ' maaşını düzelt">' + ic('kalem') + '</button><button type="button" class="ib sil" data-ms="' + i + '" aria-label="' + C.fmtDate(x.from) + ' maaşını sil">' + ic('cop') + '</button></li>';
    }).join('') + '</ul>';
    if (mf) {
      const Y = C.yil(+(mf.from || t).slice(0, 4)), br = mf.kind === 'brut';
      h += '<section class="kart" style="margin-top:' + (L.length ? '1rem' : '.4rem') + '" id="mForm"><h2>' + (mf.i >= 0 ? 'Maaşı düzelt' : L.length ? 'Yeni maaş' : 'Maaşını yaz') + '</h2><div class="sec" role="group" aria-label="Net ya da brüt" style="margin-top:.8rem"><button type="button" data-mk="net" aria-pressed="' + !br + '">Net, eline geçen</button><button type="button" data-mk="brut" aria-pressed="' + br + '">Brüt, bordrodaki</button></div>' +
        alan({ id: 'mBank', l: br ? 'Bordrodaki brüt maaş (TL)' : 'Bankaya yatan net maaş (TL)', q: '<p><b>Net:</b> her ay eline geçen, bankaya yatan tutar.</p><p><b>Brüt:</b> bordroda yazan, kesintilerden önceki tutar. Brütü seçersen neti vergiyle birlikte her ay ayrı hesaplarım.</p><div class="orn"><b>Örnek:</b> Bankaya 28.075,50 TL yatıyorsa “Net”i seçip 28.075,50 yaz.</div>', qt: 'Net mi brüt mü?',
          i: para('mBank', 0, C.fmtMoney(br ? Y.mwG : Y.mw)) + '<div class="cip">' + (mf.oneri && mf.oneri.kind === mf.kind ? '<button type="button" data-mv="' + mf.oneri.bank + '">Aynı oranda artmış: ' + C.fmtMoney(mf.oneri.bank) + '</button>' : '') + '<button type="button" data-mv="' + (br ? Y.mwG : Y.mw) + '">Asgari ücret</button>' + (br ? [[1.25, '1/4'], [4 / 3, '1/3'], [1.5, '1/2']].map(z => '<button type="button" data-mv="' + C.r2(Y.mwG * z[0]) + '">Asgari + ' + z[1] + '</button>').join('') : '') + '</div>' }) +
        alan({ id: 'mCash', l: 'Elden verilen (TL)', i: para('mCash', 0, 'yoksa boş bırak') + (mf.oneri && mf.oneri.cash ? '<div class="cip"><button type="button" data-mc="' + mf.oneri.cash + '">Aynı oranda artmış: ' + C.fmtMoney(mf.oneri.cash) + '</button></div>' : ''), ip: 'Her ay elden verilen maaş kısmı. Mesai için verilen para buraya değil, güne yazılır.' }) +
        alan({ id: 'mFrom', l: 'Hangi tarihten beri?', i: '<input type="date" id="mFrom" value="' + esc(mf.from) + '">', ip: 'Zam gelince yeni maaş ekle, eskisini silme. Her gün kendi maaşıyla hesaplanır.' }) +
        '<div class="ikili">' + (L.length ? '<button type="button" class="btn bos" id="mVaz">Vazgeç</button>' : '<span></span>') + '<button type="button" class="btn" id="mKaydet">Kaydet</button></div></section>';
    } else h += '<button type="button" class="btn gen ikinci" id="mYeni" style="margin-top:1rem">' + ic('arti') + 'Zam geldi, yeni maaş ekle</button>';
    altEkran('Maaşın', h + '<section class="kart" style="margin-top:1rem">' + alan({ id: 'mStart', l: 'İşe giriş tarihin', i: '<input type="date" id="mStart" data-ayar="startDate" data-tur="tarih" value="' + esc(s.startDate) + '">', ip: 'Hesaplar bu günden başlar. İlk ay, yalnız çalıştığın günler kadar maaş sayılır.' }) + '</section>');
    ayarBagla();
    const al = () => { if (!mf || !$('#mBank')) return; mf.bank = $('#mBank').value; mf.cash = $('#mCash').value; mf.from = $('#mFrom').value; };
    if (mf) {
      $('#mBank').value = mf.bank; $('#mCash').value = mf.cash;
      $$('[data-mk]').forEach(z => { z.onclick = () => { al(); mf.kind = z.dataset.mk; SAYFA.maas(); }; });
      $$('[data-mv]').forEach(z => { z.onclick = () => { $('#mBank').value = C.fmtMoney(+z.dataset.mv); }; });
      $$('[data-mc]').forEach(z => { z.onclick = () => { $('#mCash').value = C.fmtMoney(+z.dataset.mc); }; });
      const v = $('#mVaz'); if (v) v.onclick = () => { mf = null; SAYFA.maas(); };
      $('#mKaydet').onclick = async () => {
        al(); const bk = paraOku(mf.bank), cs = paraOku(mf.cash);
        $('#mBank').classList.toggle('hata', !isFinite(bk)); $('#mCash').classList.toggle('hata', !isFinite(cs));
        if (!isFinite(bk) || !isFinite(cs)) return uyar('Tutar anlaşılmadı', 'Tutarı sayı olarak yaz. Örnek: 28.075,50');
        if (bk + cs <= 0) return uyar('Tutar eksik', 'Bankaya yatan ya da elden verilen tutardan en az birini yaz.');
        if (!C.isISO(mf.from)) return uyar('Tarih eksik', 'Bu maaşın başladığı günü seç.');
        const ayni = L.findIndex((z, j) => z.from === mf.from && j !== mf.i), kay = { from: mf.from, kind: mf.kind, bank: bk, cash: cs };
        if (ayni >= 0 && !await sor('Aynı tarihte maaş var', C.fmtDate(mf.from) + ' tarihli maaşın yerine bu yazılsın mı?', 'Yerine yaz')) return;
        const cik = [mf.i, ayni].filter(z => z >= 0).sort((a, z) => z - a); cik.forEach(z => L.splice(z, 1));
        L.push(kay); C.sortSalaries(s); mf = null; D.onboarded = true; if (!save()) return;
        titre(); SAYFA.maas(); window.scrollTo(0, 0); bildir('Maaşın kaydedildi.', 'Özete git', () => git('#/ozet'));
      };
      if (b === 'yeni' || mf.git) setTimeout(() => $('#mForm') && $('#mForm').scrollIntoView({ block: 'start' }), 30);
      mf.git = false;
    } else $('#mYeni').onclick = () => { mf = { i: -1, from: t, kind: su ? su.kind : 'net', bank: '', cash: '', git: true }; SAYFA.maas(); };
    $$('[data-md]').forEach(z => { z.onclick = () => { const i = +z.dataset.md, x = L[i]; mf = { i: i, from: x.from, kind: x.kind, bank: x.bank ? C.fmtMoney(x.bank) : '', cash: x.cash ? C.fmtMoney(x.cash) : '', git: true }; SAYFA.maas(); }; });
    $$('[data-ms]').forEach(z => { z.onclick = async () => { const i = +z.dataset.ms, x = L[i]; if (!await sor('Maaş silinsin mi?', C.fmtDate(x.from) + ' tarihli ' + tl(x.bank + x.cash) + ' silinecek. O günler bir önceki maaşla hesaplanır.', 'Sil', { tehlike: true })) return; L.splice(i, 1); mf = null; save(); SAYFA.maas(); bildir('Maaş silindi.', 'Geri al', () => { L.push(x); C.sortSalaries(s); mf = null; save(); ciz(); }); }; });
  };

  /* Çalışma saatleri */
  SAYFA.is = () => {
    const s = S(), nh = C.normalHafta(s);
    altEkran('Çalışma saatlerin', '<section class="kart"><div class="saatler"><div><label class="not" for="iIn">Giriş</label><input type="text" class="saat" id="iIn" data-ayar="defaultIn" data-tur="saat" inputmode="numeric" placeholder="08:30" value="' + esc(s.defaultIn) + '"></div><div><label class="not" for="iOut">Normal çıkış</label><input type="text" class="saat" id="iOut" data-ayar="defaultOut" data-tur="saat" inputmode="numeric" placeholder="17:30" value="' + esc(s.defaultOut) + '"></div></div><p class="not" style="margin-top:.6rem">Yeni günlerde giriş saati bununla dolar. Girişi yazmadan “Çıkıyorum”a dokunursan bu saat giriş sayılır.</p>' +
      '<div class="al" style="margin-top:.6rem"><div class="yan"><label for="iGun">Haftada kaç gün?</label>' + adet('iGun', s.workDays, 'Haftalık gün', 7) + '</div></div></section>' + (nh && nh.hafta ? '<div class="kutu">Normal haftan ' + sa(nh.hafta) + ' (günde ' + sa(nh.gun) + ', ' + sure(nh.mola) + ' mola düşülmüş). ' + (nh.fazla ? 'Bunun ' + sa(nh.fazla) + ' kısmı kanunen mesaidir.' : 'Kanuni ' + n(s.weeklyLimit) + ' saati geçmiyor.') + '</div>' : ''));
    ayarBagla(() => SAYFA.is()); adetBagla(app);
    $('#iGun').oninput = e => { const v = Math.round(C.num(e.target.value, 0)); if (v >= 1 && v <= 7) { s.workDays = v; save(); } };
    $('#iGun').onchange = () => SAYFA.is();
    $$('[data-adet="iGun"]').forEach(b => b.addEventListener('click', () => SAYFA.is()));
  };

  /* Gece parası */
  SAYFA.gece = () => {
    const s = S();
    altEkran('Gece parası', '<section class="kart"><p>Geç saate kalınca işyerin sabit bir para veriyorsa buraya yaz. Çıkışın bu saati geçince o güne kendiliğinden eklenir.</p>' +
      alan({ id: 'eSaat', l: 'Hangi saatten sonra?', i: '<input type="text" class="saat" id="eSaat" data-ayar="lateTime" data-tur="saat" inputmode="numeric" value="' + esc(s.lateTime) + '">' }) +
      alan({ id: 'eTutar', l: 'Kaç TL?', i: '<input type="text" class="para" id="eTutar" data-ayar="lateAmount" data-tur="para" inputmode="decimal" value="' + esc(C.fmtMoney(s.lateAmount)) + '">', ip: 'Vermiyorlarsa 0 yaz. Değiştirmek eski günleri değiştirmez.' }) +
      '<div class="al"><div class="lb"><span class="lab">Nasıl veriliyor?</span></div><div class="sec" role="group" style="margin:0"><button type="button" data-lp="elden" aria-pressed="' + (s.latePay === 'elden') + '">Elden</button><button type="button" data-lp="banka" aria-pressed="' + (s.latePay === 'banka') + '">Maaşla bankaya</button></div></div></section>' +
      '<div class="kutu sakin"><b>Örnek:</b> ' + esc(s.lateTime) + ' yazılıysa bir dakika sonra çıktığın gün ' + tl(s.lateAmount || 3000) + ' yazılır, tam ' + esc(s.lateTime) + ' çıkışta yazılmaz.</div>');
    ayarBagla(() => SAYFA.gece());
    $$('[data-lp]').forEach(b => { b.onclick = () => { s.latePay = b.dataset.lp; save(); SAYFA.gece(); bildir('Kaydedildi.'); }; });
  };

  /* Tatiller */
  let hf = null;
  function tatilListesi() {   // sabitler bu yıl ve gelecek yıl için açılır
    const y = +today().slice(0, 4), L = D.holidays.dated.map(x => ({ date: x.date, name: x.name, half: x.half, k: 'd|' + x.date }));
    [y, y + 1].forEach(z => D.holidays.fixed.forEach(x => { const d = z + '-' + x.md; if (!L.some(v => v.date === d)) L.push({ date: d, name: x.name, half: x.half, k: 'f|' + x.md }); }));
    return L.sort((a, b) => a.date < b.date ? -1 : 1);
  }
  SAYFA.tatil = () => {
    const s = S(), H = D.holidays, t = today(), y = +t.slice(0, 4), L = tatilListesi().filter(x => x.date >= t && +x.date.slice(0, 4) <= y + 1);
    let h = '<p class="not">Pazar ve tatiller tarihten bulunur. Bu günlerde çalışınca ek hakkın olur.</p>';
    if (hf) h += '<section class="kart" style="margin-top:.8rem" id="hForm"><h2>' + (hf.key ? 'Tatili düzelt' : 'Tatil ekle') + '</h2>' + alan({ id: 'hAd', l: 'Adı', i: '<input type="text" id="hAd" maxlength="80" placeholder="Kurban Bayramı 1. gün" value="' + esc(hf.name) + '">' }) + alan({ id: 'hTar', l: 'Tarih', i: '<input type="date" id="hTar" value="' + esc(hf.date) + '">' }) +
      '<label class="cek"><input type="checkbox" id="hYar"' + (hf.half ? ' checked' : '') + '>Yarım gün (arife gibi, ' + esc(s.halfHolidayStart) + ' sonrası)</label><label class="cek"><input type="checkbox" id="hYil"' + (hf.yearly ? ' checked' : '') + '>Her yıl aynı gün</label><div class="ikili" style="margin-top:.8rem"><button type="button" class="btn bos" id="hVaz">Vazgeç</button><button type="button" class="btn" id="hKaydet">Kaydet</button></div></section>';
    else h += '<button type="button" class="btn gen ikinci" id="hYeni" style="margin-top:.8rem">' + ic('arti') + 'Tatil ekle</button>';
    let yil = '';
    L.forEach(x => {
      const z = x.date.slice(0, 4); if (z !== yil) { h += (yil ? '</ul></section>' : '') + '<section class="bolum"><h2>' + z + '</h2><ul class="liste">'; yil = z; }
      h += '<li class="sr"><div><b>' + gunAy(x.date) + '</b> <span class="not">' + C.DAY_NAMES[C.weekday(x.date)] + '</span><small>' + esc(x.name) + (x.half ? ', yarım gün' : '') + '</small></div><button type="button" class="ib" data-hd2="' + x.k + '" aria-label="' + esc(x.name) + ' düzelt">' + ic('kalem') + '</button><button type="button" class="ib sil" data-hs="' + x.k + '" aria-label="' + esc(x.name) + ' sil">' + ic('cop') + '</button></li>';
    });
    if (yil) h += '</ul></section>';
    altEkran('Resmî tatiller', h + '<button type="button" class="yazili" id="hGeri" style="margin-top:1rem">Silinen hazır tatilleri geri getir</button>');
    const bul = k => { const p = k.split('|'); return p[0] === 'f' ? { L: H.fixed, i: H.fixed.findIndex(x => x.md === p[1]) } : { L: H.dated, i: H.dated.findIndex(x => x.date === p[1]) }; };
    if ($('#hYeni')) $('#hYeni').onclick = () => { hf = { key: '', name: '', date: '', half: false, yearly: false }; SAYFA.tatil(); };
    $$('[data-hd2]').forEach(b => { b.onclick = () => { const z = bul(b.dataset.hd2), x = z.L[z.i]; if (!x) return; hf = { key: b.dataset.hd2, name: x.name, date: x.date || y + '-' + x.md, half: !!x.half, yearly: !!x.md }; SAYFA.tatil(); window.scrollTo(0, 0); }; });
    $$('[data-hs]').forEach(b => { b.onclick = async () => { const z = bul(b.dataset.hs), x = z.L[z.i]; if (!x || !await sor('Tatil silinsin mi?', '“' + esc(x.name) + '” listeden çıkacak. O gün çalışırsan ek hak hesaplanmaz.', 'Sil', { tehlike: true })) return; z.L.splice(z.i, 1); save(); SAYFA.tatil(); bildir('Tatil silindi.', 'Geri al', () => { z.L.push(x); save(); ciz(); }); }; });
    if (hf) {
      $('#hVaz').onclick = () => { hf = null; SAYFA.tatil(); };
      $('#hKaydet').onclick = () => {
        const d = $('#hTar').value, ad = $('#hAd').value.trim() || 'Tatil', yar = $('#hYar').checked;
        if (!C.isISO(d)) return uyar('Tarih eksik', 'Tatil gününü seç.');
        if (hf.key) { const z = bul(hf.key); if (z.i >= 0) z.L.splice(z.i, 1); }
        if ($('#hYil').checked) { const md = d.slice(5); H.fixed = H.fixed.filter(x => x.md !== md); H.fixed.push({ md: md, name: ad, half: yar }); }
        else { H.dated = H.dated.filter(x => x.date !== d); H.dated.push({ date: d, name: ad, half: yar }); }
        hf = null; save(); SAYFA.tatil(); bildir('Tatil kaydedildi.');
      };
    }
    $('#hGeri').onclick = () => {
      const v = C.defaultHolidays(); let k = 0;
      v.fixed.forEach(x => { if (!H.fixed.some(z => z.md === x.md)) { H.fixed.push(x); k++; } });
      v.dated.forEach(x => { if (!H.dated.some(z => z.date === x.date)) { H.dated.push(x); k++; } });
      save(); SAYFA.tatil(); bildir(k ? k + ' tatil geri geldi.' : 'Eksik tatil yok.');
    };
  };

  /* Hesap kuralları */
  const KURAL = [
    ['weeklyLimit', 'Haftalık sınır (saat)', 'Haftada bundan fazlası mesaidir.'], ['dailyLimit', 'Günlük sınır (saat)', 'Bir günde bundan fazlası da mesai sayılır.'],
    ['otMultiplier', 'Mesai katı', 'Mesai saati, normal saatin kaç katı ödenir.'], ['hourlyDivisor', 'Aylık saat', 'Saat ücreti, aylık maaşın bu sayıya bölünmesidir.'], ['dailyDivisor', 'Aylık gün', 'Günlük ücret, aylık maaşın bu sayıya bölünmesidir.'],
    ['sundayBonus', 'Pazar eki (günlük ücret)', 'Pazar çalışınca eklenen günlük ücret.'], ['holidayBonus', 'Resmî tatil eki (günlük ücret)', 'Tatilde çalışınca eklenen günlük ücret.'], ['halfHolidayBonus', 'Yarım gün tatil eki', 'Arife gibi günlerde eklenen günlük ücret.'],
    ['halfHolidayStart', 'Yarım gün tatil saati', 'Arifede bu saatten sonrası tatildir.', 'saat'], ['specialFree', 'Pazar ve tatilde ilk saatler', 'Bu kadar saat ek ücretle ödenir, sınıra girmez; fazlası mesaidir.'], ['yearlyLimit', 'Yıllık mesai sınırı (saat)', 'Geçince uyarırım.']
  ];
  SAYFA.kural = () => {
    const s = S();
    let h = '<p class="not">Hepsi İş Kanunu’ndaki genel kurallarla hazır gelir. Gerekmedikçe değiştirme.</p>';
    h += '<section class="kart" style="margin-top:.8rem"><div class="yan"><label for="kSoz">Sözleşmemde mesai maaşa dahil</label>' + q('Mesai maaşa dahil mi?', '<p>Sözleşmende “fazla mesai ücrete dahildir” yazıyorsa aç. Yılda 270 saate kadar mesai maaşın içinde sayılır; haftada ' + n(s.contractHours) + ' saat düşülür.</p><div class="orn"><b>Örnek:</b> Haftada 13,5 saat mesain varsa 13,5 − 5,2 = 8,3 saat için para hesaplanır.</div><p>Bilmiyorsan kapalı bırak.</p>') + acKapa('kSoz', 'contractIncluded', s.contractIncluded) + '</div>' +
      '<div class="al" style="margin-top:.7rem"><div class="yan"><label for="kYuv">Yarım saate yuvarla</label>' + q('Yarım saate yuvarla', '<p>Haftalık mesaide yarım saatten az kalan süre yarım saat, yarım saati geçen süre bir saat sayılır.</p><div class="orn"><b>Örnek:</b> 13 saat 10 dakika, 13,5 saat olur. 13 saat 40 dakika, 14 saat olur.</div>') + acKapa('kYuv', 'rounding', s.rounding) + '</div></div></section>';
    h += '<section class="kart" style="margin-top:.85rem"><h2>Mola tablosu</h2><p class="not" style="margin-top:.3rem">İşte kaldığın süreye göre düşülecek mola.</p><div class="mola"><small>En fazla (saat:dakika)</small><small>Mola (dakika)</small><span></span></div>' + s.breaks.map((b, i) => '<div class="mola"><input type="text" inputmode="numeric" data-mo="' + i + '" data-mk2="upTo" value="' + dkYaz(b.upTo) + '" aria-label="En fazla süre"><input type="text" inputmode="numeric" data-mo="' + i + '" data-mk2="min" value="' + b.min + '" aria-label="Mola dakikası"><button type="button" class="ib sil" data-mos="' + i + '" aria-label="Satırı sil">' + ic('cop') + '</button></div>').join('') +
      '<div class="mola"><span class="not">Daha uzunsa</span><input type="text" inputmode="numeric" id="moUst" value="' + s.breakAbove + '" aria-label="Daha uzun sürede mola dakikası"><span></span></div><button type="button" class="yazili" id="moEkle">Satır ekle</button></section>';
    h += '<section class="kart" style="margin-top:.85rem"><h2>Sayılar</h2>' + KURAL.map(k => '<div class="al"><div class="yan"><label for="k-' + k[0] + '">' + k[1] + '</label><input type="text" id="k-' + k[0] + '" data-ayar="' + k[0] + '" data-tur="' + (k[3] || 'sayi') + '" inputmode="decimal" value="' + esc(k[3] ? s[k[0]] : n(s[k[0]])) + '" style="width:6rem;flex:none;text-align:center;font-weight:700"></div><p class="ip" style="margin-top:.15rem">' + k[2] + '</p></div>').join('') + '</section><button type="button" class="btn gen bos" id="kVars" style="margin-top:1rem">Hepsini ilk hâline döndür</button>';
    altEkran('Hesap kuralları', h); ayarBagla();
    const moKaydet = () => {
      const L = []; let bad = false;
      $$('[data-mk2="upTo"]').forEach(e => { const u = dkOku(e.value), m = C.num($('[data-mo="' + e.dataset.mo + '"][data-mk2="min"]').value, NaN), k = !(u > 0) || !isFinite(m) || m < 0; e.classList.toggle('hata', k); if (k) bad = true; else L.push({ upTo: u, min: Math.round(m) }); });
      const u = C.num($('#moUst').value, NaN); if (!isFinite(u) || u < 0) bad = true;
      if (bad) return uyar('Mola tablosu anlaşılmadı', 'Süreyi 7:30, molayı 30 gibi yaz.');
      s.breaks = L.sort((a, b) => a.upTo - b.upTo); s.breakAbove = Math.round(u); save(); bildir('Mola tablosu kaydedildi.');
    };
    $$('[data-mo]').forEach(e => { e.onchange = moKaydet; }); $('#moUst').onchange = moKaydet;
    $$('[data-mos]').forEach(b => { b.onclick = () => { s.breaks.splice(+b.dataset.mos, 1); save(); SAYFA.kural(); }; });
    $('#moEkle').onclick = () => { s.breaks.push({ upTo: (s.breaks.length ? s.breaks[s.breaks.length - 1].upTo : 0) + 60, min: s.breakAbove }); save(); SAYFA.kural(); };
    $('#kVars').onclick = async () => {
      if (!await sor('Kurallar ilk hâline dönsün mü?', 'Sınırlar, katlar ve mola tablosu hazır değerlere döner. Maaşın ve kayıtların değişmez.', 'Döndür')) return;
      const d = C.DEFAULT_SETTINGS; KURAL.forEach(k => { s[k[0]] = d[k[0]]; }); s.contractIncluded = false; s.contractHours = d.contractHours; s.rounding = d.rounding; s.breaks = C.clone(d.breaks); s.breakAbove = d.breakAbove; save(); SAYFA.kural(); bildir('İlk hâline döndü.');
    };
  };

  /* Yedek */
  SAYFA.yedek = () => {
    const lb = D.lastBackup, yas = lb ? Math.round((Date.parse(today()) - Date.parse(lb)) / 864e5) : null, ad = 'maas-mesai-yedek-' + today(), pp = paylasilir(ad + '.txt', 'text/plain');
    altEkran('Yedek', '<section class="kart"><p>' + (lb ? 'Son yedek: <b>' + C.fmtDate(lb) + '</b>' + (yas ? ', ' + yas + ' gün önce.' : ', bugün.') : '<b>Hiç yedek almadın.</b>') + '</p><p class="not" style="margin:.4rem 0 .9rem">Yedek dosyasında bütün günlerin, maaşın ve notların olur. Kendine WhatsApp ya da e-postayla gönder; yeni telefonda buradan geri yüklersin.</p><button type="button" class="btn gen" id="yAl">' + ic(pp ? 'paylas' : 'indir') + (pp ? 'Yedeği gönder' : 'Yedek indir') + '</button>' + (pp ? '<button type="button" class="btn gen bos" id="yIndir" style="margin-top:.55rem">' + ic('indir') + 'Telefona indir</button>' : '') + '</section>' +
      '<section class="kart" style="margin-top:.85rem"><h2>Yedekten geri yükle</h2><p class="not" style="margin:.4rem 0 .9rem">Bu telefondaki kayıtların yerini yedektekiler alır. Eski Maaş Hesaplama yedeği de okunur.</p><button type="button" class="btn gen ikinci" id="yYukle">' + ic('yukle') + 'Dosya seç</button><input type="file" id="yDosya" hidden><button type="button" class="yazili" id="yMetin">Yedek yazısını yapıştır</button></section>' +
      '<div class="kutu sakin">Gaz Takip ve Ödeme Takibi’ni de kullanıyorsan <a href="../maas-hesaplama/">Ay Sonu</a> ekranından hepsini tek dosyada yedekleyebilirsin.</div>' +
      '<section class="kart" style="margin-top:.85rem"><h2>Her şeyi sil</h2><p class="not" style="margin:.4rem 0 .9rem">Bütün günler ve ayarlar bu telefondan silinir. Önce yedek al.</p><button type="button" class="btn gen kirmizi" id="ySil">' + ic('cop') + 'Hepsini sil</button></section>');
    // Tarih, yedek gerçekten çıkınca yazılır; vazgeçilen paylaşma yedek sayılmaz
    const metin = () => JSON.stringify(Object.assign({}, D, { lastBackup: today() }), null, 1), alindi = () => { D.lastBackup = today(); save(); SAYFA.yedek(); };
    const indirY = () => { indir(ad + '.json', 'application/json', metin()); alindi(); bildir('Yedek indirildi. Dosyayı Drive’a ya da e-postana da koy.'); };
    $('#yAl').onclick = () => { if (pp) dosyaPaylas(ad + '.txt', 'text/plain', metin()).then(v => { if (v) alindi(); }); else indirY(); };
    if (pp) $('#yIndir').onclick = indirY;
    $('#yYukle').onclick = () => $('#yDosya').click();
    $('#yDosya').onchange = e => { const d = e.target.files && e.target.files[0]; e.target.value = ''; if (!d) return; const r = new FileReader(); r.onload = () => yukle(String(r.result)); r.onerror = () => uyar('Dosya okunamadı', 'Dosyayı yeniden seç.'); r.readAsText(d); };
    $('#yMetin').onclick = () => { pencere({ t: 'Yedek yazısını yapıştır', h: '<textarea id="yYazi" rows="7" aria-label="Yedek yazısı"></textarea>', d: '<button type="button" class="btn" id="yOku">Yükle</button>' }); $('#yOku').onclick = () => { const v = $('#yYazi').value; kapat(() => yukle(v)); }; };
    $('#ySil').onclick = async () => {
      if (!await sor('Hepsi silinsin mi?', Object.keys(D.days).length + ' günlük kayıt ve bütün ayarlar silinecek. Yedeğin yoksa geri gelmez.', 'Sil', { tehlike: true })) return;
      const al = D.maasAlindi; D = C.emptyData(); D.maasAlindi = al || !!localStorage.getItem(ESKI); f = null; th = null; mf = null; ob = null; save(); gorunum(); git('#/ozet'); bildir('Hepsi silindi.');
    };
  };
  async function yukle(yazi) {
    let nd = null, ad = '';
    yazi = String(yazi || '').replace(/^\uFEFF/, '').trim();
    const eski = C.maasYedegi(yazi);
    if (eski) {
      const d = C.clone(D), r = C.maasAktar(d, eski);
      if (!r.maas && !r.gun && !r.ay) return uyar('Yeni bilgi yok', 'Bu Maaş Hesaplama yedeğindeki her şey zaten burada.');
      if (!await sor('Maaş Hesaplama yedeği', 'Buradaki kayıtların değişmez; yalnız eksik olanlar eklenir: ' + [r.maas ? 'maaş' : '', r.gun ? r.gun + ' çıkış' : '', r.ay ? r.ay + ' ayın ekleri' : ''].filter(Boolean).join(', ') + '.', 'Ekle')) return;
      nd = C.normalizeData(d); ad = 'Bilgiler eklendi.';
    } else {
      try {
        let o = JSON.parse(yazi);
        if (o && o.app === 'ay-sonu' && o.veri && o.veri[KEY]) o = JSON.parse(o.veri[KEY]);   // ortak yedek
        nd = C.normalizeData(o);
      } catch (e) { return uyar('Yedek okunamadı', 'Bu uygulamadan alınmış yedek dosyasını seç. Dosyanın adı “maas-mesai-yedek” ya da “mesai-takip-yedek” ile başlar.'); }
      const k = Object.keys(nd.days).length;
      if (!await sor('Yedek yüklensin mi?', 'Yedekte ' + k + ' günlük kayıt var. Bu telefondaki ' + Object.keys(D.days).length + ' günlük kaydın yerini alacak.', 'Yükle')) return;
      ad = 'Yedek yüklendi: ' + k + ' gün.';
    }
    const once = D; D = nd; D.onboarded = true; f = null; th = null; mf = null; if (!save()) { D = once; return; }
    gorunum(); git('#/ozet'); bildir(ad, 'Geri al', () => { D = once; save(); gorunum(); ciz(); });
  }

  /* Görünüm */
  SAYFA.gorunum = () => {
    const s = S(), g = (k, L) => '<div class="sec" role="group" style="margin:0">' + L.map(o => '<button type="button" data-gk="' + k + '" data-gv="' + o[0] + '" aria-pressed="' + (s[k] === o[0]) + '">' + o[1] + '</button>').join('') + '</div>';
    altEkran('Görünüm', '<section class="kart"><div class="al"><div class="lb"><span class="lab">Renkler</span></div>' + g('theme', [['auto', 'Telefonla aynı'], ['light', 'Açık'], ['dark', 'Koyu']]) + '</div><div class="al"><div class="lb"><span class="lab">Yazı boyutu</span></div>' + g('yazi', [['n', 'Normal'], ['b', 'Büyük']]) + '</div></section><button type="button" class="yazili" id="gKars" style="margin-top:1rem">Karşılama ekranını göster</button>');
    $$('[data-gk]').forEach(b => { b.onclick = () => { s[b.dataset.gk] = b.dataset.gv; save(); gorunum(); SAYFA.gorunum(); }; });
    $('#gKars').onclick = () => { ob = null; git('#/hosgeldin'); };
  };

  /* Nasıl hesaplanıyor? */
  SAYFA.nasil = () => {
    const s = S(), R1 = C.rates(s, 30000), x = C.salaryOn(D, today());
    const ac = (t, h, o) => '<details class="ac"' + (o ? ' open' : '') + '><summary><span>' + t + '</span>' + ic('asagi') + '</summary><div class="icr">' + h + '</div></details>', fr = t => '<div class="formul">' + t + '</div>', or = t => '<div class="orn"><b>Örnek:</b> ' + t + '</div>';
    let h = '<section class="kart anl">';
    h += ac('Ay sonunda eline geçen', fr('maaş + mesai parası + ek ödeme − ücretsiz gün − avans') + '<p>Maaşın ay kaç gün çekerse çeksin 30 gün sayılır; bir ücretsiz gün, maaşın otuzda birini götürür. İşe ay ortasında girdiysen o ay yalnız çalıştığın günler sayılır.</p>' + or('28.075,50 TL maaş, 4 gece 3.000 TL ve 1 ücretsiz gün: 28.075,50 + 12.000 − 935,85 = 39.139,65 TL.'), true);
    h += ac('Çalışma süresi ve mola', '<p>İşte kaldığın süreden mola düşülür. Çıkış girişten küçükse ertesi gün sayılır ve o çalışma işe girdiğin güne yazılır.</p>' + molaTablosu() + or('08:30 – 22:00 arası 13,5 saat, 2 saat mola, 11,5 saat çalışma.'));
    h += ac('Haftalık mesai', '<p>Hafta pazartesi başlar, pazar biter. Mesain şu ikisinden büyük olanıdır:</p>' + fr('haftalık çalışma − ' + n(s.weeklyLimit) + ' saat') + fr('günlerin ' + n(s.dailyLimit) + ' saati aşan kısmı') + or('Üç gün 17:30’da, üç gün 22:00’de çıktın: hafta 58,5 saat, mesai 13,5 saat.') + or('Yalnız üç gün çalıştın ama 00:00’da çıktın: hafta 40,5 saat; günler 11 saati 2,5’er saat aşıyor, mesai 7,5 saat.') + '<p>' + (s.rounding ? 'Yarım saatten az artan süre yarım saat, fazlası bir saat sayılır.' : 'Yuvarlama kapalı.') + '</p>');
    h += ac('Mesai saatinin parası', fr('maaş ÷ ' + n(s.hourlyDivisor) + ' × ' + n(s.otMultiplier)) + or('30.000 TL maaşta saat ücreti ' + tl(R1.hourly) + ', mesai saati ' + tl(R1.ot) + '.') + (x ? '<p>Senin mesai saatin: <b>' + tl(C.rates(s, (x.otBank === undefined ? x.bank : x.otBank) + x.cash).ot) + '</b>.' + (x.cash ? ' Elden aldığın kısım sayılmazsa ' + tl(C.rates(s, x.otBank === undefined ? x.bank : x.otBank).ot) + '.' : '') + '</p>' : '') + (x && x.kind === 'brut' ? '<p>Maaşını brüt yazdığın için mesainden de vergi ve SGK düşülür.</p>' : '') + '<p>Hak, gerçekte aldığın maaşın tamamından hesaplanır. Elden kısmı kanıtlayamazsan yalnız bankadaki maaş sayılabilir; ikisini de gösteririm.</p>');
    h += ac('Pazar ve resmî tatil', '<p>Pazar çalışınca <b>' + n(s.sundayBonus) + ' günlük</b>, resmî tatilde <b>' + n(s.holidayBonus) + ' günlük</b>, arife gibi yarım günde <b>' + n(s.halfHolidayBonus) + ' günlük</b> ücret eklenir. İlk ' + n(s.specialFree) + ' saat haftalık sınıra girmez, fazlası mesaidir.</p>' + or('30.000 TL maaşla pazar 08:30 – 17:30: 1.500 TL ek, yarım saat mesai 100 TL, toplam 1.600 TL.') + '<p>Pazar aynı zamanda tatilse pazar sayılır; günün kaydından değiştirebilirsin.</p>');
    h += ac('Bordro ve vergi', bordroYardim(C.yil(+today().slice(0, 4))));
    h += ac('Hafta iki aya bölünürse', '<p>Mesai haftalık hesaplanır, sonra günlere dağıtılır: sınırın dolduğu günden sonraki saatler mesaidir. Her gün kendi ayına yazılır; iki ayın toplamı haftanın toplamına eşittir.</p>');
    h += ac('Uyarılar ve sınırlar', '<p>Günde en çok ' + n(s.dailyLimit) + ' saat, yılda en çok ' + n(s.yearlyLimit) + ' saat mesai yaptırılabilir. Aşınca uyarırım; aşılan mesainin parası yine hakkındır.</p>');
    altEkran('Nasıl hesaplanıyor?', h + '</section>' + '<p class="disc">Tahmini hesaptır, hukuki danışmanlık değildir. Kesin bilgi için ALO 170’i ara; ücretsizdir.</p>');
  };

  /* ================= Başlangıç ================= */
  // Ay Sonu ekranı bu sayfayı görünmeden açıp özeti tazeler
  const cercevede = (() => { try { return window.top !== window.self && !!window.top.location.pathname; } catch (e) { return false; } })();
  if (cercevede) { eskiyiAl(); ozetYaz(); return; }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); kurulum = e; const r = yol(); if (!acik && (r.ad === 'ozet' || (r.ad === 'ayarlar' && !r.a))) ciz(); });
  window.addEventListener('storage', e => { if (e.key === KEY && !(f && f.dirty)) { D = load(); f = null; gorunum(); if (!acik) ciz(); } });   // başka sekme ya da ortak yedek
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || acik || !D.onboarded) return;
    const r = yol(), liste = r.ad === 'bordro' || (r.ad === 'kayit' && (!r.a || ayMi(r.a)));
    if (r.ad === 'ozet') { if (secili > ymOf(today())) secili = ymOf(today()); ciz(); } else if (liste && sonGun !== today()) ciz();
  });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const vardi = !!navigator.serviceWorker.controller; let yenileniyor = false;
    navigator.serviceWorker.register('sw.js').then(reg => {
      const goster = w => { $('#update').hidden = false; $('#updateBtn').onclick = () => w.postMessage('skipWaiting'); };
      if (reg.waiting && vardi) goster(reg.waiting);
      reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) goster(w); }); });
      setInterval(() => reg.update().catch(() => {}), 36e5);
    }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!vardi || yenileniyor) return; yenileniyor = true; location.reload(); });
  }
  gorunum(); eskiyiAl();
  const hizli = new URLSearchParams(location.search).get('hizli');
  if (hizli) { history.replaceState(null, '', location.pathname + '#/ozet'); if (!D.onboarded) { D.onboarded = true; save(); } }
  ciz(); ozetYaz();
  if (hizli === 'giris') girisYaz(); else if (hizli === 'cikis') cikisYaz();
})();
