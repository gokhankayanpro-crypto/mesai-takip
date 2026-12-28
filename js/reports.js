/* Maaş ve Mesai: aylık Excel (CSV) ve PDF raporu. İnternet gerekmez, dış kütüphane yoktur. */
(function (root, factory) {
  var C = (typeof module === 'object' && module.exports) ? require('./calc.js') : root.MesaiCalc;
  var M = factory(C);
  if (typeof module === 'object' && module.exports) module.exports = M;
  else root.MesaiReports = M;
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  var DISCLAIMER = 'Tahmini hesaptır, hukuki danışmanlık değildir.';

  /* ---------- Ortak: ayın verisi ---------- */
  function monthData(data, ym) {
    var from = C.monthStart(ym), to = C.monthEnd(ym);
    var S = data.settings;
    var p = C.computePeriod(data, from, to);
    var weeks = p.weeks.map(function (w) {
      var inMonth = w.days.filter(function (d) { return d.iso >= from && d.iso <= to; });
      return { w: w, days: inMonth, partial: inMonth.length < 7 };
    }).filter(function (x) { return x.days.length; });
    var sal = (S.salaries || []).filter(function (s, i, arr) {
      var next = arr[i + 1];
      return s.from <= to && (!next || next.from > from);
    });
    if (!sal.length && S.salaries.length) sal = [S.salaries[0]];
    // brüt yazılan maaşın o ayki neti hesaplanır
    sal = sal.map(function (s) {
      var g = C.salaryOn(data, s.from > from ? s.from : from);
      return { from: s.from, kind: s.kind, brut: s.kind === 'brut' ? s.bank : 0, bank: g.bank, cash: s.cash, otBank: g.otBank === undefined ? g.bank : g.otBank };
    });
    return { ym: ym, from: from, to: to, totals: p.totals, weeks: weeks, salaries: sal, pay: C.monthPay(data, ym) };
  }

  function dayTimes(d) {
    if (!d.rec) return '';
    if (d.type === 'izin' || d.type === 'rapor') return '';
    var a = C.normTime(d.rec.in) || '', b = C.normTime(d.rec.out) || '';
    if (!a && !b) return '';
    return a + '–' + (b || '?') + (d.nextDay ? ' (+1)' : '');
  }
  function hasContent(d) { return !!(d.rec && (d.worked || d.open || d.paid || d.rec.note || d.type === 'izin' || d.type === 'rapor')); }

  function weekCalcText(w) {
    var S = w.S;
    var parts = [];
    parts.push(C.fmtNum(S.weeklyLimit) + ' hesabına giren ' + C.fmtHours(w.pool) + ' sa');
    parts.push(C.fmtNum(S.weeklyLimit) + ' üstü ' + C.fmtHours(w.A));
    parts.push(C.fmtNum(S.dailyLimit) + ' üstü ' + C.fmtHours(w.B));
    parts.push('büyük olan ' + C.fmtHours(w.base));
    if (w.direct) parts.push('pazar/tatil fazlası +' + C.fmtHours(w.direct));
    if (w.roundDelta) parts.push('yuvarlama +' + C.fmtHours(w.roundDelta));
    if (w.deduction) parts.push('sözleşme düşümü -' + C.fmtHours(w.deduction));
    parts.push('mesai ' + C.fmtHours(w.final) + ' sa');
    return parts.join(' · ');
  }

  /* ---------- CSV (Excel, Türkçe: ; ayraç, virgüllü ondalık) ---------- */
  function csvCell(v) {
    if (v === null || v === undefined) return '';
    var s = String(v);
    if (/[;"\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function n2(x) { return (Math.round(x * 100) / 100).toFixed(2).replace('.', ','); }
  function hrs(min) { return n2(min / 60); }

  function buildCSV(data, ym) {
    var M = monthData(data, ym);
    var rows = [];
    rows.push(['Maaş ve Mesai aylık rapor', C.fmtMonth(ym)]);
    rows.push([DISCLAIMER]);
    M.salaries.forEach(function (s) {
      rows.push(['Maaş (' + C.fmtDate(s.from) + ' tarihinden)', 'Banka (net)', n2(s.bank), 'Elden', n2(s.cash), 'Toplam', n2(s.bank + s.cash)].concat(s.brut ? ['Brüt', n2(s.brut)] : []));
    });
    if (M.pay.maasVar && !M.pay.once) {
      rows.push(['Ay sonunda eline geçen', n2(M.pay.toplam), 'Bankaya yatacak', n2(M.pay.yatacak), 'Elden', n2(M.pay.eldenToplam), 'Mesai parası', n2(M.pay.mesai), 'Ek ödeme', n2(M.pay.ek), 'Avans ve kesinti', n2(M.pay.avans), 'Ücretsiz gün', M.pay.ucretsiz]);
      rows.push(['Bordro', 'Brüt', n2(M.pay.brut), 'SGK', n2(M.pay.sgk), 'İşsizlik', n2(M.pay.issizlik), 'Gelir vergisi', n2(M.pay.gelir), 'Damga vergisi', n2(M.pay.damga), 'Net', n2(M.pay.banka)]);
    }
    rows.push(['Sözleşmede mesai ücrete dahil', data.settings.contractIncluded ? 'Evet' : 'Hayır']);
    rows.push([]);
    rows.push(['Tarih', 'Gün', 'Tür', 'Giriş', 'Çıkış', 'Çıkış ertesi gün', 'İşte kalınan (saat)', 'Mola (dk)', 'Net (saat)',
      'Mesai (saat)', 'Ücrete dahil sayılan mesai (saat)', 'Pazar/tatil eki - elden dahil (TL)', 'Mesai tutarı - elden dahil (TL)',
      'Yasal hak - elden dahil (TL)', 'Yasal hak - sadece banka (TL)', 'Aldığım (TL)', 'Fark - elden dahil (TL)', 'Fark - sadece banka (TL)', 'Not']);
    M.weeks.forEach(function (x) {
      x.days.forEach(function (d) {
        if (!hasContent(d)) return;
        rows.push([C.fmtDate(d.iso), C.DAY_NAMES[C.weekday(d.iso)], C.TYPE_LABEL[d.type] + (d.excluded ? ' (işe girişten önce)' : ''),
          d.rec && d.type !== 'izin' && d.type !== 'rapor' ? (C.normTime(d.rec.in) || '') : '',
          d.rec && d.type !== 'izin' && d.type !== 'rapor' ? (C.normTime(d.rec.out) || '') : '',
          d.nextDay ? 'Evet' : '', hrs(d.gross), d.worked ? d.brk : 0, hrs(d.net), hrs(d.otWorked), hrs(d.otIncluded),
          n2(d.full.prem), n2(d.full.ot), n2(d.full.legal), n2(d.bank.legal), n2(d.paid), n2(d.full.diff), n2(d.bank.diff),
          d.rec ? d.rec.note : '']);
      });
    });
    var T = M.totals;
    rows.push(['AY TOPLAMI', '', '', '', '', '', hrs(T.gross), '', hrs(T.net), hrs(T.otWorked), hrs(T.otIncluded), n2(T.full.prem), n2(T.full.ot),
      n2(T.full.legal), n2(T.bank.legal), n2(T.paid), n2(T.full.diff), n2(T.bank.diff), '']);
    rows.push([]);
    rows.push(['Haftalık hesap (hafta Pazartesi-Pazar; ay dışına taşan haftalarda bu satır haftanın tamamıdır)']);
    var hs = C.fmtNum(data.settings.weeklyLimit), gs = C.fmtNum(data.settings.dailyLimit);
    rows.push(['Hafta', 'Net (saat)', hs + ' hesabına giren (saat)', hs + ' üstü (saat)', gs + ' üstü toplamı (saat)', 'Büyük olan (saat)',
      'Pazar/tatil fazlası (saat)', 'Yuvarlanmış mesai (saat)', 'Sözleşme düşümü (saat)', 'Ödenecek mesai (saat)',
      'Yasal hak - elden dahil (TL)', 'Yasal hak - sadece banka (TL)', 'Aldığım (TL)']);
    M.weeks.forEach(function (x) {
      var w = x.w;
      rows.push([C.fmtDate(w.monday) + ' - ' + C.fmtDate(w.sunday), hrs(w.totals.net), hrs(w.pool), hrs(w.A), hrs(w.B), hrs(w.base),
        hrs(w.direct), hrs(w.rounded), hrs(w.deduction), hrs(w.final), n2(w.totals.full.legal), n2(w.totals.bank.legal), n2(w.totals.paid)]);
    });
    return '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(';'); }).join('\r\n') + '\r\n';
  }

  /* ---------- Küçük PDF yazıcı (Helvetica + Türkçe harfler) ---------- */
  var W_REG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
    278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611,
    722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  var W_BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
    333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611,
    722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
    611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
  // Unicode -> kod (WinAnsi + Türkçe harfler için /Differences, Windows-1254 düzeni)
  var MAP = { 0x011E: 208, 0x0130: 221, 0x015E: 222, 0x011F: 240, 0x0131: 253, 0x015F: 254,
    0x2013: 150, 0x2014: 151, 0x2022: 149, 0x2019: 146, 0x2018: 145, 0x201C: 147, 0x201D: 148, 0x2026: 133, 0x20AC: 128 };
  var BASE = { 199: 'C', 231: 'c', 214: 'O', 246: 'o', 220: 'U', 252: 'u', 208: 'G', 240: 'g', 221: 'I', 222: 'S', 254: 's',
    194: 'A', 226: 'a', 206: 'I', 238: 'i', 219: 'U', 251: 'u', 215: '+', 150: 'n', 151: 'm', 149: '.', 133: 'm', 146: "'", 145: "'", 147: '"', 148: '"' };

  function encodeText(s) {
    var out = '';
    s = String(s).replace(/\u2212/g, '-').replace(/₺/g, 'TL').replace(/[\u00A0\u202F]/g, ' ');
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c === 10 || c === 13 || c === 9) c = 32;
      if (c >= 32 && c <= 126) out += String.fromCharCode(c);
      else if (MAP[c]) out += String.fromCharCode(MAP[c]);
      else if (c >= 160 && c <= 255) out += String.fromCharCode(c);
      else out += '?';
    }
    return out;
  }
  function charW(code, bold) {
    if (code >= 32 && code <= 126) return (bold ? W_BOLD : W_REG)[code - 32];
    if (code === 253) return 278; // ı
    var b = BASE[code];
    if (b) return (bold ? W_BOLD : W_REG)[b.charCodeAt(0) - 32];
    return 556;
  }
  function measure(s, size, bold) {
    var e = encodeText(s), w = 0;
    for (var i = 0; i < e.length; i++) w += charW(e.charCodeAt(i), bold);
    return w * size / 1000;
  }
  function pdfStr(enc) { return '(' + enc.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)') + ')'; }
  function f(n) { return (Math.round(n * 100) / 100).toString(); }
  function col(c) { return f(c[0]) + ' ' + f(c[1]) + ' ' + f(c[2]); }

  function Pdf() {
    this.W = 595.28; this.H = 841.89; this.pages = []; this.cur = null;
  }
  Pdf.prototype.addPage = function () { this.cur = []; this.pages.push(this.cur); };
  Pdf.prototype.text = function (x, y, s, o) {
    o = o || {}; var size = o.size || 9, bold = !!o.bold;
    if (o.maxW) s = this.fit(s, o.maxW, size, bold);
    var w = measure(s, size, bold);
    if (o.align === 'right') x -= w; else if (o.align === 'center') x -= w / 2;
    this.cur.push('BT /' + (bold ? 'F2' : 'F1') + ' ' + f(size) + ' Tf ' + col(o.color || [0.08, 0.12, 0.1]) + ' rg ' +
      f(x) + ' ' + f(this.H - y) + ' Td ' + pdfStr(encodeText(s)) + ' Tj ET');
    return w;
  };
  Pdf.prototype.fit = function (s, maxW, size, bold) {
    if (measure(s, size, bold) <= maxW) return s;
    while (s.length > 1 && measure(s + '…', size, bold) > maxW) s = s.slice(0, -1);
    return s + '…';
  };
  Pdf.prototype.rect = function (x, y, w, h, fill) {
    this.cur.push(col(fill) + ' rg ' + f(x) + ' ' + f(this.H - y - h) + ' ' + f(w) + ' ' + f(h) + ' re f');
  };
  Pdf.prototype.line = function (x1, y1, x2, y2, color, width) {
    this.cur.push(col(color || [0.8, 0.84, 0.81]) + ' RG ' + f(width || 0.5) + ' w ' + f(x1) + ' ' + f(this.H - y1) + ' m ' + f(x2) + ' ' + f(this.H - y2) + ' l S');
  };
  Pdf.prototype.wrap = function (s, maxW, size, bold) {
    var words = String(s).split(/\s+/), lines = [], line = '';
    words.forEach(function (wd) {
      var t = line ? line + ' ' + wd : wd;
      if (measure(t, size, bold) <= maxW || !line) line = t; else { lines.push(line); line = wd; }
    });
    if (line) lines.push(line);
    return lines;
  };
  Pdf.prototype.output = function (title) {
    var objs = [];
    var enc = '<< /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [208 /Gbreve 221 /Idotaccent /Scedilla 240 /gbreve 253 /dotlessi /scedilla] >>';
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[3] = enc;
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding 3 0 R >>';
    objs[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding 3 0 R >>';
    objs[6] = '<< /Title ' + pdfStr(encodeText(title)) + ' /Producer (Maas ve Mesai) >>';
    var kids = [], n = 7, self = this;
    this.pages.forEach(function (ops) {
      var pageId = n++, contId = n++;
      var stream = ops.join('\n');
      objs[contId] = '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream';
      objs[pageId] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + f(self.W) + ' ' + f(self.H) + '] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents ' + contId + ' 0 R >>';
      kids.push(pageId + ' 0 R');
    });
    objs[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>';
    var out = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n', offs = [];
    for (var i = 1; i < n; i++) { offs[i] = out.length; out += i + ' 0 obj\n' + objs[i] + '\nendobj\n'; }
    var xref = out.length;
    out += 'xref\n0 ' + n + '\n0000000000 65535 f \n';
    for (var j = 1; j < n; j++) out += ('0000000000' + offs[j]).slice(-10) + ' 00000 n \n';
    out += 'trailer\n<< /Size ' + n + ' /Root 1 0 R /Info 6 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    var bytes = new Uint8Array(out.length);
    for (var k = 0; k < out.length; k++) bytes[k] = out.charCodeAt(k) & 255;
    return bytes;
  };

  /* ---------- Aylık PDF raporu ---------- */
  var INK = [0.08, 0.12, 0.1], MUTE = [0.38, 0.44, 0.41], GREEN = [0.05, 0.42, 0.31], RED = [0.7, 0.14, 0.09],
    SHADE = [0.93, 0.95, 0.93], SHADE2 = [0.86, 0.92, 0.88], LINE = [0.82, 0.86, 0.83];

  function buildPDF(data, ym, now) {
    var M = monthData(data, ym), S = data.settings, T = M.totals;
    var P = new Pdf(), X0 = 36, X1 = P.W - 36, y = 0, BOTTOM = P.H - 50;
    function newPage() { P.addPage(); y = 40; }
    function need(h) { if (y + h > BOTTOM) { newPage(); return true; } return false; }
    newPage();

    P.text(X0, y + 14, 'Maaş ve Mesai', { size: 18, bold: true, color: GREEN });
    P.text(X1, y + 14, C.fmtMonth(ym), { size: 16, bold: true, align: 'right' });
    y += 26;
    P.text(X0, y + 9, 'Aylık rapor. Oluşturma: ' + C.fmtDate(C.todayISO(now)) + '. ' + DISCLAIMER, { size: 8.5, color: MUTE });
    y += 20;

    // Maaş ve ayarlar
    if (!M.salaries.length) { P.text(X0, y + 9, 'Maaş girilmemiş: tutarlar 0 görünür. Ayarlar, Maaşın bölümünden ekle.', { size: 9, bold: true, color: RED }); y += 16; }
    M.salaries.forEach(function (s) {
      var Rf = C.rates(S, s.otBank + s.cash), Rb = C.rates(S, s.otBank);
      P.text(X0, y + 9, 'Maaş (' + C.fmtDate(s.from) + ' tarihinden): banka ' + C.fmtMoney(s.bank) + ' TL + elden ' + C.fmtMoney(s.cash) +
        ' TL = ' + C.fmtMoney(s.bank + s.cash) + ' TL' + (s.brut ? ' (brüt ' + C.fmtMoney(s.brut) + ' TL)' : ''), { size: 9, bold: true });
      y += 13;
      P.text(X0, y + 9, 'Elden dahil: saat ücreti ' + C.fmtMoney(Rf.hourly) + ' TL, mesai saati ' + C.fmtMoney(Rf.ot) + ' TL, günlük ' + C.fmtMoney(Rf.daily) +
        ' TL   ·   Sadece banka: saat ' + C.fmtMoney(Rb.hourly) + ', mesai ' + C.fmtMoney(Rb.ot) + ', günlük ' + C.fmtMoney(Rb.daily) + ' TL', { size: 8, color: MUTE });
      y += 13;
    });
    P.text(X0, y + 9, 'Sözleşmede mesai ücrete dahil: ' + (S.contractIncluded ? 'Evet (haftalık ' + C.fmtNum(S.contractHours) + ' saat düşülür)' : 'Hayır') +
      '   ·   Hafta: Pazartesi–Pazar   ·   Saat ücreti = maaş / ' + C.fmtNum(S.hourlyDivisor) + ', mesai = x ' + C.fmtNum(S.otMultiplier), { size: 8, color: MUTE });
    y += 18;

    // Ay sonunda eline geçen
    var G = M.pay;
    if (G.maasVar && !G.once) {
      P.rect(X0, y, X1 - X0, 34, SHADE);
      P.text(X0 + 8, y + 14, 'Ay sonunda eline geçen', { size: 9, color: MUTE });
      P.text(X0 + 8, y + 28, C.fmtMoney(G.toplam) + ' TL', { size: 14, bold: true, color: GREEN });
      P.text(X1 - 8, y + 14, 'Bankaya ' + C.fmtMoney(G.yatacak) + ' TL, elden ' + C.fmtMoney(G.eldenToplam) + ' TL', { size: 9, bold: true, align: 'right' });
      P.text(X1 - 8, y + 27, ['Mesai parası ' + C.fmtMoney(G.mesai), G.ek ? 'ek ödeme ' + C.fmtMoney(G.ek) : '', G.avans ? 'avans, kesinti ' + C.fmtMoney(G.avans) : '', G.ucretsiz ? G.ucretsiz + ' ücretsiz gün' : ''].filter(Boolean).join(', '), { size: 8, color: MUTE, align: 'right' });
      y += 40;
      P.text(X0, y + 8, 'Bordro: brüt ' + C.fmtMoney(G.brut) + ', SGK ' + C.fmtMoney(G.sgk) + ', işsizlik ' + C.fmtMoney(G.issizlik) + ', gelir vergisi ' + C.fmtMoney(G.gelir) + ', damga vergisi ' + C.fmtMoney(G.damga) + ', net ' + C.fmtMoney(G.banka) + ' TL', { size: 8, color: MUTE });
      y += 18;
    }

    // Özet tablosu
    var cx = [X0, X0 + 230, X0 + 370, X1];
    P.rect(X0, y, X1 - X0, 18, SHADE2);
    P.text(cx[0] + 6, y + 12.5, 'Ay özeti', { size: 9.5, bold: true });
    P.text(cx[2] - 6, y + 12.5, 'Elden dahil', { size: 9, bold: true, align: 'right' });
    P.text(cx[3] - 6, y + 12.5, 'Sadece banka', { size: 9, bold: true, align: 'right' });
    y += 18;
    var srows = [
      ['Çalışma saati (net)', C.fmtHours(T.net) + ' sa', null],
      ['Mesai saati', C.fmtHours(T.otWorked) + ' sa' + (T.otIncluded ? ' (' + C.fmtHours(T.otIncluded) + ' sa ücrete dahil)' : ''), null],
      ['Yasal hak (mesai + pazar/tatil eki)', C.fmtMoney(T.full.legal) + ' TL', C.fmtMoney(T.bank.legal) + ' TL'],
      ['Aldığım', C.fmtMoney(T.paid) + ' TL', C.fmtMoney(T.paid) + ' TL'],
      ['FARK (yasal hak - aldığım)', C.fmtMoney(T.full.diff) + ' TL', C.fmtMoney(T.bank.diff) + ' TL']
    ];
    srows.forEach(function (r, i) {
      var last = i === srows.length - 1;
      if (last) P.rect(X0, y, X1 - X0, 17, SHADE);
      P.text(cx[0] + 6, y + 12, r[0], { size: 9, bold: last });
      if (r[2] === null) P.text(cx[3] - 6, y + 12, r[1], { size: 9, bold: true, align: 'right' });
      else {
        P.text(cx[2] - 6, y + 12, r[1], { size: 9, bold: true, align: 'right', color: last && T.full.diff > 0.005 ? RED : INK });
        P.text(cx[3] - 6, y + 12, r[2], { size: 9, bold: true, align: 'right', color: last && T.bank.diff > 0.005 ? RED : INK });
      }
      y += 17;
      P.line(X0, y, X1, y, LINE);
    });
    y += 8;
    var warns = [];
    if (T.overDailyDays.length) warns.push('Günde ' + C.fmtNum(S.dailyLimit) + ' saati aşan gün: ' + T.overDailyDays.map(function (d) { return C.fmtDate(d).slice(0, 5); }).join(', '));
    var yr = ym.slice(0, 4), yp = C.computePeriod(data, yr + '-01-01', yr + '-12-31').totals;
    if (yp.otWorked > S.yearlyLimit * 60) warns.push(yr + ' yılında mesai ' + C.fmtHours(yp.otWorked) + ' saat: yıllık ' + C.fmtNum(S.yearlyLimit) + ' saat sınırı aşıldı.');
    if (T.openDays.length) warns.push('Çıkış saati girilmemiş gün: ' + T.openDays.map(function (d) { return C.fmtDate(d).slice(0, 5); }).join(', '));
    warns.forEach(function (t) { P.wrap('Uyarı: ' + t, X1 - X0, 8.5, true).forEach(function (l) { P.text(X0, y + 9, l, { size: 8.5, bold: true, color: RED }); y += 12; }); });
    y += 6;

    // Günlük döküm
    var cols = [
      { t: 'Tarih', w: 50 }, { t: 'Tür', w: 50 }, { t: 'Giriş–Çıkış', w: 68 }, { t: 'Süre', w: 30, r: 1 }, { t: 'Mola', w: 28, r: 1 },
      { t: 'Net', w: 30, r: 1 }, { t: 'Mesai', w: 32, r: 1 }, { t: 'Hak (elden dahil)', w: 74, r: 1 }, { t: 'Hak (sadece banka)', w: 74, r: 1 }, { t: 'Aldığım', w: 60, r: 1 }
    ];
    var tw = cols.reduce(function (s, c) { return s + c.w; }, 0), scale = (X1 - X0) / tw, xs = [], xx = X0;
    cols.forEach(function (c) { c.w *= scale; xs.push(xx); xx += c.w; });
    function cell(i, txt, yy, o) {
      o = o || {}; var c = cols[i];
      if (c.r) P.text(xs[i] + c.w - 3, yy, txt, { size: o.size || 7.8, bold: o.bold, color: o.color, align: 'right' });
      else P.text(xs[i] + 3, yy, txt, { size: o.size || 7.8, bold: o.bold, color: o.color, maxW: c.w - 5 });
    }
    function header() {
      P.rect(X0, y, X1 - X0, 15, SHADE2);
      cols.forEach(function (c, i) { cell(i, c.t, y + 10.5, { bold: true, size: 7.5 }); });
      y += 15;
    }
    need(60);
    P.text(X0, y + 11, 'Günlük ve haftalık döküm', { size: 12, bold: true, color: GREEN });
    y += 18;
    P.wrap('Net = süre - mola (saat). Kırmızı "!" net: günde ' + C.fmtNum(S.dailyLimit) + ' saati aştı. Hak = o güne düşen mesai tutarı + pazar/tatil eki. Haftalık mesai, ' + C.fmtNum(S.weeklyLimit) + ' saatin dolduğu günlere (ya da ' + C.fmtNum(S.dailyLimit) + ' saati aşan günlere) dağıtılır; fark hafta satırındadır.', X1 - X0, 7.5).forEach(function (l) { P.text(X0, y + 8, l, { size: 7.5, color: MUTE }); y += 10; });
    y += 4;
    header();
    var notes = [];
    M.weeks.forEach(function (x) {
      var w = x.w;
      if (need(48)) header();
      P.rect(X0, y, X1 - X0, 14, SHADE);
      P.text(X0 + 3, y + 10, 'Hafta ' + C.fmtDate(w.monday).slice(0, 5) + ' – ' + C.fmtDate(w.sunday), { size: 8, bold: true });
      P.text(X1 - 3, y + 10, 'Hafta: net ' + C.fmtHours(w.totals.net) + ' sa · mesai ' + C.fmtHours(w.final) + ' sa · hak ' +
        C.fmtMoney(w.totals.full.legal) + ' / ' + C.fmtMoney(w.totals.bank.legal) + ' · aldığım ' + C.fmtMoney(w.totals.paid) +
        ' · fark ' + C.fmtMoney(w.totals.full.diff) + ' / ' + C.fmtMoney(w.totals.bank.diff) + ' TL', { size: 7.6, bold: true, align: 'right' });
      y += 14;
      var any = false;
      x.days.forEach(function (d) {
        if (!hasContent(d)) return;
        any = true;
        if (need(14)) header();
        var tip = C.TYPE_LABEL[d.type] + (d.excluded ? ' (önce)' : '');
        cell(0, C.fmtDate(d.iso).slice(0, 5) + ' ' + C.DAY_SHORT[C.weekday(d.iso)], y + 9.5, { bold: true });
        cell(1, tip, y + 9.5, { color: d.type === 'normal' ? MUTE : GREEN });
        cell(2, d.open ? (C.normTime(d.rec.in) + '–çıkış yok') : dayTimes(d), y + 9.5);
        if (d.worked) {
          cell(3, C.fmtHours(d.gross), y + 9.5); cell(4, d.brk + ' dk', y + 9.5);
          cell(5, C.fmtHours(d.net) + (d.overDaily ? ' !' : ''), y + 9.5, { bold: true, color: d.overDaily ? RED : INK });
          cell(6, d.otWorked ? C.fmtHours(d.otWorked) : '0', y + 9.5, { color: d.otWorked ? INK : MUTE });
        }
        cell(7, C.fmtMoney(d.full.legal), y + 9.5); cell(8, C.fmtMoney(d.bank.legal), y + 9.5);
        cell(9, C.fmtMoney(d.paid), y + 9.5);
        y += 13;
        P.line(X0, y, X1, y, LINE, 0.3);
        if (d.rec && d.rec.note) notes.push([d.iso, d.rec.note]);
      });
      if (!any) { P.text(X0 + 3, y + 9.5, 'Bu haftada bu aya ait kayıt yok.', { size: 7.8, color: MUTE }); y += 13; }
      if (need(24)) header();
      var lines = P.wrap('Hafta hesabı: ' + weekCalcText(Object.assign({ S: S }, w)) + (x.partial ? '. Haftanın bir kısmı başka ayda; o günlerin tutarı o ayın raporunda.' : '.'), X1 - X0 - 6, 7.3);
      lines.forEach(function (l) { P.text(X0 + 3, y + 8.5, l, { size: 7.3, color: MUTE }); y += 10; });
      y += 6;
    });

    // Notlar
    if (notes.length) {
      need(40);
      y += 6;
      P.text(X0, y + 11, 'Notlar', { size: 12, bold: true, color: GREEN });
      y += 18;
      notes.forEach(function (n) {
        var head = C.fmtDate(n[0]) + ' ' + C.DAY_NAMES[C.weekday(n[0])] + ': ';
        var lines = P.wrap(head + n[1], X1 - X0, 8.5);
        need(lines.length * 11 + 4);
        lines.forEach(function (l, i) { P.text(X0, y + 9, l, { size: 8.5, bold: i === 0 && false }); y += 11; });
        y += 3;
      });
    }

    // Altlık
    var total = P.pages.length;
    P.pages.forEach(function (ops, i) {
      P.cur = ops;
      P.line(X0, P.H - 34, X1, P.H - 34, LINE);
      P.text(X0, P.H - 22, 'Maaş ve Mesai, ' + C.fmtMonth(ym) + '. ' + DISCLAIMER, { size: 7.5, color: MUTE });
      P.text(X1, P.H - 22, 'Sayfa ' + (i + 1) + ' / ' + total, { size: 7.5, color: MUTE, align: 'right' });
    });
    return P.output('Maaş ve Mesai ' + C.fmtMonth(ym));
  }

  return { DISCLAIMER: DISCLAIMER, monthData: monthData, buildCSV: buildCSV, buildPDF: buildPDF, weekCalcText: weekCalcText, encodeText: encodeText };
});
