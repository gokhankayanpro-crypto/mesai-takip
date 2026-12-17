/* Mesai Takip — arayüz. Veriler yalnızca bu telefonda (localStorage) saklanır. */
(function () {
  'use strict';
  var C = window.MesaiCalc, R = window.MesaiReports;
  var KEY = 'mesai-takip/v1';
  var app = document.getElementById('app');
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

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

  /* ================= Yardımcılar ================= */
  function today() { return C.todayISO(); }
  function nowHM() { var d = new Date(); return C.pad(d.getHours()) + ':' + C.pad(d.getMinutes()); }
  function ymOf(iso) { return iso.slice(0, 7); }
  function addMonths(ym, n) {
    var y = +ym.slice(0, 4), m = +ym.slice(5) + n;
    while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; }
    return y + '-' + C.pad(m);
  }
  function hrs(min) { return C.fmtHours(min) + ' sa'; }
  function hrsX(min) { return C.fmtHours(min) + ' sa' + (min % 30 ? ' (' + C.fmtHM(min) + ')' : ''); }
  function tl(x) { return C.fmtMoney(x) + ' TL'; }
  function n(x) { return C.fmtNum(x); }
  function shortDate(iso) { return C.DAY_SHORT[C.weekday(iso)] + ' ' + iso.slice(8) + '.' + iso.slice(5, 7); }
  function rangeText(a, b) {
    var ma = +a.slice(5, 7), mb = +b.slice(5, 7);
    if (a.slice(0, 7) === b.slice(0, 7)) return +a.slice(8) + '–' + +b.slice(8) + ' ' + C.MONTHS[mb - 1];
    return +a.slice(8) + ' ' + C.MONTHS[ma - 1] + ' – ' + +b.slice(8) + ' ' + C.MONTHS[mb - 1];
  }
  function minToHM(min) { return Math.floor(min / 60) + ':' + C.pad(min % 60); }
  function parseHM(str) { // "4:00" -> 240, "7,5" -> 450
    var s = String(str || '').trim(); if (!s) return null;
    var m = s.match(/^(\d{1,2})[:.](\d{2})$/);
    if (m) return +m[1] * 60 + +m[2];
    var v = C.num(s, NaN); return isFinite(v) ? Math.round(v * 60) : null;
  }
  function typeLabel(t) { return C.TYPE_LABEL[t] || t; }
  var seq = 0;

  /* "?" düğmeli alan */
  function fld(o) {
    var hid = 'h' + (++seq);
    return '<div class="fld' + (o.cls ? ' ' + o.cls : '') + '"' + (o.attr || '') + '>' +
      '<div class="fld-head">' + (o.id ? '<label for="' + o.id + '">' + o.label + '</label>' : '<span class="lab">' + o.label + '</span>') +
      (o.help ? '<button type="button" class="q" aria-expanded="false" aria-controls="' + hid + '" aria-label="' + esc(o.label.replace(/<[^>]+>/g, '')) + ': örnekli açıklama">?</button>' : '') +
      '</div>' + (o.input || '') +
      (o.hint ? '<p class="hint"' + (o.hintId ? ' id="' + o.hintId + '"' : '') + '>' + o.hint + '</p>' : '') +
      (o.help ? '<div class="help" id="' + hid + '" hidden>' + o.help + '</div>' : '') + '</div>';
  }
  function qHelp(html) {
    var hid = 'h' + (++seq);
    return { btn: '<button type="button" class="q" aria-expanded="false" aria-controls="' + hid + '" aria-label="Açıklama">?</button>', box: '<div class="help" id="' + hid + '" hidden>' + html + '</div>' };
  }
  document.addEventListener('click', function (e) {
    var q = e.target.closest('.q');
    if (q) {
      var box = document.getElementById(q.getAttribute('aria-controls'));
      if (box) { box.hidden = !box.hidden; q.setAttribute('aria-expanded', String(!box.hidden)); }
      return;
    }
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
  function setHash(h) { history.replaceState(null, '', h); }
  var VIEWS = {};
  function render() {
    var r = route();
    $$('.nav a').forEach(function (a) { a.setAttribute('aria-current', a.getAttribute('data-tab') === r.name ? 'page' : 'false'); });
    (VIEWS[r.name] || VIEWS.ozet)(r);
  }
  window.addEventListener('hashchange', function () { render(); window.scrollTo(0, 0); });

  /* ================= Ortak parçalar ================= */
  function sumTable(T) {
    function cls(x) { return x > 0.005 ? 'pos' : x < -0.005 ? 'neg' : ''; }
    return '<table class="sum"><thead><tr><th></th><th>Elden dahil</th><th>Sadece banka</th></tr></thead><tbody>' +
      '<tr><td>Çalışma saati</td><td colspan="2">' + hrs(T.net) + '</td></tr>' +
      '<tr><td>Mesai saati</td><td colspan="2">' + hrs(T.otWorked) + (T.otIncluded ? '<br><small class="mute">' + hrs(T.otIncluded) + ' ücrete dahil sayıldı</small>' : '') + '</td></tr>' +
      '<tr><td>Yasal hak</td><td>' + tl(T.full.legal) + '</td><td>' + tl(T.bank.legal) + '</td></tr>' +
      '<tr><td>Aldığım</td><td>' + tl(T.paid) + '</td><td>' + tl(T.paid) + '</td></tr>' +
      '<tr class="fark"><td>FARK</td><td class="' + cls(T.full.diff) + '">' + tl(T.full.diff) + '</td><td class="' + cls(T.bank.diff) + '">' + tl(T.bank.diff) + '</td></tr>' +
      '</tbody></table>';
  }
  function sumHelp() {
    return '<p><b>Çalışma saati:</b> molalar düşülmüş net çalışma.</p>' +
      '<p><b>Mesai saati:</b> haftalık kurala göre fazla çalışma (yarım saate yuvarlanmış).</p>' +
      '<p><b>Yasal hak:</b> mesai saati × mesai saat ücreti + pazar/tatil ekleri. "Elden dahil" banka + elden maaşla, "sadece banka" yalnız bankaya yatan maaşla hesaplanır.</p>' +
      '<p><b>Aldığım:</b> günlük kayıtlara yazdığın mesai paraları.</p>' +
      '<p><b>FARK:</b> yasal hak − aldığım. <span style="color:var(--red)">Kırmızı (artı)</span> ise eksik ödenmiş görünüyor; <span style="color:var(--ok)">yeşil (eksi)</span> ise hakkından fazla almışsın.</p>' +
      '<p><b>Örnek:</b> Yasal hak 4.050 TL, aldığın 3.000 TL ise FARK 1.050 TL.</p>';
  }
  function disclaimer() { return '<p class="disc">' + R.DISCLAIMER + ' Bilgi için ALO 170.</p>'; }
  function noSalaryAlert() {
    return S().salaries.length ? '' : '<div class="alert"><b>Maaş girilmedi.</b> Saatler hesaplanır ama tutarlar 0 görünür. <button class="btn small wide" data-go="#/ayarlar">Ayarlar\'dan maaşı gir</button></div>';
  }

  /* ================= ÖZET ================= */
  var deferredInstall = null;
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  VIEWS.ozet = function () {
    var t = today(), st = S(), cache = {};
    var mon = C.mondayOf(t), sun = C.addDays(mon, 6);
    var wk = C.computePeriod(D, mon, sun, cache).totals;
    var ym = ymOf(t);
    var mo = C.computePeriod(D, C.monthStart(ym), C.monthEnd(ym), cache).totals;
    var keys = Object.keys(D.days).sort();
    var from = st.startDate || keys[0] || '';
    var to = keys.length && keys[keys.length - 1] > t ? keys[keys.length - 1] : t;
    var all = from && from <= to ? C.computePeriod(D, from, to, cache).totals : null;
    var yr = t.slice(0, 4), yt = C.computePeriod(D, yr + '-01-01', yr + '-12-31', cache).totals;

    var h = '';
    // Bugün
    var rec = D.days[t], dy = C.computeDay(D, t);
    var yIso = C.addDays(t, -1), yRec = D.days[yIso];
    var yOpen = yRec && yRec.in && !yRec.out;
    var status;
    if (rec && (rec.type === 'izin' || rec.type === 'rapor')) status = '<div class="stat">' + typeLabel(rec.type) + ' günü</div>';
    else if (rec && rec.in) {
      status = '<div class="stat"><span>Giriş <b>' + esc(rec.in) + '</b></span><span>Çıkış <b>' + (rec.out ? esc(rec.out) : '—') + '</b></span>' +
        (dy.worked ? '<span>Net <b>' + C.fmtHours(dy.net) + '</b> sa' + (dy.net % 30 ? ' <small>(' + C.fmtHM(dy.net) + ')</small>' : '') + '</span>' : '') + '</div>';
    } else if (yOpen) status = '<div class="stat">Dün ' + esc(yRec.in) + '\'da girdin, çıkış yazılmadı.</div>';
    else status = '<div class="stat">Bugün için kayıt yok.</div>';
    h += '<section class="card today"><h2>Bugün</h2><p class="sub">' + C.fmtDateLong(t) + (dy.type !== 'normal' ? ' · ' + typeLabel(dy.type) : '') + '</p>' + status +
      '<div class="btns two"><button class="btn big" id="qIn">İşe geldim</button><button class="btn big" id="qOut">Çıkıyorum</button></div>' +
      '<p style="margin:12px 0 0"><a class="link" href="#/kayit/' + t + '">Saatleri elle yaz / düzelt →</a></p></section>';

    // Uyarılar
    var al = '';
    if (!st.salaries.length) al += noSalaryAlert();
    if (!st.startDate) al += '<div class="alert info"><b>İşe giriş tarihini</b> Ayarlar\'a yazarsan "işe girişten beri" toplamı ondan başlar. <button class="btn small wide sec" data-go="#/ayarlar">Ayarlar</button></div>';
    if (yt.otWorked > st.yearlyLimit * 60) al += '<div class="alert red"><b>' + yr + ' yılında mesai ' + hrs(yt.otWorked) + '.</b> Yıllık ' + n(st.yearlyLimit) + ' saat sınırı aşıldı.</div>';
    if (wk.overDailyDays.length) al += '<div class="alert red"><b>Bu hafta ' + wk.overDailyDays.length + ' gün ' + n(st.dailyLimit) + ' saati aştın:</b> ' + wk.overDailyDays.map(shortDate).join(', ') + '. Günlük çalışma ' + n(st.dailyLimit) + ' saati geçemez.</div>';
    var open = keys.filter(function (k) { var r = D.days[k]; return r.in && !r.out && k !== t && !(k === yIso) && r.type !== 'izin' && r.type !== 'rapor'; });
    if (open.length) al += '<div class="alert"><b>Çıkışı yazılmamış gün:</b> ' + open.slice(-5).map(function (k) { return '<a href="#/kayit/' + k + '">' + shortDate(k) + '</a>'; }).join(', ') + '</div>';
    if (keys.length >= 3) {
      var lb = D.lastBackup, age = lb ? Math.round((Date.parse(t) - Date.parse(lb)) / 86400000) : null;
      if (age === null || age >= 14) al += '<div class="alert info"><b>' + (age === null ? 'Hiç yedek almadın.' : 'Son yedek ' + age + ' gün önce.') + '</b> Telefon değişir ya da bozulursa kayıtlar kaybolmasın. <button class="btn small wide sec" data-go="#/rapor">Yedek al</button></div>';
    }
    if (!standalone && deferredInstall) al += '<div class="alert info"><b>Ana ekrana ekle:</b> uygulama gibi açılır, internetsiz çalışır. <button class="btn small wide" id="instBtn">Ana ekrana ekle</button></div>';
    h += al;

    var hp = qHelp(sumHelp());
    function card(title, dates, T, link, withHelp) {
      return '<section class="card"><div class="period"><h2>' + title + '</h2>' + (withHelp ? hp.btn : '') + '</div>' +
        '<p class="sub">' + dates + '</p>' + (withHelp ? hp.box : '') + sumTable(T) +
        (link ? '<p style="margin:8px 0 0"><a class="btn ghost" href="' + link + '">Gün gün döküm →</a></p>' : '') + '</section>';
    }
    h += card('Bu hafta', rangeText(mon, sun) + ' (Pzt–Paz)', wk, '#/dokum/' + ymOf(mon) + '/' + mon, true);
    h += card('Bu ay', C.fmtMonth(ym), mo, '#/dokum/' + ym, false);
    if (all) h += card('İşe girişten beri', C.fmtDate(from) + ' – ' + C.fmtDate(to) + (st.startDate ? '' : ' (ilk kayıttan)'), all, null, false);

    var pct = Math.min(100, yt.otWorked / (st.yearlyLimit * 60) * 100);
    h += '<section class="card"><div class="period"><h2>' + yr + ' yılı mesai</h2><span class="dates">sınır ' + n(st.yearlyLimit) + ' saat</span></div>' +
      '<p style="margin:6px 0"><b>' + hrs(yt.otWorked) + '</b> / ' + n(st.yearlyLimit) + ' sa</p>' +
      '<div style="height:14px;background:var(--well);border-radius:99px;overflow:hidden;border:1px solid var(--line)"><div style="height:100%;width:' + pct.toFixed(1) + '%;background:' + (pct >= 100 ? 'var(--red)' : 'var(--pri)') + '"></div></div></section>';
    h += disclaimer();
    app.innerHTML = h;
    $('#qIn').onclick = quickIn;
    $('#qOut').onclick = quickOut;
    var ib = $('#instBtn'); if (ib) ib.onclick = doInstall;
  };

  function blankRec() { return { in: '', out: '', brk: null, type: 'auto', paid: 0, note: '' }; }
  function quickIn() {
    var t = today(), now = nowHM(), r = D.days[t];
    if (r && r.in && !confirm('Bugün için giriş zaten ' + r.in + '. ' + now + ' ile değiştirilsin mi?')) return;
    D.days[t] = Object.assign(blankRec(), r || {}, { in: now });
    if (D.days[t].type === 'izin' || D.days[t].type === 'rapor') D.days[t].type = 'auto';
    save(); render();
    toast('Giriş ' + now + ' kaydedildi.', 'Düzelt', function () { go('#/kayit/' + t); });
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
    var d = C.computeDay(D, target);
    var filled = false;
    if (d.late && !(+rec.paid > 0) && S().lateAmount) { rec.paid = S().lateAmount; filled = true; }
    save(); render();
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
  function typeHelp() {
    var s = S();
    return '<p><b>Otomatik:</b> tarihten bulunur (pazar, resmi tatil ya da normal).</p>' +
      '<p><b>Normal:</b> Pazartesi–Cumartesi iş günü.</p>' +
      '<p><b>Pazar:</b> +' + n(s.sundayBonus) + ' günlük ücret. İlk ' + n(s.specialFree) + ' saat 45 saate katılmaz, fazlası mesaidir.</p>' +
      '<p><b>Resmi tatil:</b> +' + n(s.holidayBonus) + ' günlük ücret. Saatler pazardaki gibi.</p>' +
      '<p><b>Yarım gün tatil:</b> arife gibi; ' + esc(s.halfHolidayStart) + '\'ten sonrası tatil sayılır, +' + n(s.halfHolidayBonus) + ' günlük ücret.</p>' +
      '<p><b>İzin / Rapor:</b> çalışılmayan gün; saat hesaba girmez.</p>' +
      '<p><b>Örnek:</b> 29 Ekim\'de çalıştıysan "Otomatik" bırak; kendisi "Resmi tatil" sayar. Yıllık izindeysen "İzin" seç.</p>';
  }
  function breakHelp() {
    var s = S(), rows = s.breaks.map(function (b, i) {
      var lo = i ? s.breaks[i - 1].upTo + 1 : 0;
      return '<tr><td>' + (i ? minToHM(lo) + ' – ' + minToHM(b.upTo) : minToHM(b.upTo) + ' ve altı') + '</td><td>' + b.min + ' dk</td></tr>';
    }).join('');
    var last = s.breaks.length ? s.breaks[s.breaks.length - 1].upTo : 0;
    rows += '<tr><td>' + minToHM(last + 1) + ' ve üstü</td><td>' + s.breakAbove + ' dk</td></tr>';
    return '<p>İşte kalınan süreye (giriş–çıkış arası, saat:dakika) göre mola:</p><table class="tbl"><tr><th>İşte kalınan</th><th>Mola</th></tr>' + rows + '</table>' +
      '<p><b>Örnek:</b> 08:30–22:00 = 13,5 saat işte kalınmış → 120 dk mola düşülür → net 11,5 saat.</p>' +
      '<p>Gerçekte daha az ya da çok mola verdiysen kendi dakikanı yaz. "Otomatiğe dön" ile geri alırsın.</p>';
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
    var opts = [['auto', 'Otomatik (' + typeLabel(at) + ')'], ['normal', 'Normal'], ['pazar', 'Pazar'], ['tatil', 'Resmi tatil (tam gün)'], ['yarim', 'Resmi tatil (yarım gün)'], ['izin', 'İzin'], ['rapor', 'Rapor']]
      .map(function (o) { return '<option value="' + o[0] + '"' + (f.type === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
    var h = '<div class="seg"><button type="button" aria-pressed="true">Tek gün</button><button type="button" aria-pressed="false" data-go="#/kayit/hafta/' + C.mondayOf(iso) + '">Haftayı toplu gir</button></div>';
    h += '<section class="card"><h2>' + (f.exists ? 'Kaydı düzelt' : 'Yeni kayıt') + ' <span class="badge' + (f.dirty ? ' warn' : f.exists ? '' : ' gray') + '" id="fState">' +
      (f.dirty ? 'Kaydedilmedi' : f.exists ? 'Kayıtlı' : 'Boş') + '</span></h2>' +
      '<p class="sub">' + C.fmtDateLong(iso) + (hol ? ' · ' + esc(hol.name) : '') + '</p>';
    h += fld({ id: 'fDate', label: 'Tarih', input: '<div class="inp"><input type="date" id="fDate" value="' + iso + '" required><button type="button" class="btn sec now" id="fToday">Bugün</button></div>' +
      '<div class="grid2"><button type="button" class="btn ghost" id="fPrev">◀ Önceki gün</button><button type="button" class="btn ghost" id="fNext">Sonraki gün ▶</button></div>',
      hint: 'Çalıştığın gün. Gece yarısını geçsen de işe girdiğin günü seç.',
      help: '<p>Pazar ve resmi tatiller bu tarihten kendiliğinden anlaşılır.</p><p><b>Örnek:</b> 14 Aralık Pazartesi 08:30\'da girip 15 Aralık gecesi 01:30\'da çıktıysan tarih <b>14 Aralık</b> olur; çıkışa 01:30 yazarsın.</p>' });
    h += fld({ id: 'fType', label: 'Gün türü', input: '<select id="fType">' + opts + '</select>',
      hint: '"Otomatik" tarihten bulur. İzin ve rapor günlerini sen seç.', help: typeHelp() });
    h += '<div id="timeBox">';
    h += fld({ id: 'fIn', label: 'Giriş saati', input: '<div class="inp"><input type="text" class="time" id="fIn" inputmode="numeric" autocomplete="off" placeholder="08:30" value="' + esc(f.in) + '"><button type="button" class="btn sec now" data-now="fIn">Şimdi</button></div>',
      hint: 'İşe girdiğin saat. "Şimdi" şu anki saati yazar.', hintId: 'fInHint',
      help: '<p>İki nokta yazmana gerek yok: <b>830</b> → 08:30, <b>1745</b> → 17:45, <b>8</b> → 08:00. 8.30 ya da 8,30 da olur.</p><p><b>Örnek:</b> Sabah 08:30\'da girdiysen 830 yaz.</p>' });
    h += fld({ id: 'fOut', label: 'Çıkış saati', input: '<div class="inp"><input type="text" class="time" id="fOut" inputmode="numeric" autocomplete="off" placeholder="17:30" value="' + esc(f.out) + '"><button type="button" class="btn sec now" data-now="fOut">Şimdi</button></div>',
      hint: 'İşten çıktığın saat. Girişten küçükse ertesi gün sayılır.', hintId: 'fOutHint',
      help: '<p><b>Örnek:</b> Giriş 08:30, çıkış 01:30 → çıkış ertesi gece 01:30 sayılır; işte 17 saat kalmışsın.</p><p>Çıkış ' + esc(s.lateTime) + '\'i geçerse "Aldığım mesai parası" kendiliğinden ' + C.fmtMoney(s.lateAmount) + ' TL olur; istersen değiştirirsin.</p><p>Çıkışı henüz bilmiyorsan boş bırakıp kaydedebilirsin.</p>' });
    h += fld({ id: 'fBrk', label: 'Mola (dk) <span class="badge" id="brkBadge">otomatik</span>', input: '<div class="inp"><input type="text" id="fBrk" inputmode="numeric" autocomplete="off" value="' + esc(f.brk) + '"><button type="button" class="btn sec now" id="brkAuto">Otomatiğe dön</button></div>',
      hint: 'Düşülecek mola. İşte kalınan süreye göre kendiliğinden gelir; değiştirebilirsin.', help: breakHelp() });
    h += '</div>';
    h += fld({ id: 'fPaid', label: 'Aldığım mesai parası (TL)', input: '<input type="text" id="fPaid" inputmode="decimal" autocomplete="off" placeholder="0" value="' + esc(f.paid) + '">',
      hint: 'O gün mesai için eline geçen para (elden ya da bordroda).', hintId: 'fPaidHint',
      help: '<p>"Aldığım" ve "FARK" bundan hesaplanır.</p><p><b>Örnek:</b> Gece kaldığın için ' + C.fmtMoney(s.lateAmount || 3000) + ' TL verdilerse ' + (s.lateAmount || 3000) + ' yaz. Hiç almadıysan boş bırak. Ay sonunda toplu bir mesai parası aldıysan tamamını tek bir günün kaydına yazabilirsin.</p>' });
    h += fld({ id: 'fNote', label: 'Not', input: '<textarea id="fNote" maxlength="2000" placeholder="Neden kaldınız, kimler vardı…">' + esc(f.note) + '</textarea>',
      hint: 'İstediğin açıklama: neden kaldınız, kimler vardı.',
      help: '<p>Notlar PDF ve Excel raporunda da çıkar; ileride hatırlamana yardım eder.</p><p><b>Örnek:</b> "Yıl sonu sayımı. Depo ekibi de kaldı. Servis yoktu, taksiyle döndüm."</p>' });
    h += '<div class="preview" id="preview" aria-live="polite"></div><div class="sp"></div>';
    h += '<div class="btns"><button type="button" class="btn big wide" id="fSave">Kaydet</button>' +
      (f.exists ? '<button type="button" class="btn red wide" id="fDel">Bu günün kaydını sil</button>' : '') + '</div></section>';

    // Haftanın günleri
    var mon = C.mondayOf(iso), chips = '';
    for (var i = 0; i < 7; i++) {
      var di = C.addDays(mon, i), dd = C.computeDay(D, di), rr = D.days[di];
      var st = !rr ? '—' : (dd.type === 'izin' || dd.type === 'rapor') ? typeLabel(dd.type) : dd.open ? 'açık' : dd.worked ? C.fmtHours(dd.net) + ' sa' : '•';
      chips += '<button type="button" class="btn small ' + (di === iso ? '' : 'sec') + '" data-day="' + di + '" style="flex:1 1 30%">' + shortDate(di) + '<br>' + st + '</button>';
    }
    h += '<section class="card"><h2>Bu haftanın günleri</h2><p class="sub">' + rangeText(mon, C.addDays(mon, 6)) + ' · dokununca o güne geçer</p><div class="row">' + chips + '</div>' +
      '<p style="margin:10px 0 0"><a class="btn ghost" href="#/dokum/' + ymOf(iso) + '/' + mon + '">Bu haftanın dökümü →</a></p></section>';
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
    function dirty() { form.dirty = true; var b = $('#fState'); if (b) { b.textContent = 'Kaydedilmedi'; b.className = 'badge warn'; } }
    $('#fDate').addEventListener('change', function () { switchDay(this.value); });
    $('#fToday').onclick = function () { switchDay(today()); };
    $('#fPrev').onclick = function () { switchDay(C.addDays(form.date, -1)); };
    $('#fNext').onclick = function () { switchDay(C.addDays(form.date, 1)); };
    $('#fType').addEventListener('change', function () { form.type = this.value; dirty(); updatePreview(); });
    ['fIn', 'fOut'].forEach(function (id) {
      var el = $('#' + id), key = id === 'fIn' ? 'in' : 'out';
      el.addEventListener('input', function () { form[key] = el.value; dirty(); updatePreview(); });
      el.addEventListener('blur', function () { var t = C.normTime(el.value); if (t) { el.value = t; form[key] = t; } updatePreview(); });
    });
    $$('[data-now]').forEach(function (b) {
      b.onclick = function () { var id = b.getAttribute('data-now'), el = $('#' + id), v = nowHM(); el.value = v; form[id === 'fIn' ? 'in' : 'out'] = v; dirty(); updatePreview(); };
    });
    $('#fBrk').addEventListener('input', function () { form.brk = this.value; form.brkManual = this.value.trim() !== ''; dirty(); updatePreview(); });
    $('#brkAuto').onclick = function () { form.brk = ''; form.brkManual = false; dirty(); updatePreview(); };
    $('#fPaid').addEventListener('input', function () { form.paid = this.value; form.paidManual = true; form.paidAuto = false; dirty(); updatePreview(); });
    $('#fNote').addEventListener('input', function () { form.note = this.value; dirty(); });
    $('#fSave').onclick = saveForm;
    var del = $('#fDel'); if (del) del.onclick = deleteDay;
    $$('[data-day]').forEach(function (b) { b.onclick = function () { switchDay(b.getAttribute('data-day')); }; });
  }

  function updatePreview() {
    if (!form || !$('#preview')) return;
    var s = S(), td = tempData(), d = C.computeDay(td, form.date);
    var off = d.type === 'izin' || d.type === 'rapor';
    $('#timeBox').hidden = off;
    // saat doğrulama
    [['fIn', 'in', 'fInHint', 'İşe girdiğin saat. "Şimdi" şu anki saati yazar.'], ['fOut', 'out', 'fOutHint', 'İşten çıktığın saat. Girişten küçükse ertesi gün sayılır.']].forEach(function (x) {
      var el = $('#' + x[0]), hint = $('#' + x[2]), v = String(form[x[1]] || '').trim(), okT = !v || C.normTime(v);
      el.classList.toggle('bad', !okT);
      hint.innerHTML = okT ? x[3] : '<b style="color:var(--red)">Saat anlaşılmadı. Örnek: 08:30 ya da 0830</b>';
    });
    // mola
    var bIn = $('#fBrk'), badge = $('#brkBadge');
    if (!form.brkManual) { bIn.value = d.gross > 0 ? String(d.brkAuto) : ''; badge.textContent = 'otomatik'; badge.className = 'badge'; $('#brkAuto').hidden = true; }
    else { badge.textContent = 'elle (otomatik: ' + d.brkAuto + ' dk)'; badge.className = 'badge warn'; $('#brkAuto').hidden = false; }
    // geç çıkış parası
    if (!form.paidManual) {
      if (d.late && s.lateAmount) { form.paid = String(s.lateAmount); form.paidAuto = true; }
      else if (form.paidAuto) { form.paid = ''; form.paidAuto = false; }
      $('#fPaid').value = form.paid;
    }
    $('#fPaidHint').innerHTML = form.paidAuto ? '<b>Çıkış ' + esc(s.lateTime) + '\'i geçtiği için ' + C.fmtMoney(s.lateAmount) + ' TL kendiliğinden yazıldı.</b> Değiştirebilirsin.' : 'O gün mesai için eline geçen para (elden ya da bordroda).';

    var p = '';
    if (off) p = '<p><b>' + typeLabel(d.type) + ' günü:</b> çalışma saati hesaba girmez.</p>';
    else if (d.inMin == null) p = '<p>Giriş saatini yaz; süre, mola ve net burada görünür.</p>';
    else if (d.open) p = '<p>Çıkış yazılmadı. Böyle kaydedebilirsin; çıkışı sonra eklersin. Çıkış girilene kadar bu gün hesaba girmez.</p>';
    else {
      var w = C.computeWeek(td, C.mondayOf(form.date)), wd = w.days.filter(function (x) { return x.iso === form.date; })[0];
      p += '<div class="line"><span>İşte kalınan</span><span>' + C.minToTime(d.inMin) + ' → ' + C.minToTime(d.outMin) + (d.nextDay ? ' (ertesi gün)' : '') + ' = ' + C.fmtHM(d.gross) + '</span></div>';
      p += '<div class="line"><span>Mola</span><span>− ' + d.brk + ' dk' + (d.brkManual ? ' (elle)' : '') + '</span></div>';
      p += '<div class="line"><span>Net çalışma</span><span class="net">' + C.fmtHours(d.net) + ' sa</span>' + (d.net % 30 ? '<span class="small mute">' + C.fmtHM(d.net) + '</span>' : '') + '</div>';
      if (d.type === 'pazar' || d.type === 'tatil' || d.type === 'yarim') {
        p += '<div class="line"><span>' + typeLabel(d.type) + ' eki</span><span>+' + n(d.bonus) + ' günlük ücret</span></div>';
        if (d.type === 'yarim') p += '<div class="line"><span>' + esc(s.halfHolidayStart) + ' sonrası (tatil kısmı)</span><span>' + hrs(d.netSpec) + '</span></div>';
        p += '<div class="line"><span>45\'e katılmayan ilk ' + C.fmtHours(d.specFree) + ' sa sonrası mesai</span><span>' + hrs(d.specExcess) + '</span></div>';
      }
      p += '<div class="line"><span>Bu güne düşen mesai</span><span>' + hrs(wd.otWorked) + '</span></div>';
      p += '<div class="line"><span>Bu günün hakkı (elden dahil / banka)</span><span>' + tl(wd.full.legal) + ' / ' + C.fmtMoney(wd.bank.legal) + '</span></div>';
      if (d.overDaily) p += '<p class="alert red" style="margin:8px 0 0"><b>Günde ' + n(s.dailyLimit) + ' saati aştın.</b> Günlük çalışma ' + n(s.dailyLimit) + ' saati geçemez.</p>';
      p += '<p class="small mute" style="margin:8px 0 0">Bu hafta (' + rangeText(w.monday, w.sunday) + '), bu kayıtla: net ' + hrs(w.totals.net) + ' · mesai ' + hrs(w.final) + ' · hak ' + tl(w.totals.full.legal) + ' / ' + tl(w.totals.bank.legal) + '. Mesai haftalık hesaplanır; günlere dağıtımı Döküm\'de görürsün.</p>';
    }
    if (d.excluded) p = '<p class="alert"><b>Bu tarih işe giriş tarihinden (' + C.fmtDate(s.startDate) + ') önce;</b> hesaba katılmaz.</p>' + p;
    $('#preview').innerHTML = p;
  }

  function saveForm() {
    var f = form, off = f.type === 'izin' || f.type === 'rapor';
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
    loadForm(iso);
    render();
    var d = C.computeDay(D, iso);
    toast('Kaydedildi' + (d.worked ? ': net ' + hrsX(d.net) : '') + '.', 'Sonraki gün ▶', function () { switchDay(C.addDays(iso, 1)); });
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
    h += '<section class="card"><h2>Haftayı toplu gir</h2><p class="sub">Geçmiş haftaları hızlıca girmek için. Mola, tutar ve notlar günün kendi kaydından düzeltilir.</p>';
    h += '<div class="nav3"><button type="button" class="arrow" id="bPrev" aria-label="Önceki hafta">◀</button><div class="mid">' + rangeText(mon, C.addDays(mon, 6)) + '<br><small class="mute">' + mon.slice(0, 4) + '</small></div><button type="button" class="arrow" id="bNext" aria-label="Sonraki hafta">▶</button></div>';
    var fill = qHelp('<p>Yazdığın saat, <b>girişi boş olan</b> günlere yazılır. Çalışmadığın günlerin çıkışını boş bırak; o günler kaydedilmez.</p><p><b>Örnek:</b> 08:30 yazıp "Uygula"ya bas, sonra her günün sadece çıkışını yaz.</p>');
    h += '<div class="fld"><div class="fld-head"><span class="lab">Boş girişlere yaz</span>' + fill.btn + '</div><div class="inp"><input type="text" class="time" id="bFill" inputmode="numeric" placeholder="08:30" value="' + esc(s.defaultIn || '') + '"><button type="button" class="btn sec now" id="bFillBtn">Uygula</button></div><p class="hint">Hep aynı saatte giriyorsan bir kerede doldurur.</p>' + fill.box + '</div>';
    h += '<div class="bulk"><div class="brow" style="border:0;padding-bottom:0"><span></span><b class="center">Giriş</b><b class="center">Çıkış</b></div>';
    bulk.rows.forEach(function (row, i) {
      var at = C.autoType(D, row.iso), hol = C.holidayOn(D, row.iso);
      var opts = [['auto', 'Otomatik (' + typeLabel(at) + ')'], ['normal', 'Normal'], ['pazar', 'Pazar'], ['tatil', 'Resmi tatil'], ['yarim', 'Yarım gün tatil'], ['izin', 'İzin'], ['rapor', 'Rapor']]
        .map(function (o) { return '<option value="' + o[0] + '"' + (row.type === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
      h += '<div class="brow"><div class="bd">' + C.DAY_SHORT[C.weekday(row.iso)] + ' ' + row.iso.slice(8) + '.' + row.iso.slice(5, 7) + (hol ? '<small>' + esc(hol.name) + '</small>' : at === 'pazar' ? '<small>Pazar</small>' : '') + '</div>' +
        '<input type="text" class="time" inputmode="numeric" data-b="' + i + '" data-k="in" placeholder="—" value="' + esc(row.in) + '" aria-label="' + C.DAY_NAMES[C.weekday(row.iso)] + ' giriş">' +
        '<input type="text" class="time" inputmode="numeric" data-b="' + i + '" data-k="out" placeholder="—" value="' + esc(row.out) + '" aria-label="' + C.DAY_NAMES[C.weekday(row.iso)] + ' çıkış">' +
        '<span></span><select data-b="' + i + '" data-k="type" aria-label="Gün türü">' + opts + '</select></div>';
    });
    h += '</div><div class="sp"></div><div class="preview" id="bPrev2"></div><div class="sp"></div><button type="button" class="btn big wide" id="bSave">Haftayı kaydet</button></section>';
    h += disclaimer();
    app.innerHTML = h;

    $('#bPrev').onclick = function () { go('#/kayit/hafta/' + C.addDays(mon, -7)); };
    $('#bNext').onclick = function () { go('#/kayit/hafta/' + C.addDays(mon, 7)); };
    $('#bFillBtn').onclick = function () {
      var t = C.normTime($('#bFill').value);
      if (!t) { alert('Saat anlaşılmadı. Örnek: 08:30'); return; }
      bulk.rows.forEach(function (row) { if (!String(row.in).trim() && row.type !== 'izin' && row.type !== 'rapor') row.in = t; });
      $$('[data-k="in"]').forEach(function (el) { el.value = bulk.rows[+el.getAttribute('data-b')].in; });
      bulkPreview();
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
      var off = row.type === 'izin' || row.type === 'rapor';
      if ((String(row.in).trim() && !a) || (String(row.out).trim() && !b)) { errors.push(shortDate(row.iso) + ': saat anlaşılmadı'); return; }
      if (!off && !b && !(old && old.out)) {
        // çıkış yoksa: önceki kayıt varsa sadece giriş/tür güncellenir, yoksa kaydedilmez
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
    var p = errs.length ? '<p class="alert red" style="margin:0 0 8px">' + errs.map(esc).join('<br>') + '</p>' : '';
    p += '<b>Bu haftanın sonucu (kaydedince):</b>' + sumTable(w.totals);
    p += '<p class="small mute" style="margin:6px 0 0">' + esc(R.weekCalcText(w)) + '</p>';
    $('#bPrev2').innerHTML = p;
  }
  function saveBulk() {
    var td = Object.assign({}, D, { days: Object.assign({}, D.days) });
    var errs = bulkApply(td);
    if (errs.length) { alert('Düzeltilmesi gereken satırlar var:\n' + errs.join('\n')); return; }
    var before = D.days;
    D.days = td.days;
    if (!save()) { D.days = before; return; }
    var mon = bulk.monday; bulk = null; form = null;
    go('#/dokum/' + ymOf(mon) + '/' + mon);
    toast('Hafta kaydedildi.', 'Geri al', function () { D.days = before; save(); render(); });
  }

  /* ================= DÖKÜM ================= */
  VIEWS.dokum = function (r) {
    var ym = /^\d{4}-\d{2}$/.test(r.a) ? r.a : ymOf(today());
    var focus = C.isISO(r.b) ? r.b : '';
    var from = C.monthStart(ym), to = C.monthEnd(ym), s = S();
    var P = C.computePeriod(D, from, to);
    var h = '<div class="nav3"><button type="button" class="arrow" data-go="#/dokum/' + addMonths(ym, -1) + '" aria-label="Önceki ay">◀</button><div class="mid">' + C.fmtMonth(ym) + '</div><button type="button" class="arrow" data-go="#/dokum/' + addMonths(ym, 1) + '" aria-label="Sonraki ay">▶</button></div>';
    var hp = qHelp(sumHelp() + '<p>Hafta Pazartesi başlar. Ayın başına ya da sonuna taşan haftaların hesabı haftanın tamamına göre yapılır; ay toplamına yalnızca bu ayın günleri girer.</p>');
    h += '<section class="card"><div class="period"><h2>Ay toplamı</h2>' + hp.btn + '</div><p class="sub">' + C.fmtMonth(ym) + '</p>' + hp.box + sumTable(P.totals);
    if (P.totals.overDailyDays.length) h += '<p class="alert red" style="margin:10px 0 0"><b>' + n(s.dailyLimit) + ' saati aşan ' + P.totals.overDailyDays.length + ' gün:</b> ' + P.totals.overDailyDays.map(shortDate).join(', ') + '</p>';
    h += '</section>' + noSalaryAlert();
    P.weeks.forEach(function (w) { h += weekCard(w, from, to, focus); });
    h += '<div class="btns two"><a class="btn sec" href="#/rapor/' + ym + '">Excel / PDF rapor</a><a class="btn sec" href="#/kayit">Yeni kayıt</a></div>';
    h += disclaimer();
    app.innerHTML = h;
    $$('[data-edit]').forEach(function (b) { b.onclick = function () { go('#/kayit/' + b.getAttribute('data-edit')); }; });
    if (focus) { var el = document.getElementById('w-' + C.mondayOf(focus)); if (el) setTimeout(function () { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); }, 30); }
  };

  function weekCard(w, from, to, focus) {
    var T = w.totals, s = S();
    var any = w.days.some(function (d) { return d.rec; });
    var h = '<section class="card week" id="w-' + w.monday + '"><header><h3>' + rangeText(w.monday, w.sunday) + '</h3>' +
      '<div class="wsum"><span>Net <b>' + hrs(T.net) + '</b></span><span>Mesai <b>' + hrs(w.final + w.deduction) + '</b></span><span>Hak <b>' + tl(T.full.legal) + '</b> / ' + C.fmtMoney(T.bank.legal) + '</span>' +
      '<span>Aldığım <b>' + tl(T.paid) + '</b></span><span>Fark <b style="color:' + (T.full.diff > 0.005 ? 'var(--red)' : 'inherit') + '">' + tl(T.full.diff) + '</b> / ' + C.fmtMoney(T.bank.diff) + '</span></div></header>';
    if (!any) {
      h += '<div class="day empty">Bu hafta kayıt yok. <a href="#/kayit/hafta/' + w.monday + '">Haftayı toplu gir →</a></div></section>';
      return h;
    }
    w.days.forEach(function (d) {
      var out = d.iso < from || d.iso > to;
      var cls = 'day' + (out ? ' out' : '') + (!d.rec ? ' empty' : '');
      var badges = '';
      if (d.type !== 'normal') badges += '<span class="badge' + (d.type === 'izin' || d.type === 'rapor' ? ' gray' : '') + '">' + typeLabel(d.type) + '</span>';
      if (d.overDaily) badges += '<span class="badge red">' + n(s.dailyLimit) + ' saati aştı</span>';
      if (d.open) badges += '<span class="badge warn">çıkış yok</span>';
      if (d.late) badges += '<span class="badge warn">' + esc(s.lateTime) + ' sonrası</span>';
      if (d.excluded) badges += '<span class="badge gray">işe girişten önce</span>';
      if (out) badges += '<span class="badge gray">başka ay</span>';
      var body = '';
      if (!d.rec) body = '<div class="money">kayıt yok · eklemek için dokun</div>';
      else if (d.type === 'izin' || d.type === 'rapor') body = '<div class="calc">' + typeLabel(d.type) + ' günü</div>';
      else if (d.open) body = '<div class="calc">' + esc(d.rec.in) + ' giriş · çıkış yazılmadı</div>';
      else if (d.gross > 0) {
        body = '<div class="calc">' + C.minToTime(d.inMin) + '–' + C.minToTime(d.outMin) + (d.nextDay ? ' (+1)' : '') + ' · ' + C.fmtHours(d.gross) + ' − ' + C.fmtHours(d.brk) + ' mola = <b>' + hrsX(d.net) + ' net</b></div>';
      }
      if (d.rec) {
        body += '<div class="money">Mesai ' + hrs(d.otWorked) + (d.otIncluded ? ' (' + hrs(d.otIncluded) + ' ücrete dahil)' : '') + ' · Hak ' + tl(d.full.legal) + ' / ' + C.fmtMoney(d.bank.legal) +
          (d.bonus ? ' (ek ' + C.fmtMoney(d.full.prem) + ')' : '') + ' · Aldığım ' + tl(d.paid) + '</div>';
        if (d.rec.note) body += '<div class="note">' + esc(d.rec.note) + '</div>';
      }
      h += '<button type="button" class="' + cls + '" data-edit="' + d.iso + '"><div class="dh"><b>' + shortDate(d.iso) + '</b>' + badges + '<span class="go" aria-hidden="true">›</span></div>' + body + '</button>';
    });
    // haftalık hesap
    var L = function (a, b) { return '<div class="line"><span>' + a + '</span><span>' + b + '</span></div>'; };
    var c = '';
    c += L('45 hesabına giren net', hrs(w.pool));
    c += L('Haftalık ' + n(s.weeklyLimit) + ' saati aşan', hrs(w.A));
    c += L('Günlerin ' + n(s.dailyLimit) + ' saati aşan kısımları', hrs(w.B));
    c += L('Büyük olan' + (w.method ? ' (' + (w.method === '45' ? n(s.weeklyLimit) + ' saat kuralı' : n(s.dailyLimit) + ' saat kuralı') + ')' : ''), hrs(w.base));
    if (w.direct) c += L('Pazar/tatil: ilk ' + n(s.specialFree) + ' saatten fazlası', '+ ' + hrs(w.direct));
    c += L('Yarım saate yuvarlama', '+ ' + hrs(w.roundDelta));
    if (s.contractIncluded) c += L('Sözleşmede dahil (haftalık ' + n(s.contractHours) + ' sa)', '− ' + hrs(w.deduction));
    c += L('<b>Ödenecek mesai</b>', '<b>' + hrs(w.final) + '</b>');
    c += L('Mesai tutarı (elden dahil / banka)', tl(T.full.ot) + ' / ' + C.fmtMoney(T.bank.ot));
    if (T.full.prem) c += L('Pazar/tatil ekleri', tl(T.full.prem) + ' / ' + C.fmtMoney(T.bank.prem));
    c += L('<b>Yasal hak</b>', '<b>' + tl(T.full.legal) + '</b> / ' + C.fmtMoney(T.bank.legal));
    c += L('Aldığım', tl(T.paid));
    c += L('<b>FARK</b>', '<b>' + tl(T.full.diff) + '</b> / ' + C.fmtMoney(T.bank.diff));
    var openW = focus && C.mondayOf(focus) === w.monday;
    h += '<details class="wcalc"' + (openW ? ' open' : '') + '><summary>Bu haftanın hesabı</summary>' + c +
      '<p class="small mute" style="margin:8px 0 0">Mesai, 45 saatin dolduğu günlere (11 saat kuralı büyükse 11\'i aşan günlere) dağıtılır; yuvarlama son mesai gününe eklenir.</p></details></section>';
    return h;
  }

  /* ================= RAPOR & YEDEK ================= */
  VIEWS.rapor = function (r) {
    var ym = /^\d{4}-\d{2}$/.test(r.a) ? r.a : ymOf(today());
    var T = C.computePeriod(D, C.monthStart(ym), C.monthEnd(ym)).totals;
    var csvName = 'mesai-takip-' + ym + '.csv', pdfName = 'mesai-takip-' + ym + '.pdf';
    var shareCsv = canShareFile(csvName, 'text/csv'), sharePdf = canShareFile(pdfName, 'application/pdf');
    var h = '<section class="card"><h2>Aylık rapor</h2><p class="sub">Excel\'de açılan tablo (CSV) ya da yazdırılabilir PDF.</p>' +
      '<div class="nav3"><button type="button" class="arrow" data-go="#/rapor/' + addMonths(ym, -1) + '" aria-label="Önceki ay">◀</button><div class="mid">' + C.fmtMonth(ym) + '</div><button type="button" class="arrow" data-go="#/rapor/' + addMonths(ym, 1) + '" aria-label="Sonraki ay">▶</button></div>' +
      '<p class="small" style="margin:10px 0">Bu ay: net ' + hrs(T.net) + ' · mesai ' + hrs(T.otWorked) + ' · hak ' + tl(T.full.legal) + ' / ' + tl(T.bank.legal) + ' · fark ' + tl(T.full.diff) + '</p>' +
      '<div class="btns"><button type="button" class="btn big" id="rPdf">PDF indir</button>' + (sharePdf ? '<button type="button" class="btn sec" id="rPdfS">PDF\'i paylaş (WhatsApp, e-posta…)</button>' : '') +
      '<button type="button" class="btn big sec" id="rCsv">Excel (CSV) indir</button>' + (shareCsv ? '<button type="button" class="btn sec" id="rCsvS">Excel dosyasını paylaş</button>' : '') + '</div>' +
      '<p class="hint" style="margin-top:8px">İnen dosya telefonun "İndirilenler" klasörüne gider. PDF\'te her gün, her haftanın hesabı ve notların olur.</p></section>';

    var lb = D.lastBackup;
    var shareB = canShareFile('mesai-takip-yedek.txt', 'text/plain');
    var bh = qHelp('<p>Yedek, bütün kayıtlarını ve ayarlarını tek bir dosyada toplar. Telefon değişirse, sıfırlanırsa ya da uygulamayı silersen bu dosyayla geri yüklersin.</p><p><b>Örnek:</b> Her ay sonunda "Yedeği paylaş"a basıp kendine WhatsApp\'tan ya da e-postayla gönder. Yeni telefonda uygulamayı aç, "Yedek yükle"ye bas, o dosyayı seç.</p><p>Yedek dosyasında maaşın ve notların da vardır; kimseyle paylaşma.</p>');
    h += '<section class="card"><div class="period"><h2>Yedek</h2>' + bh.btn + '</div><p class="sub">Veriler sadece bu telefonda. ' + (lb ? 'Son yedek: <b>' + C.fmtDate(lb) + '</b>' : '<b>Henüz yedek alınmadı.</b>') + '</p>' + bh.box +
      '<div class="btns"><button type="button" class="btn" id="bDown">Yedek dosyası indir</button>' + (shareB ? '<button type="button" class="btn sec" id="bShare">Yedeği paylaş (kendine gönder)</button>' : '') +
      '<button type="button" class="btn sec" id="bLoad">Yedek yükle</button><input type="file" id="bFile" hidden></div>' +
      '<p class="hint" style="margin-top:8px">Yedek yüklenince bu telefondaki kayıtların yerini yedektekiler alır.</p></section>';

    h += '<section class="card"><h2>Telefona kur</h2>' + (standalone ? '<p>Uygulama ana ekranda kurulu. İnternetsiz de çalışır.</p>' :
      (deferredInstall ? '<button type="button" class="btn wide" id="instBtn2">Ana ekrana ekle</button>' : '') +
      '<p class="hint" style="margin-top:8px">Düğme yoksa: Chrome\'da sağ üstteki <b>⋮</b> menüsüne dokun → <b>Ana ekrana ekle</b> (ya da <b>Uygulamayı yükle</b>) → <b>Ekle</b>.</p>') + '</section>';

    h += '<details class="box"><summary>Tüm verileri sil</summary><div class="in"><p>Bütün kayıtlar ve ayarlar bu telefondan silinir. Önce yedek almanı öneririm.</p><button type="button" class="btn red wide" id="wipe">Her şeyi sil</button></div></details>';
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
        var before = D; D = nd; form = null; bulk = null;
        if (!save()) { D = before; return; }
        render(); toast('Yedek yüklendi: ' + cnt + ' gün.', 'Geri al', function () { D = before; save(); render(); });
      };
      fr.readAsText(file);
    };
    var ib = $('#instBtn2'); if (ib) ib.onclick = doInstall;
    $('#wipe').onclick = function () {
      if (!confirm('Bütün kayıtlar ve ayarlar silinsin mi?')) return;
      if (!confirm('Emin misin? Bu geri alınamaz (yedeğin yoksa).')) return;
      D = C.emptyData(); form = null; bulk = null; save(); go('#/ozet'); toast('Her şey silindi.');
    };
  };

  /* ================= AYARLAR ================= */
  var salForm = null, holForm = null;
  VIEWS.ayarlar = function () {
    var s = S(), h = '';
    // İş bilgileri
    h += '<section class="card"><h2>İş bilgileri</h2>';
    h += fld({ id: 'sStart', label: 'İşe giriş tarihi', input: '<input type="date" id="sStart" data-set="startDate" data-kind="date" value="' + esc(s.startDate) + '">',
      hint: 'İşe başladığın gün. "İşe girişten beri" toplamı buradan başlar.',
      help: '<p>Bu tarihten önceki kayıtlar hesaba katılmaz.</p><p><b>Örnek:</b> 3 Şubat 2025\'te başladıysan 03.02.2025 seç.</p>' });
    h += fld({ id: 'sDefIn', label: 'Her zamanki giriş saati', input: '<input type="text" class="time" id="sDefIn" data-set="defaultIn" data-kind="time" inputmode="numeric" placeholder="boş" value="' + esc(s.defaultIn) + '">',
      hint: 'Yeni kayıtta giriş saati bununla dolar. Boş bırakabilirsin.',
      help: '<p>Hep aynı saatte giriyorsan yaz; geçmiş günleri girerken yalnızca çıkışı yazarsın. Bugün giriş yazmadan "Çıkıyorum"a basarsan bu saat giriş sayılır.</p><p><b>Örnek:</b> 08:30.</p>' });
    h += '</section>';

    // Maaş
    var sh = qHelp('<p><b>Bankaya yatan:</b> hesabına yatan net maaş. <b>Elden:</b> elden verilen net kısım (yoksa 0).</p><p>Sonuçlar iki türlü gösterilir: <b>elden dahil</b> (banka + elden) ve <b>sadece banka</b>.</p><p>Maaş değişince yeni satır ekle; eskisini silme. Her gün, o tarihte geçerli maaşla hesaplanır.</p><p><b>Örnek:</b> 1 Ocak 2026\'dan beri bankaya 30.000, elden 10.000 TL alıyorsan: tarih 01.01.2026, banka 30000, elden 10000. 1 Temmuz\'da zam geldiyse 01.07.2026 tarihli yeni satır eklersin.</p>');
    h += '<section class="card"><div class="period"><h2>Maaş</h2>' + sh.btn + '</div><p class="sub">Her maaş değişikliğini geçerli olduğu tarihle ekle.</p>' + sh.box;
    if (!s.salaries.length) h += '<p class="alert">Henüz maaş yok. Aşağıdan ekle.</p>';
    h += '<div class="list">' + s.salaries.map(function (x, i) {
      var Rf = C.rates(s, x.bank + x.cash);
      return '<div class="li"><div class="t"><b>' + C.fmtDate(x.from) + '</b> tarihinden<small>Banka ' + tl(x.bank) + ' + elden ' + tl(x.cash) + ' = <b>' + tl(x.bank + x.cash) + '</b></small><small>Mesai saati: ' + tl(Rf.ot) + ' (elden dahil) · ' + tl(C.rates(s, x.bank).ot) + ' (banka)</small></div>' +
        '<button type="button" class="edit" data-sal-edit="' + i + '">Düzelt</button><button type="button" class="x" data-sal-del="' + i + '" aria-label="Sil">✕</button></div>';
    }).join('') + '</div>';
    var sf = salForm || { i: -1, from: s.salaries.length ? today() : (s.startDate || today()), bank: '', cash: '' };
    h += '<h3>' + (sf.i >= 0 ? 'Maaşı düzelt' : 'Maaş ekle') + '</h3>';
    h += fld({ id: 'salFrom', label: 'Geçerli olduğu tarih', input: '<input type="date" id="salFrom" value="' + esc(sf.from) + '">', hint: 'Bu maaşın başladığı gün.', help: '<p>Bu tarihten (sonraki maaş satırına kadar) her gün bu maaşla hesaplanır. İlk maaş satırından önceki günlerde de ilk maaş kullanılır.</p><p><b>Örnek:</b> Ocak zammı için 01.01.2027.</p>' });
    h += fld({ id: 'salBank', label: 'Bankaya yatan net maaş (TL)', input: '<input type="text" id="salBank" inputmode="decimal" placeholder="0" value="' + esc(sf.bank) + '">', hint: 'Her ay hesabına yatan net tutar.', help: '<p>Bordroda yazan "net ödenen" ya da hesabına giren tutar.</p><p><b>Örnek:</b> 30.000 TL yatıyorsa 30000 yaz (30.000 de olur).</p>' });
    h += fld({ id: 'salCash', label: 'Elden verilen net maaş (TL)', input: '<input type="text" id="salCash" inputmode="decimal" placeholder="0" value="' + esc(sf.cash) + '">', hint: 'Maaşın elden verilen kısmı. Yoksa boş bırak.', help: '<p>Bankaya yatmayan, elden verilen düzenli maaş kısmı. Mesai için verilen para buraya değil, günlük kayda yazılır.</p><p><b>Örnek:</b> Her ay elden 10.000 TL veriliyorsa 10000.</p>' });
    h += '<div class="btns ' + (sf.i >= 0 ? 'two' : '') + '"><button type="button" class="btn" id="salSave">' + (sf.i >= 0 ? 'Güncelle' : 'Maaşı ekle') + '</button>' + (sf.i >= 0 ? '<button type="button" class="btn sec" id="salCancel">Vazgeç</button>' : '') + '</div>';
    h += '</section>';

    // Mesai kuralları
    h += '<section class="card"><h2>Mesai</h2>';
    h += fld({ label: 'Sözleşmede mesai ücrete dahil', input: '<label class="check"><span class="switch"><input type="checkbox" id="sContract" data-set="contractIncluded" data-kind="bool"' + (s.contractIncluded ? ' checked' : '') + '><span></span></span><span id="sContractTxt">' + (s.contractIncluded ? 'Açık: haftada ' + n(s.contractHours) + ' saat düşülüyor' : 'Kapalı') + '</span></label>',
      hint: 'Sözleşmende "fazla mesai ücrete dahildir" yazıyorsa aç. Bilmiyorsan kapalı bırak.',
      help: '<p>Açıksa her haftanın mesaisinden ' + n(s.contractHours) + ' saat düşülür (yılda 270 saat ÷ 52 hafta ≈ 5,2). Düşülen saatler "mesai saati"nde görünür ama tutara eklenmez.</p><p><b>Örnek:</b> Haftada 13,5 saat mesai varsa 13,5 − 5,2 = 8,3 saat için para hesaplanır.</p>' });
    h += fld({ id: 'sLate', label: 'Geç çıkış saati', input: '<input type="text" class="time" id="sLate" data-set="lateTime" data-kind="time" inputmode="numeric" value="' + esc(s.lateTime) + '">',
      hint: 'Çıkış bu saati geçerse "Aldığım mesai parası" kendiliğinden dolar.',
      help: '<p><b>Örnek:</b> 01:00 yazılıysa 01:15\'te çıktığın gün aldığım para ' + C.fmtMoney(s.lateAmount) + ' TL olarak dolar; 00:45\'te çıktığın gün dolmaz.</p><p>Bu sadece kolaylık; her günün tutarını kayıtta değiştirebilirsin.</p>' });
    h += fld({ id: 'sLateAmt', label: 'Geç çıkış tutarı (TL)', input: '<input type="text" id="sLateAmt" data-set="lateAmount" data-kind="num" inputmode="decimal" value="' + esc(s.lateAmount) + '">',
      hint: 'Geç çıkışta kendiliğinden yazılacak tutar. İşyerin vermiyorsa 0 yaz.',
      help: '<p>Değiştirmek eski kayıtları değiştirmez; yeni girişlerde kullanılır.</p><p><b>Örnek:</b> İşyeri 01:00\'den sonra kalınca 3.000 TL veriyorsa 3000.</p>' });
    h += '</section>';

    // Tatiller
    h += holidaysBox();
    // Gelişmiş
    h += advancedBox();
    h += '<p class="disc">Bu uygulama hesap açmaz, internete veri göndermez. Her şey bu telefonda saklanır.</p>' + disclaimer();
    app.innerHTML = h;
    bindSettings();
  };

  function holidaysBox() {
    var s = S(), H = D.holidays;
    var hh = qHelp('<p>Her yıl aynı gün olanlar (1 Ocak, 23 Nisan…) her yıl kendiliğinden gelir. Bayramlar her yıl değiştiği için tarihle eklenir.</p><p><b>Yarım gün:</b> arife gibi; ' + esc(s.halfHolidayStart) + '\'ten sonrası tatil sayılır.</p><p><b>Örnek:</b> 2028 Ramazan Bayramı açıklanınca her gününü tek tek ekle; arifeyi "yarım gün" işaretle.</p>');
    var years = {};
    H.dated.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (x) { (years[x.date.slice(0, 4)] = years[x.date.slice(0, 4)] || []).push(x); });
    var h = '<details class="box" id="holBox"' + (holForm ? ' open' : '') + '><summary>Resmi tatiller</summary><div class="in">' + hh.btn + hh.box +
      '<p class="hint">Pazar ve tatiller tarihten bulunur. Listede olmayanı ekle, yanlışı sil.</p><h3>Her yıl</h3><div class="list">';
    H.fixed.slice().sort(function (a, b) { return a.md < b.md ? -1 : 1; }).forEach(function (x) {
      var p = x.md.split('-');
      h += '<div class="li"><div class="t"><b>' + +p[1] + ' ' + C.MONTHS[+p[0] - 1] + '</b> ' + esc(x.name) + (x.half ? ' <span class="badge">yarım gün</span>' : '') + '</div>' +
        '<button type="button" class="edit" data-hol-edit="f|' + x.md + '">Düzelt</button><button type="button" class="x" data-hol-del="f|' + x.md + '" aria-label="Sil">✕</button></div>';
    });
    h += '</div>';
    Object.keys(years).sort().forEach(function (y) {
      h += '<h3>' + y + '</h3><div class="list">';
      years[y].forEach(function (x) {
        h += '<div class="li"><div class="t"><b>' + C.fmtDate(x.date).slice(0, 5) + ' ' + C.DAY_SHORT[C.weekday(x.date)] + '</b> ' + esc(x.name) + (x.half ? ' <span class="badge">yarım gün</span>' : '') + '</div>' +
          '<button type="button" class="edit" data-hol-edit="d|' + x.date + '">Düzelt</button><button type="button" class="x" data-hol-del="d|' + x.date + '" aria-label="Sil">✕</button></div>';
      });
      h += '</div>';
    });
    var hf = holForm || { key: '', date: '', name: '', half: false, yearly: false };
    h += '<h3>' + (hf.key ? 'Tatili düzelt' : 'Tatil ekle') + '</h3>';
    h += fld({ id: 'hDate', label: 'Tarih', input: '<input type="date" id="hDate" value="' + esc(hf.date) + '">', hint: 'Tatil günü.', help: '<p>"Her yıl" işaretlersen sadece gün ve ay kullanılır.</p><p><b>Örnek:</b> 2028 Kurban Bayramı 1. günü.</p>' });
    h += fld({ id: 'hName', label: 'Adı', input: '<input type="text" id="hName" maxlength="80" placeholder="Örn. Kurban Bayramı 1. gün" value="' + esc(hf.name) + '">', hint: 'Listede ve kayıtta görünecek ad.', help: '<p>İstediğin adı yazabilirsin.</p><p><b>Örnek:</b> Ramazan Bayramı arifesi.</p>' });
    h += '<label class="check"><input type="checkbox" id="hHalf"' + (hf.half ? ' checked' : '') + '> Yarım gün (' + esc(s.halfHolidayStart) + '\'ten sonrası tatil)</label>';
    h += '<label class="check"><input type="checkbox" id="hYearly"' + (hf.yearly ? ' checked' : '') + '> Her yıl aynı gün</label>';
    h += '<div class="btns ' + (hf.key ? 'two' : '') + '"><button type="button" class="btn" id="hSave">' + (hf.key ? 'Güncelle' : 'Tatili ekle') + '</button>' + (hf.key ? '<button type="button" class="btn sec" id="hCancel">Vazgeç</button>' : '') + '</div>';
    h += '<div class="sp"></div><button type="button" class="btn ghost wide" id="hReset">Eksik varsayılan tatilleri geri ekle</button>';
    h += '</div></details>';
    return h;
  }

  var ADV = [
    ['hourlyDivisor', 'Saat ücreti böleni', 'Saat ücreti = aylık maaş ÷ bu sayı.', '<p>Aylık 225 saat çalışma kabul edilir (haftalık 45 saat × 5).</p><p><b>Örnek:</b> 30.000 ÷ 225 = 133,33 TL saat ücreti.</p>'],
    ['otMultiplier', 'Mesai katsayısı', 'Mesai saat ücreti = saat ücreti × bu sayı.', '<p>Kanunda fazla çalışma %50 zamlı ödenir: 1,5.</p><p><b>Örnek:</b> 133,33 × 1,5 = 200 TL.</p>'],
    ['dailyDivisor', 'Günlük ücret böleni', 'Günlük ücret = aylık maaş ÷ bu sayı.', '<p>Pazar ve tatil eklerinde kullanılır.</p><p><b>Örnek:</b> 30.000 ÷ 30 = 1.000 TL.</p>'],
    ['weeklyLimit', 'Haftalık normal çalışma (saat)', 'Haftada bundan fazlası mesaidir.', '<p><b>Örnek:</b> Haftada 58,5 saat net çalıştıysan 58,5 − 45 = 13,5 saat mesai.</p>'],
    ['dailyLimit', 'Günlük sınır (saat)', 'Günde bunu aşan kısım da mesai sayılabilir; aşınca uyarır.', '<p>Haftalık mesai, "45\'i aşan" ile "günlerde 11\'i aşan kısımların toplamı"ndan büyük olanıdır.</p><p><b>Örnek:</b> Bir gün 13,5 saat net çalıştıysan 2,5 saati 11\'i aşar.</p>'],
    ['specialFree', 'Pazar/tatilde 45\'e katılmayan saat', 'Pazar ve tatilde ilk bu kadar saat 45 hesabına girmez; fazlası mesaidir.', '<p>Yarım gün tatilde bunun yarısı kullanılır.</p><p><b>Örnek:</b> Pazar 8 saat net çalıştıysan 8 − 7,5 = 0,5 saat mesai.</p>'],
    ['sundayBonus', 'Pazar eki (günlük ücret katı)', 'Pazar çalışınca eklenen günlük ücret sayısı.', '<p><b>Örnek:</b> Günlük ücret 1.000 TL ise pazar çalışması için +1.500 TL.</p>'],
    ['holidayBonus', 'Resmi tatil eki (günlük ücret katı)', 'Resmi tatilde çalışınca eklenen günlük ücret sayısı.', '<p><b>Örnek:</b> Günlük ücret 1.000 TL ise 29 Ekim\'de çalışma için +1.000 TL.</p>'],
    ['halfHolidayBonus', 'Yarım gün tatil eki', 'Arife gibi yarım günlerde, tatil kısmında çalışınca eklenen.', '<p><b>Örnek:</b> 28 Ekim 13:00\'ten sonra çalıştıysan +500 TL (günlük 1.000 ise).</p>'],
    ['halfHolidayStart', 'Yarım gün tatilin başladığı saat', 'Yarım gün tatilde bu saatten sonrası tatil sayılır.', '<p><b>Örnek:</b> 13:00. 08:30–17:30 çalıştıysan 13:00 sonrası kısım tatil çalışmasıdır.</p>', 'time'],
    ['contractHours', 'Sözleşmede dahilse düşülecek saat', 'Sözleşme anahtarı açıkken her haftadan düşülen mesai saati.', '<p>Yılda 270 saat ÷ 52 hafta ≈ 5,2.</p>'],
    ['yearlyLimit', 'Yıllık mesai sınırı (saat)', 'Bir yılda bundan fazla mesai olunca uyarır.', '<p><b>Örnek:</b> 270. Özet ekranında yıl çubuğu bununla dolar.</p>']
  ];
  function advancedBox() {
    var s = S();
    var h = '<details class="box" id="advBox"><summary>Gelişmiş hesap ayarları</summary><div class="in"><p class="hint">Hepsi kanundaki genel kurallara göre hazır gelir. Gerekmedikçe değiştirme.</p>';
    ADV.forEach(function (a) {
      var kind = a[4] || 'num';
      h += fld({ id: 'adv-' + a[0], label: a[1], input: '<input type="text"' + (kind === 'time' ? ' class="time" inputmode="numeric"' : ' inputmode="decimal"') + ' id="adv-' + a[0] + '" data-set="' + a[0] + '" data-kind="' + kind + '" value="' + esc(kind === 'num' ? n(s[a[0]]) : s[a[0]]) + '">', hint: a[2], help: a[3] });
    });
    h += fld({ label: 'Haftalık mesaiyi yarım saate yuvarla', input: '<label class="check"><span class="switch"><input type="checkbox" data-set="rounding" data-kind="bool"' + (s.rounding ? ' checked' : '') + '><span></span></span><span>' + (s.rounding ? 'Açık' : 'Kapalı') + '</span></label>',
      hint: '30 dakikaya kadar artık yarım saat, fazlası 1 saat sayılır.', help: '<p><b>Örnek:</b> 13 sa 10 dk → 13,5 saat; 13 sa 40 dk → 14 saat.</p>' });
    var rows = s.breaks.map(function (b, i) {
      return '<div class="brk-row"><input type="text" inputmode="numeric" data-brk="' + i + '" data-bk="upTo" value="' + minToHM(b.upTo) + '" aria-label="En fazla süre"><input type="text" inputmode="numeric" data-brk="' + i + '" data-bk="min" value="' + b.min + '" aria-label="Mola dakika"><button type="button" class="x" data-brk-del="' + i + '" aria-label="Satırı sil">✕</button></div>';
    }).join('');
    h += fld({ label: 'Mola tablosu', input: '<div class="brk-row" style="margin:0"><b class="small">İşte kalınan en fazla (sa:dk)</b><b class="small">Mola (dk)</b><span></span></div>' + rows +
      '<div class="brk-row"><span class="small"><b>Daha uzunsa</b></span><input type="text" inputmode="numeric" id="brkAbove" value="' + s.breakAbove + '" aria-label="Daha uzunsa mola"><span></span></div><button type="button" class="btn sec small" id="brkAdd">Satır ekle</button>',
      hint: 'İşte kalınan süreye göre otomatik mola. Sınır dahildir.',
      help: '<p>Hazır tablo: 4 saate kadar 15 dk; 7,5 saate kadar 30 dk; 11 saate kadar 60 dk; 13 saatten az 90 dk; 13 saat ve üstü 120 dk.</p><p><b>Örnek:</b> 08:30–21:30 = tam 13 saat → 120 dk.</p>' });
    h += '<div class="sp"></div><button type="button" class="btn red wide" id="advReset">Hesap ayarlarını varsayılana döndür</button></div></details>';
    return h;
  }

  function bindSettings() {
    var s = S();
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
        if (kind === 'bool') render();
      });
    });
    // maaş
    function readSal() { return { from: $('#salFrom').value, bank: $('#salBank').value, cash: $('#salCash').value }; }
    $('#salSave').onclick = function () {
      var x = readSal(), bank = C.num(x.bank, NaN), cash = x.cash.trim() ? C.num(x.cash, NaN) : 0;
      if (!C.isISO(x.from)) { alert('Geçerli olduğu tarihi seç.'); return; }
      if (!isFinite(bank) || bank < 0 || !isFinite(cash) || cash < 0) { alert('Tutarları sayı olarak yaz. Örnek: 30000'); return; }
      if (bank + cash <= 0) { alert('Bankaya yatan ya da elden tutardan en az birini yaz.'); return; }
      var i = salForm ? salForm.i : -1;
      var same = s.salaries.findIndex(function (y, j) { return y.from === x.from && j !== i; });
      if (same >= 0) { if (!confirm(C.fmtDate(x.from) + ' tarihli maaş zaten var. Yerine yazılsın mı?')) return; s.salaries.splice(same, 1); if (i > same) i--; }
      var rec = { from: x.from, bank: bank, cash: cash };
      if (i >= 0) s.salaries[i] = rec; else s.salaries.push(rec);
      C.sortSalaries(s);
      if (!s.startDate && s.salaries.length === 1) { /* işe giriş tarihi boşsa dokunma, kullanıcı girer */ }
      salForm = null; save(); render(); toast('Maaş kaydedildi.');
    };
    var sc = $('#salCancel'); if (sc) sc.onclick = function () { salForm = null; render(); };
    $$('[data-sal-edit]').forEach(function (b) {
      b.onclick = function () { var i = +b.getAttribute('data-sal-edit'), x = s.salaries[i]; salForm = { i: i, from: x.from, bank: String(x.bank), cash: x.cash ? String(x.cash) : '' }; render(); setTimeout(function () { $('#salFrom').scrollIntoView({ block: 'center' }); }, 30); };
    });
    $$('[data-sal-del]').forEach(function (b) {
      b.onclick = function () {
        var i = +b.getAttribute('data-sal-del'), x = s.salaries[i];
        if (!confirm(C.fmtDate(x.from) + ' tarihli maaş silinsin mi?')) return;
        s.salaries.splice(i, 1); salForm = null; save(); render();
        toast('Maaş silindi.', 'Geri al', function () { s.salaries.push(x); C.sortSalaries(s); save(); render(); });
      };
    });
    // tatiller
    var H = D.holidays;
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
        f.list.splice(f.i, 1); save(); holForm = holForm || null; render(); $('#holBox').open = true;
        toast('Tatil silindi.', 'Geri al', function () { f.list.push(x); save(); render(); $('#holBox').open = true; });
      };
    });
    $$('[data-hol-edit]').forEach(function (b) {
      b.onclick = function () {
        var key = b.getAttribute('data-hol-edit'), f = findHol(key); if (f.i < 0) return;
        var x = f.list[f.i];
        holForm = { key: key, date: x.date || (today().slice(0, 4) + '-' + x.md), name: x.name, half: !!x.half, yearly: !!x.md };
        render(); setTimeout(function () { $('#hDate').scrollIntoView({ block: 'center' }); }, 30);
      };
    });
    $('#hSave').onclick = function () {
      var date = $('#hDate').value, name = $('#hName').value.trim() || 'Tatil', half = $('#hHalf').checked, yearly = $('#hYearly').checked;
      if (!C.isISO(date)) { alert('Tarih seç.'); return; }
      if (holForm && holForm.key) { var f = findHol(holForm.key); if (f.i >= 0) f.list.splice(f.i, 1); }
      if (yearly) { var md = date.slice(5); H.fixed = H.fixed.filter(function (x) { return x.md !== md; }); H.fixed.push({ md: md, name: name, half: half }); }
      else { H.dated = H.dated.filter(function (x) { return x.date !== date; }); H.dated.push({ date: date, name: name, half: half }); }
      holForm = null; save(); render(); $('#holBox').open = true; toast('Tatil kaydedildi.');
    };
    var hc = $('#hCancel'); if (hc) hc.onclick = function () { holForm = null; render(); $('#holBox').open = true; };
    $('#hReset').onclick = function () {
      var def = C.defaultHolidays(), added = 0;
      def.fixed.forEach(function (x) { if (!H.fixed.some(function (y) { return y.md === x.md; })) { H.fixed.push(x); added++; } });
      def.dated.forEach(function (x) { if (!H.dated.some(function (y) { return y.date === x.date; })) { H.dated.push(x); added++; } });
      save(); render(); $('#holBox').open = true; toast(added ? added + ' tatil geri eklendi.' : 'Eksik tatil yok.');
    };
    // mola tablosu
    function saveBreaks() {
      var rows = [], bad = false;
      $$('[data-brk][data-bk="upTo"]').forEach(function (el) {
        var i = el.getAttribute('data-brk'), up = parseHM(el.value), mn = C.num($('[data-brk="' + i + '"][data-bk="min"]').value, NaN);
        if (up == null || !isFinite(mn) || up <= 0 || mn < 0) bad = true; else rows.push({ upTo: up, min: Math.round(mn) });
      });
      var above = C.num($('#brkAbove').value, NaN);
      if (bad || !isFinite(above) || above < 0) { alert('Mola tablosunda anlaşılmayan değer var. Süreyi 7:30, molayı 30 gibi yaz.'); render(); $('#advBox').open = true; return; }
      rows.sort(function (a, b) { return a.upTo - b.upTo; });
      s.breaks = rows; s.breakAbove = Math.round(above); save(); toast('Mola tablosu kaydedildi.');
    }
    $$('[data-brk]').forEach(function (el) { el.addEventListener('change', saveBreaks); });
    $('#brkAbove').addEventListener('change', saveBreaks);
    $$('[data-brk-del]').forEach(function (b) { b.onclick = function () { s.breaks.splice(+b.getAttribute('data-brk-del'), 1); save(); render(); $('#advBox').open = true; }; });
    $('#brkAdd').onclick = function () { var last = s.breaks.length ? s.breaks[s.breaks.length - 1].upTo : 0; s.breaks.push({ upTo: last + 60, min: s.breakAbove }); save(); render(); $('#advBox').open = true; };
    $('#advReset').onclick = function () {
      if (!confirm('Hesap ayarları (225, 1,5, 45, 11, mola tablosu…) varsayılana dönsün mü? Maaş, tarih ve kayıtlar değişmez.')) return;
      var d = C.DEFAULT_SETTINGS;
      ADV.forEach(function (a) { s[a[0]] = d[a[0]]; });
      s.rounding = d.rounding; s.breaks = C.clone(d.breaks); s.breakAbove = d.breakAbove;
      save(); render(); toast('Varsayılana döndü.');
    };
  }

  /* ================= NASIL HESAPLANIYOR ================= */
  VIEWS.nasil = function () {
    var s = S(), ex = 30000, R1 = C.rates(s, ex);
    var cur = C.salaryOn(D, today());
    var h = '<section class="card how-page"><h2>Nasıl hesaplanıyor?</h2><p class="sub">Bütün kurallar, sade dille. Rakamlar Ayarlar\'daki değerlerden gelir.</p>';
    h += '<div class="alert">' + R.DISCLAIMER + ' Kesin bilgi için avukata, sendikaya ya da ALO 170\'e danış.</div>';
    h += '<h3>1. Ücretler</h3><ul><li><b>Saat ücreti</b> = aylık maaş ÷ ' + n(s.hourlyDivisor) + '</li><li><b>Mesai saat ücreti</b> = saat ücreti × ' + n(s.otMultiplier) + '</li><li><b>Günlük ücret</b> = aylık maaş ÷ ' + n(s.dailyDivisor) + '</li></ul>' +
      '<div class="ex"><b>Örnek (maaş 30.000 TL):</b> saat ücreti ' + tl(R1.hourly) + ', mesai saati ' + tl(R1.ot) + ', günlük ' + tl(R1.daily) + '.</div>';
    if (cur) {
      var Rf = C.rates(s, cur.bank + cur.cash), Rb = C.rates(s, cur.bank);
      h += '<div class="ex"><b>Senin bugünkü maaşınla:</b><br>Elden dahil: mesai saati ' + tl(Rf.ot) + ', günlük ' + tl(Rf.daily) + '<br>Sadece banka: mesai saati ' + tl(Rb.ot) + ', günlük ' + tl(Rb.daily) + '</div>';
    }
    h += '<h3>2. Elden dahil / sadece banka</h3><p>Her sonuç iki kez hesaplanır: maaş = <b>banka + elden</b> ("elden dahil") ve maaş = <b>yalnız banka</b> ("sadece banka"). Kanunen hak, gerçekte ödenen ücretin tamamı üzerinden hesaplanır; elden kısmı ispatlayamazsan alt sınır "sadece banka" olur.</p>';
    h += '<h3>3. Maaş değişikliği</h3><p>Maaşlar tarihli girilir. Her gün, o tarihte geçerli olan maaşla hesaplanır. İlk maaş satırından önceki günler için ilk maaş kullanılır.</p>';
    h += '<h3>4. Günlük süre ve mola</h3><p><b>İşte kalınan süre</b> = çıkış − giriş. Çıkış girişten küçükse ertesi gün sayılır (08:30 → 01:30 = 17 saat). Gece yarısını geçen çalışma, işe girilen güne yazılır.</p>' +
      '<p>Mola kendiliğinden düşülür (her kayıtta elle değiştirilebilir):</p>' + breakHelp().replace(/<p><b>Örnek[\s\S]*$/, '') +
      '<p><b>Net çalışma</b> = işte kalınan − mola.</p><div class="ex"><b>Örnek:</b> 08:30–17:30 = 9 saat − 1 saat mola = <b>8 saat net</b>. 08:30–22:00 = 13,5 saat − 2 saat = <b>11,5 saat net</b>.</div>';
    h += '<h3>5. Haftalık mesai</h3><p>Hafta <b>Pazartesi–Pazar</b>dır. Haftanın mesaisi, şu ikisinden <b>büyük olanıdır</b>:</p><ul><li>Haftalık net saat − ' + n(s.weeklyLimit) + '</li><li>Günlerin ' + n(s.dailyLimit) + ' saati aşan kısımlarının toplamı</li></ul>' +
      '<div class="ex"><b>Örnek 1:</b> Giriş 08:30; Pzt, Sal, Per çıkış 17:30 (8\'er saat), Çar, Cum, Cmt çıkış 22:00 (11,5\'er saat). Hafta 58,5 saat → 58,5 − 45 = <b>13,5 saat</b>; 11\'i aşanlar 3 × 0,5 = 1,5. Büyük olan 13,5 saat. 30.000 TL maaşla 13,5 × 200 = <b>2.700 TL</b>.</div>' +
      '<div class="ex"><b>Örnek 2:</b> Sadece Çar, Cum, Cmt 08:30–00:00 (13,5\'er saat net). Hafta 40,5 saat, 45\'i aşmıyor; ama her gün 2,5 saat 11\'i aşıyor: 3 × 2,5 = <b>7,5 saat</b> mesai.</div>';
    h += '<h3>6. Yuvarlama</h3><p>' + (s.rounding ? 'Haftalık mesaide 30 dakikaya kadar artık <b>yarım saat</b>, 30 dakikayı aşan artık <b>1 saat</b> sayılır.' : 'Yuvarlama Ayarlar\'da kapalı.') + '</p><div class="ex"><b>Örnek:</b> 13 sa 10 dk → 13,5 saat; 13 sa 40 dk → 14 saat.</div>';
    h += '<h3>7. Pazar</h3><p>Pazar çalışınca <b>+' + n(s.sundayBonus) + ' günlük ücret</b> eklenir. Pazarın ilk ' + n(s.specialFree) + ' saati 45 hesabına katılmaz; aşan kısmı doğrudan mesaidir.</p>' +
      '<div class="ex"><b>Örnek:</b> Sadece pazar 08:30–17:30 = 8 saat net. 30.000 TL maaşla: 1,5 × 1.000 = 1.500 TL + (8 − 7,5) = 0,5 saat × 200 = 100 TL → <b>1.600 TL</b>.</div>';
    h += '<h3>8. Resmi tatil</h3><p>Tatilde çalışınca <b>+' + n(s.holidayBonus) + ' günlük ücret</b>; yarım günde (arife) <b>+' + n(s.halfHolidayBonus) + '</b>. Saatler pazardaki gibi: ilk ' + n(s.specialFree) + ' saat 45\'e katılmaz, fazlası mesai.</p>' +
      '<p><b>Yarım gün:</b> ' + esc(s.halfHolidayStart) + '\'ten önceki çalışma normal gün gibi sayılır; sonrası tatil çalışmasıdır ve ilk ' + C.fmtNum(s.specialFree / 2) + ' saati 45\'e katılmaz. Mola, iki kısma süreleri oranında bölünür.</p>' +
      '<p>Pazar aynı zamanda resmi tatilse, eki daha yüksek olan <b>pazar</b> sayılır (kayıtta "Gün türü"nden değiştirebilirsin).</p>' +
      '<p>Hazır liste: 1 Ocak, 23 Nisan, 1 Mayıs, 19 Mayıs, 15 Temmuz, 30 Ağustos, 28 Ekim (yarım), 29 Ekim; 2025, 2026 ve 2027 Ramazan ve Kurban bayramları (arifeler yarım). Yeni tatili Ayarlar > Resmi tatiller\'den eklersin.</p>';
    h += '<h3>9. Sözleşmede mesai ücrete dahil</h3><p>Ayarlar\'da açıksa (hazır gelen: kapalı) her haftanın mesaisinden <b>' + n(s.contractHours) + ' saat</b> düşülür (yılda 270 ÷ 52 hafta). Bu saatler "mesai saati"nde görünür ama tutara eklenmez. Şu an: <b>' + (s.contractIncluded ? 'açık' : 'kapalı') + '</b>.</p>' +
      '<div class="ex"><b>Örnek:</b> Haftada 13,5 saat mesai → 13,5 − 5,2 = 8,3 saat ücretlendirilir.</div>';
    h += '<h3>10. Aldığım para ve FARK</h3><p>Her güne o gün mesai için aldığın parayı yazarsın. Çıkış <b>' + esc(s.lateTime) + '</b>\'i geçerse bu alan kendiliğinden <b>' + C.fmtMoney(s.lateAmount) + ' TL</b> dolar; değiştirebilirsin.</p>' +
      '<p><b>Yasal hak</b> = mesai saati × mesai saat ücreti + pazar/tatil ekleri.<br><b>FARK</b> = yasal hak − aldığım. Artıysa eksik ödenmiş görünüyor.</p>';
    h += '<h3>11. Günlere ve aylara dağıtım</h3><p>Mesai haftalık hesaplanır. Günlük dökümde gösterebilmek için mesai, 45 saatin dolduğu günden itibaren günlere dağıtılır (11 saat kuralı büyükse 11\'i aşan günlere). Yuvarlama son mesai gününe eklenir; sözleşme düşümü haftanın ilk mesai saatlerinden düşülür. Ay toplamı, o ayın günlerinin toplamıdır; iki aya bölünen haftada her gün kendi ayına yazılır.</p>';
    h += '<h3>12. Uyarılar</h3><ul><li>Bir günde net çalışma <b>' + n(s.dailyLimit) + ' saati</b> aşarsa uyarır.</li><li>Bir yılda mesai <b>' + n(s.yearlyLimit) + ' saati</b> aşarsa uyarır.</li><li>İzin ve rapor günlerinde saat sayılmaz.</li><li>İşe giriş tarihinden önceki kayıtlar hesaba girmez.</li></ul>';
    h += '<h3>13. Verilerin</h3><p>Hesap yok, sunucu yok. Her şey sadece bu telefonda saklanır; internete gönderilmez. Telefon değişirse kaybolmasın diye Rapor ekranından ara ara <b>yedek al</b>.</p>';
    h += '</section>' + disclaimer();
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

  // Ana ekran simgesine basılı tutunca çıkan kısayollar
  var q = new URLSearchParams(location.search).get('hizli');
  if (q) history.replaceState(null, '', location.pathname + '#/ozet');
  render();
  if (q === 'giris') quickIn();
  else if (q === 'cikis') quickOut();
})();
