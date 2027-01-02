/* Maaş ve Mesai: hesap motoru.
   Tarayıcıda window.MesaiCalc olarak, Node'da require() ile kullanılır.
   Bütün süreler DAKİKA cinsinden tutulur; tutarlar TL'dir.
   Kişisel bilgi (ad, şirket, maaş) burada YOKTUR; hepsi kullanıcının telefonunda saklanır. */
(function (root, factory) {
  var M = factory();
  if (typeof module === 'object' && module.exports) module.exports = M;
  else root.MesaiCalc = M;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DAY_MS = 86400000;

  /* ---------- Varsayılanlar ---------- */
  var DEFAULT_SETTINGS = {
    startDate: '',          // işe giriş tarihi (YYYY-AA-GG)
    salaries: [],           // [{from:'YYYY-AA-GG', kind:'net'|'brut', bank: sayı, cash: sayı}]
                            // kind 'brut' ise bank bordrodaki brüttür; net her ay vergiyle hesaplanır
    contractIncluded: false,// sözleşmede mesai ücrete dahil
    lateTime: '01:00',      // bu saatten sonra çıkışta "aldığım para" kendiliğinden dolar
    lateAmount: 3000,       // kendiliğinden yazılacak tutar
    latePay: 'elden',       // bu para elden mi, maaşla bankaya mı: elden | banka
    defaultIn: '',          // yeni kayıtta giriş saati
    defaultOut: '17:30',    // normal çıkış saati
    workDays: 6,            // haftada kaç gün çalışılıyor
    yeniYil: 0,             // yeni yıl maaş sorusunun yanıtlandığı yıl
    theme: 'auto',          // görünüm: auto | light | dark
    yazi: 'n',              // yazı boyutu: n | b (büyük)
    hourlyDivisor: 225,     // saat ücreti = maaş / 225
    otMultiplier: 1.5,      // mesai saat ücreti = saat ücreti x 1,5
    dailyDivisor: 30,       // günlük ücret = maaş / 30
    weeklyLimit: 45,        // haftalık normal süre (saat)
    dailyLimit: 11,         // günlük en çok çalışma (saat)
    specialFree: 7.5,       // pazar / tatilde 45'e katılmayan ilk saatler
    sundayBonus: 1.5,       // pazar çalışması: + günlük ücret x 1,5
    holidayBonus: 1,        // resmi tatil: + günlük ücret x 1
    halfHolidayBonus: 0.5,  // yarım gün tatil: + günlük ücret x 0,5
    halfHolidayStart: '13:00',
    contractHours: 5.2,     // sözleşmede dahilse haftalık düşülecek saat
    yearlyLimit: 270,       // yıllık mesai sınırı (saat)
    rounding: true,         // haftalık mesai yarım saate yuvarlansın
    breaks: [               // işte kalınan süre (dk) "en fazla" -> mola (dk)
      { upTo: 240, min: 15 },
      { upTo: 450, min: 30 },
      { upTo: 660, min: 60 },
      { upTo: 779, min: 90 }
    ],
    breakAbove: 120         // daha uzun kalışta mola (dk)
  };

  function religious(list) {
    var out = [];
    list.forEach(function (g) {
      out.push({ date: g[0], name: g[1] + ' arifesi', half: true });
      for (var i = 0; i < g[2]; i++) out.push({ date: addDays(g[0], i + 1), name: g[1] + ' ' + (i + 1) + '. gün' });
    });
    return out;
  }

  function defaultHolidays() {
    return {
      fixed: [
        { md: '01-01', name: 'Yılbaşı' },
        { md: '04-23', name: 'Ulusal Egemenlik ve Çocuk Bayramı' },
        { md: '05-01', name: 'Emek ve Dayanışma Günü' },
        { md: '05-19', name: "Atatürk'ü Anma, Gençlik ve Spor Bayramı" },
        { md: '07-15', name: 'Demokrasi ve Milli Birlik Günü' },
        { md: '08-30', name: 'Zafer Bayramı' },
        { md: '10-28', name: 'Cumhuriyet Bayramı arifesi', half: true },
        { md: '10-29', name: 'Cumhuriyet Bayramı' }
      ],
      dated: religious([
        ['2025-03-29', 'Ramazan Bayramı', 3],
        ['2025-06-05', 'Kurban Bayramı', 4],
        ['2026-03-19', 'Ramazan Bayramı', 3],
        ['2026-05-26', 'Kurban Bayramı', 4],
        ['2027-03-08', 'Ramazan Bayramı', 3],
        ['2027-05-15', 'Kurban Bayramı', 4]
      ])
    };
  }

  function emptyData() {
    return {
      app: 'mesai-takip',
      version: 1,
      settings: clone(DEFAULT_SETTINGS),
      holidays: defaultHolidays(),
      days: {},
      months: {},            // {'YYYY-AA': {gece, ucretsiz, ek, avans, yatan}}
      maasAlindi: false,     // Maaş Hesaplama'daki bilgiler bir kez alındı
      lastBackup: '',
      onboarded: false
    };
  }

  /* ---------- Yardımcılar ---------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isISO(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parseISO(s)); }
  function parseISO(s) { var p = s.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function toISO(t) { var d = new Date(t); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function addDays(iso, n) { return toISO(parseISO(iso) + n * DAY_MS); }
  function weekday(iso) { return new Date(parseISO(iso)).getUTCDay(); } // 0 = Pazar
  function mondayOf(iso) { return addDays(iso, -((weekday(iso) + 6) % 7)); }
  function monthStart(ym) { return ym + '-01'; }
  function monthEnd(ym) {
    var p = ym.split('-'); var t = Date.UTC(+p[0], +p[1], 1) - DAY_MS; return toISO(t);
  }
  function todayISO(now) {
    var d = now || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function num(v, def) {
    if (typeof v === 'number') return isFinite(v) ? v : def;
    if (typeof v === 'string') {
      var s = v.trim().replace(/\s/g, '').replace(/tl$/i, '');
      if (!s) return def;
      // "30.000" -> 30000, "30.000,50" -> 30000.5, "1,5" -> 1.5, "1.5" -> 1.5
      if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(',', '.');
      var n = Number(s);
      return isFinite(n) ? n : def;
    }
    return def;
  }

  /* Saat yazımı: "8" "830" "0830" "8:30" "8.30" "8,30" "17 45" -> "HH:MM" */
  function normTime(str) {
    if (str == null) return null;
    var s = String(str).trim();
    if (!s) return null;
    var h, m, mt = s.match(/^(\d{1,2})\s*[:.,\s]\s*(\d{1,2})$/);
    if (mt) { h = +mt[1]; m = +mt[2]; if (mt[2].length === 1) m = m * 10; }
    else if (/^\d{1,4}$/.test(s)) {
      if (s.length <= 2) { h = +s; m = 0; }
      else if (s.length === 3) { h = +s[0]; m = +s.slice(1); }
      else { h = +s.slice(0, 2); m = +s.slice(2); }
    } else return null;
    if (h === 24 && m === 0) h = 0;
    if (h > 23 || m > 59) return null;
    return pad(h) + ':' + pad(m);
  }
  function parseTime(str) {
    var t = normTime(str); if (!t) return null;
    return +t.slice(0, 2) * 60 + +t.slice(3);
  }
  function minToTime(min) { min = ((min % 1440) + 1440) % 1440; return pad(Math.floor(min / 60)) + ':' + pad(min % 60); }

  /* ---------- Biçimlendirme ---------- */
  function groupThousands(intStr) { return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function fmtNum(x, maxDec) {
    if (maxDec == null) maxDec = 2;
    var neg = x < 0; x = Math.abs(x);
    var f = Math.pow(10, maxDec);
    var r = Math.round(x * f) / f;
    var s = r.toFixed(maxDec);
    var parts = s.split('.');
    var dec = parts[1] ? parts[1].replace(/0+$/, '') : '';
    var out = groupThousands(parts[0]) + (dec ? ',' + dec : '');
    return (neg && r !== 0 ? '-' : '') + out;
  }
  function fmtMoney(x) {
    var r = Math.round(x * 100) / 100;
    var neg = r < 0; r = Math.abs(r);
    var intPart = Math.floor(r + 1e-9), dec = Math.round((r - intPart) * 100);
    var s = groupThousands(String(intPart)) + (dec ? ',' + pad(dec) : '');
    return (neg ? '-' : '') + s;
  }
  function fmtHours(min) { return fmtNum(min / 60, 2); }
  function fmtHM(min) {
    min = Math.round(min);
    var h = Math.floor(min / 60), m = min % 60;
    if (!h) return m + ' dk';
    return h + ' sa' + (m ? ' ' + m + ' dk' : '');
  }
  var DAY_NAMES = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  var DAY_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  var MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  function fmtDate(iso) { var p = iso.split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }
  function fmtDateLong(iso) { var p = iso.split('-'); return +p[2] + ' ' + MONTHS[+p[1] - 1] + ' ' + p[0] + ' ' + DAY_NAMES[weekday(iso)]; }
  function fmtMonth(ym) { var p = ym.split('-'); return MONTHS[+p[1] - 1] + ' ' + p[0]; }

  var TYPE_LABEL = {
    normal: 'Normal', pazar: 'Pazar', tatil: 'Resmi tatil', yarim: 'Yarım gün tatil', izin: 'İzin', rapor: 'Rapor'
  };

  /* ---------- Veri düzeltme (eski yedekler, eksik alanlar) ---------- */
  function normalizeData(raw) {
    if (!raw || typeof raw !== 'object') throw new Error('Dosya okunamadı.');
    if (raw.app && raw.app !== 'mesai-takip') throw new Error('Bu dosya Maaş ve Mesai yedeği değil.');
    if (!raw.settings || !raw.days) throw new Error('Bu dosya Maaş ve Mesai yedeği değil.');
    var d = emptyData();
    var s = raw.settings || {};
    Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
      if (s[k] === undefined) return;
      var def = DEFAULT_SETTINGS[k];
      if (typeof def === 'number') d.settings[k] = num(s[k], def);
      else if (typeof def === 'boolean') d.settings[k] = !!s[k];
      else if (typeof def === 'string') d.settings[k] = String(s[k]);
      else d.settings[k] = clone(s[k]);
    });
    if (!Array.isArray(d.settings.salaries)) d.settings.salaries = [];
    d.settings.salaries = d.settings.salaries.filter(function (x) { return x && isISO(x.from); })
      .map(function (x) { return { from: x.from, kind: x.kind === 'brut' ? 'brut' : 'net', bank: Math.max(0, num(x.bank, 0)), cash: Math.max(0, num(x.cash, 0)) }; });
    sortSalaries(d.settings);
    if (!Array.isArray(d.settings.breaks)) d.settings.breaks = clone(DEFAULT_SETTINGS.breaks);
    d.settings.breaks = d.settings.breaks.filter(function (b) { return b && isFinite(+b.upTo) && isFinite(+b.min); })
      .map(function (b) { return { upTo: +b.upTo, min: +b.min }; }).sort(function (a, b) { return a.upTo - b.upTo; });
    if (raw.holidays && Array.isArray(raw.holidays.fixed) && Array.isArray(raw.holidays.dated)) {
      d.holidays = {
        fixed: raw.holidays.fixed.filter(function (h) { return h && /^\d{2}-\d{2}$/.test(h.md); })
          .map(function (h) { return { md: h.md, name: String(h.name || 'Tatil'), half: !!h.half }; }),
        dated: raw.holidays.dated.filter(function (h) { return h && isISO(h.date); })
          .map(function (h) { return { date: h.date, name: String(h.name || 'Tatil'), half: !!h.half }; })
      };
    }
    var days = {};
    Object.keys(raw.days || {}).forEach(function (k) {
      var r = raw.days[k];
      if (!isISO(k) || !r) return;
      days[k] = {
        in: normTime(r.in) || '',
        out: normTime(r.out) || '',
        brk: (r.brk === null || r.brk === undefined || r.brk === '') ? null : Math.max(0, Math.round(num(r.brk, 0))),
        type: TYPE_LABEL[r.type] ? r.type : 'auto',
        paid: num(r.paid, 0),
        note: String(r.note || '')
      };
    });
    d.days = days;
    Object.keys(raw.months || {}).forEach(function (k) {
      var r = raw.months[k];
      if (!/^\d{4}-\d{2}$/.test(k) || !r || typeof r !== 'object') return;
      var m = cleanMonth(r); if (m) d.months[k] = m;
    });
    d.maasAlindi = !!raw.maasAlindi;
    d.lastBackup = typeof raw.lastBackup === 'string' ? raw.lastBackup : '';
    d.onboarded = !!raw.onboarded;
    if (['auto', 'light', 'dark'].indexOf(d.settings.theme) < 0) d.settings.theme = 'auto';
    if (d.settings.yazi !== 'b') d.settings.yazi = 'n';
    if (d.settings.latePay !== 'banka') d.settings.latePay = 'elden';
    d.settings.defaultOut = normTime(d.settings.defaultOut) || DEFAULT_SETTINGS.defaultOut;
    d.settings.workDays = Math.min(7, Math.max(1, Math.round(d.settings.workDays) || 6));
    return d;
  }
  /* Bir ayın elle yazılan bilgileri; boşsa null */
  function cleanMonth(r) {
    var m = {
      gece: Math.min(31, Math.max(0, Math.round(num(r.gece, 0)))),
      ucretsiz: Math.min(30, Math.max(0, Math.round(num(r.ucretsiz, 0)))),
      ek: Math.max(0, num(r.ek, 0)), avans: Math.max(0, num(r.avans, 0)), yatan: Math.max(0, num(r.yatan, 0))
    };
    return m.gece || m.ucretsiz || m.ek || m.avans || m.yatan ? m : null;
  }
  function sortSalaries(S) { S.salaries.sort(function (a, b) { return a.from < b.from ? -1 : a.from > b.from ? 1 : 0; }); }

  /* ---------- Tatil ve gün türü ---------- */
  function holidayOn(data, iso) {
    var H = data.holidays || { fixed: [], dated: [] };
    for (var i = 0; i < H.dated.length; i++) if (H.dated[i].date === iso) return H.dated[i];
    var md = iso.slice(5);
    for (var j = 0; j < H.fixed.length; j++) if (H.fixed[j].md === md) return H.fixed[j];
    return null;
  }
  function autoType(data, iso) {
    if (weekday(iso) === 0) return 'pazar';         // pazar + tatil çakışırsa ücreti yüksek olan pazar
    var h = holidayOn(data, iso);
    if (h) return h.half ? 'yarim' : 'tatil';
    return 'normal';
  }

  /* ---------- Mola ---------- */
  function autoBreak(gross, S) {
    if (gross <= 0) return 0;
    var rows = S.breaks || [];
    for (var i = 0; i < rows.length; i++) if (gross <= rows[i].upTo) return rows[i].min;
    return S.breakAbove;
  }

  /* ---------- Bordro: brütten nete, netten brüte ----------
     Yıllık rakamlar: net asgari ücret, SGK tavanı (asgari brütün katı), gelir vergisi dilimleri (ücret).
     2027 dilimleri: Gelir Vergisi Genel Tebliği (Seri No: 337), Resmî Gazete 31.12.2026, 5. mükerrer.
     Yeni yılda bu tabloya bir satır eklenir; dilimler Resmî Gazete'de yayımlanana kadar satıra tahmini: true yazılır. */
  var YILLAR = {
    2025: { mw: 22104.67, tav: 7.5, b: [158000, 330000, 1200000, 4300000] },
    2026: { mw: 28075.5, tav: 9, b: [190000, 400000, 1500000, 5300000] },
    2027: { mw: 36521.1, tav: 9, b: [240000, 500000, 1900000, 6700000] }
  };
  var SGK = 14, ISSIZLIK = 1, DAMGA = 7.59, ORAN = [0.15, 0.2, 0.27, 0.35, 0.4];
  var YIL_ILK = 2025, YIL_SON = 2027;
  function r2(x) { return Math.round((x + 2.220446049250313e-16) * 100) / 100; }
  function yil(y) {
    var k = Math.min(YIL_SON, Math.max(YIL_ILK, +y)), Y = YILLAR[k];
    return { yil: +y, veri: k, mw: Y.mw, mwG: r2(Y.mw / (1 - (SGK + ISSIZLIK) / 100)), tav: Y.tav, b: Y.b, tahmini: !!Y.tahmini || k !== +y };
  }
  function vergi(x, b) {
    var t = 0, prev = 0;
    for (var i = 0; i < ORAN.length; i++) {
      var l = i < b.length ? b[i] : Infinity;
      if (x <= prev) break;
      t += (Math.min(x, l) - prev) * ORAN[i]; prev = l;
    }
    return t;
  }
  function matrah(G, p) { var fb = Math.min(G, p.mwG * p.tav); return G - r2(fb * SGK / 100) - r2(fb * ISSIZLIK / 100); }
  /* G: aylık brüt, m: ay (1-12), w: ücretli gün (30 üzerinden), cp: yılbaşından bu aya kadarki matrah, X: aya eklenen brüt */
  function bordro(G, m, w, p, cp, X) {
    var f = w / 30, g = r2(r2(G * f) + (X || 0));
    var sb = Math.min(g, p.mwG * p.tav * f);
    var sgk = r2(sb * SGK / 100), iss = r2(sb * ISSIZLIK / 100);
    var hes = r2(vergi(cp + g - sgk - iss, p.b) - vergi(cp, p.b));
    var mwb = p.mwG - r2(p.mwG * SGK / 100) - r2(p.mwG * ISSIZLIK / 100), mcp = mwb * (m - 1);
    var ist = r2(vergi(mcp + mwb * f, p.b) - vergi(mcp, p.b));      // asgari ücret istisnası
    var gv = Math.max(0, r2(hes - ist));
    var dv = Math.max(0, r2(r2(g * DAMGA / 1000) - r2(p.mwG * f * DAMGA / 1000)));
    return { brut: g, sgk: sgk, issizlik: iss, gelir: gv, damga: dv, net: r2(g - sgk - iss - gv - dv) };
  }
  function nettenBrute(net, m, p, cp) {
    if (!(net > 0)) return 0;
    var lo = 0, hi = Math.max(net * 2, 1000);
    while (bordro(hi, m, 30, p, cp).net < net) hi *= 2;
    for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (bordro(mid, m, 30, p, cp).net < net) lo = mid; else hi = mid; }
    return r2(hi);
  }

  /* ---------- Maaş ---------- */
  function salaryRow(data, iso) {
    var list = data.settings.salaries || [];
    if (!list.length) return null;
    var cur = list[0];
    for (var i = 0; i < list.length; i++) if (list[i].from <= iso) cur = list[i];
    return cur;
  }
  /* Bir yılın 12 ayı: her ay geçerli maaş, brütü, vergi matrahı. Maaş ay ortasında değişirse gün oranında bölünür. */
  var seriCache = { k: '', v: null };
  function maasSerisi(data, y) {
    var S = data.settings, key = y + '|' + S.startDate + '|' + JSON.stringify(S.salaries);
    if (seriCache.k === key) return seriCache.v;
    var p = yil(y), cp = 0, out = [null];
    for (var m = 1; m <= 12; m++) {
      var ym = y + '-' + pad(m), last = monthEnd(ym), dim = +last.slice(8), segs = [];
      for (var d = 1; d <= dim; d++) {
        var row = salaryRow(data, ym + '-' + pad(d)); if (!row) break;
        if (segs.length && segs[segs.length - 1].r === row) segs[segs.length - 1].n++; else segs.push({ r: row, n: 1 });
      }
      if (!segs.length) { out.push(null); continue; }
      var once = !!(S.startDate && last < S.startDate), G = 0, net = 0, cash = 0, brutVar = false;
      segs.forEach(function (s) {
        var pay = s.n / dim, g = s.r.kind === 'brut' ? s.r.bank : nettenBrute(s.r.bank, m, p, cp);
        G += g * pay; cash += s.r.cash * pay;
        net += (s.r.kind === 'brut' ? bordro(g, m, 30, p, cp).net : s.r.bank) * pay;
        if (s.r.kind === 'brut') brutVar = true;
      });
      G = r2(G);
      out.push({ ay: m, p: p, G: G, cp: cp, net: r2(net), cash: r2(cash), brut: brutVar, once: once, degisti: segs.length > 1 });
      if (!once) {
        // işe girilen ayda yalnız çalışılan günlerin matrahı birikir
        var oran = S.startDate && S.startDate.slice(0, 7) === ym ? Math.min(30, dim - +S.startDate.slice(8) + 1) / 30 : 1;
        cp += matrah(G, p) * oran;
      }
    }
    seriCache = { k: key, v: out };
    return out;
  }
  /* Bir gün geçerli maaş (net). otBank: mesai saat ücretinin hesaplandığı aylık tutar;
     brüt maaşta mesaiye düşen vergi ve prim çıkarılmış hâlidir. */
  function salaryOn(data, iso) {
    var row = salaryRow(data, iso);
    if (!row) return null;
    if (row.kind !== 'brut') return row;
    var a = maasSerisi(data, +iso.slice(0, 4))[+iso.slice(5, 7)], X = r2(row.bank / data.settings.hourlyDivisor * data.settings.otMultiplier * 10) || 1;   // 10 saat mesai
    var b0 = bordro(row.bank, a.ay, 30, a.p, a.cp), b1 = bordro(row.bank, a.ay, 30, a.p, a.cp, X);
    return { from: row.from, kind: 'brut', gross: row.bank, bank: b0.net, cash: row.cash, otBank: r2(row.bank * (b1.net - b0.net) / X) };
  }
  function rates(S, monthly) {
    var hourly = monthly / S.hourlyDivisor;
    return { monthly: monthly, hourly: hourly, ot: hourly * S.otMultiplier, daily: monthly / S.dailyDivisor };
  }

  /* ---------- Bir gün ---------- */
  function computeDay(data, iso) {
    var S = data.settings;
    var rec = data.days[iso] || null;
    var at = autoType(data, iso);
    var type = rec && rec.type && rec.type !== 'auto' ? rec.type : at;
    var d = {
      iso: iso, rec: rec, autoType: at, type: type, holiday: holidayOn(data, iso),
      excluded: !!(S.startDate && iso < S.startDate),
      open: false, inMin: null, outMin: null, exitAbs: null, nextDay: false,
      gross: 0, brk: 0, brkAuto: 0, brkManual: false, net: 0,
      netReg: 0, netSpec: 0, specFree: 0, specExcess: 0, over11: 0, bonus: 0,
      late: false, overDaily: false, paid: rec ? num(rec.paid, 0) : 0, worked: false,
      // haftada doldurulur:
      alloc45: 0, otBase: 0, otRaw: 0, otWorked: 0, otIncluded: 0, otPaid: 0,
      full: null, bank: null
    };
    if (d.excluded) { d.paid = 0; return d; }
    if (!rec || type === 'izin' || type === 'rapor') return d;
    var a = parseTime(rec.in), b = parseTime(rec.out);
    if (a == null) return d;
    d.inMin = a;
    if (b == null) { d.open = true; return d; }
    d.outMin = b;
    d.nextDay = b < a;
    d.exitAbs = d.nextDay ? b + 1440 : b;
    d.gross = d.exitAbs - a;
    d.brkAuto = autoBreak(d.gross, S);
    d.brkManual = rec.brk !== null && rec.brk !== undefined && rec.brk !== '';
    d.brk = d.brkManual ? Math.max(0, Math.round(num(rec.brk, 0))) : d.brkAuto;
    d.net = Math.max(0, d.gross - d.brk);
    d.worked = d.net > 0;
    var lateMin = parseTime(S.lateTime);
    if (lateMin != null) {
      var lateAbs = lateMin <= a ? lateMin + 1440 : lateMin;
      d.late = d.exitAbs > lateAbs;
    }
    var free = Math.round(S.specialFree * 60);
    if (type === 'pazar' || type === 'tatil') {
      d.netSpec = d.net; d.netReg = 0; d.specFree = free;
      d.bonus = d.netSpec > 0 ? (type === 'pazar' ? S.sundayBonus : S.holidayBonus) : 0;
    } else if (type === 'yarim') {
      var st = parseTime(S.halfHolidayStart); if (st == null) st = 780;
      var grossSpec = Math.max(0, d.exitAbs - Math.max(a, st));
      d.netSpec = d.gross > 0 ? Math.round(d.net * grossSpec / d.gross) : 0;
      d.netReg = d.net - d.netSpec;
      d.specFree = Math.round(free / 2);
      d.bonus = d.netSpec > 0 ? S.halfHolidayBonus : 0;
    } else {
      d.netReg = d.net;
    }
    d.specExcess = Math.max(0, d.netSpec - d.specFree);
    if (type === 'normal' || type === 'yarim') d.over11 = Math.max(0, d.netReg - Math.round(S.dailyLimit * 60));
    d.overDaily = d.net > Math.round(S.dailyLimit * 60);
    return d;
  }

  /* Haftalık mesai yuvarlaması: 30 dk'ya kadar artık yarım saat, fazlası 1 saat */
  function roundOT(min) {
    if (min <= 0) return 0;
    var r = min % 60;
    if (r === 0) return min;
    return min - r + (r <= 30 ? 30 : 60);
  }

  /* ---------- Bir hafta (Pazartesi–Pazar) ---------- */
  function computeWeek(data, monday) {
    var S = data.settings;
    var L = Math.round(S.weeklyLimit * 60);
    var days = [];
    for (var i = 0; i < 7; i++) days.push(computeDay(data, addDays(monday, i)));
    var cum = 0, B = 0, direct = 0;
    days.forEach(function (d) {
      d.alloc45 = Math.max(0, cum + d.netReg - L) - Math.max(0, cum - L);
      cum += d.netReg;
      B += d.over11;
      direct += d.specExcess;
    });
    var pool = cum;
    var A = Math.max(0, pool - L);
    var method = A === 0 && B === 0 ? '' : (A >= B ? '45' : '11');
    var base = Math.max(A, B);
    var raw = 0;
    days.forEach(function (d) {
      d.otBase = method === '45' ? d.alloc45 : method === '11' ? d.over11 : 0;
      d.otRaw = d.otBase + d.specExcess;
      d.otWorked = d.otRaw;
      raw += d.otRaw;
    });
    var rounded = S.rounding ? roundOT(raw) : raw;
    var roundDelta = rounded - raw;
    if (roundDelta) {
      for (var j = 6; j >= 0; j--) if (days[j].otRaw > 0) { days[j].otWorked += roundDelta; break; }
    }
    var deduction = S.contractIncluded ? Math.min(rounded, Math.round(S.contractHours * 60)) : 0;
    var left = deduction;
    days.forEach(function (d) {
      var take = Math.min(d.otWorked, left);
      d.otIncluded = take; d.otPaid = d.otWorked - take; left -= take;
    });
    var final = rounded - deduction;

    var T = newTotals();
    days.forEach(function (d) {
      var sal = d.excluded ? null : salaryOn(data, d.iso);
      ['full', 'bank'].forEach(function (v) {
        var ob = sal ? (sal.otBank === undefined ? sal.bank : sal.otBank) : 0;
        var monthly = sal ? (v === 'full' ? ob + sal.cash : ob) : 0;
        var R = rates(S, monthly);
        var ot = d.otPaid / 60 * R.ot, prem = d.bonus * R.daily;
        d[v] = { rates: R, ot: ot, prem: prem, legal: ot + prem, diff: ot + prem - d.paid };
      });
      d.noSalary = !sal;
      addDay(T, d);
    });
    return {
      monday: monday, sunday: addDays(monday, 6), days: days,
      L: L, pool: pool, A: A, B: B, method: method, base: base, direct: direct,
      raw: raw, rounded: rounded, roundDelta: roundDelta, deduction: deduction, final: final,
      totals: T
    };
  }

  function newTotals() {
    return {
      gross: 0, brk: 0, net: 0, otWorked: 0, otIncluded: 0, otPaid: 0, paid: 0,
      full: { ot: 0, prem: 0, legal: 0, diff: 0 }, bank: { ot: 0, prem: 0, legal: 0, diff: 0 },
      workedDays: 0, paidDays: 0, overDailyDays: [], openDays: [], noSalary: false
    };
  }
  function addDay(T, d) {
    T.gross += d.gross; T.brk += d.worked ? d.brk : 0; T.net += d.net;
    T.otWorked += d.otWorked; T.otIncluded += d.otIncluded; T.otPaid += d.otPaid; T.paid += d.paid;
    ['full', 'bank'].forEach(function (v) {
      T[v].ot += d[v].ot; T[v].prem += d[v].prem; T[v].legal += d[v].legal; T[v].diff += d[v].diff;
    });
    if (d.worked) T.workedDays++;
    if (d.paid > 0) T.paidDays++;
    if (d.overDaily) T.overDailyDays.push(d.iso);
    if (d.open) T.openDays.push(d.iso);
    if (d.worked && d.noSalary) T.noSalary = true;
  }

  /* ---------- Bir dönem (iki tarih arası, iki uç dahil) ---------- */
  function computePeriod(data, from, to, cache) {
    cache = cache || {};
    var T = newTotals(), weeks = [];
    if (!from || !to || from > to) return { from: from, to: to, totals: T, weeks: weeks };
    var m = mondayOf(from), last = mondayOf(to);
    while (m <= last) {
      var w = cache[m] || (cache[m] = computeWeek(data, m));
      weeks.push(w);
      w.days.forEach(function (d) { if (d.iso >= from && d.iso <= to) addDay(T, d); });
      m = addDays(m, 7);
    }
    return { from: from, to: to, totals: T, weeks: weeks };
  }

  function firstRecordDate(data) {
    var keys = Object.keys(data.days).sort();
    return keys.length ? keys[0] : '';
  }

  /* ---------- Bir ayda eline geçen ----------
     maaş (banka + elden) + mesai parası + ek ödeme − ücretsiz gün − avans/kesinti */
  function monthPay(data, ym, cache) {
    var S = data.settings, M = (data.months || {})[ym] || {}, m = +ym.slice(5);
    var from = monthStart(ym), to = monthEnd(ym), dim = +to.slice(8);
    var T = computePeriod(data, from, to, cache).totals;
    var a = (S.salaries || []).length ? maasSerisi(data, +ym.slice(0, 4))[m] : null;
    var elleGece = M.gece || 0, mesai = r2(T.paid + elleGece * S.lateAmount);
    var R = {
      ym: ym, maasVar: !!a, once: !!(a && a.once), ay: M, totals: T,
      gun: 30, girisGun: 0, ucretsiz: M.ucretsiz || 0,
      maas: 0, banka: 0, elden: 0, brut: 0, sgk: 0, issizlik: 0, gelir: 0, damga: 0,
      kaybBanka: 0, kaybElden: 0, tahmini: !!(a && a.p.tahmini), brutMaas: !!(a && a.brut), degisti: !!(a && a.degisti),
      mesai: mesai, mesaiGun: T.paidDays + elleGece, elleGece: elleGece, ek: M.ek || 0, avans: M.avans || 0,
      asgariNet: a ? a.p.mw : 0, asgariBrut: a ? a.p.mwG : 0, asgariAlti: false
    };
    if (a && !a.once) {
      if (S.startDate && S.startDate.slice(0, 7) === ym && S.startDate > from) R.girisGun = Math.min(30, dim - +S.startDate.slice(8) + 1);
      R.gun = Math.max(0, (R.girisGun || 30) - R.ucretsiz);
      var full = bordro(a.G, m, 30, a.p, a.cp), part = R.gun === 30 ? full : bordro(a.G, m, R.gun, a.p, a.cp);
      var netTam = a.brut ? full.net : a.net;
      R.banka = R.gun === 30 ? netTam : part.net;
      R.elden = r2(a.cash * R.gun / 30);
      R.maas = r2(netTam + a.cash); R.maasBanka = netTam; R.maasElden = a.cash;
      R.kaybBanka = r2(netTam - R.banka); R.kaybElden = r2(a.cash - R.elden);
      R.brut = part.brut; R.sgk = part.sgk; R.issizlik = part.issizlik; R.gelir = part.gelir; R.damga = part.damga;
      R.asgariAlti = a.G > 0 && a.G < a.p.mwG - 0.01;
    }
    R.kayip = r2(R.kaybBanka + R.kaybElden);
    var mB = S.latePay === 'banka' ? mesai : 0;
    R.toplam = r2(R.banka + R.elden + mesai + R.ek - R.avans);
    R.yatacak = r2(R.banka + mB - R.avans);                          // bankaya yatması beklenen
    R.eldenToplam = r2(R.elden + (mesai - mB) + R.ek);
    if (R.yatacak < 0) { R.eldenToplam = r2(R.eldenToplam + R.yatacak); R.yatacak = 0; }
    return R;
  }

  /* Yeni yılda: asgari ücret artışı, aynı oranda artan maaş */
  function yeniYil(data, y) {
    var p0 = yil(y - 1), p1 = yil(y);
    if (p1.veri !== y) return null;
    var row = salaryRow(data, (y - 1) + '-12-31'), oran = p1.mwG / p0.mwG;
    var R = { yil: y, oran: oran, asgariNet: p1.mw, asgariBrut: p1.mwG, tahmini: p1.tahmini, row: row };
    if (row) {
      R.bank = r2(row.bank * oran); R.cash = r2(row.cash * oran); R.kind = row.kind;
      R.enAz = row.kind === 'brut' ? p1.mwG : p1.mw;
      R.girildi = (data.settings.salaries || []).some(function (x) { return x.from >= y + '-01-01'; });
    }
    return R;
  }

  /* Normal bir haftada kanuni sınırı aşan saat */
  function normalHafta(S) {
    var a = parseTime(S.defaultIn), b = parseTime(S.defaultOut);
    if (a == null || b == null) return null;
    var brut = ((b - a) % 1440 + 1440) % 1440, net = Math.max(0, brut - autoBreak(brut, S)), hafta = net * S.workDays;
    return { gun: net, mola: autoBreak(brut, S), hafta: hafta, fazla: Math.max(0, hafta - S.weeklyLimit * 60) };
  }

  /* ---------- Maaş Hesaplama'dan (maas-v2) alma ----------
     Var olan kayıtların üstüne yazmaz; yalnız boş olanı doldurur. */
  function maasAktar(data, eski) {
    var R = { maas: 0, gun: 0, ay: 0 };
    if (!eski || typeof eski !== 'object') return R;
    var S = data.settings, D0 = DEFAULT_SETTINGS;
    function para(v, bin) {
      var s = String(v == null ? '' : v).toLowerCase().replace(/tl|₺|\s/g, ''), k = 1;
      if (/bin$/.test(s)) { k = 1000; s = s.slice(0, -3); }
      var x = num(s, NaN); if (!isFinite(x) || x < 0) return 0;
      if (!(k === 1000 && x >= 1000)) x *= k;
      if (bin && k === 1 && x > 0 && x < 1000) x *= 1000;
      return r2(x);
    }
    var kind = eski.ref === 'gross' ? 'brut' : 'net';
    if (!S.salaries.length && eski.sal) {
      [2026, 2027].forEach(function (y) {
        var v = para(eski.sal[y], true);
        if (v > 0) { S.salaries.push({ from: y + '-01-01', kind: kind, bank: v, cash: 0 }); R.maas++; }
      });
      sortSalaries(S);
    }
    var ws = normTime(eski.ws) || '08:30', we = normTime(eski.we) || '17:30', cut = normTime(eski.cut) || '00:00', flat = para(eski.flat, false);
    if (!S.defaultIn) S.defaultIn = ws;
    if (S.defaultOut === D0.defaultOut) S.defaultOut = we;
    if (S.workDays === D0.workDays && +eski.wd >= 1 && +eski.wd <= 7) S.workDays = Math.round(+eski.wd);
    if (S.lateAmount === D0.lateAmount && flat > 0) S.lateAmount = flat;
    if (S.lateTime === D0.lateTime && cut !== '00:00') S.lateTime = cut;
    if (eski.mp === 'gross') S.latePay = 'banka';
    var mm = eski.mm || {}, log = eski.log || {}, wsM = parseTime(ws);
    function sh(x) { return x <= wsM ? x + 1440 : x; }
    function elle(ym) {      // o ay gece sayısı elle mi yazılmış
      var v = mm[ym] || {};
      if (v.src === 'log' || v.src === 'manual') return v.src === 'manual';
      return +v.n > 0 || +v.u > 0;
    }
    Object.keys(log).sort().forEach(function (iso) {
      var t = normTime(log[iso]); if (!isISO(iso) || !t) return;
      var r = data.days[iso];
      if (r && (r.out || r.type === 'izin' || r.type === 'rapor')) return;
      var gece = sh(parseTime(t)) > sh(parseTime(cut)) && !elle(iso.slice(0, 7));
      if (r) { r.out = t; if (!r.in) r.in = ws; if (!(r.paid > 0) && gece) r.paid = flat; }
      else data.days[iso] = { in: ws, out: t, brk: null, type: 'auto', paid: gece ? flat : 0, note: '' };
      R.gun++;
    });
    Object.keys(mm).forEach(function (ym) {
      if (!/^\d{4}-\d{2}$/.test(ym) || data.months[ym]) return;
      var v = mm[ym] || {}, logVar = Object.keys(log).some(function (k) { return k.slice(0, 7) === ym; });
      var m = cleanMonth({ gece: !logVar || elle(ym) ? v.n : 0, ucretsiz: v.d, ek: para(v.bon), avans: para(v.adv), yatan: para(v.paid, true) });
      if (m) { data.months[ym] = m; R.ay++; }
    });
    return R;
  }
  /* "MAASYEDEK:…" yazısını çözer (eski Maaş Hesaplama yedeği); değilse null */
  function maasYedegi(text) {
    var m = /MAASYEDEK:\s*([A-Za-z0-9+\/=\s]+)/.exec(String(text || ''));
    if (!m) return null;
    try {
      var bin = (typeof atob === 'function' ? atob : function (x) { return Buffer.from(x, 'base64').toString('latin1'); })(m[1].replace(/\s/g, ''));
      var o = JSON.parse(decodeURIComponent(escape(bin)));
      return o && o.sal ? o : null;
    } catch (e) { return null; }
  }

  /* ---------- Ay Sonu ekranı için özet (telefonda kalır) ---------- */
  function ozet(data, today) {
    var y = +today.slice(0, 4), m = +today.slice(5, 7), aylar = {}, cache = {};
    for (var i = -1; i <= 2; i++) {
      var k = m + i, yy = y; if (k < 1) { k += 12; yy--; } if (k > 12) { k -= 12; yy++; }
      var ym = yy + '-' + pad(k), R = monthPay(data, ym, cache);
      aylar[ym] = { toplam: R.toplam, banka: R.yatacak, elden: R.eldenToplam, maas: r2(R.banka + R.elden), mesai: R.mesai, mesaiGun: R.mesaiGun, ek: R.ek, avans: R.avans, alacak: r2(R.totals.full.diff - R.elleGece * data.settings.lateAmount) };
    }
    // çıkışı yazılmamış son gün: bugün ya da dün
    var acik = null;
    [today, addDays(today, -1)].forEach(function (g) { var r = data.days[g]; if (!acik && r && r.in && !r.out) acik = { gun: g, in: r.in }; });
    return { v: 1, gun: today, acik: acik, maasVar: (data.settings.salaries || []).length > 0, bos: !(data.settings.salaries || []).length && !Object.keys(data.days).length, aylar: aylar };
  }

  return {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS, defaultHolidays: defaultHolidays, emptyData: emptyData,
    normalizeData: normalizeData, sortSalaries: sortSalaries, clone: clone, num: num,
    pad: pad, isISO: isISO, addDays: addDays, weekday: weekday, mondayOf: mondayOf,
    monthStart: monthStart, monthEnd: monthEnd, todayISO: todayISO,
    normTime: normTime, parseTime: parseTime, minToTime: minToTime,
    fmtNum: fmtNum, fmtMoney: fmtMoney, fmtHours: fmtHours, fmtHM: fmtHM,
    fmtDate: fmtDate, fmtDateLong: fmtDateLong, fmtMonth: fmtMonth,
    DAY_NAMES: DAY_NAMES, DAY_SHORT: DAY_SHORT, MONTHS: MONTHS, TYPE_LABEL: TYPE_LABEL,
    holidayOn: holidayOn, autoType: autoType, autoBreak: autoBreak, salaryOn: salaryOn, salaryRow: salaryRow, rates: rates,
    yil: yil, vergi: vergi, matrah: matrah, bordro: bordro, nettenBrute: nettenBrute, maasSerisi: maasSerisi, monthPay: monthPay, cleanMonth: cleanMonth,
    yeniYil: yeniYil, normalHafta: normalHafta, maasAktar: maasAktar, maasYedegi: maasYedegi, ozet: ozet, r2: r2,
    computeDay: computeDay, roundOT: roundOT, computeWeek: computeWeek, computePeriod: computePeriod,
    firstRecordDate: firstRecordDate
  };
});
