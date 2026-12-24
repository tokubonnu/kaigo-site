/* ページの上へ戻るボタン（2026-12-10・BUBU「これPCだとページTOPに戻るボタンが右下に欲しい」）
   PC だけ出す（マウスを使う機械で 601px〜・それ以外は 1024px〜）。少し下へ読み進めたら右下に出て、押すとページの一番上へ戻る。スマホ・タブレットでは出さない（CSS で隠す）。 */
(function () {
  var btn = document.createElement('a');
  btn.href = '#';
  btn.className = 'to-top';
  btn.setAttribute('aria-label', 'ページの上へ戻る');
  btn.innerHTML = '<span aria-hidden="true">↑</span><span class="to-top-t">上へ</span>';
  btn.addEventListener('click', function (e) {
    e.preventDefault();
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  });
  function onScroll() { btn.classList.toggle('show', window.scrollY > 600); }
  document.addEventListener('DOMContentLoaded', function () {
    document.body.appendChild(btn);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  });
})();

// 広告のリンクは別のタブで開く（計算の画面を残す・2026-12-24 BUBU「target=_blank」）。
// A8 の広告コードは1字も変えない決まり＝HTML はそのまま、画面の側で開き方だけ付ける
document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('[data-ad] a[href]').forEach(function (a) { a.target = '_blank'; a.relList.add('noopener'); }); // noreferrer は付けない＝A8 が掲載ページを見分けるのに参照元が要る
});
