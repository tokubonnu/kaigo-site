// 特養の申し込みページ（kawasaki-tokuyo.html・yokohama-tokuyo.html）：順番が決まる点数の合計を数える。
// 点数は HTML の value（川崎市＝入退居指針 令和8年10月1日施行 の別表／横浜市＝入退所指針 令和6年4月1日施行 の別表）。ここは足すだけ。
// 項目（ラジオの name）と最大の点は HTML から読む＝市ごとの数字をここに書かない（最大＝項目ごとの一番大きい value の和）。
// 外へは何も送らない・保存もしない。
(function () {
  'use strict';
  var box = document.getElementById('tk-points');
  var out = document.getElementById('tk-total');
  if (!box || !out) return;
  var GROUPS = [], MAX = 0;
  Array.prototype.forEach.call(box.querySelectorAll('input[type="radio"]'), function (r) {
    if (GROUPS.indexOf(r.name) < 0) GROUPS.push(r.name);
  });
  GROUPS.forEach(function (n) {
    var top = 0;
    Array.prototype.forEach.call(box.querySelectorAll('input[name="' + n + '"]'), function (r) { top = Math.max(top, Number(r.value)); });
    MAX += top;
  });
  function calc() {
    var sum = 0, done = 0;
    GROUPS.forEach(function (n) {
      var c = box.querySelector('input[name="' + n + '"]:checked');
      if (c) { sum += Number(c.value); done++; }
    });
    if (done < GROUPS.length) {
      out.innerHTML = '<p class="wait">' + GROUPS.length + 'つとも選ぶと、合計の点数が出ます。（あと' + (GROUPS.length - done) + 'つ）</p>';
      return;
    }
    out.innerHTML = '<div class="res-main"><p class="tk-sum">合計 <strong>' + sum + '</strong>点<span class="tk-max">（最大' + MAX + '点）</span></p></div>';
  }
  box.addEventListener('change', calc);
  calc();
})();
