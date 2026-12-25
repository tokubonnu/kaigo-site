/*
 * 家族信託の費用（kazoku-shintaku-hiyou.html）— 計算だけ（純関数）。2026-12-11 growth-content
 * ・ブラウザでは window.ShintakuCalc、node では module.exports で使う。画面・通信には触らない
 * ・数字の元：RELAY_INK/WEB/growth/調べ/kaigo_kazokushintaku_20261211/ の 実費の数字.md・道順の裏取り.md の「確認」の行だけ（数字の台帳.md #37）
 *     登記の税：土地 3/1000（租税特別措置法72条・2029-03-31 まで＝egov_sochi72）・建物 4/1000（登録免許税法 別表第一＝egov_toumen）・
 *               委託者から受託者へ名義を移す登記は0円（同7条）・計算が1,000円に満たない時は1,000円（同19条）
 *     不動産取得税：0円（地方税法73条の7 第3号＝egov_chihouzei）
 *     公正証書：信託加算 13,000円（信託財産1億円以下・公証人手数料令22条の2＝egov_koshonin_rei）／表の額（別表・2025年10月1日から＝koshonin_tesuryo_pdf）
 *     登記だけ頼んだ時の報酬：公開の料金表4件で 77,000〜165,000円（税込・3件は「〜」つきの下限）
 *     組むのを頼んだ時の報酬（税込・登記の報酬は別）：#1 fee_madoguchi・#4 fee_benri（3000万円以下だけ）・#5 fee_akashi
 * ・表の額をどの段に当てるか（信託契約の目的の価額）は公的な資料に無い＝未確認。信託財産の額をそのまま当てた額を「目安」として出せるが、
 *   事務所 #1 の公開の計算例（7000万円で公証人手数料「約7万円」）と、目安（49,000＋13,000＝62,000円）が合わない。
 *   2026-12-11 深夜 1号の決め＝合計に入れる（MEYASU_IN_TOTAL＝true）。合計の横に「別途」があると、読む人はどれが自分の額か決められない。
 *   目安である事は、頭の合計のすぐ下の1行と、計算の結果の注で言う（shintaku.test.js が入れた時・入れない時の両方の額を確かめている）
 * ・入っていない物：市区町村の証明書代・登記事項証明書・銀行の口座の費用・公正証書の枚数と正本謄本の分（画面に書く）
 * ・端数：税額の100円未満は切り捨て（国税通則法119条1項＝egov_tsusoku119）を計算に入れた（2026-12-25・前は注だけだった）。
 *   課税標準の千円未満の切り捨て（同118条）は確かめていない
 * ・公証人の手数料表の額（目安）は合計に入れ、A の内訳に「公証人の手数料表の額（目安）」の行で出す（2026-12-11 深夜 1号の決め）
 * ・土地の 0.3% は 2029-03-31 まで＝VALID_UNTIL を過ぎたら画面は計算を止める（見張りの期限 shintaku_tochi2029）
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ShintakuCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VALID_UNTIL = '2029-03-31';
  var MEYASU_IN_TOTAL = true;
  var MAN = 10000, OKU = 100000000;
  var KASAN = 13000;                       // 信託加算
  var TOUKI_FEE = { low: 77000, high: 165000, count: 4 };   // 登記だけ頼んだ時の報酬（税込）

  // 公証人手数料令 別表（目的の価額→手数料）。上の段は「超えた額5000万円までごとに」足す
  var TABLE = [
    { upTo: 50 * MAN, fee: 3000 }, { upTo: 100 * MAN, fee: 5000 }, { upTo: 200 * MAN, fee: 7000 },
    { upTo: 500 * MAN, fee: 13000 }, { upTo: 1000 * MAN, fee: 20000 }, { upTo: 3000 * MAN, fee: 26000 },
    { upTo: 5000 * MAN, fee: 33000 }, { upTo: OKU, fee: 49000 }
  ];
  function tableFee(v) {
    if (v <= 0) return 0;
    for (var i = 0; i < TABLE.length; i++) if (v <= TABLE[i].upTo) return TABLE[i].fee;
    var step = 5000 * MAN;
    if (v <= 3 * OKU) return 49000 + Math.ceil((v - OKU) / step) * 15000;
    if (v <= 10 * OKU) return 109000 + Math.ceil((v - 3 * OKU) / step) * 13000;
    return 291000 + Math.ceil((v - 10 * OKU) / step) * 9000;
  }

  // 登記の税：土地×3/1000＋建物×4/1000。100円未満は切り、1,000円に満たなければ1,000円（不動産があれば必ずかかる・国税通則法119条・登録免許税法19条）
  function registTax(land, bldg) {
    if (land + bldg <= 0) return 0;
    return Math.max(1000, Math.floor((land * 3 + bldg * 4) / 1000 / 100) * 100);
  }

  // 組むのを頼んだ時の報酬（公開の料金表・税込・登記の報酬は別）。v＝信託財産の額。1億円を超えたら出さない（式を確かめた範囲の外）
  function buildFees(v) {
    if (v <= 0 || v > OKU) return null;
    var list = [];
    list.push(495000 + Math.round(Math.max(0, Math.min(v, OKU) - 5000 * MAN) * 8 / 1000));   // #1（円に丸める。万円より下まで入れると「504,876.536円」と出ていた・2026-12-25）
    if (v <= 3000 * MAN) list.push(495000);                                         // #4（3000万円以下だけ）
    list.push(v <= 3000 * MAN ? 363000 : Math.round(v * 66 / 10000) + 165000);      // #5
    return { low: Math.min.apply(null, list), high: Math.max.apply(null, list), count: list.length };
  }

  /*
   * 3つの道。opt = { land, bldg, cash（円）, kosei: true|false（公正証書にするか）, meyasu: 表の額の目安を合計に入れるか（既定 MEYASU_IN_TOTAL） }
   * 返す物：A（全部自分で）・B（登記だけ頼む）・C（全部頼む）の内訳と合計。合計は {low, high}
   */
  function roads(opt) {
    var o = opt || {};
    var land = Math.max(0, Math.round(Number(o.land) || 0)), bldg = Math.max(0, Math.round(Number(o.bldg) || 0)), cash = Math.max(0, Math.round(Number(o.cash) || 0));
    var v = land + bldg + cash;
    if (v <= 0) return null;
    var kosei = o.kosei !== false;
    var meyasu = o.meyasu === undefined ? MEYASU_IN_TOTAL : !!o.meyasu;
    var hasRe = land + bldg > 0;
    var tax = registTax(land, bldg);
    var kasan = kosei && v <= OKU ? KASAN : 0;
    var table = kosei ? tableFee(v) : 0;
    var a = tax + kasan + (meyasu ? table : 0);
    var touki = hasRe ? { low: TOUKI_FEE.low, high: TOUKI_FEE.high } : null;
    var build = buildFees(v);
    var B = { low: a + (touki ? touki.low : 0), high: a + (touki ? touki.high : 0) };
    var C = build ? { low: a + build.low + (touki ? touki.low : 0), high: a + build.high + (touki ? touki.high : 0) } : null;
    return {
      v: v, land: land, bldg: bldg, cash: cash, kosei: kosei, meyasu: meyasu, hasRe: hasRe,
      tax: tax, transferTax: 0, acquisitionTax: 0, kasan: kasan, table: table,
      touki: touki, toukiCount: TOUKI_FEE.count, build: build,
      A: { low: a, high: a }, B: B, C: C
    };
  }

  function expired(today) {
    var d = today || new Date();
    var y = d.getFullYear(), m = ('0' + (d.getMonth() + 1)).slice(-2), dd = ('0' + d.getDate()).slice(-2);
    return (y + '-' + m + '-' + dd) > VALID_UNTIL;
  }
  function yen(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  // 円→「7万7000」「16万5000」「44万」
  function manYen(n) {
    var m = Math.floor(n / MAN), r = n % MAN;
    return (m ? m + '万' : '') + (r ? String(r) : '');
  }

  return {
    VALID_UNTIL: VALID_UNTIL, MEYASU_IN_TOTAL: MEYASU_IN_TOTAL, KASAN: KASAN, TOUKI_FEE: TOUKI_FEE, TABLE: TABLE,
    tableFee: tableFee, registTax: registTax, buildFees: buildFees, roads: roads, expired: expired, yen: yen, manYen: manYen
  };
});
