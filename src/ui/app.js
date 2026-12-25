/*
 * 介護の見積もり整理 — 画面の配線（入力を読む → 計算核 → 結果を描く → 印刷）
 * 通信しない・保存しない・URLに数字を載せない。
 */
(function () {
  'use strict';
  var K = window.KaigoCalc, R = window.KaigoReport, Y = window.KaigoYomu, DEMO = window.KaigoDemo;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var uid = 0;

  /* ---------- 施設カード ---------- */
  function addFacility(name) {
    var tpl = $('#tpl-facility').content.cloneNode(true);
    var card = tpl.querySelector('[data-fac]');
    var items = card.querySelector('.items');
    K.ITEM_DEFS.forEach(function (def) {
      var it = $('#tpl-item').content.cloneNode(true).querySelector('[data-item]');
      it.dataset.key = def.key;
      it.querySelector('.item-label').textContent = def.label;
      if (def.unit === 'visit') {
        it.querySelector('.amt-label').innerHTML = '1回の料金<span class="unit">円／回</span>';
        it.querySelector('.visits').hidden = false;
      }
      items.appendChild(it);
    });
    card.querySelector('[data-f="name"]').value = name;
    // label と入力をつなぐ（読み上げ・タップ範囲のため）
    $$('.field', card).forEach(function (fd) {
      var lab = fd.querySelector('label'), inp = fd.querySelector('input,select');
      if (lab && inp) { inp.id = 'f' + (++uid); lab.htmlFor = inp.id; }
    });
    $$('.item-row', card).forEach(function (row) {
      var sel = row.querySelector('select');
      sel.id = 'f' + (++uid);
      row.querySelector('label').htmlFor = sel.id;
    });
    card.querySelector('[data-remove]').addEventListener('click', function () {
      card.remove(); syncFacilityUi(); update();
    });
    $('#facilities').appendChild(card);
    syncFacilityUi();
    return card;
  }

  function syncFacilityUi() {
    var cards = $$('[data-fac]');
    cards.forEach(function (c, i) {
      c.querySelector('.fac-title').textContent = (c.querySelector('[data-f="name"]').value || (i ? 'B施設' : 'A施設'));
      c.querySelector('[data-remove]').hidden = cards.length < 2;
    });
    $('#btn-add').hidden = cards.length >= 2;
  }

  /* ---------- 入力を読む ---------- */
  // 読めない欄：bad.hh＝家計の欄・bad.fac＝見積もりの欄（家計が読めなければ両方、見積もりだけなら見積もりの答えだけを止める）
  var bad = { hh: [], fac: [] };
  function readAmount(inp, warui) {
    var r = Y.field(inp, inp.dataset.unit, warui);
    if (r.bad) bad[inp.dataset.hh ? 'hh' : 'fac'].push({ inp: inp, name: r.name });
    return r.value;
  }
  function names(a) { return a.map(function (b) { return b.name; }); }

  function readInput() {
    bad = { hh: [], fac: [] };
    var facilities = $$('[data-fac]').map(function (card, i) {
      var f = {
        name: (card.querySelector('[data-f="name"]').value.trim() || (i ? 'B施設' : 'A施設')),
        quoteDate: card.querySelector('[data-f="quoteDate"]').value || '',
        monthlyQuote: readAmount(card.querySelector('[data-f="monthlyQuote"]')),
        entryFee: readAmount(card.querySelector('[data-f="entryFee"]')),
        items: {}
      };
      $$('[data-item]', card).forEach(function (it) {
        var inc = it.querySelector('[data-i="inclusion"]').value;
        it.querySelector('.item-sep').hidden = inc !== 'separate';
        var rec = { inclusion: inc };
        if (inc === 'separate') {
          rec.amount = readAmount(it.querySelector('[data-i="amount"]'));
          // 「多い月」がふだんの額より少ない時は、黙って捨てずに知らせる（2026-12-25）
          rec.visits = readAmount(it.querySelector('[data-i="visits"]'));
          rec.amountHigh = readAmount(it.querySelector('[data-i="amountHigh"]'), function (v) {
            var futsuu = rec.amount === null ? null : it.dataset.key === 'escort' ? (rec.visits === null ? null : rec.amount * rec.visits) : rec.amount;
            return v !== null && futsuu !== null && v < futsuu ? 'ふだんの月の金額（' + R.yen(futsuu) + '）より少なくなっています。多い月の金額を入力してください。' : '';
          });
          rec.certainty = it.querySelector('[data-i="certainty"]').value;
        }
        f.items[it.dataset.key] = rec;
      });
      return f;
    });
    // 画面では手取りをいつも「分けて」入れる（本人の手取りだけで答えが出る。残りは「もう少し細かく計算する」の中）
    var hh = { mode: 'detail', periodYears: Number($('input[name="hh-period"]:checked').value) };
    $$('[data-hh]').forEach(function (inp) { hh[inp.dataset.hh] = readAmount(inp); });
    return { facilities: facilities, household: hh };
  }

  /* ---------- 描く ---------- */
  var current = null;
  function update() {
    syncFacilityUi();
    current = readInput();
    var hi = K.householdIncome(current.household);
    var hh = current.household;
    var ng = bad.hh.length > 0;
    // 家計の欄が読めない間は、途中の式も出さない（「1,5」が「家族の手取り0円」になっていた・2026-12-25）
    $('#hh-i-line').textContent = ng ? '' : hi.spouseHeld
      ? '家族の手取りは、まだ計算に加えていません。生活費も入れると、家の暮らしに必要な分を先に取って計算できます。'
      : (hi.livingKnown && hi.I !== null
        ? '本人の手取り' + R.yen(hh.incomeSelf) + '＋家族の手取り' + R.yen(hh.incomeSpouse || 0) + '−家族の生活費' + R.yen(hh.spouseLiving) + '＝毎月介護に使える手取り' + R.yen(hi.I)
        : '');
    $('#budget-result').innerHTML = ng ? Y.stop(names(bad.hh)) : R.renderBudget(current);
    $('#budget-echo').textContent = ng ? '' : R.renderBudgetEcho(current);
    var sp = $('.stepper'); // 進み具合（1入力→2結果→3施設を探す）：予算が出たら「2 結果」まで進める
    if (sp) sp.dataset.at = !ng && K.budget(current.household).ready ? '2' : '1';
    $('#result').innerHTML = ng || bad.fac.length ? Y.stop(names(bad.hh.concat(bad.fac))) : R.renderScreen(current);
  }

  /* ---------- 架空の例・全部消す ---------- */
  function setVal(el, v, unit) {
    if (v === null || v === undefined) { el.value = ''; return; }
    el.value = unit === 'man' ? String(v / 10000) : String(v);
  }
  function loadDemo() {
    clearAll(true);
    $$('[data-fac]').forEach(function (c) { c.remove(); });
    DEMO.facilities.forEach(function (df) {
      var card = addFacility(df.name);
      card.querySelector('[data-f="quoteDate"]').value = df.quoteDate;
      setVal(card.querySelector('[data-f="monthlyQuote"]'), df.monthlyQuote, 'yen');
      setVal(card.querySelector('[data-f="entryFee"]'), df.entryFee, 'man');
      $$('[data-item]', card).forEach(function (it) {
        var d = df.items[it.dataset.key] || { inclusion: 'unknown' };
        it.querySelector('[data-i="inclusion"]').value = d.inclusion;
        setVal(it.querySelector('[data-i="amount"]'), d.amount, 'yen');
        setVal(it.querySelector('[data-i="amountHigh"]'), d.amountHigh, 'yen');
        setVal(it.querySelector('[data-i="visits"]'), d.visits, 'yen');
        if (d.certainty) it.querySelector('[data-i="certainty"]').value = d.certainty;
      });
    });
    var h = DEMO.household;
    $('#more-box').open = true; // 例では「あれば入れる」の中身も見えるように開く
    $('input[name="hh-period"][value="' + h.periodYears + '"]').checked = true;
    $$('[data-hh]').forEach(function (inp) { setVal(inp, h[inp.dataset.hh], inp.dataset.unit); });
    $('#quotes').open = true; // 例では見積もりの比較も見えるように開く
    update();
  }
  function clearAll(silent) {
    $$('[data-fac]').forEach(function (c) { c.remove(); });
    addFacility('A施設');
    $$('[data-hh]').forEach(function (inp) { inp.value = inp.dataset.hh === 'support' ? '0' : ''; });
    $('#more-box').open = false;
    $('#quotes').open = false;
    $('input[name="hh-period"][value="10"]').checked = true;
    closePreview();
    if (!silent) update();
  }

  /* ---------- 印刷 ---------- */
  var MODE_TITLE = { family: '家族用・印刷前の確認', facility: '施設確認用・印刷前の確認', checklist: '見学で聞くこと・印刷前の確認' };
  var previewMode = null;
  function fillSheet(mode) {
    update();
    var sheet = $('#print-sheet');
    sheet.innerHTML = R.renderSheet(current, mode);
    sheet.dataset.mode = mode;
    document.body.dataset.print = mode;
  }
  // 紙（.sheet）を刷るのは、ボタンから来た時と、見本を出している時だけ。ブラウザの「印刷」からは、画面の中身がそのまま出る（body.kami の印・style.css の @media print）
  // 読めない欄がある間は、額の入る紙を刷らない・見本も出さない（直す欄へ連れて行く）。見学の質問の紙は額が無い＝いつでも刷れる
  function tomeru(mode) {
    update();
    var b = mode === 'checklist' ? null : (mode === 'facility' ? bad.fac : bad.hh.concat(bad.fac))[0];
    if (!b) return false;
    for (var e = b.inp.parentNode; e; e = e.parentNode) if (e.tagName === 'DETAILS') e.open = true;
    b.inp.focus();
    return true;
  }
  function doPrint(mode) { if (tomeru(mode)) return; fillSheet(mode); document.body.classList.add('kami'); window.print(); }
  window.addEventListener('afterprint', function () { document.body.classList.remove('kami'); });
  function openPreview(mode) {
    if (tomeru(mode)) return;
    fillSheet(mode);
    previewMode = mode;
    document.body.classList.add('previewing');
    $('#print-sheet').setAttribute('aria-hidden', 'false');
    $('#preview-bar').hidden = false;
    $('#preview-title').textContent = MODE_TITLE[mode];
    window.scrollTo(0, 0);
    $('#btn-preview-close').focus();
  }
  function closePreview() {
    previewMode = null;
    document.body.classList.remove('previewing');
    $('#print-sheet').setAttribute('aria-hidden', 'true');
    $('#preview-bar').hidden = true;
  }

  /* ---------- つなぐ ---------- */
  document.addEventListener('input', function (e) { if (e.target.closest('#app')) update(); });
  document.addEventListener('change', function (e) { if (e.target.closest('#app')) update(); });
  Y.hirakuPrint();
  $('#btn-add').addEventListener('click', function () { addFacility('B施設'); update(); });
  $('#btn-demo').addEventListener('click', loadDemo);
  $('#btn-reset').addEventListener('click', function () { clearAll(false); });
  $$('[data-print]').forEach(function (b) { b.addEventListener('click', function () { doPrint(b.dataset.print); }); });
  $$('[data-preview]').forEach(function (b) { b.addEventListener('click', function () { openPreview(b.dataset.preview); }); });
  $('#btn-preview-print').addEventListener('click', function () { if (previewMode) doPrint(previewMode); });
  $('#btn-preview-close').addEventListener('click', closePreview);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && previewMode) closePreview(); });

  $('#method').innerHTML = R.renderSheet({ facilities: [], household: { mode: 'simple' } }, 'family').match(/<div class="formula">[\s\S]*?<\/div>/)[0];
  // 計算の版の印（式 v2）は、BUBU 2026-10-16 の決定で画面に出さない（フッターから外した）
  $('#checklist').innerHTML = R.renderChecklist();
  clearAll(false);

  // 入口のページから「#more-box」で来た時は、「もう少し細かく計算する」を開いて見せる（数字は持ち込まない）
  function openFromHash() {
    if (location.hash === '#more-box') { $('#more-box').open = true; $('#more-box').scrollIntoView(); }
  }
  openFromHash();
  window.addEventListener('hashchange', openFromHash);

  // 結果の箱の「おむつ代・医療費を入れる」：入力の所の「あれば入れる」を開いて、最初の欄（施設以外にかかるお金）へ
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-open-other]');
    if (!a || a.getAttribute('href') !== '#more-box') return;
    e.preventDefault();
    var box = $('#more-box');
    box.open = true;
    box.scrollIntoView({ block: 'start' });
    var first = box.querySelector('input');
    if (first) first.focus({ preventScroll: true });
  });

  // 検算用の入口（画面の操作と同じ処理を呼ぶだけ）
  window.KaigoApp = { loadDemo: loadDemo, clearAll: clearAll, openPreview: openPreview, closePreview: closePreview, fillSheet: fillSheet, current: function () { return current; } };
})();
