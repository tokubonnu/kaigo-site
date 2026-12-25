// 横須賀市の特養の申し込み（yokosuka-tokuyo.html）：選んだ答えから点数・その下の文・聞く事を出す。2027年4月からは、待っている人の数を出さない。
// 計算は src/calc/tokuyo_yokosuka.js（YokosukaTokuyo）。外へは何も送らない・保存もしない。
// 文の正本は shirabe_20261225_shi/15_横須賀市.md。文を直す時は、先に紙を直してからここへ（tests/yokosuka.test.js が1字ずつ照らす）。
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../calc/tokuyo_yokosuka.js') : root.YokosukaTokuyo);
  if (node) module.exports = api;
  else if (root.document) api.start(root.document, new Date());
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Y) {
  'use strict';
  var TEXT = {
    wait: ['問1と問2に答えると、合計の点数が出ます。', '（あと', 'つ）'],
    ten: ['ここで計算した点数は', '（最大90点）'],
    takai: '要介護3以上は、点数に関係なく申し込めます。',
    hikui: '申し込めます。入居の対象に<span class="kin">なるのは、</span>やむを得ない事情があると施設が<span class="kin">認めた場合です。</span>',
    jijou: '4つの事情を見る',
    wakaranai: '何点なら入居できるか、何か月待つかは、市の資料では分かりません。',
    nokori: '残りの最大10点は施設が決めます。足されない場合もあります。',
    futatsu: '介護する人の状況は、選んだ中で点数が一番高い1つを使った目安です。市の資料に数え方が無いため、これより低くなることもあります。',
    nashi: '点数の表に当てはまる状況が無いため、要介護度の点数だけを出しています。',
    futan: '介護の負担が大きい時は、申込書の「介護する者の身体的・精神的負担が大きい」に印を付け、困っている事を意見の欄に書きます。',
    // 箱の終わり＝「分かりません」で終わらせない（ページに今ある話だけ）
    tsugi: '次にする事',
    denwa: ['申し込む施設へ電話し、横須賀地区の「標準入所申込書」が使えるか、<span class="kin">何が要るかを</span>聞きます。', '20か所の一覧'],
    // 要介護1・2の人だけ、電話の次に足す（申込書の1ページ目に、この人だけの欄がある）
    shirushi: '申込書で当てはまる事情の□に印を付け、<span class="kin">詳しい状況を</span>書きます。',
    iken: '困っている事は、申込書の意見の欄に書きます。',
    hoka: '申込書を入居したい施設へ出します。ほかの施設にも申し込めます。',
    kikuHead: '点を決めるために聞くこと', doko: 'どこに', nan: '何と言って',
    kiku: {
      a: ['申し込む施設', '「介護する人の状況が2つ以上当てはまります。点数はどう数えますか？」'],
      i: ['申し込む施設', '「点数の表の『家族等の状況』に、当てはまる物がありません。点数はどうなりますか？」']
    },
    // その日が来るまで HTML に文を書かない（隠しておいても、字だけ読む検索や AI は今の話として拾う）
    furui: '待っている人の数は、このサイトで市の新しい計画を確かめてから載せます。',
    furuiDai: '市内の特養の定員'
  };
  function p(t, cls) { return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + t + '</p>'; }
  // r＝YokosukaTokuyo.answer の返り（null＝まだ答えの途中）・n＝あと何問か・toi＝残りの問の番号（1つになったら出す）
  function render(r, n, toi) {
    if (!r) return '<p class="wait">' + TEXT.wait[0] + '<span class="kin">' + TEXT.wait[1] + n + (n === 1 && toi ? 'つ：問' + toi + '）' : TEXT.wait[2]) + '</span></p>';
    var h = '<div class="res-main yk-kekka" data-mamoru><p class="tk-sum"><span class="tk-dai">' + TEXT.ten[0] + '</span> <span class="yk-ten"><strong>' + r.goukei + '</strong>点</span><span class="tk-max">' + TEXT.ten[1] + '</span></p>';
    h += r.low ? p(TEXT.hikui) + '<p class="yk-link"><a href="#jijou">' + TEXT.jijou + '</a></p>' : p('<strong>' + TEXT.takai + '</strong>');
    h += p(TEXT.wakaranai) + p(TEXT.nokori);
    if (r.futatsu) h += p(TEXT.futatsu);
    if (r.nashi) h += p(TEXT.nashi);
    h += '<div class="tsugi"><p class="tsugi-h">' + TEXT.tsugi + '</p><ul><li>' + TEXT.denwa[0] + '<a href="#h-sagasu">' + TEXT.denwa[1] + '</a></li>' + (r.low ? '<li>' + TEXT.shirushi + '</li>' : '') + '<li>' + (r.nashi ? TEXT.futan : TEXT.iken) + '</li>' + '<li>' + TEXT.hoka + '</li></ul></div></div>';
    if (r.kiku.length) h += '<h3 class="yk-kiku-h">' + TEXT.kikuHead + '</h3>' + kikuHtml(r.kiku.map(function (k) { return TEXT.kiku[k]; }));
    return h;
  }
  function kikuHtml(rows) {
    return '<div class="tbl-wrap"><table class="tbl yk-dan yk-kiku"><thead><tr><th scope="col">' + TEXT.doko + '</th><th scope="col">' + TEXT.nan + '</th></tr></thead><tbody>' +
      rows.map(function (x) { return '<tr><th scope="row" data-k="' + TEXT.doko + '">' + x[0] + '</th><td data-k="' + TEXT.nan + '"><p class="yk-iu">' + x[1] + '</p></td></tr>'; }).join('') + '</tbody></table></div>';
  }

  function start(doc, now) {
    // 折りたたみの中へのリンク（4つの事情を見る）：開いてから移る
    doc.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[href^="#"]') : null, to = a && doc.getElementById(a.getAttribute('href').slice(1));
      if (to && to.tagName === 'DETAILS') to.open = true;
    });
    if (Y && Y.furui(now)) {
      // 残る大きい数字は定員だけ＝題も「市内の特養の定員」に替える（待っている人の数に読めた）。本文から消える物の出典も一緒に消える
      var f = doc.getElementById('yk-furui'), dai = doc.getElementById('h-matsu');
      f.innerHTML = TEXT.furui.replace('新しい計画を', '<span class="kin">$&</span>'); f.removeAttribute('data-matsu');
      Array.prototype.forEach.call(doc.querySelectorAll('[data-matsu]'), function (e) { e.remove(); });
      dai.innerHTML = dai.querySelector('.num').outerHTML + TEXT.furuiDai;
      doc.getElementById('yk-teiin').remove();                                 // 札の名前は、題と同じになる
    }
    var box = doc.getElementById('yk-form'), out = doc.getElementById('yk-result');
    if (!Y || !box || !out) return;
    var last = null;
    function erabi(n) { return Array.prototype.map.call(box.querySelectorAll('input[name="yk-' + n + '"]:checked'), function (e) { return e.value; }); }
    function draw() {
      var q = { level: erabi('level')[0], kaigo: erabi('kaigo') }, html = render(Y.answer(q), Y.nokori(q), Y.LEVEL[q.level] ? 2 : 1);
      if (html !== last) { out.innerHTML = html; last = html; }
    }
    box.addEventListener('change', function (ev) {
      var c = ev.target, hitori = Y.HITORI.indexOf(c.value) >= 0;
      // 「介護する人がいない」「どれにも当てはまらない」は、ほかと同時に選べない
      if (c.name === 'yk-kaigo' && c.checked) Array.prototype.forEach.call(box.querySelectorAll('input[name="yk-kaigo"]:checked'), function (x) { if (x !== c && (hitori || Y.HITORI.indexOf(x.value) >= 0)) x.checked = false; });
      draw();
    });
    draw();
  }
  return { TEXT: TEXT, render: render, start: start };
});
