/* Mesai Takip — hesap motoru.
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
    salaries: [],           // [{from:'YYYY-AA-GG', bank: sayı, cash: sayı}]
    contractIncluded: false,// sözleşmede mesai ücrete dahil
    lateTime: '01:00',      // bu saatten sonra çıkışta "aldığım para" kendiliğinden dolar
    lateAmount: 3000,       // kendiliğinden yazılacak tutar
    defaultIn: '',          // yeni kayıtta giriş saati
    theme: 'auto',          // görünüm: auto | light | dark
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
    if (raw.app && raw.app !== 'mesai-takip') throw new Error('Bu dosya Mesai Takip yedeği değil.');
    if (!raw.settings || !raw.days) throw new Error('Bu dosya Mesai Takip yedeği değil.');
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
      .map(function (x) { return { from: x.from, bank: num(x.bank, 0), cash: num(x.cash, 0) }; });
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
    d.lastBackup = typeof raw.lastBackup === 'string' ? raw.lastBackup : '';
    d.onboarded = !!raw.onboarded;
    if (['auto', 'light', 'dark'].indexOf(d.settings.theme) < 0) d.settings.theme = 'auto';
    return d;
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

  /* ---------- Maaş ---------- */
  function salaryOn(data, iso) {
    var list = data.settings.salaries || [];
    if (!list.length) return null;
    var cur = list[0];
    for (var i = 0; i < list.length; i++) if (list[i].from <= iso) cur = list[i];
    return cur;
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
        var monthly = sal ? (v === 'full' ? sal.bank + sal.cash : sal.bank) : 0;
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
      workedDays: 0, overDailyDays: [], openDays: [], noSalary: false
    };
  }
  function addDay(T, d) {
    T.gross += d.gross; T.brk += d.worked ? d.brk : 0; T.net += d.net;
    T.otWorked += d.otWorked; T.otIncluded += d.otIncluded; T.otPaid += d.otPaid; T.paid += d.paid;
    ['full', 'bank'].forEach(function (v) {
      T[v].ot += d[v].ot; T[v].prem += d[v].prem; T[v].legal += d[v].legal; T[v].diff += d[v].diff;
    });
    if (d.worked) T.workedDays++;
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

  return {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS, defaultHolidays: defaultHolidays, emptyData: emptyData,
    normalizeData: normalizeData, sortSalaries: sortSalaries, clone: clone, num: num,
    pad: pad, isISO: isISO, addDays: addDays, weekday: weekday, mondayOf: mondayOf,
    monthStart: monthStart, monthEnd: monthEnd, todayISO: todayISO,
    normTime: normTime, parseTime: parseTime, minToTime: minToTime,
    fmtNum: fmtNum, fmtMoney: fmtMoney, fmtHours: fmtHours, fmtHM: fmtHM,
    fmtDate: fmtDate, fmtDateLong: fmtDateLong, fmtMonth: fmtMonth,
    DAY_NAMES: DAY_NAMES, DAY_SHORT: DAY_SHORT, MONTHS: MONTHS, TYPE_LABEL: TYPE_LABEL,
    holidayOn: holidayOn, autoType: autoType, autoBreak: autoBreak, salaryOn: salaryOn, rates: rates,
    computeDay: computeDay, roundOT: roundOT, computeWeek: computeWeek, computePeriod: computePeriod,
    firstRecordDate: firstRecordDate
  };
});
