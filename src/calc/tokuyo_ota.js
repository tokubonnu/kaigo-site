/*
 * 大田区の特養の申し込み（ota-tokuyo.html）— 計算と日付だけ（純関数）。2026-12-25 web-coder
 * ・ブラウザでは window.TokuyoOta、node では module.exports。画面・通信には触らない
 * ・中身の正本＝shirabe_20261225_shi/07_大田区.md（§2 締め切り・§4 点数と順番）。計算の見本＝同 07_材料/kensan.py
 * ・出典：点数＝区「優先度評価点数表」（ota_tensu）／順番＝区「優先度評価点数分布表」（ota_bunpu・tokuyo_ota.data.js）
 * ・大田区だけの決まり：症状と体は高い方だけ・介護する家族と家の状況は選んだ中で一番高い1つ・第一希望の1か所だけ10点
 */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./tokuyo_ota.data.js') : root.TokuyoOtaData);
  if (node) module.exports = api;
  else root.TokuyoOta = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (D) {
  'use strict';

  /* ---------- 点数 ---------- */
  // 画面の選ぶ所の value と同じ名前。HTML の「◯点」と合っているかは tests/tokuyo_ota.test.js が見る
  var TEN = {
    level: { 5: 25, 4: 20, 3: 15, 2: 10, 1: 5 },
    shojo: { a1: 5, a2: 5, a3: 5, b1: 3, b2: 3, b3: 3, b4: 3, b5: 3, c1: 1, c2: 1, c3: 1, c4: 1, c5: 1, c6: 1, c7: 1, nashi: 0 },
    kaigo: { 1: 25, 2: 20, 3: 18, 4: 18, 5: 16, 6: 16, 10: 16, 9: 12, 7: 10, 11: 8, 12: 8, 8: 5, 13: 3, 14: 0 },
    ie: { 1: 15, 2: 12, 6: 12, 3: 10, 4: 8, 5: 8, 7: 0 },
    zaitaku: { yes: 5, no: 0 },
    kumin: { yes: 25, no: 0 }
  };
  var DOSA = ['furo', 'noriutsuri', 'idou', 'negaeri', 'shokuji', 'nyou', 'ben'];   // 体の介助の7つ（どれも 0〜2点）
  // ほかの物と同時に選べない物
  var HITORI = { shojo: ['nashi'], kaigo: ['1', '14'], ie: ['1', '7'] };
  var DAIICHI = 10, UE_SHOJO = 20, UE_KARADA = 15, UE_KAIGO = 25;

  function max(a) { return a.reduce(function (x, y) { return Math.max(x, y); }, 0); }
  function has(a, k) { return a.indexOf(k) >= 0; }
  function shojoTen(ks) { return Math.min(UE_SHOJO, ks.reduce(function (s, k) { return s + TEN.shojo[k]; }, 0)); }
  function karadaTen(v) {
    var wa = v.reduce(function (s, n) { return s + n; }, 0);
    return Math.min(UE_KARADA, wa + (v.length === DOSA.length && v.every(function (n) { return n === 2; }) ? 1 : 0));
  }
  function kaigoTen(ks) {
    if (has(ks, '1')) return TEN.kaigo[1];
    var hito = ks.filter(function (k) { return k !== '13' && k !== '14'; });
    if (!hito.length) return 0;                                   // 13 だけ・14 は0点
    return Math.min(UE_KAIGO, max(hito.map(function (k) { return TEN.kaigo[k]; })) + (has(ks, '13') ? TEN.kaigo[13] : 0));
  }
  function ieTen(ks) { return max(ks.map(function (k) { return TEN.ie[k]; })); }
  // 症状だけで体の一番高い点（15点）に届いたら、体の介助は答えが変わらない＝飛ばしてよい
  function tobasu(ks) { return shojoTen(ks) >= UE_KARADA; }

  // a＝{ level:'4', shojo:['b1'], karada:{ furo:1, … }, kaigo:['5','13'], ie:['7'], zaitaku:'yes', kumin:'yes' }（答えていない物は空）
  //  → { nokori: まだの数（7つのうち）, mada: まだの問の番号, kihon: 基本の点, daiichi: 第一希望の施設での点 }
  function tensu(a) {
    var s = a.shojo || [], k = a.karada || {}, g = a.kaigo || [], h = a.ie || [], tobi = tobasu(s);
    var kv = DOSA.filter(function (d) { return k[d] !== undefined && k[d] !== null; }).map(function (d) { return Number(k[d]); });
    var kotae = [!!a.level, s.length > 0, tobi || kv.length === DOSA.length, g.length > 0, h.length > 0, !!a.zaitaku, !!a.kumin];
    var mada = kotae.map(function (x, i) { return x ? 0 : i + 1; }).filter(Boolean);
    if (mada.length) return { nokori: mada.length, mada: mada, tobasu: tobi };
    var kihon = TEN.level[a.level] + Math.max(shojoTen(s), tobi ? 0 : karadaTen(kv)) + kaigoTen(g) + ieTen(h) + TEN.zaitaku[a.zaitaku] + TEN.kumin[a.kumin];
    return { nokori: 0, tobasu: tobi, kihon: kihon, daiichi: kihon + DAIICHI };
  }

  /* ---------- 順番 ---------- */
  // 区の表は11月に点数がついた人だけ＝本人が1人加わるので、終わりの番だけ1つ伸びる
  function junban(name, ten) {
    var f = D.shisetsu.filter(function (x) { return x.name === name; })[0];
    if (!f) return null;
    var i = 0;
    while (i < D.obi.length && ten < D.obi[i][0]) i++;
    if (i >= D.obi.length || ten > D.obi[i][1]) return null;
    var ue = f.nin.slice(0, i).reduce(function (s, n) { return s + n; }, 0), onaji = f.nin[i];
    return { name: name, ue: ue, onaji: onaji, shita: f.kibou - ue - onaji, kara: ue + 1, made: ue + onaji + 1, lo: D.obi[i][0], hi: D.obi[i][1] };
  }
  // 「85点と86点など」「70〜72点など」「62点以下など」「103点以上など」
  function obiKotoba(lo, hi) {
    if (lo === 0) return hi + '点以下など';
    if (hi === D.obi[0][1]) return lo + '点以上など';
    return hi - lo === 1 ? lo + '点と' + hi + '点など' : lo + '〜' + hi + '点など';
  }

  /* ---------- 日付（どこで開いても日本の日付で比べる） ---------- */
  function hi(d) { return new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10); }
  // 順番の表：ima＝今の評価／furui＝1つ前の評価の表／nashi＝順番を出さない（点数だけ）
  function hyou(day) { return day <= D.imaMade ? 'ima' : day <= D.furuiMade ? 'furui' : 'nashi'; }

  // 締め切り（§2 の表）：最後の日。日曜の回は、窓口が開いている土曜（地域包括支援センター）と金曜（ほかの窓口・郵送）に寄せる
  var SHIMEKIRI = ['2027-02-28', '2027-06-30', '2027-10-31', '2028-02-29'];
  var YOUBI = ['日', '月', '火', '水', '木', '金', '土'];
  function hizuke(s, mae) {
    var t = new Date(Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)) - (mae || 0)));
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), w: YOUBI[t.getUTCDay()] };
  }
  // その回の最後の日（日曜なら、窓口が全部閉まる前の土曜）を過ぎたら、次の回に替わる（2027-02-28 から「6月30日」）
  function hiS(s, mae) { return new Date(Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)) - mae)).toISOString().slice(0, 10); }
  function shimekiri(day) {
    var s = SHIMEKIRI.filter(function (x) { return day <= (hizuke(x).w === '日' ? hiS(x, 1) : x); })[0];
    if (!s) return null;                                          // 表の終わり（2028-02-29）を過ぎたら、日にちを出さない
    var owari = hizuke(s);
    return owari.w === '日' ? { kata: day > hiS(s, 2) ? 'doyou' : 'nichiyou', owari: owari, do: hizuke(s, 1), kin: hizuke(s, 2) } : { kata: 'heijitsu', owari: owari };
  }
  var TAMAGAWA = '2027-04-01';                                    // この日から受け入れ停止
  var RYOUKIN = '2027-03-31';                                     // 30日の目安（2026年10月の料金一覧）を出す最後の日＝翌日に国の料金の見直し

  return {
    D: D, TEN: TEN, DOSA: DOSA, HITORI: HITORI, SHIMEKIRI: SHIMEKIRI,
    shojoTen: shojoTen, karadaTen: karadaTen, kaigoTen: kaigoTen, ieTen: ieTen, tobasu: tobasu, tensu: tensu, MAX: 115, MAX1: 125, junban: junban, obiKotoba: obiKotoba,
    hi: hi, hyou: hyou, shimekiri: shimekiri,
    teishi: function (day) { return day >= TAMAGAWA; }, ryoukin: function (day) { return day <= RYOUKIN; }
  };
});
