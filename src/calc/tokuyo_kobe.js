// 神戸市の特養の点数（kobe-tokuyo.html）の計算。神戸市だけの決まり＝ほかの市の点数はここに入れない。
// 正本は ../../shirabe_20261225_shi/09_神戸市.md の §5（神戸市 特別養護老人ホーム入所指針・平成30年11月 別表1と注、記入見本、Q&A）。
// 見本 920通りと64通りの全部の行と合うかは tests/kobe.test.js が照らす。
// どの点も「低い方」と「高い方」を持つ。資料に答えが無くて決めきれない所は、点を言い切らず、聞く事（ア〜キ）を出す。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KobeTokuyo = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // 1か月に使える量の目安の表（介護保険のあらまし 2026年度 p36 の上限の単位）は、次の報酬の見直しの前の日まで出す
  var VALID_UNTIL = '2027-03-31';

  // 本人の点。左＝障害支援区分3以上／中＝区分2以下か、認知症Ⅱb以上／右＝どちらも無い
  var HONNIN = {
    5: { hidari: 50, naka: 50, migi: 50 },
    4: { hidari: 45, naka: 45, migi: 45 },
    3: { hidari: 50, naka: 45, migi: 40 },
    2: { hidari: 45, naka: 35, migi: 25 },
    1: { hidari: 40, naka: 30, migi: 15 }
  };
  // 家にいる人：在宅サービスの利用率（zero＝まったく使っていない・x＝分からない）
  var RIYOU = { r60: [25, 25], r40: [20, 20], r20: [15, 15], r0: [10, 10], zero: [10, 10], x: [10, 25] };
  // 老健・病院などにいる人：入所・入院の期間（m0＝3か月未満は点を作らない）
  var KIKAN = { y1: 15, m3: 10 };
  // 介護する人の状況（A〜F）
  var KAIGO = { A: 25, B: 25, C: 20, D: 20, E: 15, F: 10 };
  var KAIGO_MAX = 25, LINE = 65;

  // 答えに合わせて出す質問。上から順に、答えていない質問の所で止まる
  //  q＝{ level:'1'〜'5', shogai:'yes'|'no', kubun:'k3'|'k2'|'x', jiritsu:'b'|'a'|'x', ima:'ie'|'shisetsu'|'hoka', riyou, kikan, kaigo:['A'…] か ['none'] }
  function steps(q) {
    var out = [];
    function ask(k) { out.push(k); return k === 'kaigo' ? !!(q.kaigo && q.kaigo.length) : !!q[k]; }
    if (!ask('level')) return out;
    if (Number(q.level) <= 3) {
      if (!ask('shogai')) return out;
      if (!ask(q.shogai === 'yes' ? 'kubun' : 'jiritsu')) return out;
    }
    if (!ask('ima')) return out;
    if (q.ima === 'hoka') return out;                       // 住宅型・サ高住など：介護する人の質問は、答えても合計が決まらない
    if (!ask(q.ima === 'ie' ? 'riyou' : 'kikan')) return out;
    ask('kaigo');
    return out;
  }
  function done(q) {
    var s = steps(q), k = s[s.length - 1];
    if (q.ima === 'hoka' && k === 'ima') return true;
    return k === 'kaigo' && !!(q.kaigo && q.kaigo.length);
  }

  // あと何問か。先の答えで減る事はあっても、増える事はない（まだ決まらない所は、一番多い道で数える＝初めは6）
  function nokori(q) {
    if (done(q)) return 0;
    var s = steps(q);
    return { level: 6, shogai: 5, kubun: 4, jiritsu: 4, ima: 3, riyou: 2, kikan: 2, kaigo: 1 }[s[s.length - 1]];
  }

  // 本人の点 [低い方, 高い方]
  function honnin(q) {
    var r = HONNIN[q.level];
    if (Number(q.level) >= 4) return [r.migi, r.migi];      // 要介護4・5は、障害や認知症で点が変わらない
    if (q.shogai === 'yes') return q.kubun === 'k3' ? [r.hidari, r.hidari] : q.kubun === 'k2' ? [r.naka, r.naka] : [r.naka, r.hidari];
    return q.jiritsu === 'b' ? [r.naka, r.naka] : q.jiritsu === 'a' ? [r.migi, r.migi] : [r.migi, r.naka];
  }
  // 介護する人の点：AかBがあれば25。C〜Fは、2つ以上で25・1つならその点
  function kaigoTen(list) {
    var on = (list || []).filter(function (k) { return KAIGO[k]; });
    if (!on.length) return 0;
    return on.length > 1 ? KAIGO_MAX : KAIGO[on[0]];
  }

  // 答え。まだ途中なら null
  //  { lo, hi, nai:[点を作らなかった欄 'ima' 'kaigo'], bun:要介護1・2の文の印, kiku:[聞く事の記号] }
  function answer(q) {
    if (!done(q)) return null;
    var h = honnin(q), lo = h[0], hi = h[1], nai = [], kiku = [], low = Number(q.level) <= 2;
    var k = q.ima === 'hoka' ? 0 : kaigoTen(q.kaigo);
    if (Number(q.level) <= 3 && q.shogai === 'yes' && q.kubun === 'x') kiku.push('a');
    if (Number(q.level) <= 3 && q.shogai === 'no' && q.jiritsu === 'x') kiku.push('i');
    if (q.ima === 'ie') {
      lo += RIYOU[q.riyou][0] + k; hi += RIYOU[q.riyou][1] + k;
      if (q.riyou === 'x') kiku.push('u');
      if (q.riyou === 'zero') kiku.push('e');
    } else if (q.ima === 'shisetsu') {
      if (q.kikan === 'm0') { nai.push('ima'); lo += k; hi += k; kiku.push('o'); }
      else { lo += KIKAN[q.kikan]; hi += KIKAN[q.kikan] + k; if (k) kiku.push('ka'); }
    } else { nai.push('ima', 'kaigo'); kiku.push('ki'); }

    var bun = '';
    if (low) {
      if (q.ima === 'hoka') bun = 'mada';
      else if (q.ima === 'shisetsu') bun = hi >= LINE ? 'kaigo' : q.kikan === 'm0' && hi + KAIGO_MAX >= LINE ? 'mada' : 'nai';
      else bun = lo >= LINE ? (q.riyou === 'zero' ? 'mikomi' : 'ijou') : hi >= LINE ? 'shidai' : 'nai';
    }
    return { lo: lo, hi: hi, nai: nai, bun: bun, kiku: kiku };
  }

  function expired(today) {
    var d = today || new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) > VALID_UNTIL;
  }

  return { VALID_UNTIL: VALID_UNTIL, LINE: LINE, HONNIN: HONNIN, RIYOU: RIYOU, KIKAN: KIKAN, KAIGO: KAIGO, steps: steps, done: done, nokori: nokori, honnin: honnin, kaigoTen: kaigoTen, answer: answer, expired: expired };
});
