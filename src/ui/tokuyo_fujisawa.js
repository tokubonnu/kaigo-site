// 藤沢市の特養の申し込み（fujisawa-tokuyo.html）：日付で変わる所だけ。計算は無い・外へは何も送らない。
//  市の表は毎年4月1日の人数。開くたびに日付（日本時間）を見比べる＝人が何もしなくても、古い人数を今の人数に見せない
//   ① FURUI から：表の上に「1年以上前の人数です。」を足す（すぐ下に「2026年4月1日の人数です」が続く。列の名前は年なので替えない）
//   ② LAST を過ぎたら：人数の列と、人数についての文・出典（data-nin）を出さず、施設・定員・電話だけの一覧にする。題と説明も替える
//  期限の後の文は、その日が来るまで HTML に書かない（文字だけ読む検索や AI が今の話として拾わない）
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root.document) root.FujisawaPage = api.start(root);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var FURUI = '2027-04-01', LAST = '2027-10-31';
  var TEXT = {
    furui: '1年以上前の人数です。',
    title: '藤沢市の特養の申し込み方｜出す所・申込書・施設の電話番号と定員',
    description: '藤沢市の特養（特別養護老人ホーム）は、市内共通の申込書を、入りたい施設へ直接出します。市内19施設の電話番号と定員をまとめました。',
    kae: {
      botan: '施設の一覧を見る',
      midashi: '施設の一覧',
      setsumei: '<li>待っている人の数は、施設に電話で聞いてください。</li>',
      chiisai: '定員29人以下の2か所は、小さな特養です。藤沢市に引っ越して3か月たっていない人は、申し込めるかを先に施設へ聞いてください。'
    }
  };
  function day(d) { return typeof d === 'string' ? d : new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10); }
  function katachi(d) { var t = day(d); return t > LAST ? 'nashi' : t >= FURUI ? 'furui' : 'ima'; }

  function start(win) {
    var doc = win.document, $$ = function (s) { return Array.prototype.slice.call(doc.querySelectorAll(s)); };
    var furui = doc.getElementById('fj-furui'), meta = doc.querySelector('meta[name="description"]');
    if (!furui) return null;
    var moto = { title: doc.title, description: meta ? meta.content : '' };
    var kae = $$('[data-kae]').map(function (e) { return { e: e, moto: e.innerHTML, ato: TEXT.kae[e.getAttribute('data-kae')], ima: true }; });
    function show(d) {
      var k = katachi(d || new Date()), aru = k !== 'nashi';
      furui.hidden = k !== 'furui'; furui.textContent = k === 'furui' ? TEXT.furui : '';
      $$('[data-nin]').forEach(function (e) { e.hidden = !aru; });
      doc.body.classList.toggle('fj-nashi', !aru);
      kae.forEach(function (x) { if (x.ima !== aru) { x.e.innerHTML = aru ? x.moto : x.ato; x.ima = aru; } });
      doc.title = aru ? moto.title : TEXT.title;
      if (meta) meta.content = aru ? moto.description : TEXT.description;
    }
    show();
    return { show: show };
  }
  return { start: start, katachi: katachi, day: day, FURUI: FURUI, LAST: LAST, TEXT: TEXT };
});
