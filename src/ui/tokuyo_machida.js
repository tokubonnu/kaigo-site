// 町田市の特養の申し込み（machida-tokuyo.html）：選んだ答えから、市内共通の点数と合計の幅を出す。計算は src/calc/tokuyo_machida.js（TokuyoMachida）。
// 外へは何も送らない・保存もしない。文の正本＝shirabe_20261225_shi/13_町田市.md §6（1字も変えない）。HTML の文字を作る関数は node のテスト（tests/machida.test.js）からも読む。
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../calc/tokuyo_machida.js') : root.TokuyoMachida);
  if (node) module.exports = api;
  else api.start(root.document, new Date());
})(typeof globalThis !== 'undefined' ? globalThis : this, function (T) {
  'use strict';
  // 一緒に選べない時の文（後から押した方の下に出す。先に付けた印は消さない）
  //  names＝ぶつかった印の名前。2つまでは全部、3つからは「1つ目」など◯つ
  function shirushi(names) { return (names.length > 2 ? '「' + names[0] + '」など' + names.length + 'つ' : names.map(function (n) { return '「' + n + '」'; }).join('')) + 'の印'; }
  function dame(wake, names) {
    return wake === 'nashi' ? '先に付けた' + shirushi(names) + 'を外すと選べます。'
      : 'このページでは「身寄りがなく、介護する人がいない」と、家族や介護する人がいる場合の項目は一緒に選べません。項目の意味に合わせて分けており、市の決まりではありません。選び直す時は、先に付けた' + shirushi(names) + 'を外します。迷う時は施設に確認してください。';
  }
  // 1つでも答えたら、残りの問を番号で（大田と同じ形）
  function machi(n, mada) { return '<p class="wait">問1〜問3に答えると、市内共通の点数が出ます。<span class="kin">（あと' + n + 'つ' + (n < 3 && mada ? '：' + mada.map(function (x) { return '問' + x; }).join('・') : '') + '）</span></p>'; }
  function kikuHtml(r) {
    var row = function (t, mae) { return '<tr><td data-l="どこに">申し込む施設</td><td data-l="何と言って"><div>' + (mae ? '<p class="mc-mae">' + mae + '</p>' : '') + '<p>' + t + '</p></div></td></tr>'; };
    return '<h3>施設に聞くこと</h3><div class="tbl-wrap"><table class="tbl mc-naka mc-kiku"><thead><tr><th scope="col">どこに</th><th scope="col">何と言って</th></tr></thead><tbody>' +
      row('「施設の50点分は何で決まりますか？」') +
      (r.j ? row('「家族はいますが介護できる人がいません。<br class="mc-pc">申込書の『介護者がいない』に印を付けてよいですか？」') : '') +
      (r.g ? row('「本人を含めて2人を介護しています。『2人以上の<span class="kin">要介護者の<span class="su">介護』に</span></span><span class="su">当てはまりますか？」</span>', '本人を含めて2人の時') : '') + '</tbody></table></div>';
  }
  function kekkaHtml(r) {
    if (r.nokori) return machi(r.nokori, r.mada);
    return '<div class="res-main">' +
      '<p class="tk-sum"><span class="tk-dai">市内共通の点数</span> <strong>' + r.kyotsu + '</strong>点<span class="tk-max">（最大' + T.KYOTSU + '点）</span></p>' +
      '<p class="mc-dekiru">' + (r.karui ? '申し込むには、4つの理由のどれかに<span class="kin">当てはまる</span>必要があります。<a class="kin" href="#riyuu">4つの理由を見る</a>' : '<strong>要介護3以上は、点数に関係なく申し込めます。</strong>') + '</p>' +
      (r.j ? '<p>「家族はいるが、介護できる人がいない」の2点は、まだ足していません。</p>' : '') +
      // 帯：左半分＝市内共通の50点分（自分の点まで濃く・残りは白）。右半分＝施設が決める50点分（塗らない）。合計の上の所には印を付けない
      '<div class="mc-obi"><p class="mc-kyotsu" style="--n:' + (r.kyotsu / T.KYOTSU * 100) + '%"><span>市内共通 ' + r.kyotsu + '点</span></p><p class="mc-shisetsu"><span>施設が決める</span><span>0〜50点</span></p></div>' +
      '<p><strong>この点数だけでは、入居できるかも順番や待つ期間も分かりません。</strong></p>' +
      '<p data-mamoru>残りの50点分は施設が決めるため、<strong>合計は施設ごとに' + r.shita + '〜' + r.ue + '点の範囲で変わります。</strong>' + (r.j ? 'まだ足していない2点が付く場合も含みます。' : '') + '何点なら入居できるかは、市の資料に書かれていません。</p>' +
      // 「分かりません」で終わらせない：次にする事（検品1回目の1）
      '<div class="tsugi"><p class="tsugi-h">次にする事</p><ul><li>入りたい施設へ電話し、空きや見学について聞きます。<a class="kin" href="#h-ichiran">施設の電話番号を見る</a></li><li>困っている事は、申込書の<span class="kin">2ページ目に</span>書けます。</li>' + (r.karui ? '<li>申込書と一緒に、<span class="kin">特例入所理由書も</span>出します。</li>' : '') + '<li>申込書を入りたい施設へ出します。ほかの施設にも同時に申し込めます。</li></ul></div>' +
      '</div>' + kikuHtml(r);
  }

  function start(doc, now) {
    var box = doc.getElementById('mc-points'), out = doc.getElementById('mc-kekka');
    if (!box || !out) return;
    function all(sel, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(sel)); }
    if (T.hi(now) > T.MACHI_LAST) all('[data-mc="wari"]').forEach(function (e) { e.remove(); });   // 9割の文は、見直していなければこの日で終わり
    function erabi(name) { return all('input[name="mc-' + name + '"]:checked', box).map(function (e) { return e.value; }); }
    // 選ぶ文（下の小さい字と、括弧の添え書きは入れない）
    function na(v) { var t = box.querySelector('input[name="mc-riyuu"][value="' + v + '"]').closest('.tk-opt').querySelector('.tk-name').cloneNode(true), sub = t.querySelector('.sub'); if (sub) sub.remove(); return t.textContent.trim().replace(/（[^）]*）$/, ''); }
    function calc() { out.innerHTML = kekkaHtml(T.tensu({ level: erabi('level')[0], riyuu: erabi('riyuu'), jiki: erabi('jiki')[0] })); }
    box.addEventListener('change', function (ev) {
      var e = ev.target;
      all('.mc-dame', box).forEach(function (x) { x.remove(); });
      if (e.name === 'mc-riyuu' && e.checked) {
        var ima = erabi('riyuu'), wake = T.butsukaru(ima, e.value);
        if (wake) {                                                               // 印を付けずに、押した所のすぐ下でわけを言う
          e.checked = false;
          var p = doc.createElement('p'); p.className = 'mc-dame'; p.setAttribute('role', 'alert'); p.textContent = dame(wake, T.aite(ima, e.value).map(na));
          e.closest('.tk-opt').insertAdjacentElement('afterend', p);
        }
      }
      calc();
    });
    // 折りたたみの中へのリンク（4つの理由）は、開いた形で着く
    doc.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('a[href^="#"]'), to = a && doc.getElementById(a.getAttribute('href').slice(1));
      if (to && to.tagName === 'DETAILS') to.open = true;
    });
    calc();
  }
  return { kekkaHtml: kekkaHtml, dame: dame, start: start };
});
