// 千葉市の特養の点数（chiba-tokuyo.html）の計算。千葉市だけの決まり＝ほかの市の点数はここに入れない。
// 正本は ../../shirabe_20261225_shi/16_千葉市.md の §6（千葉市 入所に関する指針 平成27年3月23日施行 別表1「入所申込者評価基準」）。
// どの点も「低い方」と「高い方」を持つ。資料に答えが無くて決めきれない所は、点を言い切らず幅で出し、聞く事（ア〜カ）を付ける。
// 見本20通りと、紙の計算の道具（kensan.py）が作った答えと合うかは tests/chiba.test.js が照らす。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ChibaTokuyo = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // 開いている特養の数・定員・待っている人の数を画面に出すのは、この日まで（2年前の数になる前に消す）
  var VALID_UNTIL = '2027-12-31';
  // 区の表の「これから増える分」の列は、最初の施設（志歩苑）が開く前の日まで。開いた後は「今」と「これから」が食い違うので、列ごと消す（数を直したら延ばす）
  var FUERU_UNTIL = '2027-07-31';

  // 1つの答えの点。[低い方, 高い方] の物は、答えだけでは決まらない
  var TEN = {
    hoken: { yes: 7, no: 0 },                                              // 1 住まいと介護保険
    care: { 5: 15, 4: 11, 3: 7, 2: 0, 1: 0 },                              // 2 要介護度
    dem: { III: 15, II: 10, I: 5, nai: 0, x: [0, 15] },                    // 認知症の日常生活自立度（ほかに介護が必要な家族も同じ点）
    age: { a70: 7, a60: 5, a0: 3 },                                        // ① 主に介護する人の年齢
    futan: { omoi: 7, yaya: 5, karui: 3, nai: 0, x: [0, 7] },              // ② 負担
    byouki: { zenpan: 7, futatsu: 5, dekiru: 3, nai: 0 },                  // ③ 障害や病気
    shigoto: { h8: 7, h4: 5, h0: 3, fuka: 7, nai: 0, x: [0, 7] },          // ④ 働く時間
    kanbyou: { itsumo: 7, hannichi: 5, toki: 3, nai: 0 },                  // ⑤ 子育てや看病
    kakawari: { shou: 7, yaya: 5, futsuu: 3, sekkyoku: 0, x: [0, 7] },     // ⑥ 関わり方
    doukyo: { nai: 7, d1: 5, d4: 3 },                                      // ⑦ 同居の手伝い
    bekkyo: { nai: 7, d1: 5, d4: 3 },                                      // ⑧ 別に暮らす家族の手伝い
    kinjo: { nai: 7, d1: 5, d4: 3 }                                        // ⑨ 近所の人などの手伝い
  };
  var HITORI = 49;        // 一人暮らしは、①〜⑦をまとめて49点
  var KOUREI = 7;         // 高齢者だけの世帯は、⑤が7点
  var HOKA = { c3: 7, c4: 11, c5: 15 }, HOKA12 = 4;   // ほかに介護が必要な家族の加算（要介護1・2は4点・要支援は無し）
  var LINE = 80;

  // 入る前か今の暮らし。まだ分からなければ ''
  function kurashi(q) { return q.live === 'byouin' ? q.mae || '' : q.live || ''; }
  function kazokuAri(q) { return /^c/.test(q.hoka || ''); }

  // この人に聞く質問（画面に出す順）。k＝暮らし
  function list(q, k) {
    var out = ['hoken', 'care', 'dem', 'live'];
    if (q.live === 'byouin') out.push('mae');
    if (!k) return out;
    if (k !== 'hitori') {
      out.push('age');
      if (q.age !== 'inai') { out.push('futan', 'byouki', 'shigoto'); if (k !== 'kourei') out.push('kanbyou'); out.push('kakawari'); }
      out.push('doukyo');
    }
    out.push('bekkyo', 'kinjo', 'hoka');
    if (kazokuAri(q)) out.push('hokadem');
    return out;
  }
  function shown(q) { return list(q, kurashi(q)); }
  // あと何問か。暮らしが決まるまでは、ほかの家族と暮らす人の道（14問）で数える。出ていない質問の答えは数えない
  // 問1〜問◯の◯・出ている問のうち、まだ答えていない物の番号（上から1、2、3…）
  function kazu(q) { return list(q, kurashi(q) || 'kazoku').length; }
  function mada(q) { return shown(q).map(function (n, i) { return q[n] ? 0 : i + 1; }).filter(Boolean); }
  function nokori(q) { return list(q, kurashi(q) || 'kazoku').filter(function (n) { return !q[n]; }).length; }

  // 答え。まだ途中なら null
  //  bun は、介護する人がいない人（mada）では、介護する人の分の点（①〜⑥・0〜42点。高齢者だけの世帯は⑤の7点が入っているので0〜35点）が後で足されても変わらない時だけ ijou・hikui になる
  //  { lo, hi, mada:介護する人の分の点が入っていない, max:最大の点, bun:'ijou'|'shidai'|'hikui', kiku:[聞く事の記号] }
  function answer(q) {
    if (nokori(q)) return null;
    var lo = 0, hi = 0, kiku = [], k = kurashi(q), mada = false;
    function add(t) { var a = Array.isArray(t); lo += a ? t[0] : t; hi += a ? t[1] : t; }
    function ten(n) { add(TEN[n][q[n]]); }
    ['hoken', 'care', 'dem'].forEach(ten);
    if (k === 'hitori') add(HITORI);
    else {
      if (k === 'kourei') add(KOUREI);
      mada = q.age === 'inai';
      if (!mada) { ['age', 'futan', 'byouki', 'shigoto', 'kakawari'].forEach(ten); if (k !== 'kourei') ten('kanbyou'); }
      ten('doukyo');
    }
    ten('bekkyo'); ten('kinjo');
    var hokadem = kazokuAri(q) ? TEN.dem[q.hokadem] : 0;
    if (q.hoka === 'c12') add([HOKA12, HOKA12 + (Array.isArray(hokadem) ? hokadem[1] : hokadem)]);   // 「4点とし」は、全部で4点とも、認知症の点も足すとも読める
    else if (kazokuAri(q)) { add(HOKA[q.hoka]); add(hokadem); }

    if (q.live === 'byouin') kiku.push('a');
    if (mada) kiku.push('i');
    if (q.dem === 'x' || (kazokuAri(q) && q.hokadem === 'x')) kiku.push('u');
    if (k !== 'hitori' && !mada && q.shigoto === 'x') kiku.push('e');
    if (k !== 'hitori' && !mada && (q.futan === 'x' || q.kakawari === 'x')) kiku.push('o');
    if (q.hoka === 'c12' && q.hokadem !== 'nai') kiku.push('ka');

    var top = hi + (mada ? (k === 'kourei' ? 35 : 42) : 0);   // まだ入っていない点が、全部7点だった時
    return { lo: lo, hi: hi, mada: mada, max: kazokuAri(q) ? 130 : 100, bun: lo >= LINE ? 'ijou' : top < LINE ? 'hikui' : 'shidai', kiku: kiku };
  }

  function hizuke(today) {
    var d = today || new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function expired(today) { return hizuke(today) > VALID_UNTIL; }
  function fueruOwari(today) { return hizuke(today) > FUERU_UNTIL; }

  return { VALID_UNTIL: VALID_UNTIL, FUERU_UNTIL: FUERU_UNTIL, LINE: LINE, TEN: TEN, HITORI: HITORI, KOUREI: KOUREI, HOKA: HOKA, HOKA12: HOKA12, kurashi: kurashi, shown: shown, nokori: nokori, answer: answer, expired: expired, fueruOwari: fueruOwari, kazu: kazu, mada: mada };
});
