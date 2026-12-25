// 日付が来たら、古くなる文を消すか、替える（2026-12-25 総点検 D8）。
//  HTML の印：data-made="2027-03-15"＝その日までは、書いてある文のまま。次の日から、data-ato の名前の文に替わる（data-ato が無ければ消える）
//  替わった後の文は HTML に書かず、ここの ATO に置く（隠しておいても、文字だけ読む検索や AI は今の話として拾う）
//  ページを開いたまま日をまたいだ時も、入れ直した時・戻って来た時・刷る時に、同じように替える（2026-12-25 Astra 2回目 🟡5）
//  ほかの部品より先に読む（もどる税金の印刷の紙は、ページの文を写して作る）。外へは何も送らない・保存もしない。
(function (root) {
  'use strict';
  var ATO = {
    shinkoku: '2026年分の確定申告の期間は、2027年3月15日で終わりました。',
    kanpu: '税金が戻るだけの申告は、2031年末までできます。'
  };
  var OWARI = { kanpu: '2031-12-31' };   // 替わった後の文にも、最後の日がある物（過ぎたら消す）
  function kaeru() {
    var d = new Date(), kyou = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    Array.prototype.forEach.call(root.document.querySelectorAll('[data-made]'), function (e) {
      if (kyou <= e.getAttribute('data-made')) return;
      var na = e.getAttribute('data-ato'), ato = ATO[na];
      if (ato && !(OWARI[na] && kyou > OWARI[na])) { if (e.textContent !== ato) e.textContent = ato; return; }
      e.textContent = ''; e.hidden = true; e.style.display = 'none';
    });
  }
  kaeru();
  if (root.addEventListener) ['beforeprint', 'pageshow', 'focus'].forEach(function (t) { root.addEventListener(t, kaeru); });
  // 入れ直した時は、ほかの部品（もどる税金の印刷の紙が、ページの文を写す）より先に替える＝capture
  if (root.document.addEventListener) { root.document.addEventListener('visibilitychange', kaeru); ['input', 'change'].forEach(function (t) { root.document.addEventListener(t, kaeru, true); }); }
  // 出典の「○件の資料を見る」：日付で隠した資料の分は数えない（data-ken＝件数の字・市の特養のページ 2026-12-25）。隠すのは市ごとの js なので、全部動いた後に数える
  if (root.addEventListener) root.addEventListener('DOMContentLoaded', function () {
    Array.prototype.forEach.call(root.document.querySelectorAll('[data-ken]'), function (e) {
      e.textContent = Array.prototype.filter.call(e.closest('details').querySelectorAll('.src-list > li'), function (li) { return !li.hidden; }).length;
    });
  });
})(typeof window !== 'undefined' ? window : this);
