/*
 * 町田市の特養の申し込み（machida-tokuyo.html）— 計算と決まりだけ（純関数）。2026-12-25 web-coder
 * ・ブラウザでは window.TokuyoMachida、node では module.exports。画面・通信には触らない
 * ・中身の正本＝shirabe_20261225_shi/13_町田市.md §6。見本の計算＝同 13_材料/kensan.py
 * ・出典＝町田市特別養護老人ホーム入所指針（2021年11月17日から適用）の点数表（machida_shishin）
 * ・町田市だけの決まり：100点のうち市内共通の50点分だけ計算できる。残りの50点は施設が決める＝合計は幅で出す。理由は1つ2点を全部足す
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TokuyoMachida = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var LEVEL = { 5: 30, 4: 25, 3: 20, 2: 15, 1: 10 };
  // 入居したい理由（申込書の「入所希望の理由」の順）。J＝家族はいるが介護できる人がいない：点が付くかは施設に聞く＝まだ入れない
  var RIYUU = { A: 2, J: 0, B: 2, C: 2, D: 2, E: 2, F: 2, G: 2, H: 2, I: 2, nashi: 0 };
  var JIKI = { shikyu: 2, hantoshi: 2, ichinen: 0, ninen: 0 };
  var KYOTSU = 50, SHISETSU = 50, J_TEN = 2;
  // 「身寄りがなく、介護する人がいない」（A）と一緒に選べない物＝家族や介護する人がいる項目（市の決まりではなく、項目の意味から）
  var A_TO = ['B', 'C', 'D', 'G', 'J'];
  function has(a, x) { return a.indexOf(x) >= 0; }

  // 後から v を押した時：'' ＝選べる／'A'・'nashi' ＝選べないわけ（先に付けた印は消さない）
  function butsukaru(ima, v) {
    var hoka = ima.filter(function (x) { return x !== v; });
    if (v === 'nashi' ? hoka.length : has(hoka, 'nashi')) return 'nashi';
    if (v === 'A' ? hoka.some(function (x) { return has(A_TO, x); }) : has(A_TO, v) && has(hoka, 'A')) return 'A';
    return '';
  }
  // 選べないわけになっている、先に付けた印の並び（画面で名前を言う）
  function aite(ima, v) {
    return ima.filter(function (x) { return x !== v && (v === 'nashi' || x === 'nashi' || (v === 'A' ? has(A_TO, x) : has(A_TO, v) && x === 'A')); });
  }
  // a＝{ level:'4', riyuu:['B','D'], jiki:'hantoshi' } → { nokori: まだの数, mada: まだの問の番号 } か { nokori:0, kyotsu, shita, ue, j, g }
  function tensu(a) {
    var r = a.riyuu || [], mada = [a.level, r.length, a.jiki].map(function (x, i) { return x ? 0 : i + 1; }).filter(Boolean);
    if (mada.length) return { nokori: mada.length, mada: mada };
    var k = LEVEL[a.level] + r.reduce(function (s, x) { return s + RIYUU[x]; }, 0) + JIKI[a.jiki], j = has(r, 'J');
    return { nokori: 0, kyotsu: k, shita: k, ue: k + SHISETSU + (j ? J_TEN : 0), j: j, g: has(r, 'G'), karui: a.level === '1' || a.level === '2' };
  }
  // 「入居できた人のうち、9割は1年未満」（2022年度）を見せる最後の日。どこで開いても日本の日付で比べる
  var MACHI_LAST = '2027-04-30';
  function hi(d) { return new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10); }

  return { LEVEL: LEVEL, RIYUU: RIYUU, JIKI: JIKI, KYOTSU: KYOTSU, SHISETSU: SHISETSU, A_TO: A_TO, MACHI_LAST: MACHI_LAST, butsukaru: butsukaru, aite: aite, tensu: tensu, hi: hi };
});
