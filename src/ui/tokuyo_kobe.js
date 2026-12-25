// 神戸市の特養の申し込み（kobe-tokuyo.html）：答えに合わせて質問を1つずつ開き、点数・要介護1〜2の人への文・聞く事を出す。
// 計算と出し分けは src/calc/tokuyo_kobe.js（KobeTokuyo）。外へは何も送らない・保存もしない。
// 文の正本は shirabe_20261225_shi/09_神戸市.md。文を直す時は、先に紙を直してからここへ（tests/kobe.test.js が1字ずつ照らす）。
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../calc/tokuyo_kobe.js') : root.KobeTokuyo);
  if (node) module.exports = api;
  else if (root.document) api.start(root.document);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (K) {
  'use strict';

  var TEXT = {
    wait: ['質問に答えると、ここに結果が出ます。', '（あと', 'つ）', '答えると次の質問が出ます。', 'つ：問6）'],   // 残り1つはいつも問6（介護する人自身の状況）
    // 一番上（全員）
    goukei: ['合計', '（最大100点）'],
    nokori: ['今のところ', 'まだ入っていない点があります。'],
    // その下（要介護3・4・5）
    dekiru: '要介護3以上は、点数に関係なく申し込めます。',
    omoi: '点数が高いほど順番は上がりやすい<span class="kin">ですが、</span>点数だけでは<span class="kin">決まりません。</span>',
    // その下（要介護1・2）
    bun: {
      mada: '今の回答では65点以上か分かりません。下の言葉で<span class="kin">聞いてみてください。</span>',
      kaigo: '介護する人の点数が加わると、65点以上になる場合があります。下の言葉で<span class="kin">聞いてみてください。</span>',
      ijou: '65点以上です。4つの事情のどれかにも当てはまれば、申し込めます。',
      mikomi: '65点以上になる見込みです。実際に65点以上で、4つの事情のどれかにも当てはまれば、申し込め<span class="su">ます。</span>',
      shidai: 'まだ分からない点数次第で、<span class="kin">65点以上に</span>なる場合があります。下の言葉で<span class="kin">聞いてみてください。</span>',
      nai: '65点に届いていませんが、施設が市に意見を求める場合が<span class="kin">あります。</span>'
    },
    jijouMo: '申し込むには、4つの事情のどれかにも当てはまる必要があります。',
    jijou: '4つの事情を見る',
    // 箱の終わり（3市で同じ形）：聞く事も「話してください」も無い人に、次の一手
    tsugi: ['次にする事', ['入居したい施設を選びます。複数の施設に申し込めます。', '#h-sagasu', '区ごとに施設を探す'], ['神戸市の「入所申込書」を書き、ケアマネジャーに渡します。', '#h-docs', '頼む人と書類を見る']],
    // 介護サービスを使っていない人：担当がいない時は本人や家族が直接（Q&A 問9の2の②）
    tsugiZero: '神戸市の「入所申込書」を書き、ケアマネジャーに渡します。<span class="kin">担当がいない時は、</span>調査票なども用意して、施設へ<span class="kin">直接出します。</span>',
    // 障害支援区分がある人だけ、足す（出す書類の表の終わりの行）
    tsugiKubun: ['障害福祉サービス受給者証と障害支援区分認定通知書のどちらかのコピーも付けます。', '#shorui', '出す書類を見る'],
    // 65点に届いていない人（処理要領 2(2)＝本人の申し出があれば、施設が市に意見を求められる）。行き先は2つ
    tsugiNai: ['入居したい施設に電話し、点数に出ない事情を話して、<span class="kin">申し込めるか</span>聞き<span class="su">ます。</span>', '#h-sagasu', '区ごとに施設を探す'],
    // 点数がまだ決まらない人（聞く事は箱の下の表）
    tsugiMada: ['65点以上で4つの事情の<span class="kin">どれかに</span>当てはまれば、<span class="kin">「入所申込書」</span><span class="kin">「申立書」などを</span>出します。', '#h-docs', '頼む人と書類を見る'],
    // 要介護1・2の人は、申込書の行の代わりに（申立書は、出し忘れると申し込めない紙。記録を付けるのはケアマネジャー）
    tsugiLow: '神戸市の「入所申込書」と、本人が<span class="kin">書く「申立書」を、</span>ケアマネジャーに<span class="kin">渡します。</span>4つの事情が分かる<span class="kin">記録は、</span>ケアマネジャーが付けます。',
    tsugiLowZero: '<span class="kin">担当がいない時は、</span>記録や<span class="kin">調査票なども</span>用意して、施設へ<span class="kin">直接出します。</span>',
    // 聞く事
    kikuHead: '点を決めるために聞くこと', doko: 'どこに', nan: '何と言って',
    kiku: {
      a: ['ケアマネジャーか申し込む施設', '「手帳（診断書）はありますが、障害支援区分が分かりません。点数表の『障害程度区分』は、どう数えますか？」', '障害支援区分の認定が無い場合の点数は、市の資料にありません。'],
      i: ['ケアマネジャー', '「認知症高齢者の日常生活自立度はどの区分ですか？」', '認定調査票のコピーでも確かめられます。'],
      u: ['ケアマネジャー', '「直近3か月の利用率は何％ですか？」', ''],
      e: ['申し込む施設', '「介護サービスを使っていません。利用率の点は何点ですか？」', '10点で計算しました。使えない事情は、申込書の「意見」の欄に書くと会議で考えに入ります。'],
      o: ['今いる施設か病院の相談員', '「入院・入所して3か月未満です。特養の点数は、利用率と期間のどちらで数えますか？」', '利用率と入院・入所期間のどちらを使うかは、市の資料では分かりません。'],
      ka: ['申し込む施設', '「今の施設（病院）に3か月以上います。介護する人の点数は付きますか？」', '申込書の介護する人の欄は、空欄でもよい決まりです。その場合の点数は市の資料にありません。'],
      ki: ['申し込む施設', '「サ高住（住宅型の有料老人ホームなど）にいます。今いる所の点と、介護する人の点はどう数えますか？」', '市の資料に、この住まいの数え方は書かれていません。']
    }
  };

  // 数と「点」は離さない
  function ten(r) { return '<span class="kb-ten"><strong>' + (r.lo === r.hi ? r.lo : r.lo + '〜' + r.hi) + '</strong>点</span>'; }
  // r＝KobeTokuyo.answer の返り（null＝まだ答えの途中）・n＝あと何問か・q＝答え（障害支援区分がある人だけ、付ける紙が1つ増える）
  function render(r, n, q) {
    if (!r) return '<p class="wait">' + TEXT.wait[0] + '<span class="kb-ato">' + TEXT.wait[1] + n + TEXT.wait[n === 1 ? 4 : 2] + '</span>' + (n > 1 ? '<span class="kb-tsugi">' + TEXT.wait[3] + '</span>' : '') + '</p>';
    var h = ['<div class="res-main">'];
    h.push(r.nai.length
      ? '<p class="tk-sum"><span class="tk-dai">' + TEXT.nokori[0] + '</span> ' + ten(r) + '<span class="tk-max">' + TEXT.goukei[1] + '</span></p><p class="kb-mada">' + TEXT.nokori[1] + '</p>'
      : '<p class="tk-sum"><span class="tk-dai">' + TEXT.goukei[0] + '</span> ' + ten(r) + '<span class="tk-max">' + TEXT.goukei[1] + '</span></p>');
    if (!r.bun) h.push('<p class="tk-dekiru"><strong>' + TEXT.dekiru + '</strong></p>');
    h.push('<p class="kb-bun">' + (r.bun ? TEXT.bun[r.bun] : TEXT.omoi) + '</p>');
    if (r.bun === 'shidai' || r.bun === 'kaigo' || r.bun === 'mada') h.push('<p class="kb-bun">' + TEXT.jijouMo + '</p>');
    if (r.bun && r.bun !== 'nai') h.push('<p class="kb-link"><a href="#jijou">' + TEXT.jijou + '</a></p>');
    // 次にする事：どの答えの人にも必ずある
    var li = function (t) { return '<li>' + t[0] + '<a class="kin" href="' + t[1] + '">' + t[2] + '</a>' + (t === TEXT.tsugiNai ? '<a class="kin" href="#jijou">' + TEXT.jijou + '</a>' : '') + '</li>'; };
    var kubun = q && Number(q.level) <= 3 && q.shogai === 'yes' && (q.kubun === 'k3' || q.kubun === 'k2') ? [TEXT.tsugiKubun] : [], zero = r.kiku.indexOf('e') >= 0;
    var dasu = [r.bun ? TEXT.tsugiLow + (zero ? TEXT.tsugiLowZero : '') : zero ? TEXT.tsugiZero : TEXT.tsugi[2][0], TEXT.tsugi[2][1], TEXT.tsugi[2][2]];
    h.push('<div class="tsugi"><p class="tsugi-h">' + TEXT.tsugi[0] + '</p><ul>' + (r.bun === 'nai' ? [TEXT.tsugiNai]
      : r.bun === 'shidai' || r.bun === 'kaigo' || r.bun === 'mada' ? [TEXT.tsugi[1], TEXT.tsugiMada].concat(kubun)
      : [TEXT.tsugi[1], dasu].concat(kubun)).map(li).join('') + '</ul></div>');
    h.push('</div>');
    if (r.kiku.length) {
      h.push('<h3 class="kb-kiku-h">' + TEXT.kikuHead + '</h3><div class="tbl-wrap"><table class="tbl kb-dan kb-kiku"><thead><tr><th scope="col">' + TEXT.doko + '</th><th scope="col">' + TEXT.nan + '</th></tr></thead><tbody>');
      r.kiku.forEach(function (k) {
        var x = TEXT.kiku[k];
        h.push('<tr><th scope="row" data-k="' + TEXT.doko + '">' + x[0] + '</th><td data-k="' + TEXT.nan + '"><p class="kb-iu">' + x[1] + '</p>' + (x[2] ? '<p class="kb-wake" data-kotoba>' + x[2] + '</p>' : '') + '</td></tr>');
      });
      h.push('</tbody></table></div>');
    }
    return h.join('');
  }

  function start(doc) {
    // 折りたたみの中へのリンク：開いてから移る（結果の「4つの事情を見る」も）
    doc.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[href^="#"]') : null, to = a && doc.getElementById(a.getAttribute('href').slice(1));
      if (to && to.tagName === 'DETAILS') to.open = true;
    });
    if (K && K.expired(new Date())) Array.prototype.forEach.call(doc.querySelectorAll('[data-until]'), function (e) { e.hidden = true; });

    var box = doc.getElementById('kb-form'), out = doc.getElementById('kb-result');
    if (!K || !box || !out) return;
    var ONE = ['level', 'shogai', 'kubun', 'jiritsu', 'ima', 'riyou', 'kikan'], last = null;
    function val(n) { var c = box.querySelector('input[name="kb-' + n + '"]:checked'); return c ? c.value : ''; }
    function kaigo() { return Array.prototype.slice.call(box.querySelectorAll('input[name="kb-kaigo"]')); }
    function read() {
      var q = {};
      ONE.forEach(function (n) { q[n] = val(n); });
      q.kaigo = kaigo().filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
      return q;
    }
    function draw() {
      var q = read(), v = K.steps(q), html = render(K.answer(q), K.nokori(q), q);
      ONE.concat('kaigo').forEach(function (n) { doc.getElementById('kb-q-' + n).hidden = v.indexOf(n) < 0; });
      doc.getElementById('kb-modotta').hidden = q.ima !== 'shisetsu';
      doc.getElementById('kb-tobi').hidden = !(Number(q.level) >= 4);   // 問1の次が問4になるわけ
      if (html !== last) { out.innerHTML = html; last = html; }
    }
    box.addEventListener('change', function (e) {
      var c = e.target;
      // 「どれにも当てはまらない」と、ほかの選び肢は一緒に付かない
      if (c.name === 'kb-kaigo' && c.checked) kaigo().forEach(function (x) { if (x !== c && (c.value === 'none' || x.value === 'none')) x.checked = false; });
      draw();
    });
    draw();
  }
  return { TEXT: TEXT, render: render, start: start };
});
