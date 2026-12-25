/*
 * 入れた字の読み方（全ページで、ここの1つだけ・2026-12-25 総点検 D0）
 * 前は core・hiyou・shintaku・zaitaku・zeikin の5つに分かれていて、同じ「2万5千」でも、25円・0円・知らせ と答えが違った。
 * ・read(字, 欄の種類)：純関数。DOM も通信も触らない
 *     欄の種類＝yen（円の欄）／man（万円の欄）／kai（回数）／tani（介護保険の単位）
 *     返り＝{ ok:true, value:整数 か null（空欄）, note:'' か読み返しの文 } または { ok:false, error:'何を直すか' }
 *   読める：全角・カンマ・小数（万円の欄と、万・億の前だけ）・億／万／千の入った書き方・「円」付き（万円の欄でも円として読む）
 *   読めない（マイナス・約・ほかの字）：0にも別の額にもしない。何を直すかを言う
 *   2通りに取れる書き方（1億2000・万円の欄の5千）も、読まずに聞き返す
 * ・field(欄, 種類)：read した上で、欄のすぐ下の .err に知らせを出す。返り＝{ value, bad, name（欄の名前）}
 * ・stop(欄の名前の並び)：読めない欄がある間、答えの代わりに出す文
 * ・hiGaKawattara(やる事)：ページを開いたまま日をまたいだ時（戻って来た時・刷る時）に、やる事を1回だけ呼ぶ（2026-12-25 Astra 2回目 🟡5）
 * ・hirakuPrint()：刷る時だけ、金額を入れたまま閉じてある所（「ほかの金額も入れられます」など）を開く。紙に、答えの元の条件が残る（2026-12-25 Astra 2回目 🟡4）
 * ・ブラウザでは window.KaigoYomu、node では module.exports で使う
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KaigoYomu = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MAX_YEN = 10000000000;            // 円の欄：100億円を超えたら、桁の打ち間違いとして止める
  var MAX_MAN = 10000000000000;         // 万円の欄：10兆円まで（これより上は、計算の桁が足りない）
  var YOMIKAESHI = 1000000000;          // 万円の欄：10億円を超えたら「◯億円として計算しています」と読み返す
  var REI = { yen: '15000', man: '1200', kai: '2', tani: '3000' };
  var MSG = {
    suuji: function (kind) { return '0以上の数字だけを入力してください。例：' + REI[kind]; },
    minus: 'マイナスは入力できません。0以上の数字を入力してください。',
    shousuu: '1円単位で入力してください。例：15000',
    shousuuMan: '1円未満の端数は入力できません。例：1200',
    kaisuu: '回数は、小数を使わずに入力してください。例：2',
    tani: '単位は、小数を使わずに入力してください。例：3000',
    aimai: '「1億2000万」「5000円」のように、金額の最後にも単位を付けてください。',
    ookii: '金額が大きすぎるようです。入力した数字を確認してください。',
    ookiiKaisuu: '回数が多すぎるようです。入力した数字を確認してください。'
  };
  // 読めない欄がある間は、答えを出さない（2026-12-25 1号の決め 41 の10。その欄だけ抜いた額も、前の額も出さない）。答えの所に出す1行
  function stop(names) {
    var n = (names || []).filter(Boolean);
    return '<p class="warn"><strong>「！」が付いた欄' + (n.length ? '（' + n.join('・') + '）' : '') + 'を直すと、計算結果が出ます。</strong></p>';
  }

  function ng(error) { return { ok: false, error: error }; }
  function good(value, note) { return { ok: true, value: value, note: note || '' }; }
  // 区切りは、3桁ごとのカンマだけを外す。「1,5」「15 20」のように2通りに取れる物は残す＝読まずに知らせる
  function hankaku(raw) {
    return String(raw)
      .replace(/[！-～]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[−‐‑–—ー]/g, '-').replace(/、/g, ',').replace(/[\s　]+/g, ' ').replace(/^ | $/g, '')
      .replace(/ (?=\D)/g, '').replace(/([^\d ]) /g, '$1')
      .replace(/\d{1,3}(?:,\d{3})+(?!\d)/g, function (m, at, all) { return /[\d,.]/.test(all.charAt(at - 1)) ? m : m.replace(/,/g, ''); });
  }
  // 「5千」「2千500」「1200」「1.5」→ { v, frac（小数があるか） }。読めなければ null
  function sen(s) {
    var m = /^(?:(\d{1,3}(?:\.\d+)?)千)?(\d+(?:\.\d+)?)?$/.exec(s);
    if (!m || s === '') return null;
    var a = m[1], b = m[2];
    if (a !== undefined && b !== undefined && (a.indexOf('.') >= 0 || Number(b) >= 1000)) return null;
    return { v: (a ? Number(a) * 1000 : 0) + (b ? Number(b) : 0), frac: (a || '').indexOf('.') >= 0 || (b || '').indexOf('.') >= 0 };
  }
  function comma(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  // 読み返しは、1万円より下も落とさない（100000.5万円＝10億5,000円）
  function okuMan(v) { var o = Math.floor(v / 100000000), m = Math.floor((v % 100000000) / 10000), r = v % 10000; return comma(o) + '億' + (m ? m + '万' : '') + (r ? comma(r) : '') + '円'; }
  // 円に直した後に、1円より細かい端数が残るか（1千2.5円・0.00001万）。掛け算のごく小さいずれは数えない
  function hasuu(v) { return Math.abs(v - Math.round(v)) > Math.max(1e-6, v * 1e-14); }

  function read(raw, kind) {
    kind = REI[kind] ? kind : 'yen';
    if (raw === null || raw === undefined) return good(null);
    var s = hankaku(raw);
    if (s === '') return good(null);
    if (/^[-△▲]/.test(s)) return ng(MSG.minus);

    if (kind === 'kai' || kind === 'tani') {
      s = s.replace(kind === 'kai' ? /回$/ : /単位$/, '');
      if (/^\d+\.\d+$/.test(s)) return ng(kind === 'kai' ? MSG.kaisuu : MSG.tani);
      if (!/^\d+$/.test(s)) return ng(MSG.suuji(kind));
      var k = Number(s);
      if (k > (kind === 'kai' ? 999 : 1000000)) return ng(kind === 'kai' ? MSG.ookiiKaisuu : MSG.ookii.replace('金額', '単位'));
      return good(k);
    }

    var hasYen = /円$/.test(s);
    s = s.replace(/円$/, '');
    var max = kind === 'man' ? MAX_MAN : MAX_YEN, yen;

    if (/[億万千]/.test(s)) {
      var m = /^(?:([\d.千]+)億)?(?:([\d.千]+)万)?([\d.千]*)$/.exec(s);
      if (!m) return ng(MSG.suuji(kind));
      var part = [m[1], m[2], m[3] || undefined].map(function (x) { return x === undefined ? undefined : sen(x); });
      if (part.indexOf(null) >= 0) return ng(MSG.suuji(kind));
      var oku = part[0], man = part[1], rest = part[2];
      // 小数は、いちばん後ろの1つだけ（1.5万5000 は読まない）。円の小数は無い
      if ((oku && oku.frac && (man || rest)) || (man && man.frac && rest) || (rest && rest.frac && !/千/.test(m[3]))) return ng(MSG.suuji(kind));
      if ((oku && man && man.v >= 10000) || ((oku || man) && rest && rest.v >= 10000)) return ng(MSG.suuji(kind));
      if (!hasYen && ((oku && !man && rest) || (kind === 'man' && !oku && !man))) return ng(MSG.aimai);
      yen = (oku ? oku.v * 100000000 : 0) + (man ? man.v * 10000 : 0) + (rest ? rest.v : 0);
      if (hasuu(yen)) return ng(kind === 'man' ? MSG.shousuuMan : MSG.shousuu);
      yen = Math.round(yen);
      return yen > max ? ng(MSG.ookii) : good(yen);
    }
    if (!/^\d+(?:\.\d+)?$/.test(s)) return ng(MSG.suuji(kind));
    if (kind === 'yen' || hasYen) {
      if (s.indexOf('.') >= 0) return ng(MSG.shousuu);
      yen = Number(s);
      return yen > max ? ng(MSG.ookii) : good(yen);
    }
    yen = Number(s) * 10000;
    if (hasuu(yen)) return ng(MSG.shousuuMan);
    yen = Math.round(yen);
    if (yen > max) return ng(MSG.ookii);
    return good(yen, yen > YOMIKAESHI ? okuMan(yen) + 'として計算しています。入力した数字が円の場合は、最後に「円」を付けてください。' : '');
  }

  // 欄を読んで、すぐ下に知らせを出す。warui＝その欄だけの断り（読めたが、ほかの欄と合わない時など）
  function field(inp, kind, warui) {
    var r = read(inp.value, kind), box = inp.parentNode && inp.parentNode.querySelector ? inp.parentNode.querySelector('.err') : null;
    var error = r.ok ? (warui ? warui(r.value) || '' : '') : r.error;
    var rei = /^例：(\d+)$/.exec(inp.placeholder || '');
    if (rei) error = error.replace(/例：\d+$/, '例：' + rei[1]);   // 知らせの例は、その欄に薄く書いてある例と同じ数字に（46 の決め）
    if (error) inp.setAttribute('aria-invalid', 'true');
    else if (inp.removeAttribute) inp.removeAttribute('aria-invalid');
    show(box, error || r.note, !error && !!r.note);
    return { value: error ? null : r.value, bad: !!error, name: namae(inp) };
  }
  // 欄の名前（ラベルの字。単位は除く）
  function namae(inp) {
    var l = inp.labels && inp.labels[0]; if (!l) return '';
    return Array.prototype.map.call(l.childNodes, function (n) { return n.className === 'unit' ? '' : n.textContent; }).join('').replace(/（[^）]*）/g, '').trim();
  }
  function show(box, text, yomi) {
    if (!box) return;
    if (box.textContent !== text) box.textContent = text;
    if (box.classList) box.classList.toggle('yomi', !!yomi);    // 読み返し（間違いではない）には「！」を付けない
  }

  function kyou() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function hiGaKawattara(yaru) {
    var w = typeof window !== 'undefined' ? window : null, hi = kyou();
    if (!w || !w.addEventListener) return;
    function miru() { var k = kyou(); if (k === hi) return; hi = k; yaru(); }
    w.addEventListener('beforeprint', miru); w.addEventListener('pageshow', miru); w.addEventListener('focus', miru);
    if (w.document && w.document.addEventListener) w.document.addEventListener('visibilitychange', miru);
  }

  function hirakuPrint() {
    var w = typeof window !== 'undefined' ? window : null, aketa = [];
    if (!w || !w.addEventListener || !w.document || !w.document.querySelectorAll) return;
    function each(l, f) { Array.prototype.forEach.call(l, f); }
    w.addEventListener('beforeprint', function () {
      each(w.document.querySelectorAll('details:not([open])'), function (d) {
        var aru = false;
        each(d.querySelectorAll('input'), function (i) { if (i.type === 'radio' || i.type === 'checkbox' ? i.checked !== i.defaultChecked : i.value !== '' && i.value !== '0' && i.value !== i.defaultValue) aru = true; });
        if (aru) { d.open = true; aketa.push(d); }
      });
    });
    w.addEventListener('afterprint', function () { aketa.forEach(function (d) { d.open = false; }); aketa = []; });
  }

  return { hirakuPrint: hirakuPrint, hiGaKawattara: hiGaKawattara, MAX_YEN: MAX_YEN, MSG: MSG, stop: stop, read: read, field: field };
});
