// 横須賀市の特養の点数（yokosuka-tokuyo.html）の計算。横須賀市だけの決まり＝ほかの市の点数はここに入れない。
// 正本は ../../../shirabe_20261225_shi/15_横須賀市.md の §6（横須賀地区特別養護老人ホーム入所の取扱い・令和2年4月1日から適用 の別表）。
// 100点のうち、ここで出せるのは90点まで（残りの最大10点は施設の会議が決める）。見本 165通りの全部の行は tests/yokosuka.test.js が照らす。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YokosukaTokuyo = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var LEVEL = { 5: 45, 4: 40, 3: 30, 2: 20, 1: 10 };
  var KAIGO = { a: 45, b: 40, c: 35, d: 25, e: 25, f: 25 };   // g（どれにも当てはまらない）は点を作らない＝資料に0点の行が無い
  var HITORI = ['a', 'g'];                                    // ほかと同時に選べない
  var MAX = 90;
  // 待っている人の数（市の第9期の計画）を見せる最後の日。第10期の計画が2027年3月を目途にできる
  var MATSU_UNTIL = '2027-03-31';

  // q＝{ level:'1'〜'5', kaigo:['a'…'g'] }
  function nokori(q) { return (LEVEL[q.level] ? 0 : 1) + (q.kaigo && q.kaigo.length ? 0 : 1); }
  // { youkaigo, kazoku（g は null）, goukei, futatsu:b〜f を2つ以上, nashi:g, low:要介護1・2, kiku:[聞く事の記号] }。まだ途中なら null
  function answer(q) {
    if (nokori(q)) return null;
    var k = q.kaigo.filter(function (x) { return KAIGO[x]; }), y = LEVEL[q.level];
    // 2つ以上当てはまる時の数え方は資料に無い → いちばん高い1つ（足すと、表の合計100点に収まらない）
    var z = k.length ? Math.max.apply(null, k.map(function (x) { return KAIGO[x]; })) : null;
    return { youkaigo: y, kazoku: z, goukei: y + (z || 0), futatsu: k.length > 1, nashi: !k.length, low: Number(q.level) <= 2, kiku: k.length > 1 ? ['a'] : k.length ? [] : ['i'] };
  }
  function furui(today) {
    var d = today || new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) > MATSU_UNTIL;
  }
  return { LEVEL: LEVEL, KAIGO: KAIGO, HITORI: HITORI, MAX: MAX, MATSU_UNTIL: MATSU_UNTIL, nokori: nokori, answer: answer, furui: furui };
});
