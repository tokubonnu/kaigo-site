// 千葉市の特養の申し込み（chiba-tokuyo.html）：答えに合わせて質問を出し分け、点数・申し込めるか・順番の決め方・聞く事を出す。
// 計算と出し分けは src/calc/tokuyo_chiba.js（ChibaTokuyo）。外へは何も送らない・保存もしない。
// 文の正本は shirabe_20261225_shi/16_千葉市.md の §6。文を直す時は、先に紙を直してからここへ（tests/chiba.test.js が1字ずつ照らす）。
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../calc/tokuyo_chiba.js') : root.ChibaTokuyo, root);
  if (node) module.exports = api;
  else if (root.document) api.start(root.document);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (K, root) {
  'use strict';

  var JOUKEN = '<a href="#jouken">4つの条件</a>';
  var TEXT = {
    wait: ['問1〜問', 'に答えると合計点が出ます。', '（あと', '問）', '答えると次の質問が出ます。', 'まだの問：', 'まで答えると、残りの質問の数が決まります。'],
    // 1行目：点数
    goukei: '合計', max: '（最大100点）', maxKasan: '<span class="cb-nagai">（ほかの家族の加算を入れて最大130点）</span>',
    // 介護する人がいない人：全部答えた後なので「今のところ」「まだ」と書かない（答え忘れに読める）
    ima: '介護する人の分を除くと', maxMada: '<span class="cb-nagai">（介護する人の分も入れて最大100点）</span>', maxMadaKasan: '<span class="cb-nagai">（介護する人の分も入れて最大130点）</span>', mada: '質問は終わりです。介護する人の分の点は、施設に聞くと決まります。',
    mae: '入院・入所前の暮らしで計算しました。',
    // 2行目：申し込めるか。80点に見えて「入れない」と早合点しないよう、点数のすぐ下に、本文と同じ大きさで
    dekiru: '要介護3以上は、点数に関係なく申し込めます。',
    jouken: JOUKEN + 'のどれかに当てはまれば、点数に関係なく申し込めます。',
    // 4つの文が続くので、どの幅でも1文ずつ行を分ける
    shigai: '点数が低いと申し込めないという決まりは、市の資料にありません。定員29人以下の特養は、原則として千葉市に住民票がある人だけです。ほかの特養も、市外から申し込めるかは施設に聞いてください。',
    joukenMo: JOUKEN + 'のどれかにも当てはまる必要があります。',
    // 3行目：順番の決め方。「届いていません」「足りません」は書かない・80点との差も出さない
    bun: {
      ijou: 'おおむね80点以上です。市の目安では、待つ順番を施設の会議で決めます。',
      shidai: 'おおむね80点以上になるかは、まだ<span class="kin">分かりません。</span>下の「点を決めるために聞くこと」を参考に、施設かケアマネジャーに確認してください。',
      hikui: '市の目安では、申し込んだ順で待ちます。'
    },
    // 介護する人がいない人：後で足される点で変わらない時だけ言い切る（src/calc/tokuyo_chiba.js の bun）
    bunMada: {
      ijou: '介護する人の点数を足さなくても、おおむね80点以上です。市の目安では、待つ順番を施設の会議で決めます。',
      shidai: '施設に聞いた点数次第で、おおむね80点以上になる場合があります。下の「点を決めるために聞くこと」を参考に、施設かケアマネジャーに確認してください。',
      hikui: '介護する人の点数を足しても、市の目安では申し込んだ順で待ちます。'
    },
    // 箱の終わり（どの市も同じ形）：「分かりません」「待ちます」で終わらせず、次の一手を置く
    tsugi: ['次にする事',
      '入居したい施設へ電話します。<a class="kin" href="#h-sagasu">区ごとに施設を探す</a>',
      '介護で困っている事は、申込書の「意見」の欄に書けます。<a class="kin" href="#iken">書いておくことを見る</a>',
      '申込書は施設ごとに出します。ほかの施設にも申し込めます。'],
    // 市外の人は、申し込めるか分からないと上に書いた＝「ほかの施設にも申し込めます」と言わない
    tsugiDasuShigai: '申込書は施設ごとに出します。',
    tsugiShigai: '電話で、千葉市外からも申し込めるか聞きます。<a class="kin" href="#h-sagasu">区ごとに施設を探す</a>',
    // 要介護1・2の人だけ、「意見」の欄の次に足す（出す紙は増えず、申込書の中に、この人だけの欄がある）
    tsugiLow: '申込書の要介護1・2の欄で、当てはまる条件に印を付けます。',
    // 聞く事
    kikuHead: '点を決めるために聞くこと', doko: 'どこに', nan: '何と言って',
    kiku: {
      a: ['申し込む施設', '「今は病院（施設）にいます。介護する人の点数は入院・入所前の暮らしで数えますか？」'],
      i: ['申し込む施設', '「一緒に暮らす家族はいますが、介護する人が<span class="kin">いません。</span>点数はどう数えますか？」'],
      u: ['ケアマネジャー', '「認知症高齢者の日常生活自立度はどの区分ですか？」'],
      e: ['申し込む施設', '「介護する人は高齢で働いていません。就労の点は何点ですか？」'],
      o: ['申し込む施設', '「介護の負担と関わり方の点は、何を見て決めますか？」'],
      ka: ['申し込む施設', '「家族も要介護1（2）で認知症があります。加わる点数は4点だけですか？」'],
      kax: ['申し込む施設', '「家族も要介護1（2）で認知症がある<span class="kin">かもしれません。</span>加わる点数は4点だけですか？」']
    },
    // 全員に出す
    minna: [
      '80点は「おおむね」の目安です。その前後なら、どちらの決め方になるか施設に聞いてください。',
      '市の決まりを参考に、施設ごとに決まりを作っています。順番の決め方が違う場合があります。',
      '2015年3月に始まった市の点数表で計算しています。',
      '正式な点数は施設がつけます。この点数から入居できる時期は分かりません。'
    ]
  };

  // 数と「点」は離さない
  function ten(r) { return '<span class="cb-ten"><strong>' + (r.lo === r.hi ? r.lo : r.lo + '〜' + r.hi) + '</strong>点</span>'; }
  // 問の番号の並び：続く番号が3つ以上なら「問6〜問9」
  function ban(m) {
    var out = [];
    for (var i = 0, j; i < m.length; i = j + 1) {
      for (j = i; m[j + 1] === m[j] + 1; j++);
      if (j - i >= 2) out.push('問' + m[i] + '〜問' + m[j]);
      else for (var k = i; k <= j; k++) out.push('問' + m[k]);
    }
    return out.map(function (x) { return '<span class="cb-iki">' + x + '</span>'; }).join('・');
  }
  // r＝ChibaTokuyo.answer の返り（null＝まだ答えの途中）・n＝あと何問か・q＝答え
  function render(r, n, q) {
    if (!r) {
      var m = K.mada(q);
      return '<p class="wait">' + (K.kurashi(q)
        ? TEXT.wait[0] + K.kazu(q) + TEXT.wait[1] + '<span class="cb-ato">' + TEXT.wait[2] + n + TEXT.wait[3] + '</span>'
        : '問' + K.shown(q).length + TEXT.wait[6]) +   // 暮らし（問4。病院や施設の人は問5）を答えるまでは、残りの数を言い切らない
        (m.length && m.length < K.shown(q).length ? '<span class="cb-tsugi">' + TEXT.wait[5] + ban(m) + '</span>' : '') +
        (K.kurashi(q) ? '' : '<span class="cb-tsugi">' + TEXT.wait[4] + '</span>') + '</p>';   // 暮らし（問4）を答えるまでは、その先の質問がまだ出ていない
    }
    var h = ['<div class="res-main">'], low = Number(q.care) <= 2, shigai = q.hoken !== 'yes';
    h.push('<p class="tk-sum"><span class="tk-dai">' + (r.mada ? TEXT.ima : TEXT.goukei) + '</span> ' + ten(r) + '<span class="tk-max">' + (r.mada ? (r.max > 100 ? TEXT.maxMadaKasan : TEXT.maxMada) : r.max > 100 ? TEXT.maxKasan : TEXT.max) + '</span></p>');
    if (r.mada) h.push('<p class="cb-mada">' + TEXT.mada + '</p>');
    if (q.live === 'byouin') h.push('<p class="cb-mada">' + TEXT.mae + '</p>');
    h.push('<p class="cb-dekiru">' + (shigai ? TEXT.shigai + (low ? TEXT.joukenMo : '') : low ? TEXT.jouken : TEXT.dekiru) + '</p>');
    h.push('<p class="cb-jun">' + (r.mada ? TEXT.bunMada : TEXT.bun)[r.bun] + '</p>');
    h.push('<div class="tsugi"><p class="tsugi-h">' + TEXT.tsugi[0] + '</p><ul>' + [shigai ? TEXT.tsugiShigai : TEXT.tsugi[1]].concat(TEXT.tsugi[2], low ? TEXT.tsugiLow : [], shigai ? TEXT.tsugiDasuShigai : TEXT.tsugi[3]).map(function (t) { return '<li data-kotoba>' + t + '</li>'; }).join('') + '</ul></div></div>');
    if (r.kiku.length) {
      h.push('<h3 class="cb-kiku-h">' + TEXT.kikuHead + '</h3><div class="tbl-wrap"><table class="tbl cb-tate cb-kiku"><thead><tr><th scope="col">' + TEXT.doko + '</th><th scope="col">' + TEXT.nan + '</th></tr></thead><tbody>');
      r.kiku.forEach(function (k) {
        var x = TEXT.kiku[k === 'ka' && q.hokadem === 'x' ? 'kax' : k];
        var dare = k !== 'u' ? '' : q.dem !== 'x' ? 'その家族の' : /^c/.test(q.hoka) && q.hokadem === 'x' ? '本人と、その家族の' : '本人の';   // 誰のケアマネジャーか
        h.push('<tr><th scope="row">' + dare + x[0] + '</th><td data-l="' + TEXT.nan + '"><p class="cb-iu">' + x[1] + '</p></td></tr>');
      });
      h.push('</tbody></table></div>');
    }
    h.push('<ul class="cb-minna">' + TEXT.minna.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>');
    return h.join('');
  }

  function start(doc) {
    if (!K) return;
    var each = function (s, f) { Array.prototype.forEach.call(doc.querySelectorAll(s), f); }, now = new Date();
    // その幅で使わない折れ目（br.cb-br＝スマホ・br.cb-pc＝PC）は外す＝残すと、折り方の部品がそこで文を分けて、右が空く
    function hazusu(el) {
      Array.prototype.forEach.call(el.querySelectorAll('br.cb-br, br.cb-pc'), function (b) {
        if (root.getComputedStyle(b).display !== 'none') return;
        var p = b.parentNode; p.removeChild(b); p.normalize();
      });
    }
    hazusu(doc);
    // 古くなった数は出さない：開いている特養の数・定員・待っている人の数。区の表は、残すと同じ名前が2列並ぶだけなので、ボタンだけの並びに替える
    if (K.expired(now)) {
      each('[data-kazu]', function (e) { e.hidden = true; });
      var hyo = doc.querySelector('.cb-ku');
      if (hyo) {
        var ul = doc.createElement('ul'); ul.className = 'cb-ku-dake';
        each('.cb-ku a', function (a) { var li = doc.createElement('li'); li.appendChild(a); ul.appendChild(li); });
        hyo.parentNode.parentNode.replaceChild(ul, hyo.parentNode);
      }
    }
    if (K.fueruOwari(now)) each('[data-fueru]', function (e) { e.hidden = true; });

    var box = doc.getElementById('cb-form'), out = doc.getElementById('cb-result');
    if (!box || !out) return;
    var NAMES = Array.prototype.map.call(box.querySelectorAll('fieldset'), function (f) { return f.id.replace('cb-q-', ''); }), last = null;
    function draw() {
      var q = {};
      NAMES.forEach(function (n) { var c = box.querySelector('input[name="cb-' + n + '"]:checked'); q[n] = c ? c.value : ''; });
      var v = K.shown(q), html = render(K.answer(q), K.nokori(q), q);
      NAMES.forEach(function (n) {
        var f = doc.getElementById('cb-q-' + n), i = v.indexOf(n), no = f.querySelector('.cb-no');
        f.hidden = i < 0;
        if (i >= 0 && no.textContent !== '問' + (i + 1)) no.textContent = '問' + (i + 1);   // 番号は、出ている問に上から振る
      });
      doc.getElementById('cb-omo').hidden = !K.kurashi(q) || K.kurashi(q) === 'hitori';   // 一人暮らしの人には関係の無い1行
      each('#cb-form > .cb-kumi', function (e) { e.hidden = !e.querySelector('fieldset:not([hidden])'); });
      if (html !== last) { out.innerHTML = html; hazusu(out); last = html; }
    }
    box.addEventListener('change', draw);
    draw();
  }
  return { TEXT: TEXT, render: render, start: start };
});
