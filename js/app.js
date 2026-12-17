/* Mesai Takip — arayüz. Veriler yalnızca bu telefonda (localStorage) saklanır. */
(function () {
  'use strict';
  var C = window.MesaiCalc, R = window.MesaiReports;
  var KEY = 'mesai-takip/v1';
  var app = document.getElementById('app');
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ================= Simgeler ================= */
  var IC = {
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    bolt: '<path d="M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12z"/>',
    alert: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.3v.1"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.7v.1"/>',
    shield: '<path d="M12 3 5 6v5.5c0 4.2 3 7.8 7 9.5 4-1.7 7-5.3 7-9.5V6z"/>',
    left: '<path d="m14.5 6-6 6 6 6"/>', right: '<path d="m9.5 6 6 6-6 6"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8.5 3v4M15.5 3v4"/>',
    trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
    edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>',
    share: '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1"/>',
    file: '<path d="M6.5 3h7.5l4.5 4.5V20a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M13.5 3v5h5M9 13h6M9 17h4"/>',
    table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/>',
    phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    brief: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2M3 12.5h18"/>',
    money: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v.01M18 14.5v.01"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.3"/><circle cx="9" cy="17" r="2.3"/>',
    theme: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    login: '<path d="M10 17l5-5-5-5M15 12H3M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5"/>',
    logout: '<path d="M15 17l5-5-5-5M20 12H9M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>'
  };
  function ic(name, size) { return '<svg viewBox="0 0 24 24"' + (size ? ' width="' + size + '" height="' + size + '"' : '') + ' fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[name] + '</svg>'; }

  /* ================= Veri ================= */
  var D = load();
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { /* gizli sekme vb. */ }
    if (raw) {
      try { return C.normalizeData(JSON.parse(raw)); }
      catch (e) {
        try { localStorage.setItem(KEY + '/bozuk-' + Date.now(), raw); } catch (e2) { /* yer yok */ }
        setTimeout(function () { alert('Kayıtlı veriler okunamadı. Bozuk kopya saklandı; yedeğin varsa Rapor > Yedek yükle ile geri yükle.'); }, 300);
      }
    }
    return C.emptyData();
  }
  var persistAsked = false;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(D)); }
    catch (e) { alert('Kaydedilemedi. Telefonda yer kalmamış olabilir.\n' + e.message); return false; }
    if (!persistAsked && navigator.storage && navigator.storage.persist) { persistAsked = true; navigator.storage.persist().catch(function () {}); }
    return true;
  }
  function S() { return D.settings; }
  function applyTheme() {
    var t = S().theme || 'auto';
    document.documentElement.setAttribute('data-theme', t);
    $$('meta[name="theme-color"]').forEach(function (m) {
      var dark = (m.getAttribute('media') || '').indexOf('dark') >= 0;
      m.setAttribute('content', t === 'dark' ? '#0c1210' : t === 'light' ? '#f3f2ec' : (dark ? '#0c1210' : '#f3f2ec'));
    });
  }
  function buzz() { try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) { /* yok */ } }

  /* ================= Yardımcılar ================= */
  function today() { return C.todayISO(); }
  function nowHM() { var d = new Date(); return C.pad(d.getHours()) + ':' + C.pad(d.getMinutes()); }
  function nowMin() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function ymOf(iso) { return iso.slice(0, 7); }
  function addMonths(ym, k) {
    var y = +ym.slice(0, 4), m = +ym.slice(5) + k;
    while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; }
    return y + '-' + C.pad(m);
  }
  var MSHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  function hrs(min) { return C.fmtHours(min) + ' sa'; }
  function hrsX(min) { return C.fmtHours(min) + ' sa' + (min % 30 ? ' (' + C.fmtHM(min) + ')' : ''); }
  function tl(x) { return C.fmtMoney(x) + ' TL'; }
  function n(x) { return C.fmtNum(x); }
  function shortDate(iso) { return C.DAY_SHORT[C.weekday(iso)] + ' ' + iso.slice(8) + '.' + iso.slice(5, 7); }
  function dayMonth(iso) { return +iso.slice(8) + ' ' + C.MONTHS[+iso.slice(5, 7) - 1]; }
  function rangeText(a, b) {
    var ma = +a.slice(5, 7), mb = +b.slice(5, 7);
    if (a.slice(0, 7) === b.slice(0, 7)) return +a.slice(8) + '–' + +b.slice(8) + ' ' + C.MONTHS[mb - 1];
    return +a.slice(8) + ' ' + C.MONTHS[ma - 1] + ' – ' + +b.slice(8) + ' ' + C.MONTHS[mb - 1];
  }
  function minToHM(min) { return Math.floor(min / 60) + ':' + C.pad(min % 60); }
  function parseHM(str) {
    var s = String(str || '').trim(); if (!s) return null;
    var m = s.match(/^(\d{1,2})[:.](\d{2})$/);
    if (m) return +m[1] * 60 + +m[2];
    var v = C.num(s, NaN); return isFinite(v) ? Math.round(v * 60) : null;
  }
  function typeLabel(t) { return C.TYPE_LABEL[t] || t; }
  function cls(x) { return x > 0.005 ? 'pos' : x < -0.005 ? 'neg' : ''; }
  function isOff(t) { return t === 'izin' || t === 'rapor'; }
  function isSpecial(t) { return t === 'pazar' || t === 'tatil' || t === 'yarim'; }

  /* ================= "?" açıklamaları: alttan açılan pencere ================= */
  var HELPS = {}, seq = 0, sheetOpen = false;
  function helpBtn(title, html) {
    var id = 'h' + (++seq); HELPS[id] = { t: title, h: html };
    return '<button type="button" class="q" data-help="' + id + '" aria-label="' + esc(title) + ': örnekli açıklama">?</button>';
  }
  function fld(o) {
    var plain = o.label.replace(/<[^>]+>[^<]*<\/[^>]+>/g, '').replace(/<[^>]+>/g, '').trim();
    return '<div class="fld' + (o.cls ? ' ' + o.cls : '') + '">' +
      '<div class="fld-head">' + (o.id ? '<label for="' + o.id + '">' + o.label + '</label>' : '<span class="lab">' + o.label + '</span>') +
      (o.help ? helpBtn(o.title || plain, o.help) : '') + '</div>' + (o.input || '') +
      (o.hint ? '<p class="hint"' + (o.hintId ? ' id="' + o.hintId + '"' : '') + '>' + o.hint + '</p>' : '') + '</div>';
  }
  function openSheet(title, html) {
    $('#sheetT').innerHTML = '<span class="q" aria-hidden="true">?</span>' + esc(title);
    $('#sheetB').innerHTML = html;
    $('#sheet').hidden = false;
    $('.sheet-card').scrollTop = 0;
    if (!sheetOpen) { sheetOpen = true; history.pushState({ sheet: 1 }, ''); }
    setTimeout(function () { var b = $('#sheet .btn[data-close]'); if (b) b.focus({ preventScroll: true }); }, 50);
  }
  function closeSheet(fromPop) {
    if (!sheetOpen) return;
    sheetOpen = false; $('#sheet').hidden = true;
    if (!fromPop) history.back();
  }
  window.addEventListener('popstate', function () { if (sheetOpen) closeSheet(true); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheetOpen) closeSheet(); });
  document.addEventListener('click', function (e) {
    var q = e.target.closest('[data-help]');
    if (q) { var hp = HELPS[q.getAttribute('data-help')]; if (hp) openSheet(hp.t, hp.h); return; }
    if (e.target.closest('[data-close]')) { closeSheet(); return; }
    var g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); go(g.getAttribute('data-go')); }
  });

  /* Bildirim */
  var toastTimer = null;
  function toast(msg, actLabel, act) {
    var t = $('#toast'), b = $('button', t);
    $('span', t).textContent = msg;
    if (actLabel) { b.hidden = false; b.textContent = actLabel; b.onclick = function () { t.hidden = true; act(); }; }
    else b.hidden = true;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, actLabel ? 7000 : 3500);
  }

  /* Dosya indir / paylaş */
  function download(name, mime, data) {
    var blob = new Blob([data], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 20000);
  }
  function canShareFile(name, mime) {
    try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], name, { type: mime })] })); } catch (e) { return false; }
  }
  function shareFile(name, mime, data) {
    var file = new File([data], name, { type: mime });
    return navigator.share({ files: [file], title: name }).catch(function (e) {
      if (e && e.name === 'AbortError') return;
      download(name, mime, data);
    });
  }

  /* ================= Yönlendirme ================= */
  function route() {
    var p = (location.hash || '#/ozet').replace(/^#\/?/, '').split('/');
    return { name: p[0] || 'ozet', a: p[1] || '', b: p[2] || '' };
  }
  function go(h) { if (location.hash === h) render(); else location.hash = h; }
  function setHash(h) { history.replaceState(history.state, '', h); }
  var VIEWS = {};
  function hasData() { return S().salaries.length > 0 || Object.keys(D.days).length > 0; }
  function render() {
    var r = route();
    if (!D.onboarded && hasData()) { D.onboarded = true; save(); }
    if (!D.onboarded && r.name === 'ozet') r = { name: 'hosgeldin', a: '', b: '' };
    HELPS = {};
    $$('.nav a').forEach(function (a) { a.setAttribute('aria-current', a.getAttribute('data-tab') === r.name ? 'page' : 'false'); });
    (VIEWS[r.name] || VIEWS.ozet)(r);
  }
  window.addEventListener('hashchange', function () { if (sheetOpen) { sheetOpen = false; $('#sheet').hidden = true; } render(); window.scrollTo(0, 0); });

  /* ================= Ortak parçalar ================= */
  function disclaimer() { return '<p class="disc">' + ic('shield') + '<span>' + R.DISCLAIMER + ' Bilgi için ALO 170.</span></p>'; }
  function sumHelp() {
    return '<p><b>Çalışma saati:</b> molalar düşülmüş net çalışma.</p>' +
      '<p><b>Mesai saati:</b> haftalık kurala göre fazla çalışma (yarım saate yuvarlanmış).</p>' +
      '<p><b>Yasal hak:</b> mesai saati × mesai saat ücreti + pazar/tatil ekleri.</p>' +
      '<p><b>Elden dahil</b> banka + elden maaşla, <b>sadece banka</b> yalnız bankaya yatan maaşla hesaplanır.</p>' +
      '<p><b>Aldığım:</b> günlük kayıtlara yazdığın mesai paraları.</p>' +
      '<p><b>FARK</b> = yasal hak − aldığım. <span class="pos">Kırmızı</span> ise eksik ödenmiş görünüyor; <span class="neg">yeşil eksi</span> ise hakkından fazla almışsın.</p>' +
      '<div class="ex"><b>Örnek:</b> Yasal hak 4.050 TL, aldığın 3.000 TL ise FARK 1.050 TL (eksik ödeme).</div>';
  }
  function farkTiles(T) {
    function tile(v, title, main) {
      var x = T[v];
      return '<div class="ftile' + (main ? ' main' : '') + '"><div class="eyebrow">' + title + '</div>' +
        '<div class="fk ' + cls(x.diff) + '">' + C.fmtMoney(x.diff) + ' <small>TL</small></div>' +
        '<div class="fl"><span>Yasal hak</span><b>' + tl(x.legal) + '</b></div>' +
        '<div class="fl"><span>Aldığım</span><b>' + tl(T.paid) + '</b></div></div>';
    }
    return '<div class="fark2">' + tile('full', 'Elden dahil', true) + tile('bank', 'Sadece banka', false) + '</div>';
  }
  function statTiles(T) {
    return '<div class="stats"><div class="stat"><i>' + ic('clock') + '</i><div><small>Çalışma saati</small><b>' + hrs(T.net) + '</b></div></div>' +
      '<div class="stat ot"><i>' + ic('bolt') + '</i><div><small>Mesai saati</small><b>' + hrs(T.otWorked) + '</b>' +
      (T.otIncluded ? '<small>' + hrs(T.otIncluded) + ' ücrete dahil</small>' : '') + '</div></div></div>';
  }
  function legend(lineLab) {
    return '<div class="legend"><span><i></i>Normal</span><span><i class="o"></i>Mesai</span>' + (lineLab ? '<span><i class="l"></i>' + lineLab + '</span>' : '') + '</div>';
  }
  function barChart(items, o) {
    var W = 340, H = o.h || 170, top = 22, bot = 34, cnt = Math.max(items.length, 1);
    var maxV = o.minMax || 60;
    items.forEach(function (it) { maxV = Math.max(maxV, it.reg + it.ot); });
    if (o.line) maxV = Math.max(maxV, o.line * 1.12);
    var sc = (H - top - bot) / maxV, colW = W / cnt, bw = Math.min(o.bw || 28, colW * 0.58), yb = H - bot;
    var g = '<line class="base" x1="0" x2="' + W + '" y1="' + yb + '" y2="' + yb + '"/>';
    items.forEach(function (it, i) {
      var cx = i * colW + colW / 2, x = cx - bw / 2, tot = it.reg + it.ot, hT = tot * sc, hO = Math.min(it.ot, tot) * sc, rx = Math.min(7, hT / 2);
      var s = '<rect class="hit" x="' + (i * colW).toFixed(1) + '" y="0" width="' + colW.toFixed(1) + '" height="' + H + '"/>';
      if (tot > 0) {
        s += '<rect class="b-reg" x="' + x.toFixed(1) + '" y="' + (yb - hT).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hT.toFixed(1) + '" rx="' + rx.toFixed(1) + '"/>';
        if (hO > 0.5) {
          s += '<rect class="b-ot" x="' + x.toFixed(1) + '" y="' + (yb - hT).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hO.toFixed(1) + '" rx="' + Math.min(rx, hO / 2).toFixed(1) + '"/>';
          if (hO > 7 && hT - hO > 1) s += '<rect class="b-ot" x="' + x.toFixed(1) + '" y="' + (yb - hT + 7).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + (hO - 7).toFixed(1) + '"/>';
        }
        s += '<text class="v' + (it.red ? ' red' : '') + '" x="' + cx.toFixed(1) + '" y="' + (yb - hT - 6).toFixed(1) + '" text-anchor="middle">' + esc(it.val) + '</text>';
      } else if (it.off) {
        s += '<rect class="b-off" x="' + x.toFixed(1) + '" y="' + (yb - 16) + '" width="' + bw.toFixed(1) + '" height="16" rx="5"/>';
        s += '<text x="' + cx.toFixed(1) + '" y="' + (yb - 22) + '" text-anchor="middle">' + esc(it.off) + '</text>';
      }
      s += '<text class="lb' + (it.today ? ' today' : '') + (it.sp ? ' sp' : '') + '" x="' + cx.toFixed(1) + '" y="' + (yb + 15) + '" text-anchor="middle">' + esc(it.lab) + '</text>';
      if (it.sub) s += '<text x="' + cx.toFixed(1) + '" y="' + (yb + 28) + '" text-anchor="middle">' + esc(it.sub) + '</text>';
      g += it.href ? '<a href="' + it.href + '" aria-label="' + esc(it.aria || it.lab) + '">' + s + '</a>' : '<g>' + s + '</g>';
    });
    if (o.line) {
      var yl = yb - o.line * sc;
      g += '<line class="lim" x1="0" x2="' + W + '" y1="' + yl.toFixed(1) + '" y2="' + yl.toFixed(1) + '"/><text class="limt" x="2" y="' + (yl - 4).toFixed(1) + '" text-anchor="start">' + esc(o.lineLab) + '</text>';
    }
    return '<div class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.aria || 'Grafik') + '">' + g + '</svg></div>';
  }
  function dayItems(w) {
    var t = today();
    return w.days.map(function (d) {
      var ot = Math.min(d.net, d.otWorked);
      return {
        reg: d.net - ot, ot: ot, val: d.net ? C.fmtHours(d.net) : '', lab: C.DAY_SHORT[C.weekday(d.iso)], sub: String(+d.iso.slice(8)),
        off: d.rec && isOff(d.type) ? typeLabel(d.type) : d.open ? 'açık' : '', today: d.iso === t, sp: isSpecial(d.type), red: d.overDaily,
        href: '#/kayit/' + d.iso, aria: C.fmtDateLong(d.iso) + (d.net ? ', net ' + hrs(d.net) : '')
      };
    });
  }
  function weekChart(w) { return barChart(dayItems(w), { line: S().dailyLimit * 60, lineLab: n(S().dailyLimit) + ' sa sınırı', minMax: 12 * 60, aria: 'Günlük net çalışma' }) + legend(n(S().dailyLimit) + ' saat'); }
  function monthChart(P, from, to) {
    var items = P.weeks.map(function (w) {
      var reg = 0, ot = 0, a = null, b = null;
      w.days.forEach(function (d) { if (d.iso < from || d.iso > to) return; var o = Math.min(d.net, d.otWorked); ot += o; reg += d.net - o; a = a || d.iso; b = d.iso; });
      return { reg: reg, ot: ot, val: reg + ot ? C.fmtHours(reg + ot) : '', lab: +a.slice(8) + '–' + +b.slice(8), sub: '', href: '#/dokum/' + ymOf(from) + '/' + w.monday, aria: rangeText(a, b) };
    });
    return barChart(items, { line: S().weeklyLimit * 60, lineLab: n(S().weeklyLimit) + ' sa', minMax: 50 * 60, bw: 34, aria: 'Haftalık net çalışma' }) + legend(n(S().weeklyLimit) + ' saat/hafta');
  }
  function totalChart(from, to, cache) {
    var ym = ymOf(from), last = ymOf(to), list = [];
    while (ym <= last) { list.push(ym); ym = addMonths(ym, 1); }
    list = list.slice(-12);
    var items = list.map(function (m, i) {
      var a = C.monthStart(m) < from ? from : C.monthStart(m), b = C.monthEnd(m) > to ? to : C.monthEnd(m);
      var T = C.computePeriod(D, a, b, cache).totals, ot = Math.min(T.net, T.otWorked);
      return { reg: T.net - ot, ot: ot, val: T.net ? String(Math.round(T.net / 60)) : '', lab: MSHORT[+m.slice(5) - 1], sub: (i === 0 || m.slice(5) === '01') ? "'" + m.slice(2, 4) : '', href: '#/dokum/' + m, aria: C.fmtMonth(m) };
    });
    return barChart(items, { minMax: 60 * 60, bw: 26, aria: 'Aylık net çalışma' }) + legend('');
  }
  function timeline(d, mini) {
    var A = 1800, s = d.inMin, e = Math.min(d.exitAbs, A);
    var h = '<div class="tline' + (mini ? ' mini' : '') + '" aria-hidden="true"><div class="ax"></div><div class="wk" style="left:' + (s / A * 100).toFixed(2) + '%;width:' + Math.max(0.8, (e - s) / A * 100).toFixed(2) + '%"></div>';
    if (d.overDaily) {
      var os = s + d.brk + S().dailyLimit * 60;
      if (os < e) h += '<div class="ov" style="left:' + (os / A * 100).toFixed(2) + '%;width:' + ((e - os) / A * 100).toFixed(2) + '%"></div>';
    }
    if (!mini) [[360, '06'], [720, '12'], [1080, '18'], [1440, '00']].forEach(function (t) { h += '<span class="tk" style="left:' + (t[0] / A * 100).toFixed(2) + '%">' + t[1] + '</span>'; });
    return h + '</div>';
  }

  /* ================= KARŞILAMA ================= */
  var ob = null;
  VIEWS.hosgeldin = function () {
    var s = S();
    ob = ob || { step: 0, start: s.startDate || '', bank: '', cash: '', defIn: s.defaultIn || '' };
    var st = ob.step, h = '';
    var dots = '<div class="dots">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (i === st ? 'on' : '') + '"></i>'; }).join('') + '</div>';
    if (st === 0) {
      h += '<section class="card welcome"><img src="icons/icon-192.png" alt=""><h1>Mesai Takip</h1><p class="mute">Çalıştığın her saat kayıtlı, hakkın hesaplı.</p>' +
        '<div class="feat"><div><i>' + ic('login') + '</i><span>Giriş ve çıkışını <b>tek dokunuşla</b> kaydet.</span></div>' +
        '<div><i>' + ic('bolt') + '</i><span>Mesai, pazar ve tatil hakkın <b>kendiliğinden</b> hesaplanır.</span></div>' +
        '<div><i>' + ic('lock') + '</i><span>Hesap yok, internet gerekmez. Veriler <b>sadece bu telefonda</b>.</span></div></div>' +
        dots + '<div class="btns"><button type="button" class="btn big wide" id="obNext">Başlayalım</button><button type="button" class="btn ghost wide" id="obSkip">Şimdilik atla</button></div></section>';
    } else {
      var body = '';
      if (st === 1) body = '<h2>İşe ne zaman başladın?</h2><p class="sub">Toplamlar bu tarihten başlar. Bilmiyorsan boş bırak, sonra eklersin.</p>' +
        fld({ id: 'obStart', label: 'İşe giriş tarihi', input: '<input type="date" id="obStart" value="' + esc(ob.start) + '">', hint: 'İşe başladığın gün.', help: '<p>"İşe girişten beri" toplamı bu tarihten başlar; daha önceki kayıtlar hesaba katılmaz.</p><div class="ex"><b>Örnek:</b> 3 Şubat 2025\'te başladıysan 03.02.2025 seç.</div>' });
      if (st === 2) body = '<h2>Maaşın ne kadar?</h2><p class="sub">Mesai ücreti maaştan hesaplanır. Sadece bu telefonda saklanır.</p>' +
        fld({ id: 'obBank', label: 'Bankaya yatan net maaş (TL)', input: '<input type="text" id="obBank" inputmode="decimal" placeholder="Örn. 30000" value="' + esc(ob.bank) + '">', hint: 'Her ay hesabına yatan net tutar.', help: '<p>Bordroda yazan "net ödenen" ya da hesabına giren tutar.</p><div class="ex"><b>Örnek:</b> 30.000 TL yatıyorsa 30000 yaz.</div>' }) +
        fld({ id: 'obCash', label: 'Elden verilen net maaş (TL)', input: '<input type="text" id="obCash" inputmode="decimal" placeholder="Yoksa boş bırak" value="' + esc(ob.cash) + '">', hint: 'Maaşın elden verilen kısmı. Yoksa boş bırak.', help: '<p>Bankaya yatmayan, her ay elden verilen düzenli kısım. Sonuçlar hem "elden dahil" hem "sadece banka" diye gösterilir.</p><div class="ex"><b>Örnek:</b> Her ay elden 10.000 TL veriliyorsa 10000.</div>' });
      if (st === 3) body = '<h2>Genelde kaçta giriyorsun?</h2><p class="sub">Geçmiş günleri girerken sadece çıkışı yazman yeter.</p>' +
        fld({ id: 'obIn', label: 'Her zamanki giriş saati', input: '<input type="text" class="time" id="obIn" inputmode="numeric" placeholder="08:30" value="' + esc(ob.defIn) + '">', hint: 'Boş bırakabilirsin. 830 yazarsan 08:30 olur.', help: '<p>Yeni kayıtta giriş saati bununla dolar. Giriş yapmadan "Çıkıyorum"a basarsan da bu saat giriş sayılır.</p><div class="ex"><b>Örnek:</b> 08:30.</div>' });
      h += '<section class="card">' + dots + body + '<div class="sp"></div><div class="btns two"><button type="button" class="btn line" id="obBack">Geri</button><button type="button" class="btn" id="obNext">' + (st === 3 ? 'Bitir' : 'Devam') + '</button></div></section>';
      h += '<button type="button" class="btn ghost wide" id="obSkip">Atla, sonra Ayarlar\'dan girerim</button>';
    }
    app.innerHTML = h;
    function grab() {
      if ($('#obStart')) ob.start = $('#obStart').value;
      if ($('#obBank')) { ob.bank = $('#obBank').value; ob.cash = $('#obCash').value; }
      if ($('#obIn')) ob.defIn = $('#obIn').value;
    }
    $('#obSkip').onclick = function () { D.onboarded = true; save(); ob = null; go('#/ozet'); };
    var back = $('#obBack'); if (back) back.onclick = function () { grab(); ob.step--; render(); };
    $('#obNext').onclick = function () {
      grab();
      if (ob.step === 2) {
        var b = ob.bank.trim() ? C.num(ob.bank, NaN) : 0, c = ob.cash.trim() ? C.num(ob.cash, NaN) : 0;
        if (!isFinite(b) || !isFinite(c) || b < 0 || c < 0) { alert('Tutarı sayı olarak yaz. Örnek: 30000'); return; }
      }
      if (ob.step === 3 && ob.defIn.trim() && !C.normTime(ob.defIn)) { alert('Saat anlaşılmadı. Örnek: 08:30'); return; }
      if (ob.step < 3) { ob.step++; render(); return; }
      var s2 = S(), bk = C.num(ob.bank, 0), cs = C.num(ob.cash, 0), from = C.isISO(ob.start) ? ob.start : today();
      if (C.isISO(ob.start)) s2.startDate = ob.start;
      if (bk + cs > 0) { s2.salaries = s2.salaries.filter(function (x) { return x.from !== from; }); s2.salaries.push({ from: from, bank: bk, cash: cs }); C.sortSalaries(s2); }
      s2.defaultIn = C.normTime(ob.defIn) || '';
      D.onboarded = true; save(); ob = null; buzz();
      go('#/ozet'); toast('Hazırsın! İşe gelince "İşe geldim"e bas.');
    };
  };

  /* ================= ÖZET ================= */
  var deferredInstall = null, per = 'w';
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  function heroState() {
    var t = today(), rec = D.days[t], y = C.addDays(t, -1), ry = D.days[y];
    if (rec && isOff(rec.type)) return { k: 'off', iso: t, rec: rec };
    if (rec && rec.in && !rec.out) return { k: 'in', iso: t, rec: rec };
    if (ry && ry.in && !ry.out && !isOff(ry.type) && !(rec && rec.in)) return { k: 'in', iso: y, rec: ry, prev: true };
    if (rec && rec.in && rec.out) return { k: 'done', iso: t, rec: rec };
    return { k: 'none', iso: t, rec: rec };
  }
  function liveData(st) {
    var a = C.parseTime(st.rec.in), now = nowMin() + (st.prev ? 1440 : 0), el = Math.max(0, now - a);
    var brk = C.autoBreak(el, S());
    return { el: el, brk: brk, net: Math.max(0, el - brk) };
  }
  function ringSvg(val, limit) {
    var r = 58, c = 2 * Math.PI * r, f = Math.min(val / limit, 1);
    return '<svg viewBox="0 0 136 136" aria-hidden="true"><circle class="tr" cx="68" cy="68" r="' + r + '" fill="none" stroke-width="12"/>' +
      (f > 0 ? '<circle class="ar' + (val > limit ? ' over' : '') + '" cx="68" cy="68" r="' + r + '" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + (f * c).toFixed(1) + ' ' + c.toFixed(1) + '"/>' : '') + '</svg>';
  }
  function heroHtml() {
    var st = heroState(), s = S(), t = today(), dy = C.computeDay(D, st.iso);
    var lim = s.dailyLimit * 60, pill, val, center, rows, btn, links = [];
    if (st.k === 'in') {
      var L = liveData(st);
      pill = '<span class="pill" id="livePill"><i class="dot"></i>İşte · ' + C.fmtHM(L.el) + '</span>';
      val = L.net; center = '<b id="liveVal">' + minToHM(L.net) + '</b><small>tahmini net</small>';
      rows = [['Giriş', esc(st.rec.in) + (st.prev ? ' <small>(dün)</small>' : '')], ['Çıkış', '—'], ['Mola', '<span id="liveBrk">~' + L.brk + ' dk</span>'], [n(s.dailyLimit) + ' saate kalan', '<span id="liveLeft">' + (L.net < lim ? C.fmtHM(lim - L.net) : 'aşıldı') + '</span>']];
      btn = '<button type="button" class="btn big wide out" id="qOut">' + ic('logout') + 'Çıkıyorum</button>';
      links.push('<a href="#/kayit/' + st.iso + '">Girişi düzelt</a>');
    } else if (st.k === 'done') {
      pill = '<span class="pill done"><i class="dot"></i>Bugün bitti</span>';
      val = dy.net; center = '<b>' + C.fmtHours(dy.net) + '</b><small>sa net</small>';
      rows = [['Giriş', esc(st.rec.in)], ['Çıkış', esc(st.rec.out) + (dy.nextDay ? ' <small>(+1)</small>' : '')], ['Mola', dy.brk + ' dk'], ['Aldığım', tl(dy.paid)]];
      btn = '<button type="button" class="btn big wide sec" data-go="#/kayit/' + t + '">' + ic('edit') + 'Kaydı aç / düzelt</button>';
      links.push('<button type="button" id="qOut">Çıkışı şimdi yap</button>');
    } else if (st.k === 'off') {
      pill = '<span class="pill idle"><i class="dot"></i>' + typeLabel(st.rec.type) + ' günü</span>';
      val = 0; center = '<b>—</b><small>' + typeLabel(st.rec.type).toLocaleLowerCase('tr') + '</small>';
      rows = [['Gün türü', typeLabel(st.rec.type)], ['Saat', 'sayılmaz']];
      btn = '<button type="button" class="btn big wide sec" data-go="#/kayit/' + t + '">' + ic('edit') + 'Kaydı aç</button>';
    } else {
      pill = '<span class="pill idle"><i class="dot"></i>Kayıt yok</span>';
      val = 0; center = '<b>0</b><small>sa net</small>';
      rows = [['Giriş', '—'], ['Çıkış', '—'], ['Gün', typeLabel(dy.type)]];
      btn = '<button type="button" class="btn big wide" id="qIn">' + ic('login') + 'İşe geldim</button>';
      links.push('<button type="button" id="qOut">Girişi unuttum, çıkıyorum</button>');
    }
    links.unshift('<a href="#/kayit/' + t + '">Saatleri elle yaz</a>');
    return '<section class="hero"><div class="hero-top"><div><div class="eyebrow">' + C.DAY_NAMES[C.weekday(t)] + (dy.holiday ? ' · ' + esc(dy.holiday.name) : '') + '</div><div class="hero-date">' + dayMonth(t) + '</div></div>' + pill + '</div>' +
      '<div class="hero-mid"><div class="ring"><span id="liveRing">' + ringSvg(val, lim) + '</span><div class="ring-c">' + center + '</div></div>' +
      '<div class="tlist">' + rows.map(function (r) { return '<div class="tl"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('') + '</div></div>' +
      btn + '<div class="hero-links">' + links.join('') + '</div></section>';
  }
  function updateLive() {
    if (!$('#liveVal')) return;
    var st = heroState(); if (st.k !== 'in') return;
    var L = liveData(st), lim = S().dailyLimit * 60;
    $('#liveVal').textContent = minToHM(L.net);
    $('#livePill').innerHTML = '<i class="dot"></i>İşte · ' + C.fmtHM(L.el);
    $('#liveBrk').textContent = '~' + L.brk + ' dk';
    $('#liveLeft').textContent = L.net < lim ? C.fmtHM(lim - L.net) : 'aşıldı';
    $('#liveRing').innerHTML = ringSvg(L.net, lim);
  }
  setInterval(updateLive, 30000);

  VIEWS.ozet = function () {
    var t = today(), st = S(), cache = {};
    var mon = C.mondayOf(t), sun = C.addDays(mon, 6), ym = ymOf(t);
    var Pw = C.computePeriod(D, mon, sun, cache), Pm = C.computePeriod(D, C.monthStart(ym), C.monthEnd(ym), cache);
    var keys = Object.keys(D.days).sort();
    var from = st.startDate || keys[0] || '';
    var to = keys.length && keys[keys.length - 1] > t ? keys[keys.length - 1] : t;
    var Pa = from && from <= to ? C.computePeriod(D, from, to, cache) : null;
    var yr = t.slice(0, 4), yt = C.computePeriod(D, yr + '-01-01', yr + '-12-31', cache).totals;
    if (per === 'a' && !Pa) per = 'w';

    var h = heroHtml();
    if (!st.salaries.length) h += '<div class="alert">' + ic('money') + '<div><b>Maaş girilmedi.</b> Saatler hesaplanır ama tutarlar 0 görünür.<button class="btn small wide" data-go="#/ayarlar">Maaşı gir</button></div></div>';
    if (yt.otWorked > st.yearlyLimit * 60) h += '<div class="alert red">' + ic('alert') + '<div><b>' + yr + ' yılında mesai ' + hrs(yt.otWorked) + '.</b> Yıllık ' + n(st.yearlyLimit) + ' saat sınırı aşıldı.</div></div>';
    if (Pw.totals.overDailyDays.length) h += '<div class="alert red">' + ic('alert') + '<div><b>Bu hafta ' + Pw.totals.overDailyDays.length + ' gün ' + n(st.dailyLimit) + ' saati aştın</b> (' + Pw.totals.overDailyDays.map(shortDate).join(', ') + '). Günlük çalışma ' + n(st.dailyLimit) + ' saati geçemez.</div></div>';
    var hs = heroState();
    var open = keys.filter(function (k) { var r = D.days[k]; return r.in && !r.out && !isOff(r.type) && !(hs.k === 'in' && hs.iso === k); });
    if (open.length) h += '<div class="alert">' + ic('clock') + '<div><b>Çıkışı yazılmamış gün:</b> ' + open.slice(-5).map(function (k) { return '<a href="#/kayit/' + k + '">' + shortDate(k) + '</a>'; }).join(', ') + '</div></div>';
    if (keys.length >= 3) {
      var lb = D.lastBackup, age = lb ? Math.round((Date.parse(t) - Date.parse(lb)) / 86400000) : null;
      if (age === null || age >= 14) h += '<div class="alert info">' + ic('shield') + '<div><b>' + (age === null ? 'Hiç yedek almadın.' : 'Son yedek ' + age + ' gün önce.') + '</b> Telefon değişirse kayıtlar kaybolmasın.<button class="btn small wide sec" data-go="#/rapor">Yedek al</button></div></div>';
    }
    if (!standalone && deferredInstall) h += '<div class="alert info">' + ic('phone') + '<div><b>Ana ekrana ekle:</b> uygulama gibi açılır, internetsiz çalışır.<button class="btn small wide" id="instBtn">Ana ekrana ekle</button></div></div>';

    var pers = [['w', 'Bu hafta', Pw], ['m', 'Bu ay', Pm]];
    if (Pa) pers.push(['a', 'Toplam', Pa]);
    h += '<div class="ptabs" role="tablist" aria-label="Dönem">' + pers.map(function (p) {
      var T = p[2].totals;
      return '<button type="button" class="ptab" role="tab" aria-selected="' + (per === p[0]) + '" data-per="' + p[0] + '"><span>' + p[1] + '</span><b class="' + cls(T.full.diff) + '">' + C.fmtMoney(T.full.diff) + ' TL</b><small>fark · ' + hrs(T.otWorked) + '</small></button>';
    }).join('') + '</div>';

    var cur = per === 'm' ? Pm : per === 'a' ? Pa : Pw, T = cur.totals;
    var title = per === 'm' ? 'Bu ay' : per === 'a' ? 'İşe girişten beri' : 'Bu hafta';
    var dates = per === 'm' ? C.fmtMonth(ym) : per === 'a' ? C.fmtDate(from) + ' – ' + C.fmtDate(to) + (st.startDate ? '' : ' (ilk kayıttan)') : rangeText(mon, sun) + ' · Pzt–Paz';
    h += '<section class="card"><div class="card-h"><h2>' + title + '</h2>' + helpBtn('Bu rakamlar ne demek?', sumHelp()) + '</div><p class="sub">' + dates + '</p>' +
      '<div class="flabel">FARK = <b>yasal hak</b> − <b>aldığım</b></div>' + farkTiles(T) + statTiles(T);
    if (per === 'w') {
      var w = Pw.weeks[0], L = w.L, pool = w.pool, scale = Math.max(pool, L) || 1;
      h += weekChart(w);
      h += '<div class="meter"><div class="mh"><span>' + n(st.weeklyLimit) + ' saat hesabına giren</span><b>' + hrs(pool) + ' / ' + n(st.weeklyLimit) + '</b></div><div class="bar"><i style="width:' + (Math.min(pool, L) / scale * 100).toFixed(1) + '%"></i>' +
        (pool > L ? '<i class="o" style="left:' + (L / scale * 100).toFixed(1) + '%;width:' + ((pool - L) / scale * 100).toFixed(1) + '%;border-radius:0 99px 99px 0"></i>' : '') + '</div>' +
        '<p class="hint" style="margin-top:6px">' + (pool >= L ? n(st.weeklyLimit) + ' saati <b>' + hrs(pool - L) + '</b> aştın.' : n(st.weeklyLimit) + ' saate <b>' + hrs(L - pool) + '</b> kaldı.') + ' Pazar ve tatillerin ilk ' + n(st.specialFree) + ' saati buraya girmez.</p></div>';
    } else if (per === 'm') h += monthChart(Pm, C.monthStart(ym), C.monthEnd(ym));
    else h += totalChart(from, to, cache);
    h += '<div class="sp"></div><a class="btn sec wide" href="#/dokum/' + (per === 'w' ? ymOf(mon) + '/' + mon : per === 'm' ? ym : ymOf(to)) + '">' + ic('cal') + 'Gün gün döküm</a></section>';

    var pct = Math.min(100, yt.otWorked / (st.yearlyLimit * 60) * 100);
    h += '<section class="card"><div class="card-h"><h2>' + yr + ' yılı mesai</h2><span class="badge' + (pct >= 100 ? ' red' : pct >= 80 ? ' ot' : '') + '">%' + Math.round(pct) + '</span></div>' +
      '<div class="meter" style="margin-top:6px"><div class="mh"><span>Yıllık sınır ' + n(st.yearlyLimit) + ' saat</span><b>' + hrs(yt.otWorked) + '</b></div><div class="bar"><i class="' + (pct >= 100 ? 'r' : 'o') + '" style="width:' + pct.toFixed(1) + '%"></i></div></div></section>';
    h += disclaimer();
    app.innerHTML = h;
    $$('[data-per]').forEach(function (b) { b.onclick = function () { per = b.getAttribute('data-per'); render(); }; });
    var qi = $('#qIn'); if (qi) qi.onclick = quickIn;
    var qo = $('#qOut'); if (qo) qo.onclick = quickOut;
    var ib = $('#instBtn'); if (ib) ib.onclick = doInstall;
  };

  function blankRec() { return { in: '', out: '', brk: null, type: 'auto', paid: 0, note: '' }; }
  function quickIn() {
    var t = today(), now = nowHM(), r = D.days[t];
    if (r && r.in && !confirm('Bugün için giriş zaten ' + r.in + '. ' + now + ' ile değiştirilsin mi?')) return;
    D.days[t] = Object.assign(blankRec(), r || {}, { in: now });
    if (isOff(D.days[t].type)) D.days[t].type = 'auto';
    save(); buzz(); render();
    toast('Giriş ' + now + ' kaydedildi. İyi çalışmalar!', 'Düzelt', function () { go('#/kayit/' + t); });
  }
  function quickOut() {
    var t = today(), y = C.addDays(t, -1), now = nowHM();
    var rt = D.days[t], ry = D.days[y], target = null;
    if (rt && rt.in && !rt.out) target = t;
    else if (ry && ry.in && !ry.out && !(rt && rt.in)) target = y;
    else if (rt && rt.in && rt.out) {
      if (!confirm('Bugün için çıkış zaten ' + rt.out + '. ' + now + ' ile değiştirilsin mi?')) return;
      target = t;
    } else {
      if (S().defaultIn) { D.days[t] = Object.assign(blankRec(), rt || {}, { in: S().defaultIn }); target = t; }
      else {
        form = null; loadForm(t); form.out = now; form.dirty = true;
        go('#/kayit/' + t);
        toast('Giriş saatini de yaz, sonra Kaydet\'e bas.');
        return;
      }
    }
    var rec = D.days[target];
    rec.out = now;
    var d = C.computeDay(D, target), filled = false;
    if (d.late && !(+rec.paid > 0) && S().lateAmount) { rec.paid = S().lateAmount; filled = true; }
    save(); buzz(); render();
    d = C.computeDay(D, target);
    toast('Çıkış ' + now + '. Net ' + hrsX(d.net) + (filled ? ', aldığım para ' + C.fmtMoney(rec.paid) + ' TL yazıldı' : '') + '.', 'Düzelt', function () { go('#/kayit/' + target); });
  }
  function doInstall() {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    deferredInstall.userChoice.finally(function () { deferredInstall = null; render(); });
  }

  /* ================= KAYIT (tek gün) ================= */
  var form = null;
  function loadForm(iso) {
    var r = D.days[iso];
    form = {
      date: iso, exists: !!r,
      in: r ? r.in : (S().defaultIn || ''), out: r ? r.out : '',
      brk: r && r.brk != null ? String(r.brk) : '', brkManual: !!(r && r.brk != null),
      type: r ? r.type : 'auto',
      paid: r && +r.paid ? String(r.paid) : '', paidManual: !!(r && +r.paid), paidAuto: false,
      note: r ? r.note : '', dirty: false
    };
  }
  function formRec() {
    return {
      in: C.normTime(form.in) || '', out: C.normTime(form.out) || '',
      brk: form.brkManual && String(form.brk).trim() !== '' ? Math.max(0, Math.round(C.num(form.brk, 0))) : null,
      type: form.type, paid: Math.max(0, C.num(form.paid, 0)), note: String(form.note || '').trim()
    };
  }
  function tempData() {
    var d = Object.assign({}, D, { days: Object.assign({}, D.days) });
    d.days[form.date] = formRec();
    return d;
  }
  function freqTimes(key, defs) {
    var cnt = {};
    Object.keys(D.days).sort().slice(-90).forEach(function (k) { var v = D.days[k][key]; if (v) cnt[v] = (cnt[v] || 0) + 1; });
    var top = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, 4);
    defs.forEach(function (d) { if (top.length < 4 && top.indexOf(d) < 0) top.push(d); });
    function sk(t) { var m = C.parseTime(t); return key === 'out' && m < 360 ? m + 1440 : m; }
    return top.sort(function (a, b) { return sk(a) - sk(b); });
  }
  function typeHelp() {
    var s = S();
    return '<p><b>Otomatik:</b> tarihten bulunur (pazar, resmi tatil ya da normal).</p>' +
      '<p><b>Normal:</b> Pazartesi–Cumartesi iş günü.</p>' +
      '<p><b>Pazar:</b> +' + n(s.sundayBonus) + ' günlük ücret. İlk ' + n(s.specialFree) + ' saat 45 saate katılmaz, fazlası mesaidir.</p>' +
      '<p><b>Resmi tatil:</b> +' + n(s.holidayBonus) + ' günlük ücret. Saatler pazardaki gibi.</p>' +
      '<p><b>Yarım gün:</b> arife gibi; ' + esc(s.halfHolidayStart) + '\'ten sonrası tatil sayılır, +' + n(s.halfHolidayBonus) + ' günlük ücret.</p>' +
      '<p><b>İzin / Rapor:</b> çalışılmayan gün; saat hesaba girmez.</p>' +
      '<div class="ex"><b>Örnek:</b> 29 Ekim\'de çalıştıysan "Otomatik" bırak; kendisi "Resmi tatil" sayar. Yıllık izindeysen "İzin" seç.</div>';
  }
  function breakHelp(noEx) {
    var s = S(), rows = s.breaks.map(function (b, i) {
      var lo = i ? s.breaks[i - 1].upTo + 1 : 0;
      return '<tr><td>' + (i ? minToHM(lo) + ' – ' + minToHM(b.upTo) : minToHM(b.upTo) + ' ve altı') + '</td><td>' + b.min + ' dk</td></tr>';
    }).join('');
    var last = s.breaks.length ? s.breaks[s.breaks.length - 1].upTo : 0;
    rows += '<tr><td>' + minToHM(last + 1) + ' ve üstü</td><td>' + s.breakAbove + ' dk</td></tr>';
    return '<p>İşte kalınan süreye (giriş–çıkış arası, saat:dakika) göre mola:</p><table class="tbl"><tr><th>İşte kalınan</th><th>Mola</th></tr>' + rows + '</table>' +
      (noEx ? '' : '<div class="ex"><b>Örnek:</b> 08:30–22:00 = 13,5 saat işte kalınmış → 120 dk mola düşülür → net 11,5 saat.</div><p>Gerçekte daha az ya da çok mola verdiysen kendi dakikanı yaz ya da −15 / +15 düğmelerini kullan. "Otomatiğe dön" ile geri alırsın.</p>');
  }
  function stripHtml(iso) {
    var mon = C.mondayOf(iso), t = today(), cells = '';
    for (var i = 0; i < 7; i++) {
      var di = C.addDays(mon, i), dd = C.computeDay(D, di), rr = D.days[di];
      var dot = !rr ? '' : isOff(dd.type) ? 'g' : dd.open ? 'a' : dd.overDaily ? 'r' : dd.otWorked ? 'o' : dd.worked ? 'w' : '';
      cells += '<button type="button" class="sd' + (di === iso ? ' sel' : '') + (di === t ? ' today' : '') + (isSpecial(dd.type) ? ' sun' : '') + '" data-day="' + di + '" aria-label="' + C.fmtDateLong(di) + '"><small>' + C.DAY_SHORT[C.weekday(di)] + '</small><b>' + +di.slice(8) + '</b><i class="' + dot + '"></i></button>';
    }
    return '<div class="strip-h"><button type="button" class="arrow" id="wPrev" aria-label="Önceki hafta">' + ic('left') + '</button><span class="t center">' + rangeText(mon, C.addDays(mon, 6)) + '</span>' +
      '<button type="button" class="arrow" id="wNext" aria-label="Sonraki hafta">' + ic('right') + '</button></div><div class="strip">' + cells + '</div>';
  }

  VIEWS.kayit = function (r) {
    if (r.a === 'hafta') return viewBulk(r.b);
    var iso = C.isISO(r.a) ? r.a : (form ? form.date : today());
    if (!form || form.date !== iso) {
      if (form && form.dirty && !confirm(C.fmtDateLong(form.date) + ' için kaydedilmemiş değişiklik var. Kaydetmeden geçilsin mi?')) {
        setHash('#/kayit/' + form.date); iso = form.date;
      } else loadForm(iso);
    }
    if (r.a !== iso) setHash('#/kayit/' + iso);
    var s = S(), f = form, at = C.autoType(D, iso), hol = C.holidayOn(D, iso);
    var h = '<div class="seg"><button type="button" aria-pressed="true">Tek gün</button><button type="button" aria-pressed="false" data-go="#/kayit/hafta/' + C.mondayOf(iso) + '">Haftayı toplu gir</button></div>';
    h += '<section class="card">' + stripHtml(iso) +
      fld({ id: 'fDate', label: 'Tarih', input: '<div class="inp"><input type="date" id="fDate" value="' + iso + '" required><button type="button" class="btn sec now" id="fToday">Bugün</button></div>',
        hint: 'Çalıştığın gün. Gece yarısını geçsen de işe girdiğin günü seç.',
        help: '<p>Yukarıdaki günlere dokunarak da geçebilirsin. Noktalar: <b style="color:var(--pri)">yeşil</b> kayıt var, <b style="color:var(--ot)">turuncu</b> mesai var, <b style="color:var(--red)">kırmızı</b> 11 saati aştı, gri izin/rapor, halka çıkışı yazılmamış.</p><p>Pazar ve resmi tatiller tarihten kendiliğinden anlaşılır.</p><div class="ex"><b>Örnek:</b> 14 Aralık Pazartesi 08:30\'da girip 15 Aralık gecesi 01:30\'da çıktıysan tarih <b>14 Aralık</b> olur; çıkışa 01:30 yazarsın.</div>' }) +
      '</section>';

    var types = [['auto', 'Otomatik · ' + typeLabel(at)], ['normal', 'Normal'], ['pazar', 'Pazar'], ['tatil', 'Resmi tatil'], ['yarim', 'Yarım gün'], ['izin', 'İzin'], ['rapor', 'Rapor']];
    h += '<section class="card"><div class="card-h"><h2>' + C.DAY_NAMES[C.weekday(iso)] + ', ' + dayMonth(iso) + '</h2></div>' +
      '<p class="sub">' + (hol ? esc(hol.name) + ' · ' : '') + (f.exists ? 'Kayıt var, düzeltebilirsin.' : 'Bu gün için yeni kayıt.') + '</p>';
    h += fld({ label: 'Gün türü', input: '<div class="chips scroll" role="radiogroup" aria-label="Gün türü">' + types.map(function (o) {
      return '<label class="chip"><input type="radio" name="ftype" value="' + o[0] + '"' + (f.type === o[0] ? ' checked' : '') + '>' + o[1] + '</label>';
    }).join('') + '</div>', hint: '"Otomatik" tarihten bulur. İzin ve rapor günlerini sen seç.', help: typeHelp() });
    var qin = freqTimes('in', ['08:00', '08:30', '09:00']), qout = freqTimes('out', ['17:30', '18:00', '20:00', '22:00', '00:00']);
    function quick(id, list) { return '<div class="quick">' + list.map(function (v) { return '<button type="button" class="chip" data-qt="' + id + '" data-v="' + v + '">' + v + '</button>'; }).join('') + '</div>'; }
    h += '<div id="timeBox">';
    h += fld({ id: 'fIn', label: 'Giriş saati', input: '<div class="inp"><input type="text" class="time" id="fIn" inputmode="numeric" autocomplete="off" placeholder="08:30" value="' + esc(f.in) + '"><button type="button" class="btn sec now" data-now="fIn">' + ic('clock') + 'Şimdi</button></div>' + quick('fIn', qin),
      hint: 'İşe girdiğin saat. "Şimdi" şu anki saati yazar.', hintId: 'fInHint',
      help: '<p>İki nokta yazmana gerek yok: <b>830</b> → 08:30, <b>1745</b> → 17:45, <b>8</b> → 08:00. 8.30 ya da 8,30 da olur.</p><p>Altındaki hazır saatler en sık kullandıklarındır; dokununca yazılır.</p><div class="ex"><b>Örnek:</b> Sabah 08:30\'da girdiysen 830 yaz.</div>' });
    h += fld({ id: 'fOut', label: 'Çıkış saati <span class="badge ot" id="nextBadge" hidden>ertesi gün</span>', title: 'Çıkış saati', input: '<div class="inp"><input type="text" class="time" id="fOut" inputmode="numeric" autocomplete="off" placeholder="17:30" value="' + esc(f.out) + '"><button type="button" class="btn sec now" data-now="fOut">' + ic('clock') + 'Şimdi</button></div>' + quick('fOut', qout),
      hint: 'İşten çıktığın saat. Girişten küçükse ertesi gün sayılır.', hintId: 'fOutHint',
      help: '<div class="ex"><b>Örnek:</b> Giriş 08:30, çıkış 01:30 → çıkış ertesi gece 01:30 sayılır; işte 17 saat kalmışsın.</div><p>Çıkış ' + esc(s.lateTime) + '\'i geçerse "Aldığım mesai parası" kendiliğinden ' + C.fmtMoney(s.lateAmount) + ' TL olur; istersen değiştirirsin.</p><p>Çıkışı henüz bilmiyorsan boş bırakıp kaydedebilirsin.</p>' });
    h += '<div class="eqbox" id="preview" aria-live="polite"></div>';
    h += fld({ id: 'fBrk', label: 'Mola (dk) <span class="badge" id="brkBadge">otomatik</span>', title: 'Mola',
      input: '<div class="stepper"><button type="button" id="brkMinus" aria-label="15 dakika azalt">−15</button><input type="text" id="fBrk" inputmode="numeric" autocomplete="off" value="' + esc(f.brk) + '"><button type="button" id="brkPlus" aria-label="15 dakika artır">+15</button></div><div class="quick"><button type="button" class="chip" id="brkAuto">Otomatiğe dön</button></div>',
      hint: 'Düşülecek mola. İşte kalınan süreye göre kendiliğinden gelir; değiştirebilirsin.', help: breakHelp() });
    h += '</div>';
    var paidChips = '<div class="quick"><button type="button" class="chip" data-paid="">Almadım</button>' + (s.lateAmount ? '<button type="button" class="chip" data-paid="' + s.lateAmount + '">' + C.fmtMoney(s.lateAmount) + ' TL</button>' : '') + '</div>';
    h += fld({ id: 'fPaid', label: 'Aldığım mesai parası (TL)', input: '<input type="text" id="fPaid" inputmode="decimal" autocomplete="off" placeholder="0" value="' + esc(f.paid) + '">' + paidChips,
      hint: 'O gün mesai için eline geçen para (elden ya da bordroda).', hintId: 'fPaidHint',
      help: '<p>"Aldığım" ve "FARK" bundan hesaplanır.</p><div class="ex"><b>Örnek:</b> Gece kaldığın için ' + C.fmtMoney(s.lateAmount || 3000) + ' TL verdilerse ' + (s.lateAmount || 3000) + ' yaz. Hiç almadıysan "Almadım"a bas.</div><p>Ay sonunda toplu bir mesai parası aldıysan tamamını tek bir günün kaydına yazabilirsin.</p>' });
    h += fld({ id: 'fNote', label: 'Not', input: '<textarea id="fNote" maxlength="2000" placeholder="Neden kaldınız, kimler vardı…">' + esc(f.note) + '</textarea>',
      hint: 'İstediğin açıklama: neden kaldınız, kimler vardı.',
      help: '<p>Notlar PDF ve Excel raporunda da çıkar; ileride hatırlamana yardım eder.</p><div class="ex"><b>Örnek:</b> "Yıl sonu sayımı. Depo ekibi de kaldı. Servis yoktu, taksiyle döndüm."</div>' });
    h += '</section>';
    h += '<div class="savebar">' + (f.exists ? '<button type="button" class="del" id="fDel" aria-label="Bu günün kaydını sil">' + ic('trash') + '</button>' : '') +
      '<span class="st' + (f.dirty ? ' warn' : '') + '" id="fState">' + (f.dirty ? 'Kaydedilmedi' : f.exists ? 'Kayıtlı' : 'Yeni') + '</span>' +
      '<button type="button" class="btn big" id="fSave">' + ic('check') + 'Kaydet</button></div>';
    h += disclaimer();
    app.innerHTML = h;
    bindForm();
    updatePreview();
  };

  function switchDay(iso) {
    if (!C.isISO(iso)) return;
    if (form && form.dirty && iso !== form.date && !confirm('Kaydedilmemiş değişiklik var. Kaydetmeden geçilsin mi?')) { $('#fDate').value = form.date; return; }
    loadForm(iso); setHash('#/kayit/' + iso); render(); window.scrollTo(0, 0);
  }
  function bindForm() {
    function dirty() { form.dirty = true; var b = $('#fState'); if (b) { b.textContent = 'Kaydedilmedi'; b.className = 'st warn'; } }
    $('#fDate').addEventListener('change', function () { switchDay(this.value); });
    $('#fToday').onclick = function () { switchDay(today()); };
    $('#wPrev').onclick = function () { switchDay(C.addDays(form.date, -7)); };
    $('#wNext').onclick = function () { switchDay(C.addDays(form.date, 7)); };
    $$('[data-day]').forEach(function (b) { b.onclick = function () { switchDay(b.getAttribute('data-day')); }; });
    $$('input[name="ftype"]').forEach(function (el) { el.addEventListener('change', function () { form.type = el.value; dirty(); updatePreview(); }); });
    ['fIn', 'fOut'].forEach(function (id) {
      var el = $('#' + id), key = id === 'fIn' ? 'in' : 'out';
      el.addEventListener('input', function () { form[key] = el.value; dirty(); updatePreview(); });
      el.addEventListener('blur', function () { var t = C.normTime(el.value); if (t) { el.value = t; form[key] = t; } updatePreview(); });
    });
    function setTime(id, v) { $('#' + id).value = v; form[id === 'fIn' ? 'in' : 'out'] = v; dirty(); updatePreview(); buzz(); }
    $$('[data-now]').forEach(function (b) { b.onclick = function () { setTime(b.getAttribute('data-now'), nowHM()); }; });
    $$('[data-qt]').forEach(function (b) { b.onclick = function () { setTime(b.getAttribute('data-qt'), b.getAttribute('data-v')); }; });
    $('#fBrk').addEventListener('input', function () { form.brk = this.value; form.brkManual = this.value.trim() !== ''; dirty(); updatePreview(); });
    function stepBrk(dv) { var v = Math.max(0, Math.round(C.num($('#fBrk').value, 0)) + dv); form.brk = String(v); form.brkManual = true; $('#fBrk').value = v; dirty(); updatePreview(); }
    $('#brkMinus').onclick = function () { stepBrk(-15); };
    $('#brkPlus').onclick = function () { stepBrk(15); };
    $('#brkAuto').onclick = function () { form.brk = ''; form.brkManual = false; dirty(); updatePreview(); };
    $('#fPaid').addEventListener('input', function () { form.paid = this.value; form.paidManual = true; form.paidAuto = false; dirty(); updatePreview(); });
    $$('[data-paid]').forEach(function (b) { b.onclick = function () { form.paid = b.getAttribute('data-paid'); form.paidManual = true; form.paidAuto = false; $('#fPaid').value = form.paid; dirty(); updatePreview(); }; });
    $('#fNote').addEventListener('input', function () { form.note = this.value; dirty(); });
    $('#fSave').onclick = saveForm;
    var del = $('#fDel'); if (del) del.onclick = deleteDay;
  }
  function eqi(lab, val, c) { return '<div class="eq-i' + (c ? ' ' + c : '') + '"><small>' + lab + '</small><b>' + val + '</b></div>'; }
  function updatePreview() {
    if (!form || !$('#preview')) return;
    var s = S(), td = tempData(), d = C.computeDay(td, form.date);
    var off = isOff(d.type);
    $('#timeBox').hidden = off;
    [['fIn', 'in', 'fInHint', 'İşe girdiğin saat. "Şimdi" şu anki saati yazar.'], ['fOut', 'out', 'fOutHint', 'İşten çıktığın saat. Girişten küçükse ertesi gün sayılır.']].forEach(function (x) {
      var el = $('#' + x[0]), hint = $('#' + x[2]), v = String(form[x[1]] || '').trim(), okT = !v || C.normTime(v);
      el.classList.toggle('bad', !okT);
      hint.innerHTML = okT ? x[3] : '<b class="pos">Saat anlaşılmadı. Örnek: 08:30 ya da 0830</b>';
    });
    $$('[data-qt]').forEach(function (b) { var id = b.getAttribute('data-qt'); b.setAttribute('aria-pressed', String(C.normTime(form[id === 'fIn' ? 'in' : 'out']) === b.getAttribute('data-v'))); });
    $('#nextBadge').hidden = !d.nextDay;
    var bIn = $('#fBrk'), badge = $('#brkBadge');
    if (!form.brkManual) { bIn.value = d.gross > 0 ? String(d.brkAuto) : ''; badge.textContent = 'otomatik'; badge.className = 'badge'; $('#brkAuto').hidden = true; }
    else { badge.textContent = 'elle · otomatik ' + d.brkAuto + ' dk'; badge.className = 'badge ot'; $('#brkAuto').hidden = false; }
    if (!form.paidManual) {
      if (d.late && s.lateAmount) { form.paid = String(s.lateAmount); form.paidAuto = true; }
      else if (form.paidAuto) { form.paid = ''; form.paidAuto = false; }
      $('#fPaid').value = form.paid;
    }
    var pv = C.num(form.paid, 0);
    $$('[data-paid]').forEach(function (b) { var bv = C.num(b.getAttribute('data-paid'), 0); b.setAttribute('aria-pressed', String(String(form.paid).trim() !== '' || bv ? pv === bv : false)); });
    $('#fPaidHint').innerHTML = form.paidAuto ? '<b>Çıkış ' + esc(s.lateTime) + '\'i geçtiği için ' + C.fmtMoney(s.lateAmount) + ' TL kendiliğinden yazıldı.</b> Değiştirebilirsin.' : 'O gün mesai için eline geçen para (elden ya da bordroda).';

    var p = '', box = $('#preview');
    box.hidden = off;
    if (d.inMin == null) p = '<p class="mute center" style="margin:4px 0">Giriş ve çıkışı yaz; hesap burada canlı görünür.</p>';
    else if (d.open) p = '<p class="center" style="margin:4px 0"><b>Çıkış yazılmadı.</b> Böyle kaydedebilirsin; çıkışı sonra eklersin. Çıkış girilene kadar bu gün hesaba girmez.</p>';
    else {
      var w = C.computeWeek(td, C.mondayOf(form.date)), wd = w.days.filter(function (x) { return x.iso === form.date; })[0];
      p += timeline(d, false);
      p += '<div class="eq">' + eqi('İşte kalınan', C.fmtHours(d.gross) + ' sa') + '<span class="op">−</span>' + eqi('Mola' + (d.brkManual ? ' (elle)' : ''), d.brk + ' dk') + '<span class="op">=</span>' + eqi('Net', C.fmtHours(d.net) + ' sa', 'res' + (d.overDaily ? ' red' : '')) + '</div>';
      p += '<div class="lines">';
      p += '<div class="line"><span>' + C.minToTime(d.inMin) + ' → ' + C.minToTime(d.outMin) + (d.nextDay ? ' (ertesi gün)' : '') + '</span><span>' + C.fmtHM(d.net) + ' net</span></div>';
      if (isSpecial(d.type)) {
        p += '<div class="line"><span>' + typeLabel(d.type) + ' eki</span><span>+' + n(d.bonus) + ' günlük ücret</span></div>';
        if (d.type === 'yarim') p += '<div class="line"><span>' + esc(s.halfHolidayStart) + ' sonrası (tatil kısmı)</span><span>' + hrs(d.netSpec) + '</span></div>';
        p += '<div class="line"><span>İlk ' + C.fmtHours(d.specFree) + ' sa 45\'e girmez, fazlası mesai</span><span>' + hrs(d.specExcess) + '</span></div>';
      }
      p += '<div class="line"><span>Bu güne düşen mesai</span><span style="color:var(--ot)">' + hrs(wd.otWorked) + '</span></div>';
      p += '<div class="line tot"><span>Bu günün hakkı</span><span>' + tl(wd.full.legal) + ' <small class="mute">· banka ' + C.fmtMoney(wd.bank.legal) + '</small></span></div>';
      p += '</div>';
      if (d.overDaily) p += '<div class="alert red" style="margin-top:10px">' + ic('alert') + '<div><b>Günde ' + n(s.dailyLimit) + ' saati aştın.</b> Günlük çalışma ' + n(s.dailyLimit) + ' saati geçemez.</div></div>';
      p += '<p class="hint" style="margin-top:10px">Bu hafta (' + rangeText(w.monday, w.sunday) + ') bu kayıtla: net <b>' + hrs(w.totals.net) + '</b> · mesai <b>' + hrs(w.final) + '</b> · hak <b>' + tl(w.totals.full.legal) + '</b>. Mesai haftalık hesaplanır.</p>';
    }
    if (d.excluded) p = '<div class="alert">' + ic('info') + '<div><b>Bu tarih işe giriş tarihinden (' + C.fmtDate(s.startDate) + ') önce;</b> hesaba katılmaz.</div></div>' + p;
    box.innerHTML = p;
  }
  function saveForm() {
    var f = form, off = isOff(f.type);
    if (!C.isISO(f.date)) { alert('Tarih seç.'); return; }
    var a = C.normTime(f.in), b = C.normTime(f.out);
    if (!off) {
      if (String(f.in).trim() && !a) { alert('Giriş saati anlaşılmadı. Örnek: 08:30 ya da 0830'); $('#fIn').focus(); return; }
      if (String(f.out).trim() && !b) { alert('Çıkış saati anlaşılmadı. Örnek: 17:30 ya da 1730'); $('#fOut').focus(); return; }
      if (!a && b) { alert('Giriş saatini de yaz.'); $('#fIn').focus(); return; }
      if (!a && !C.num(f.paid, 0) && !String(f.note).trim() && f.type === 'auto') { alert('Giriş saatini yaz.'); $('#fIn').focus(); return; }
    }
    if (f.brkManual && !isFinite(C.num(f.brk, NaN))) { alert('Mola dakikası sayı olmalı. Örnek: 60'); return; }
    if (String(f.paid).trim() && !isFinite(C.num(f.paid, NaN))) { alert('Aldığım para sayı olmalı. Örnek: 3000'); return; }
    D.days[f.date] = formRec();
    if (!save()) return;
    var iso = f.date;
    loadForm(iso); buzz(); render();
    var d = C.computeDay(D, iso);
    toast('Kaydedildi' + (d.worked ? ': net ' + hrsX(d.net) : '') + '.', 'Sonraki gün', function () { switchDay(C.addDays(iso, 1)); });
  }
  function deleteDay() {
    var iso = form.date, old = D.days[iso];
    if (!old || !confirm(C.fmtDateLong(iso) + ' kaydı silinsin mi?')) return;
    delete D.days[iso]; save(); loadForm(iso); render();
    toast('Kayıt silindi.', 'Geri al', function () { D.days[iso] = old; save(); loadForm(iso); render(); });
  }

  /* ================= KAYIT (haftayı toplu gir) ================= */
  var bulk = null;
  function viewBulk(arg) {
    var mon = C.mondayOf(C.isISO(arg) ? arg : (bulk ? bulk.monday : (form ? form.date : today())));
    if (arg !== mon) setHash('#/kayit/hafta/' + mon);
    if (!bulk || bulk.monday !== mon) {
      bulk = { monday: mon, rows: [] };
      for (var i = 0; i < 7; i++) {
        var iso = C.addDays(mon, i), r = D.days[iso];
        bulk.rows.push({ iso: iso, in: r ? r.in : '', out: r ? r.out : '', type: r ? r.type : 'auto' });
      }
    }
    var s = S();
    var h = '<div class="seg"><button type="button" aria-pressed="false" data-go="#/kayit/' + (form && C.mondayOf(form.date) === mon ? form.date : mon) + '">Tek gün</button><button type="button" aria-pressed="true">Haftayı toplu gir</button></div>';
    h += '<section class="card"><div class="card-h"><h2>Haftayı toplu gir</h2>' + helpBtn('Haftayı toplu gir', '<p>Geçmiş haftaları hızlıca girmek içindir. Her günün giriş ve çıkışını yaz; çalışmadığın günleri boş bırak.</p><p>Mola kendiliğinden düşülür. Mola, aldığın para ve notu sonra günün kendi kaydından düzeltebilirsin.</p><div class="ex"><b>Örnek:</b> Üstteki kutuya 08:30 yazıp "Uygula"ya bas; sonra her günün sadece çıkışını yaz.</div>') + '</div>' +
      '<p class="sub">Mola, tutar ve not günün kendi kaydından düzeltilir.</p>';
    h += '<div class="nav3"><button type="button" class="arrow" id="bPrev" aria-label="Önceki hafta">' + ic('left') + '</button><div class="mid">' + rangeText(mon, C.addDays(mon, 6)) + '<small>' + mon.slice(0, 4) + '</small></div><button type="button" class="arrow" id="bNext" aria-label="Sonraki hafta">' + ic('right') + '</button></div>';
    h += fld({ id: 'bFill', label: 'Boş girişlere yaz', input: '<div class="inp"><input type="text" class="time" id="bFill" inputmode="numeric" placeholder="08:30" value="' + esc(s.defaultIn || '') + '"><button type="button" class="btn sec now" id="bFillBtn">Uygula</button></div>',
      hint: 'Hep aynı saatte giriyorsan bir kerede doldurur.', help: '<p>Yazdığın saat, <b>girişi boş olan</b> günlere yazılır. Çalışmadığın günlerin çıkışını boş bırak; o günler kaydedilmez.</p><div class="ex"><b>Örnek:</b> 08:30 yazıp "Uygula"ya bas, sonra her günün sadece çıkışını yaz.</div>' });
    h += '<div class="bulk">';
    bulk.rows.forEach(function (row, i) {
      var at = C.autoType(D, row.iso), hol = C.holidayOn(D, row.iso), wd = C.weekday(row.iso);
      var opts = [['auto', 'Otomatik (' + typeLabel(at) + ')'], ['normal', 'Normal'], ['pazar', 'Pazar'], ['tatil', 'Resmi tatil'], ['yarim', 'Yarım gün tatil'], ['izin', 'İzin'], ['rapor', 'Rapor']]
        .map(function (o) { return '<option value="' + o[0] + '"' + (row.type === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
      h += '<div class="brow"><div class="dbadge' + (wd === 0 ? ' sun' : '') + (hol ? ' hol' : '') + '"><b>' + +row.iso.slice(8) + '</b><small>' + C.DAY_SHORT[wd] + '</small></div>' +
        '<input type="text" class="time" inputmode="numeric" data-b="' + i + '" data-k="in" placeholder="giriş" value="' + esc(row.in) + '" aria-label="' + C.DAY_NAMES[wd] + ' giriş">' +
        '<input type="text" class="time" inputmode="numeric" data-b="' + i + '" data-k="out" placeholder="çıkış" value="' + esc(row.out) + '" aria-label="' + C.DAY_NAMES[wd] + ' çıkış">' +
        '<select data-b="' + i + '" data-k="type" aria-label="Gün türü' + (hol ? ', ' + esc(hol.name) : '') + '">' + opts + '</select></div>';
    });
    h += '</div><div class="sp"></div><div class="eqbox" id="bPrev2"></div></section>';
    h += '<div class="savebar"><span class="st">7 gün</span><button type="button" class="btn big" id="bSave">' + ic('check') + 'Haftayı kaydet</button></div>';
    h += disclaimer();
    app.innerHTML = h;

    $('#bPrev').onclick = function () { go('#/kayit/hafta/' + C.addDays(mon, -7)); };
    $('#bNext').onclick = function () { go('#/kayit/hafta/' + C.addDays(mon, 7)); };
    $('#bFillBtn').onclick = function () {
      var t = C.normTime($('#bFill').value);
      if (!t) { alert('Saat anlaşılmadı. Örnek: 08:30'); return; }
      bulk.rows.forEach(function (row) { if (!String(row.in).trim() && !isOff(row.type)) row.in = t; });
      $$('[data-k="in"]').forEach(function (el) { el.value = bulk.rows[+el.getAttribute('data-b')].in; });
      bulkPreview(); buzz();
    };
    $$('[data-b]').forEach(function (el) {
      var ev = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(ev, function () { bulk.rows[+el.getAttribute('data-b')][el.getAttribute('data-k')] = el.value; bulkPreview(); });
      if (el.tagName === 'INPUT') el.addEventListener('blur', function () { var t = C.normTime(el.value); if (t) { el.value = t; bulk.rows[+el.getAttribute('data-b')][el.getAttribute('data-k')] = t; } });
    });
    $('#bSave').onclick = saveBulk;
    bulkPreview();
  }
  function bulkApply(target) {
    var errors = [];
    bulk.rows.forEach(function (row) {
      var a = C.normTime(row.in), b = C.normTime(row.out), old = target.days[row.iso];
      var off = isOff(row.type);
      if ((String(row.in).trim() && !a) || (String(row.out).trim() && !b)) { errors.push(shortDate(row.iso) + ': saat anlaşılmadı'); return; }
      if (!off && !b && !(old && old.out)) {
        if (old) target.days[row.iso] = Object.assign({}, old, { in: a || '', out: '', type: row.type });
        else if (a && row.type !== 'auto') target.days[row.iso] = Object.assign(blankRec(), { in: a, type: row.type });
        if (old && !a && !old.note && !+old.paid && row.type === 'auto') delete target.days[row.iso];
        return;
      }
      if (!off && b && !a) { errors.push(shortDate(row.iso) + ': giriş yok'); return; }
      var rec = Object.assign(blankRec(), old || {}, { in: off ? (old ? old.in : '') : a, out: off ? (old ? old.out : '') : (b || ''), type: row.type });
      target.days[row.iso] = rec;
      var d = C.computeDay(target, row.iso);
      if (d.late && !(+rec.paid > 0) && S().lateAmount) rec.paid = S().lateAmount;
    });
    return errors;
  }
  function bulkPreview() {
    var td = Object.assign({}, D, { days: Object.assign({}, D.days) });
    var errs = bulkApply(td), w = C.computeWeek(td, bulk.monday);
    var p = errs.length ? '<div class="alert red" style="margin-bottom:10px">' + ic('alert') + '<div>' + errs.map(esc).join('<br>') + '</div></div>' : '';
    p += '<div class="eyebrow" style="margin-bottom:8px">Kaydedince bu haftanın sonucu</div>' + farkTiles(w.totals) + statTiles(w.totals) + weekChart(w);
    p += '<p class="hint" style="margin-top:8px">' + esc(R.weekCalcText(w)) + '</p>';
    $('#bPrev2').innerHTML = p;
  }
  function saveBulk() {
    var td = Object.assign({}, D, { days: Object.assign({}, D.days) });
    var errs = bulkApply(td);
    if (errs.length) { alert('Düzeltilmesi gereken satırlar var:\n' + errs.join('\n')); return; }
    var before = D.days;
    D.days = td.days;
    if (!save()) { D.days = before; return; }
    var mon = bulk.monday; bulk = null; form = null; buzz();
    go('#/dokum/' + ymOf(mon) + '/' + mon);
    toast('Hafta kaydedildi.', 'Geri al', function () { D.days = before; save(); render(); });
  }

  /* ================= DÖKÜM ================= */
  VIEWS.dokum = function (r) {
    var ym = /^\d{4}-\d{2}$/.test(r.a) ? r.a : ymOf(today());
    var focus = C.isISO(r.b) ? r.b : '';
    var from = C.monthStart(ym), to = C.monthEnd(ym), s = S();
    var P = C.computePeriod(D, from, to);
    var h = '<div class="nav3"><button type="button" class="arrow" data-go="#/dokum/' + addMonths(ym, -1) + '" aria-label="Önceki ay">' + ic('left') + '</button><div class="mid">' + C.fmtMonth(ym) + '<small>gün gün döküm</small></div><button type="button" class="arrow" data-go="#/dokum/' + addMonths(ym, 1) + '" aria-label="Sonraki ay">' + ic('right') + '</button></div>';
    h += '<section class="card"><div class="card-h"><h2>Ay toplamı</h2>' + helpBtn('Ay toplamı', sumHelp() + '<p>Hafta Pazartesi başlar. Ayın başına ya da sonuna taşan haftaların hesabı haftanın tamamına göre yapılır; ay toplamına yalnızca bu ayın günleri girer.</p>') + '</div>' +
      '<div class="flabel">FARK = <b>yasal hak</b> − <b>aldığım</b></div>' + farkTiles(P.totals) + statTiles(P.totals) + monthChart(P, from, to);
    if (P.totals.overDailyDays.length) h += '<div class="alert red" style="margin-top:12px">' + ic('alert') + '<div><b>' + n(s.dailyLimit) + ' saati aşan ' + P.totals.overDailyDays.length + ' gün:</b> ' + P.totals.overDailyDays.map(shortDate).join(', ') + '</div></div>';
    h += '</section>';
    if (!s.salaries.length) h += '<div class="alert">' + ic('money') + '<div><b>Maaş girilmedi.</b> Tutarlar 0 görünür.<button class="btn small wide" data-go="#/ayarlar">Maaşı gir</button></div></div>';
    P.weeks.forEach(function (w) { h += weekCard(w, from, to, focus); });
    h += '<div class="btns two"><a class="btn sec" href="#/rapor/' + ym + '">' + ic('file') + 'PDF / Excel</a><a class="btn sec" href="#/kayit">' + ic('plus') + 'Yeni kayıt</a></div>';
    h += disclaimer();
    app.innerHTML = h;
    if (focus) { var el = document.getElementById('w-' + C.mondayOf(focus)); if (el) setTimeout(function () { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -76); }, 40); }
  };

  function weekCard(w, from, to, focus) {
    var T = w.totals, s = S();
    var any = w.days.some(function (d) { return d.rec; });
    var h = '<section class="card wk-card" id="w-' + w.monday + '"><div class="wk-h"><div class="t"><h3>' + rangeText(w.monday, w.sunday) + '</h3>' +
      (w.final + w.deduction ? '<span class="badge ot">' + ic('bolt', 13) + ' ' + hrs(w.final + w.deduction) + ' mesai</span>' : '') + '</div>';
    if (!any) {
      return h + '<p class="sub" style="margin:0">Bu hafta kayıt yok. <a href="#/kayit/hafta/' + w.monday + '">Haftayı toplu gir →</a></p></div></section>';
    }
    h += '<div class="chips"><span class="badge gray">Net ' + hrs(T.net) + '</span><span class="badge">Hak ' + tl(T.full.legal) + ' · banka ' + C.fmtMoney(T.bank.legal) + '</span><span class="badge gray">Aldığım ' + tl(T.paid) + '</span>' +
      '<span class="badge ' + (T.full.diff > 0.005 ? 'red' : '') + '">Fark ' + tl(T.full.diff) + ' · banka ' + C.fmtMoney(T.bank.diff) + '</span></div></div>';
    w.days.forEach(function (d) {
      var out = d.iso < from || d.iso > to, wd = C.weekday(d.iso);
      var badge = '<div class="dbadge' + (wd === 0 ? ' sun' : '') + (d.holiday ? ' hol' : '') + '"><b>' + +d.iso.slice(8) + '</b><small>' + C.DAY_SHORT[wd] + '</small></div>';
      if (!d.rec) {
        h += '<a class="drow empty' + (out ? ' out' : '') + '" href="#/kayit/' + d.iso + '">' + badge + '<div class="dmain"><span>Kayıt yok' + (d.type !== 'normal' ? ' · ' + typeLabel(d.type) : '') + '</span></div><div class="dside" style="color:var(--pri)">' + ic('plus', 22) + '</div></a>';
        return;
      }
      var badges = '';
      if (d.type !== 'normal') badges += '<span class="badge' + (isOff(d.type) ? ' gray' : ' ot') + '">' + typeLabel(d.type) + '</span>';
      if (d.overDaily) badges += '<span class="badge red">' + n(s.dailyLimit) + ' saati aştı</span>';
      if (d.open) badges += '<span class="badge ot">çıkış yok</span>';
      if (d.late) badges += '<span class="badge gray">' + esc(s.lateTime) + ' sonrası</span>';
      if (d.excluded) badges += '<span class="badge gray">işe girişten önce</span>';
      if (out) badges += '<span class="badge gray">başka ay</span>';
      var top = isOff(d.type) ? typeLabel(d.type) + ' günü' : d.open ? esc(d.rec.in) + ' – ?' : d.gross > 0 ? C.minToTime(d.inMin) + ' – ' + C.minToTime(d.outMin) + (d.nextDay ? ' <small class="mute">(+1)</small>' : '') : 'Saat yok';
      var main = '<div class="dtop">' + top + ' ' + badges + '</div>';
      if (d.gross > 0) {
        main += timeline(d, true);
        main += '<div class="deq">' + C.fmtHours(d.gross) + ' − ' + C.fmtHours(d.brk) + ' mola = <b>' + hrsX(d.net) + ' net</b></div>';
      }
      if (d.rec.note) main += '<div class="dnote">' + esc(d.rec.note) + '</div>';
      var side = (d.otWorked ? '<b class="ot">+' + hrs(d.otWorked) + '</b><small>mesai</small>' : '<b>' + (d.worked ? '0' : '—') + '</b><small>mesai</small>') +
        '<small>' + tl(d.full.legal) + (d.bonus ? ' ★' : '') + '</small>' + (d.paid ? '<small>aldığım ' + C.fmtMoney(d.paid) + '</small>' : '');
      h += '<a class="drow' + (out ? ' out' : '') + '" href="#/kayit/' + d.iso + '">' + badge + '<div class="dmain">' + main + '</div><div class="dside">' + side + '</div></a>';
    });
    var st = function (c, lab, val, note) { return '<li' + (c ? ' class="' + c + '"' : '') + '><div class="sr2"><span>' + lab + '</span><b>' + val + '</b></div>' + (note ? '<small>' + note + '</small>' : '') + '</li>'; };
    var steps = '';
    steps += st('', n(s.weeklyLimit) + ' hesabına giren net', hrs(w.pool), 'Pazar ve tatillerin ilk ' + n(s.specialFree) + ' saati hariç');
    steps += st(w.method === '45' ? 'win' : '', n(s.weeklyLimit) + ' saati aşan', hrs(w.A), C.fmtHours(w.pool) + ' − ' + n(s.weeklyLimit));
    steps += st(w.method === '11' ? 'win' : '', 'Günlerin ' + n(s.dailyLimit) + ' saati aşan kısımları', hrs(w.B), 'Her günün ' + n(s.dailyLimit) + ' saatten fazlası toplanır');
    steps += st('', 'Büyük olan', hrs(w.base), w.method ? (w.method === '45' ? n(s.weeklyLimit) + ' saat kuralı' : n(s.dailyLimit) + ' saat kuralı') + ' kullanıldı' : 'Mesai yok');
    if (w.direct) steps += st('', 'Pazar/tatil fazlası', '+ ' + hrs(w.direct), 'İlk ' + n(s.specialFree) + ' saatten fazlası doğrudan mesai');
    steps += st('', 'Yarım saate yuvarlama', '+ ' + hrs(w.roundDelta), '30 dk\'ya kadar artık yarım saat, fazlası 1 saat');
    if (s.contractIncluded) steps += st('', 'Sözleşmede dahil', '− ' + hrs(w.deduction), 'Haftalık ' + n(s.contractHours) + ' saat ücrete dahil sayılır');
    steps += st('win', 'Ödenecek mesai', hrs(w.final), '');
    steps += st('money', 'Mesai tutarı', tl(T.full.ot), 'Sadece banka: ' + tl(T.bank.ot));
    if (T.full.prem) steps += st('money', 'Pazar/tatil ekleri', tl(T.full.prem), 'Sadece banka: ' + tl(T.bank.prem));
    steps += st('money', 'Yasal hak − aldığım = FARK', tl(T.full.diff), tl(T.full.legal) + ' − ' + tl(T.paid) + ' · sadece banka: ' + tl(T.bank.diff));
    var openW = focus && C.mondayOf(focus) === w.monday;
    h += '<details class="steps"' + (openW ? ' open' : '') + '><summary>' + ic('calc', 20) + 'Bu haftanın hesabı, adım adım</summary><ol class="stp">' + steps + '</ol>' +
      '<p class="hint" style="padding:0 18px 16px;margin:0">Mesai, 45 saatin dolduğu günlere (11 saat kuralı büyükse 11\'i aşan günlere) dağıtılır; yuvarlama son mesai gününe eklenir.</p></details></section>';
    return h;
  }

  /* ================= RAPOR & YEDEK ================= */
  VIEWS.rapor = function (r) {
    var ym = /^\d{4}-\d{2}$/.test(r.a) ? r.a : ymOf(today());
    var T = C.computePeriod(D, C.monthStart(ym), C.monthEnd(ym)).totals;
    var csvName = 'mesai-takip-' + ym + '.csv', pdfName = 'mesai-takip-' + ym + '.pdf';
    var shareCsv = canShareFile(csvName, 'text/csv'), sharePdf = canShareFile(pdfName, 'application/pdf');
    var h = '<section class="card"><div class="sec-h"><span class="ico">' + ic('file') + '</span><h2>Aylık rapor</h2>' + helpBtn('Aylık rapor', '<p><b>PDF:</b> yazdırılabilir rapor. Maaş bilgisi, ay özeti, her gün, her haftanın hesabı ve notların olur.</p><p><b>Excel (CSV):</b> Excel ya da Google E-Tablolar\'da açılan tablo; her gün bir satır.</p><div class="ex"><b>Örnek:</b> Aralık raporunu almak için ay seçiciden Aralık\'ı seç, "PDF indir"e bas. Dosya telefonun İndirilenler klasörüne gider.</div>') + '</div>' +
      '<p class="sub">Ayı seç, dosyayı indir ya da paylaş.</p>' +
      '<div class="nav3"><button type="button" class="arrow" data-go="#/rapor/' + addMonths(ym, -1) + '" aria-label="Önceki ay">' + ic('left') + '</button><div class="mid">' + C.fmtMonth(ym) + '<small>net ' + hrs(T.net) + ' · mesai ' + hrs(T.otWorked) + ' · fark ' + tl(T.full.diff) + '</small></div><button type="button" class="arrow" data-go="#/rapor/' + addMonths(ym, 1) + '" aria-label="Sonraki ay">' + ic('right') + '</button></div><div class="sp"></div>' +
      '<div class="tiles"><button type="button" class="tile pdf" id="rPdf"><span class="ico">' + ic('file') + '</span><b>PDF indir</b><small>Yazdırmaya hazır</small></button>' +
      '<button type="button" class="tile xls" id="rCsv"><span class="ico">' + ic('table') + '</span><b>Excel indir</b><small>CSV tablo</small></button>' +
      (sharePdf ? '<button type="button" class="tile sh" id="rPdfS"><span class="ico">' + ic('share') + '</span><b>PDF paylaş</b><small>WhatsApp, e-posta…</small></button>' : '') +
      (shareCsv ? '<button type="button" class="tile sh" id="rCsvS"><span class="ico">' + ic('share') + '</span><b>Excel paylaş</b><small>Drive, e-posta…</small></button>' : '') + '</div></section>';

    var lb = D.lastBackup, age = lb ? Math.round((Date.parse(today()) - Date.parse(lb)) / 86400000) : null;
    var shareB = canShareFile('mesai-takip-yedek.txt', 'text/plain');
    h += '<section class="card"><div class="sec-h"><span class="ico">' + ic('shield') + '</span><h2>Yedek</h2>' + helpBtn('Yedek', '<p>Yedek, bütün kayıtlarını ve ayarlarını tek bir dosyada toplar. Telefon değişirse, sıfırlanırsa ya da uygulamayı silersen bu dosyayla geri yüklersin.</p><div class="ex"><b>Örnek:</b> Her ay sonunda "Yedeği paylaş"a basıp kendine WhatsApp\'tan ya da e-postayla gönder. Yeni telefonda uygulamayı aç, "Yedek yükle"ye bas, o dosyayı seç.</div><p>Yedek dosyasında maaşın ve notların da vardır; kimseyle paylaşma.</p>') + '</div>' +
      '<div class="alert ' + (age === null || age >= 14 ? '' : 'info') + '" style="margin:8px 0 12px">' + ic(age === null || age >= 14 ? 'alert' : 'check') + '<div>' + (lb ? 'Son yedek: <b>' + C.fmtDate(lb) + '</b>' + (age ? ' (' + age + ' gün önce)' : ' (bugün)') : '<b>Henüz yedek alınmadı.</b>') + ' Veriler sadece bu telefonda.</div></div>' +
      '<div class="tiles"><button type="button" class="tile" id="bDown"><span class="ico">' + ic('download') + '</span><b>Yedek indir</b><small>Dosya olarak kaydet</small></button>' +
      (shareB ? '<button type="button" class="tile sh" id="bShare"><span class="ico">' + ic('share') + '</span><b>Yedeği paylaş</b><small>Kendine gönder</small></button>' : '') +
      '<button type="button" class="tile" id="bLoad"><span class="ico">' + ic('upload') + '</span><b>Yedek yükle</b><small>Dosyadan geri yükle</small></button></div><input type="file" id="bFile" hidden>' +
      '<p class="hint" style="margin-top:10px">Yedek yüklenince bu telefondaki kayıtların yerini yedektekiler alır.</p></section>';

    h += '<section class="card"><div class="sec-h"><span class="ico">' + ic('phone') + '</span><h2>Telefona kur</h2></div>' + (standalone ? '<p class="sub" style="margin:6px 0 0">Uygulama ana ekranda kurulu. İnternetsiz de çalışır.</p>' :
      (deferredInstall ? '<div class="sp"></div><button type="button" class="btn wide" id="instBtn2">' + ic('download') + 'Ana ekrana ekle</button>' : '') +
      '<p class="hint" style="margin-top:8px">Düğme yoksa: Chrome\'da sağ üstteki <b>⋮</b> menüsüne dokun → <b>Ana ekrana ekle</b> (ya da <b>Uygulamayı yükle</b>) → <b>Ekle</b>.</p>') + '</section>';

    h += '<details class="box"><summary><span class="ico" style="background:var(--red-soft);color:var(--red)">' + ic('trash') + '</span>Tüm verileri sil</summary><div class="in"><p>Bütün kayıtlar ve ayarlar bu telefondan silinir. Önce yedek almanı öneririm.</p><button type="button" class="btn red wide" id="wipe">Her şeyi sil</button></div></details>';
    h += disclaimer();
    app.innerHTML = h;

    function pdfBytes() { return R.buildPDF(D, ym, new Date()); }
    $('#rPdf').onclick = function () { download(pdfName, 'application/pdf', pdfBytes()); toast('PDF indirildi: ' + pdfName); };
    $('#rCsv').onclick = function () { download(csvName, 'text/csv;charset=utf-8', R.buildCSV(D, ym)); toast('Excel dosyası indirildi: ' + csvName); };
    if (sharePdf) $('#rPdfS').onclick = function () { shareFile(pdfName, 'application/pdf', pdfBytes()); };
    if (shareCsv) $('#rCsvS').onclick = function () { shareFile(csvName, 'text/csv', R.buildCSV(D, ym)); };
    function backupText() { D.lastBackup = today(); save(); return JSON.stringify(D, null, 1); }
    $('#bDown').onclick = function () { download('mesai-takip-yedek-' + today() + '.json', 'application/json', backupText()); render(); toast('Yedek indirildi. Dosyayı güvenli bir yere (Drive, e-posta) de koy.'); };
    if (shareB) $('#bShare').onclick = function () { var txt = backupText(); shareFile('mesai-takip-yedek-' + today() + '.txt', 'text/plain', txt).then(render); };
    $('#bLoad').onclick = function () { $('#bFile').click(); };
    $('#bFile').onchange = function () {
      var file = this.files && this.files[0]; this.value = '';
      if (!file) return;
      var fr = new FileReader();
      fr.onload = function () {
        var nd;
        try { nd = C.normalizeData(JSON.parse(String(fr.result).replace(/^\uFEFF/, ''))); }
        catch (e) { alert('Yedek okunamadı: ' + (e.message || 'dosya bozuk') + '\nMesai Takip\'ten indirilen .json ya da .txt yedek dosyasını seç.'); return; }
        var cnt = Object.keys(nd.days).length;
        if (!confirm('Yedekte ' + cnt + ' günlük kayıt var. Bu telefondaki kayıtların yerine yüklensin mi?')) return;
        var before = D; D = nd; D.onboarded = true; form = null; bulk = null;
        if (!save()) { D = before; return; }
        applyTheme(); render(); toast('Yedek yüklendi: ' + cnt + ' gün.', 'Geri al', function () { D = before; save(); applyTheme(); render(); });
      };
      fr.readAsText(file);
    };
    var ib = $('#instBtn2'); if (ib) ib.onclick = doInstall;
    $('#wipe').onclick = function () {
      if (!confirm('Bütün kayıtlar ve ayarlar silinsin mi?')) return;
      if (!confirm('Emin misin? Bu geri alınamaz (yedeğin yoksa).')) return;
      D = C.emptyData(); form = null; bulk = null; save(); applyTheme(); go('#/ozet'); toast('Her şey silindi.');
    };
  };

  /* ================= AYARLAR ================= */
  var salForm = null, holForm = null;
  VIEWS.ayarlar = function () {
    var s = S(), h = '';
    h += '<section class="card"><div class="sec-h"><span class="ico">' + ic('theme') + '</span><h2>Görünüm</h2></div>' +
      fld({ label: 'Tema', input: '<div class="seg three" role="group" aria-label="Tema">' + [['auto', 'Otomatik'], ['light', 'Açık'], ['dark', 'Koyu']].map(function (o) {
        return '<button type="button" data-theme-set="' + o[0] + '" aria-pressed="' + (s.theme === o[0]) + '">' + o[1] + '</button>';
      }).join('') + '</div>', hint: 'Otomatik, telefonun açık/koyu ayarına uyar.', help: '<p><b>Otomatik:</b> telefon koyu moddaysa koyu, değilse açık görünür.</p><p><b>Koyu:</b> gece gözü yormaz.</p><div class="ex"><b>Örnek:</b> Gece çıkışta ekran parlamasın istiyorsan "Koyu" seç.</div>' }) + '</section>';

    h += '<section class="card"><div class="sec-h"><span class="ico">' + ic('brief') + '</span><h2>İş bilgileri</h2></div>';
    h += fld({ id: 'sStart', label: 'İşe giriş tarihi', input: '<input type="date" id="sStart" data-set="startDate" data-kind="date" value="' + esc(s.startDate) + '">',
      hint: 'İşe başladığın gün. "İşe girişten beri" toplamı buradan başlar.',
      help: '<p>Bu tarihten önceki kayıtlar hesaba katılmaz.</p><div class="ex"><b>Örnek:</b> 3 Şubat 2025\'te başladıysan 03.02.2025 seç.</div>' });
    h += fld({ id: 'sDefIn', label: 'Her zamanki giriş saati', input: '<input type="text" class="time" id="sDefIn" data-set="defaultIn" data-kind="time" inputmode="numeric" placeholder="boş" value="' + esc(s.defaultIn) + '">',
      hint: 'Yeni kayıtta giriş saati bununla dolar. Boş bırakabilirsin.',
      help: '<p>Hep aynı saatte giriyorsan yaz; geçmiş günleri girerken yalnızca çıkışı yazarsın. Bugün giriş yazmadan "Çıkıyorum"a basarsan bu saat giriş sayılır.</p><div class="ex"><b>Örnek:</b> 08:30.</div>' });
    h += '</section>';

    var curSal = C.salaryOn(D, today());
    h += '<section class="card"><div class="sec-h"><span class="ico">' + ic('money') + '</span><h2>Maaş</h2>' + helpBtn('Maaş', '<p><b>Bankaya yatan:</b> hesabına yatan net maaş. <b>Elden:</b> elden verilen net kısım (yoksa 0).</p><p>Sonuçlar iki türlü gösterilir: <b>elden dahil</b> (banka + elden) ve <b>sadece banka</b>.</p><p>Maaş değişince yeni satır ekle; eskisini silme. Her gün, o tarihte geçerli maaşla hesaplanır.</p><div class="ex"><b>Örnek:</b> 1 Ocak 2026\'dan beri bankaya 30.000, elden 10.000 TL alıyorsan: tarih 01.01.2026, banka 30000, elden 10000. 1 Temmuz\'da zam geldiyse 01.07.2026 tarihli yeni satır eklersin.</div>') + '</div>' +
      '<p class="sub">Her maaş değişikliğini geçerli olduğu tarihle ekle. En yenisi üstte.</p>';
    if (!s.salaries.length) h += '<div class="alert">' + ic('info') + '<div>Henüz maaş yok. Aşağıdan ekle.</div></div><div class="sp"></div>';
    else h += '<div class="tlv">' + s.salaries.slice().reverse().map(function (x) {
      var i = s.salaries.indexOf(x), Rf = C.rates(s, x.bank + x.cash), Rb = C.rates(s, x.bank);
      return '<div class="it' + (x === curSal ? ' cur' : '') + '"><div class="t"><small>' + C.fmtDate(x.from) + ' tarihinden' + (x === curSal ? ' · şu an geçerli' : '') + '</small><b>' + tl(x.bank + x.cash) + '</b>' +
        '<small>Banka ' + tl(x.bank) + ' + elden ' + tl(x.cash) + '</small><small>Mesai saati ' + tl(Rf.ot) + ' · banka ' + tl(Rb.ot) + '</small></div>' +
        '<button type="button" class="ib" data-sal-edit="' + i + '" aria-label="Düzelt">' + ic('edit') + '</button><button type="button" class="ib red" data-sal-del="' + i + '" aria-label="Sil">' + ic('trash') + '</button></div>';
    }).join('') + '</div><div class="sp"></div>';
    if (salForm) {
      var sf = salForm;
      h += '<div class="eqbox"><h3 style="margin:0 0 4px">' + (sf.i >= 0 ? 'Maaşı düzelt' : 'Maaş ekle') + '</h3>';
      h += fld({ id: 'salFrom', label: 'Geçerli olduğu tarih', input: '<input type="date" id="salFrom" value="' + esc(sf.from) + '">', hint: 'Bu maaşın başladığı gün.', help: '<p>Bu tarihten (sonraki maaş satırına kadar) her gün bu maaşla hesaplanır. İlk maaş satırından önceki günlerde de ilk maaş kullanılır.</p><div class="ex"><b>Örnek:</b> Ocak zammı için 01.01.2027.</div>' });
      h += fld({ id: 'salBank', label: 'Bankaya yatan net maaş (TL)', input: '<input type="text" id="salBank" inputmode="decimal" placeholder="0" value="' + esc(sf.bank) + '">', hint: 'Her ay hesabına yatan net tutar.', help: '<p>Bordroda yazan "net ödenen" ya da hesabına giren tutar.</p><div class="ex"><b>Örnek:</b> 30.000 TL yatıyorsa 30000 yaz (30.000 de olur).</div>' });
      h += fld({ id: 'salCash', label: 'Elden verilen net maaş (TL)', input: '<input type="text" id="salCash" inputmode="decimal" placeholder="0" value="' + esc(sf.cash) + '">', hint: 'Maaşın elden verilen kısmı. Yoksa boş bırak.', help: '<p>Bankaya yatmayan, elden verilen düzenli maaş kısmı. Mesai için verilen para buraya değil, günlük kayda yazılır.</p><div class="ex"><b>Örnek:</b> Her ay elden 10.000 TL veriliyorsa 10000.</div>' });
      h += '<div class="btns two"><button type="button" class="btn line" id="salCancel">Vazgeç</button><button type="button" class="btn" id="salSave">' + (sf.i >= 0 ? 'Güncelle' : 'Ekle') + '</button></div></div>';
    } else h += '<button type="button" class="btn sec wide" id="salNew">' + ic('plus') + 'Maaş ekle</button>';
    h += '</section>';

    h += '<section class="card"><div class="sec-h"><span class="ico">' + ic('bolt') + '</span><h2>Mesai</h2></div>';
    h += fld({ label: 'Sözleşmede mesai ücrete dahil', input: '<label class="check"><span class="switch"><input type="checkbox" id="sContract" data-set="contractIncluded" data-kind="bool"' + (s.contractIncluded ? ' checked' : '') + '><span></span></span><span>' + (s.contractIncluded ? 'Açık · haftada ' + n(s.contractHours) + ' saat düşülüyor' : 'Kapalı') + '</span></label>',
      hint: 'Sözleşmende "fazla mesai ücrete dahildir" yazıyorsa aç. Bilmiyorsan kapalı bırak.',
      help: '<p>Açıksa her haftanın mesaisinden ' + n(s.contractHours) + ' saat düşülür (yılda 270 saat ÷ 52 hafta ≈ 5,2). Düşülen saatler "mesai saati"nde görünür ama tutara eklenmez.</p><div class="ex"><b>Örnek:</b> Haftada 13,5 saat mesai varsa 13,5 − 5,2 = 8,3 saat için para hesaplanır.</div>' });
    h += fld({ id: 'sLate', label: 'Geç çıkış saati', input: '<input type="text" class="time" id="sLate" data-set="lateTime" data-kind="time" inputmode="numeric" value="' + esc(s.lateTime) + '">',
      hint: 'Çıkış bu saati geçerse "Aldığım mesai parası" kendiliğinden dolar.',
      help: '<div class="ex"><b>Örnek:</b> 01:00 yazılıysa 01:15\'te çıktığın gün aldığım para ' + C.fmtMoney(s.lateAmount) + ' TL olarak dolar; 00:45\'te çıktığın gün dolmaz.</div><p>Bu sadece kolaylık; her günün tutarını kayıtta değiştirebilirsin.</p>' });
    h += fld({ id: 'sLateAmt', label: 'Geç çıkış tutarı (TL)', input: '<input type="text" id="sLateAmt" data-set="lateAmount" data-kind="num" inputmode="decimal" value="' + esc(s.lateAmount) + '">',
      hint: 'Geç çıkışta kendiliğinden yazılacak tutar. İşyerin vermiyorsa 0 yaz.',
      help: '<p>Değiştirmek eski kayıtları değiştirmez; yeni girişlerde kullanılır.</p><div class="ex"><b>Örnek:</b> İşyeri 01:00\'den sonra kalınca 3.000 TL veriyorsa 3000.</div>' });
    h += '</section>';

    h += holidaysBox();
    h += advancedBox();
    h += '<section class="card"><div class="sec-h"><span class="ico">' + ic('lock') + '</span><h2>Gizlilik</h2></div><p class="sub" style="margin:6px 0 12px">Hesap açılmaz, internete veri gönderilmez. Her şey sadece bu telefonda saklanır. Telefon değişirse diye Rapor ekranından yedek al.</p>' +
      '<button type="button" class="btn line wide" id="obAgain">Karşılama ekranını tekrar göster</button></section>';
    h += disclaimer();
    app.innerHTML = h;
    bindSettings();
  };

  function holidaysBox() {
    var s = S(), H = D.holidays, thisYear = today().slice(0, 4);
    var years = {};
    H.dated.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (x) { (years[x.date.slice(0, 4)] = years[x.date.slice(0, 4)] || []).push(x); });
    var h = '<details class="box" id="holBox"' + (holForm ? ' open' : '') + '><summary><span class="ico">' + ic('flag') + '</span>Resmi tatiller</summary><div class="in">' +
      '<div class="card-h"><p class="hint" style="flex:1;margin:0">Pazar ve tatiller tarihten bulunur. Listede olmayanı ekle, yanlışı sil.</p>' + helpBtn('Resmi tatiller', '<p>Her yıl aynı gün olanlar (1 Ocak, 23 Nisan…) her yıl kendiliğinden gelir. Bayramlar her yıl değiştiği için tarihle eklenir.</p><p><b>Yarım gün:</b> arife gibi; ' + esc(s.halfHolidayStart) + '\'ten sonrası tatil sayılır.</p><div class="ex"><b>Örnek:</b> 2028 Ramazan Bayramı açıklanınca her gününü tek tek ekle; arifeyi "yarım gün" işaretle.</div>') + '</div>' +
      '<h3>Her yıl</h3><div class="list">';
    H.fixed.slice().sort(function (a, b) { return a.md < b.md ? -1 : 1; }).forEach(function (x) {
      var p = x.md.split('-');
      h += '<div class="li"><div class="t"><b>' + +p[1] + ' ' + C.MONTHS[+p[0] - 1] + '</b> · ' + esc(x.name) + (x.half ? ' <span class="badge ot">yarım gün</span>' : '') + '</div>' +
        '<button type="button" class="ib" data-hol-edit="f|' + x.md + '" aria-label="Düzelt">' + ic('edit') + '</button><button type="button" class="ib red" data-hol-del="f|' + x.md + '" aria-label="Sil">' + ic('trash') + '</button></div>';
    });
    h += '</div>';
    Object.keys(years).sort().forEach(function (y) {
      var list = '<div class="list">' + years[y].map(function (x) {
        return '<div class="li"><div class="t"><b>' + C.fmtDate(x.date).slice(0, 5) + ' ' + C.DAY_SHORT[C.weekday(x.date)] + '</b> · ' + esc(x.name) + (x.half ? ' <span class="badge ot">yarım gün</span>' : '') + '</div>' +
          '<button type="button" class="ib" data-hol-edit="d|' + x.date + '" aria-label="Düzelt">' + ic('edit') + '</button><button type="button" class="ib red" data-hol-del="d|' + x.date + '" aria-label="Sil">' + ic('trash') + '</button></div>';
      }).join('') + '</div>';
      h += y >= thisYear ? '<h3>' + y + '</h3>' + list : '<details><summary class="hint" style="min-height:44px;display:flex;align-items:center;cursor:pointer"><b>' + y + '</b>&nbsp;(' + years[y].length + ' gün) · göster</summary>' + list + '</details>';
    });
    var hf = holForm || { key: '', date: '', name: '', half: false, yearly: false };
    h += '<div class="sp"></div><div class="eqbox"><h3 style="margin:0 0 4px">' + (hf.key ? 'Tatili düzelt' : 'Tatil ekle') + '</h3>';
    h += fld({ id: 'hDate', label: 'Tarih', input: '<input type="date" id="hDate" value="' + esc(hf.date) + '">', hint: 'Tatil günü.', help: '<p>"Her yıl" işaretlersen sadece gün ve ay kullanılır.</p><div class="ex"><b>Örnek:</b> 2028 Kurban Bayramı 1. günü.</div>' });
    h += fld({ id: 'hName', label: 'Adı', input: '<input type="text" id="hName" maxlength="80" placeholder="Örn. Kurban Bayramı 1. gün" value="' + esc(hf.name) + '">', hint: 'Listede ve kayıtta görünecek ad.', help: '<p>İstediğin adı yazabilirsin.</p><div class="ex"><b>Örnek:</b> Ramazan Bayramı arifesi.</div>' });
    h += '<label class="check"><input type="checkbox" id="hHalf"' + (hf.half ? ' checked' : '') + '> Yarım gün (' + esc(s.halfHolidayStart) + '\'ten sonrası tatil)</label>';
    h += '<label class="check"><input type="checkbox" id="hYearly"' + (hf.yearly ? ' checked' : '') + '> Her yıl aynı gün</label>';
    h += '<div class="btns ' + (hf.key ? 'two' : '') + '">' + (hf.key ? '<button type="button" class="btn line" id="hCancel">Vazgeç</button>' : '') + '<button type="button" class="btn" id="hSave">' + (hf.key ? 'Güncelle' : 'Tatili ekle') + '</button></div></div>';
    h += '<div class="sp"></div><button type="button" class="btn ghost wide" id="hReset">Eksik varsayılan tatilleri geri ekle</button>';
    h += '</div></details>';
    return h;
  }

  var ADV = [
    ['hourlyDivisor', 'Saat ücreti böleni', 'Saat ücreti = aylık maaş ÷ bu sayı.', '<p>Aylık 225 saat çalışma kabul edilir (haftalık 45 saat × 5).</p><div class="ex"><b>Örnek:</b> 30.000 ÷ 225 = 133,33 TL saat ücreti.</div>'],
    ['otMultiplier', 'Mesai katsayısı', 'Mesai saat ücreti = saat ücreti × bu sayı.', '<p>Kanunda fazla çalışma %50 zamlı ödenir: 1,5.</p><div class="ex"><b>Örnek:</b> 133,33 × 1,5 = 200 TL.</div>'],
    ['dailyDivisor', 'Günlük ücret böleni', 'Günlük ücret = aylık maaş ÷ bu sayı.', '<p>Pazar ve tatil eklerinde kullanılır.</p><div class="ex"><b>Örnek:</b> 30.000 ÷ 30 = 1.000 TL.</div>'],
    ['weeklyLimit', 'Haftalık normal çalışma (saat)', 'Haftada bundan fazlası mesaidir.', '<div class="ex"><b>Örnek:</b> Haftada 58,5 saat net çalıştıysan 58,5 − 45 = 13,5 saat mesai.</div>'],
    ['dailyLimit', 'Günlük sınır (saat)', 'Günde bunu aşan kısım da mesai sayılabilir; aşınca uyarır.', '<p>Haftalık mesai, "45\'i aşan" ile "günlerde 11\'i aşan kısımların toplamı"ndan büyük olanıdır.</p><div class="ex"><b>Örnek:</b> Bir gün 13,5 saat net çalıştıysan 2,5 saati 11\'i aşar.</div>'],
    ['specialFree', 'Pazar/tatilde 45\'e katılmayan saat', 'Pazar ve tatilde ilk bu kadar saat 45 hesabına girmez; fazlası mesaidir.', '<p>Yarım gün tatilde bunun yarısı kullanılır.</p><div class="ex"><b>Örnek:</b> Pazar 8 saat net çalıştıysan 8 − 7,5 = 0,5 saat mesai.</div>'],
    ['sundayBonus', 'Pazar eki (günlük ücret katı)', 'Pazar çalışınca eklenen günlük ücret sayısı.', '<div class="ex"><b>Örnek:</b> Günlük ücret 1.000 TL ise pazar çalışması için +1.500 TL.</div>'],
    ['holidayBonus', 'Resmi tatil eki (günlük ücret katı)', 'Resmi tatilde çalışınca eklenen günlük ücret sayısı.', '<div class="ex"><b>Örnek:</b> Günlük ücret 1.000 TL ise 29 Ekim\'de çalışma için +1.000 TL.</div>'],
    ['halfHolidayBonus', 'Yarım gün tatil eki', 'Arife gibi yarım günlerde, tatil kısmında çalışınca eklenen.', '<div class="ex"><b>Örnek:</b> 28 Ekim 13:00\'ten sonra çalıştıysan +500 TL (günlük 1.000 ise).</div>'],
    ['halfHolidayStart', 'Yarım gün tatilin başladığı saat', 'Yarım gün tatilde bu saatten sonrası tatil sayılır.', '<div class="ex"><b>Örnek:</b> 13:00. 08:30–17:30 çalıştıysan 13:00 sonrası kısım tatil çalışmasıdır.</div>', 'time'],
    ['contractHours', 'Sözleşmede dahilse düşülecek saat', 'Sözleşme anahtarı açıkken her haftadan düşülen mesai saati.', '<p>Yılda 270 saat ÷ 52 hafta ≈ 5,2.</p>'],
    ['yearlyLimit', 'Yıllık mesai sınırı (saat)', 'Bir yılda bundan fazla mesai olunca uyarır.', '<div class="ex"><b>Örnek:</b> 270. Özet ekranında yıl çubuğu bununla dolar.</div>']
  ];
  function advancedBox() {
    var s = S();
    var h = '<details class="box" id="advBox"><summary><span class="ico">' + ic('sliders') + '</span>Gelişmiş hesap ayarları</summary><div class="in"><p class="hint">Hepsi kanundaki genel kurallara göre hazır gelir. Gerekmedikçe değiştirme.</p>';
    ADV.forEach(function (a) {
      var kind = a[4] || 'num';
      h += fld({ id: 'adv-' + a[0], label: a[1], input: '<input type="text"' + (kind === 'time' ? ' inputmode="numeric"' : ' inputmode="decimal"') + ' id="adv-' + a[0] + '" data-set="' + a[0] + '" data-kind="' + kind + '" value="' + esc(kind === 'num' ? n(s[a[0]]) : s[a[0]]) + '">', hint: a[2], help: a[3] });
    });
    h += fld({ label: 'Haftalık mesaiyi yarım saate yuvarla', input: '<label class="check"><span class="switch"><input type="checkbox" data-set="rounding" data-kind="bool"' + (s.rounding ? ' checked' : '') + '><span></span></span><span>' + (s.rounding ? 'Açık' : 'Kapalı') + '</span></label>',
      hint: '30 dakikaya kadar artık yarım saat, fazlası 1 saat sayılır.', help: '<div class="ex"><b>Örnek:</b> 13 sa 10 dk → 13,5 saat; 13 sa 40 dk → 14 saat.</div>' });
    var rows = s.breaks.map(function (b, i) {
      return '<div class="brk-row"><input type="text" inputmode="numeric" data-brk="' + i + '" data-bk="upTo" value="' + minToHM(b.upTo) + '" aria-label="En fazla süre"><input type="text" inputmode="numeric" data-brk="' + i + '" data-bk="min" value="' + b.min + '" aria-label="Mola dakika"><button type="button" class="ib red" data-brk-del="' + i + '" aria-label="Satırı sil">' + ic('trash') + '</button></div>';
    }).join('');
    h += fld({ label: 'Mola tablosu', input: '<div class="brk-row" style="margin:0"><b class="small">İşte kalınan en fazla (sa:dk)</b><b class="small">Mola (dk)</b><span></span></div>' + rows +
      '<div class="brk-row"><span class="small"><b>Daha uzunsa</b></span><input type="text" inputmode="numeric" id="brkAbove" value="' + s.breakAbove + '" aria-label="Daha uzunsa mola"><span></span></div><button type="button" class="btn sec small" id="brkAdd">' + ic('plus') + 'Satır ekle</button>',
      hint: 'İşte kalınan süreye göre otomatik mola. Sınır dahildir.',
      help: breakHelp(true) + '<div class="ex"><b>Örnek:</b> 08:30–21:30 = tam 13 saat → 120 dk.</div>' });
    h += '<div class="sp"></div><button type="button" class="btn red wide" id="advReset">Hesap ayarlarını varsayılana döndür</button></div></details>';
    return h;
  }

  function bindSettings() {
    var s = S();
    $$('[data-theme-set]').forEach(function (b) { b.onclick = function () { s.theme = b.getAttribute('data-theme-set'); save(); applyTheme(); render(); }; });
    $$('[data-set]').forEach(function (el) {
      el.addEventListener('change', function () {
        var k = el.getAttribute('data-set'), kind = el.getAttribute('data-kind'), v;
        if (kind === 'bool') v = el.checked;
        else if (kind === 'time') {
          v = el.value.trim() ? C.normTime(el.value) : '';
          if (v === null || (v === '' && k !== 'defaultIn')) { alert('Saat anlaşılmadı. Örnek: 01:00'); el.value = s[k]; return; }
          el.value = v;
        } else if (kind === 'date') v = el.value;
        else {
          v = C.num(el.value, NaN);
          if (!isFinite(v) || v < 0 || (v === 0 && ['hourlyDivisor', 'dailyDivisor'].indexOf(k) >= 0)) { alert('Geçerli bir sayı yaz.'); el.value = n(s[k]); return; }
        }
        s[k] = v; save();
        toast('Kaydedildi.');
        if (kind === 'bool') { var adv = $('#advBox') && $('#advBox').open; render(); if (adv) $('#advBox').open = true; }
      });
    });
    var sn = $('#salNew'); if (sn) sn.onclick = function () { salForm = { i: -1, from: s.salaries.length ? today() : (s.startDate || today()), bank: '', cash: '' }; render(); setTimeout(function () { $('#salFrom').scrollIntoView({ block: 'center' }); }, 40); };
    var ss = $('#salSave');
    if (ss) ss.onclick = function () {
      var x = { from: $('#salFrom').value, bank: $('#salBank').value, cash: $('#salCash').value };
      var bank = x.bank.trim() ? C.num(x.bank, NaN) : 0, cash = x.cash.trim() ? C.num(x.cash, NaN) : 0;
      if (!C.isISO(x.from)) { alert('Geçerli olduğu tarihi seç.'); return; }
      if (!isFinite(bank) || bank < 0 || !isFinite(cash) || cash < 0) { alert('Tutarları sayı olarak yaz. Örnek: 30000'); return; }
      if (bank + cash <= 0) { alert('Bankaya yatan ya da elden tutardan en az birini yaz.'); return; }
      var i = salForm ? salForm.i : -1;
      var same = s.salaries.findIndex(function (y, j) { return y.from === x.from && j !== i; });
      if (same >= 0) { if (!confirm(C.fmtDate(x.from) + ' tarihli maaş zaten var. Yerine yazılsın mı?')) return; s.salaries.splice(same, 1); if (i > same) i--; }
      var rec = { from: x.from, bank: bank, cash: cash };
      if (i >= 0) s.salaries[i] = rec; else s.salaries.push(rec);
      C.sortSalaries(s);
      salForm = null; save(); buzz(); render(); toast('Maaş kaydedildi.');
    };
    var sc = $('#salCancel'); if (sc) sc.onclick = function () { salForm = null; render(); };
    $$('[data-sal-edit]').forEach(function (b) {
      b.onclick = function () { var i = +b.getAttribute('data-sal-edit'), x = s.salaries[i]; salForm = { i: i, from: x.from, bank: String(x.bank), cash: x.cash ? String(x.cash) : '' }; render(); setTimeout(function () { $('#salFrom').scrollIntoView({ block: 'center' }); }, 40); };
    });
    $$('[data-sal-del]').forEach(function (b) {
      b.onclick = function () {
        var i = +b.getAttribute('data-sal-del'), x = s.salaries[i];
        if (!confirm(C.fmtDate(x.from) + ' tarihli maaş silinsin mi?')) return;
        s.salaries.splice(i, 1); salForm = null; save(); render();
        toast('Maaş silindi.', 'Geri al', function () { s.salaries.push(x); C.sortSalaries(s); save(); render(); });
      };
    });
    var H = D.holidays;
    function reopenHol() { render(); $('#holBox').open = true; }
    function findHol(key) {
      var t = key.split('|');
      if (t[0] === 'f') { var i = H.fixed.findIndex(function (x) { return x.md === t[1]; }); return { list: H.fixed, i: i }; }
      var j = H.dated.findIndex(function (x) { return x.date === t[1]; }); return { list: H.dated, i: j };
    }
    $$('[data-hol-del]').forEach(function (b) {
      b.onclick = function () {
        var f = findHol(b.getAttribute('data-hol-del')); if (f.i < 0) return;
        var x = f.list[f.i];
        if (!confirm('"' + x.name + '" tatil listesinden silinsin mi?')) return;
        f.list.splice(f.i, 1); save(); reopenHol();
        toast('Tatil silindi.', 'Geri al', function () { f.list.push(x); save(); reopenHol(); });
      };
    });
    $$('[data-hol-edit]').forEach(function (b) {
      b.onclick = function () {
        var key = b.getAttribute('data-hol-edit'), f = findHol(key); if (f.i < 0) return;
        var x = f.list[f.i];
        holForm = { key: key, date: x.date || (today().slice(0, 4) + '-' + x.md), name: x.name, half: !!x.half, yearly: !!x.md };
        render(); setTimeout(function () { $('#hDate').scrollIntoView({ block: 'center' }); }, 40);
      };
    });
    $('#hSave').onclick = function () {
      var date = $('#hDate').value, name = $('#hName').value.trim() || 'Tatil', half = $('#hHalf').checked, yearly = $('#hYearly').checked;
      if (!C.isISO(date)) { alert('Tarih seç.'); return; }
      if (holForm && holForm.key) { var f = findHol(holForm.key); if (f.i >= 0) f.list.splice(f.i, 1); }
      if (yearly) { var md = date.slice(5); H.fixed = H.fixed.filter(function (x) { return x.md !== md; }); H.fixed.push({ md: md, name: name, half: half }); }
      else { H.dated = H.dated.filter(function (x) { return x.date !== date; }); H.dated.push({ date: date, name: name, half: half }); }
      holForm = null; save(); reopenHol(); toast('Tatil kaydedildi.');
    };
    var hc = $('#hCancel'); if (hc) hc.onclick = function () { holForm = null; reopenHol(); };
    $('#hReset').onclick = function () {
      var def = C.defaultHolidays(), added = 0;
      def.fixed.forEach(function (x) { if (!H.fixed.some(function (y) { return y.md === x.md; })) { H.fixed.push(x); added++; } });
      def.dated.forEach(function (x) { if (!H.dated.some(function (y) { return y.date === x.date; })) { H.dated.push(x); added++; } });
      save(); reopenHol(); toast(added ? added + ' tatil geri eklendi.' : 'Eksik tatil yok.');
    };
    function reopenAdv() { render(); $('#advBox').open = true; }
    function saveBreaks() {
      var rows = [], bad = false;
      $$('[data-brk][data-bk="upTo"]').forEach(function (el) {
        var i = el.getAttribute('data-brk'), up = parseHM(el.value), mn = C.num($('[data-brk="' + i + '"][data-bk="min"]').value, NaN);
        if (up == null || !isFinite(mn) || up <= 0 || mn < 0) bad = true; else rows.push({ upTo: up, min: Math.round(mn) });
      });
      var above = C.num($('#brkAbove').value, NaN);
      if (bad || !isFinite(above) || above < 0) { alert('Mola tablosunda anlaşılmayan değer var. Süreyi 7:30, molayı 30 gibi yaz.'); reopenAdv(); return; }
      rows.sort(function (a, b) { return a.upTo - b.upTo; });
      s.breaks = rows; s.breakAbove = Math.round(above); save(); toast('Mola tablosu kaydedildi.');
    }
    $$('[data-brk]').forEach(function (el) { el.addEventListener('change', saveBreaks); });
    $('#brkAbove').addEventListener('change', saveBreaks);
    $$('[data-brk-del]').forEach(function (b) { b.onclick = function () { s.breaks.splice(+b.getAttribute('data-brk-del'), 1); save(); reopenAdv(); }; });
    $('#brkAdd').onclick = function () { var last = s.breaks.length ? s.breaks[s.breaks.length - 1].upTo : 0; s.breaks.push({ upTo: last + 60, min: s.breakAbove }); save(); reopenAdv(); };
    $('#advReset').onclick = function () {
      if (!confirm('Hesap ayarları (225, 1,5, 45, 11, mola tablosu…) varsayılana dönsün mü? Maaş, tarih ve kayıtlar değişmez.')) return;
      var d = C.DEFAULT_SETTINGS;
      ADV.forEach(function (a) { s[a[0]] = d[a[0]]; });
      s.rounding = d.rounding; s.breaks = C.clone(d.breaks); s.breakAbove = d.breakAbove;
      save(); render(); toast('Varsayılana döndü.');
    };
    $('#obAgain').onclick = function () { D.onboarded = false; ob = null; save(); go('#/hosgeldin'); };
  }

  /* ================= NASIL HESAPLANIYOR ================= */
  VIEWS.nasil = function () {
    var s = S(), R1 = C.rates(s, 30000), cur = C.salaryOn(D, today());
    function sec(i, title, body, open) { return '<details' + (open ? ' open' : '') + '><summary><span class="n">' + i + '</span>' + title + '</summary><div class="body">' + body + '</div></details>'; }
    function fx(parts) { return '<div class="formula">' + parts.map(function (p) { return ['=', '−', '×', '÷', '+'].indexOf(p) >= 0 ? '<i>' + p + '</i>' : p.charAt(0) === '!' ? '<span class="r">' + p.slice(1) + '</span>' : '<span>' + p + '</span>'; }).join('') + '</div>'; }
    var h = '<section class="card"><div class="sec-h"><span class="ico">' + ic('calc') + '</span><h2>Nasıl hesaplanıyor?</h2></div><p class="sub" style="margin:6px 0 12px">Bütün kurallar, sade dille. Rakamlar Ayarlar\'daki değerlerden gelir; başlığa dokununca açılır.</p>' +
      '<div class="alert">' + ic('shield') + '<div>' + R.DISCLAIMER + ' Kesin bilgi için avukata, sendikaya ya da ALO 170\'e danış.</div></div></section>';
    var b = '';
    var u = fx(['Saat ücreti', '=', 'maaş', '÷', n(s.hourlyDivisor)]) + fx(['Mesai saat ücreti', '=', 'saat ücreti', '×', n(s.otMultiplier)]) + fx(['Günlük ücret', '=', 'maaş', '÷', n(s.dailyDivisor)]) +
      '<div class="ex"><b>Örnek (maaş 30.000 TL):</b> saat ücreti ' + tl(R1.hourly) + ', mesai saati ' + tl(R1.ot) + ', günlük ' + tl(R1.daily) + '.</div>';
    if (cur) { var Rf = C.rates(s, cur.bank + cur.cash), Rb = C.rates(s, cur.bank); u += '<div class="ex"><b>Senin bugünkü maaşınla:</b><br>Elden dahil: mesai saati ' + tl(Rf.ot) + ', günlük ' + tl(Rf.daily) + '<br>Sadece banka: mesai saati ' + tl(Rb.ot) + ', günlük ' + tl(Rb.daily) + '</div>'; }
    b += sec(1, 'Ücretler', u, true);
    b += sec(2, 'Elden dahil / sadece banka', '<p>Her sonuç iki kez hesaplanır: maaş = <b>banka + elden</b> ("elden dahil") ve maaş = <b>yalnız banka</b> ("sadece banka"). Hak, gerçekte ödenen ücretin tamamı üzerinden hesaplanır; elden kısmı ispatlayamazsan alt sınır "sadece banka" olur.</p>');
    b += sec(3, 'Maaş değişikliği', '<p>Maaşlar tarihli girilir. Her gün, o tarihte geçerli olan maaşla hesaplanır. İlk maaş satırından önceki günler için ilk maaş kullanılır.</p>');
    b += sec(4, 'Günlük süre ve mola', fx(['İşte kalınan', '=', 'çıkış', '−', 'giriş']) + '<p>Çıkış girişten küçükse ertesi gün sayılır (08:30 → 01:30 = 17 saat). Gece yarısını geçen çalışma, işe girilen güne yazılır.</p>' +
      '<p>Mola kendiliğinden düşülür (her kayıtta elle değiştirilebilir):</p>' + breakHelp(true) + fx(['İşte kalınan', '−', 'mola', '=', '!Net çalışma']) +
      '<div class="ex"><b>Örnek:</b> 08:30–17:30 = 9 saat − 1 saat mola = <b>8 saat net</b>. 08:30–22:00 = 13,5 saat − 2 saat = <b>11,5 saat net</b>.</div>');
    b += sec(5, 'Haftalık mesai', '<p>Hafta <b>Pazartesi–Pazar</b>dır. Haftanın mesaisi şu ikisinden <b>büyük olanıdır</b>:</p>' +
      fx(['haftalık net', '−', n(s.weeklyLimit)]) + '<p class="center mute" style="margin:0">ya da</p>' + fx(['günlerin ' + n(s.dailyLimit) + ' saati aşan kısımlarının toplamı']) +
      '<div class="ex"><b>Örnek 1:</b> Giriş 08:30; Pzt, Sal, Per çıkış 17:30 (8\'er saat), Çar, Cum, Cmt çıkış 22:00 (11,5\'er saat). Hafta 58,5 saat → 58,5 − 45 = <b>13,5 saat</b>; 11\'i aşanlar 3 × 0,5 = 1,5. Büyük olan 13,5 saat. 30.000 TL maaşla 13,5 × 200 = <b>2.700 TL</b>.</div>' +
      '<div class="ex"><b>Örnek 2:</b> Sadece Çar, Cum, Cmt 08:30–00:00 (13,5\'er saat net). Hafta 40,5 saat, 45\'i aşmıyor; ama her gün 2,5 saat 11\'i aşıyor: 3 × 2,5 = <b>7,5 saat</b> mesai.</div>');
    b += sec(6, 'Yarım saate yuvarlama', '<p>' + (s.rounding ? 'Haftalık mesaide 30 dakikaya kadar artık <b>yarım saat</b>, 30 dakikayı aşan artık <b>1 saat</b> sayılır.' : 'Yuvarlama Ayarlar\'da kapalı.') + '</p><div class="ex"><b>Örnek:</b> 13 sa 10 dk → 13,5 saat; 13 sa 40 dk → 14 saat.</div>');
    b += sec(7, 'Pazar', '<p>Pazar çalışınca <b>+' + n(s.sundayBonus) + ' günlük ücret</b> eklenir. Pazarın ilk ' + n(s.specialFree) + ' saati 45 hesabına katılmaz; aşan kısmı doğrudan mesaidir.</p>' +
      '<div class="ex"><b>Örnek:</b> Sadece pazar 08:30–17:30 = 8 saat net. 30.000 TL maaşla: 1,5 × 1.000 = 1.500 TL + (8 − 7,5) = 0,5 saat × 200 = 100 TL → <b>1.600 TL</b>.</div>');
    b += sec(8, 'Resmi tatil', '<p>Tatilde çalışınca <b>+' + n(s.holidayBonus) + ' günlük ücret</b>; yarım günde (arife) <b>+' + n(s.halfHolidayBonus) + '</b>. Saatler pazardaki gibi: ilk ' + n(s.specialFree) + ' saat 45\'e katılmaz, fazlası mesai.</p>' +
      '<p><b>Yarım gün:</b> ' + esc(s.halfHolidayStart) + '\'ten önceki çalışma normal gün gibi sayılır; sonrası tatil çalışmasıdır ve ilk ' + C.fmtNum(s.specialFree / 2) + ' saati 45\'e katılmaz. Mola, iki kısma süreleri oranında bölünür.</p>' +
      '<p>Pazar aynı zamanda resmi tatilse, eki daha yüksek olan <b>pazar</b> sayılır (kayıtta "Gün türü"nden değiştirebilirsin).</p>' +
      '<p>Hazır liste: 1 Ocak, 23 Nisan, 1 Mayıs, 19 Mayıs, 15 Temmuz, 30 Ağustos, 28 Ekim (yarım), 29 Ekim; 2025, 2026 ve 2027 Ramazan ve Kurban bayramları (arifeler yarım). Yeni tatili Ayarlar > Resmi tatiller\'den eklersin.</p>');
    b += sec(9, 'Sözleşmede mesai ücrete dahil', '<p>Ayarlar\'da açıksa (hazır gelen: kapalı) her haftanın mesaisinden <b>' + n(s.contractHours) + ' saat</b> düşülür (yılda 270 ÷ 52 hafta). Bu saatler "mesai saati"nde görünür ama tutara eklenmez. Şu an: <b>' + (s.contractIncluded ? 'açık' : 'kapalı') + '</b>.</p><div class="ex"><b>Örnek:</b> Haftada 13,5 saat mesai → 13,5 − 5,2 = 8,3 saat ücretlendirilir.</div>');
    b += sec(10, 'Aldığım para ve FARK', '<p>Her güne o gün mesai için aldığın parayı yazarsın. Çıkış <b>' + esc(s.lateTime) + '</b>\'i geçerse bu alan kendiliğinden <b>' + C.fmtMoney(s.lateAmount) + ' TL</b> dolar; değiştirebilirsin.</p>' +
      fx(['Yasal hak', '=', 'mesai saati × mesai ücreti', '+', 'pazar/tatil ekleri']) + fx(['!FARK', '=', 'yasal hak', '−', 'aldığım']) + '<p>FARK artıysa eksik ödenmiş görünüyor.</p>');
    b += sec(11, 'Günlere ve aylara dağıtım', '<p>Mesai haftalık hesaplanır. Günlük dökümde gösterebilmek için mesai, 45 saatin dolduğu günden itibaren günlere dağıtılır (11 saat kuralı büyükse 11\'i aşan günlere). Yuvarlama son mesai gününe eklenir; sözleşme düşümü haftanın ilk mesai saatlerinden düşülür. Ay toplamı, o ayın günlerinin toplamıdır; iki aya bölünen haftada her gün kendi ayına yazılır.</p>');
    b += sec(12, 'Uyarılar', '<ul><li>Bir günde net çalışma <b>' + n(s.dailyLimit) + ' saati</b> aşarsa uyarır.</li><li>Bir yılda mesai <b>' + n(s.yearlyLimit) + ' saati</b> aşarsa uyarır.</li><li>İzin ve rapor günlerinde saat sayılmaz.</li><li>İşe giriş tarihinden önceki kayıtlar hesaba girmez.</li></ul>');
    b += sec(13, 'Verilerin', '<p>Hesap yok, sunucu yok. Her şey sadece bu telefonda saklanır; internete gönderilmez. Telefon değişirse kaybolmasın diye Rapor ekranından ara ara <b>yedek al</b>.</p>');
    h += '<div class="how">' + b + '</div>' + disclaimer();
    app.innerHTML = h;
  };

  /* ================= Başlangıç ================= */
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferredInstall = e;
    var r = route().name; if (r === 'ozet' || r === 'rapor') render();
  });
  window.addEventListener('appinstalled', function () { deferredInstall = null; });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    var hadController = !!navigator.serviceWorker.controller, reloading = false;
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      function showUpdate(w) {
        $('#update').hidden = false;
        $('#updateBtn').onclick = function () { w.postMessage('skipWaiting'); };
      }
      if (reg.waiting && hadController) showUpdate(reg.waiting);
      reg.addEventListener('updatefound', function () {
        var w = reg.installing;
        if (w) w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w); });
      });
      setInterval(function () { reg.update().catch(function () {}); }, 60 * 60 * 1000);
    }).catch(function () {});
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || reloading) return;
      reloading = true; location.reload();
    });
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && route().name === 'ozet' && !sheetOpen) render(); });

  applyTheme();
  var q = new URLSearchParams(location.search).get('hizli');
  if (q) history.replaceState(null, '', location.pathname + '#/ozet');
  if (q && !D.onboarded) { D.onboarded = true; save(); }
  render();
  if (q === 'giris') quickIn();
  else if (q === 'cikis') quickOut();
})();
