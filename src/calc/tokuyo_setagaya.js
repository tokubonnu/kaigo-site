// 世田谷区の特養（setagaya-tokuyo.html）の計算：点数の合計・点数帯・希望する施設での順番の目安。画面のことは知らない（画面＝src/ui/tokuyo_setagaya.js）。
// 点の元＝世田谷区特別養護老人ホーム入所指針（令和8年10月1日改定）別表2／順番の元＝区の「ポイント分布表」（src/calc/tokuyo_setagaya.data.js・毎月替わる）
// 中身の紙＝shirabe_20261225_shi/08_世田谷区.md の5。照らし＝tests/setagaya.test.js（見本＝tests/fixtures/setagaya_mihon.csv）
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SetagayaCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var LEVEL = { 5: 30, 4: 25, 3: 20, 2: 10, 1: 5 };                                    // A 要介護度
  var KIHON = { y2: 20, m18: 15, y1: 10, m6: 5, m0: 0 };                               // B 要介護1以上が続いている期間【基本】
  var KASAN = { y2: 10, u2: 5 };                                                       // C 要介護3以上が続いている期間【加点分】
  var NASHI = 30, RIYUU = 5, RIYUU_MAX = 4, KOUDOU = 5, KOUDOU_MAX = 2;                // D 介護する人・E 行動や症状
  var MAX = 100;
  // 点数帯＝区の表の5つの列。retsu＝区の表の列の見出し（読む時の形）／kata＝画面での呼び方
  var BANDS = [
    { min: 80, kata: '100〜80点', retsu: '100〜80点' },
    { min: 70, kata: '75点・70点', retsu: '75・70点' },
    { min: 60, kata: '65点・60点', retsu: '65・60点' },
    { min: 50, kata: '55点・50点', retsu: '55・50点' },
    { min: 0, kata: '45点以下', retsu: '45点以下' }
  ];
  // 更新の書類の提出期限。この日まで、頭の札と「更新の書類が届いた人」の行を出す（次の日から自動で消える）
  var KOUSHIN_LAST = '2027-01-20';

  // a＝{ level:'1'〜'5', kihon, kasan, kazoku:'nashi'|'iru', riyuu:選んだ数, koudou:選んだ数 }
  // まだ選んでいない問いの番号（問5は0個でよい・要介護1・2は問3を聞かない）
  function nokori(a) {
    var n = [];
    if (!(a.level in LEVEL)) n.push(1);
    if (!(a.kihon in KIHON)) n.push(2);
    if (Number(a.level) >= 3 || !(a.level in LEVEL)) { if (!(a.kasan in KASAN)) n.push(3); }
    if (a.kazoku !== 'nashi' && a.kazoku !== 'iru') n.push(4);
    return n;
  }
  // 点の合計。選び終わっていなければ null
  function total(a) {
    if (nokori(a).length) return null;
    if (Number(a.level) >= 3 && a.kasan === 'y2' && a.kihon !== 'y2') return null;      // 要介護3以上が2年以上なら、要介護1以上も必ず2年以上
    return LEVEL[a.level] + KIHON[a.kihon] +
      (Number(a.level) >= 3 ? KASAN[a.kasan] : 0) +
      (a.kazoku === 'nashi' ? NASHI : Math.min(a.riyuu || 0, RIYUU_MAX) * RIYUU) +
      Math.min(a.koudou || 0, KOUDOU_MAX) * KOUDOU;
  }
  // 点数帯の番号（0〜4）
  function band(t) { for (var i = 0; i < BANDS.length; i++) if (t >= BANDS[i].min) return i; return BANDS.length - 1; }
  // f＝データの1施設（nin＝点数帯ごとの人数5つ）。終わりは、これから申し込む本人が1人加わる分の +1
  function junban(f, t) {
    var i = band(t), ue = 0, shita = 0;
    f.nin.forEach(function (n, k) { if (k < i) ue += n; else if (k > i) shita += n; });
    var onaji = f.nin[i], from = ue + 1, to = ue + onaji + 1;
    return { ue: ue, onaji: onaji, shita: shita, from: from, to: to, text: from === to ? from + '番くらい' : from + '〜' + to + '番' };
  }
  // 日本の日付（'2027-02-08' の形）。読む人の端末の時間帯によらず同じ日に切り替わる
  function day(d) { return typeof d === 'string' ? d : new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10); }
  function junbanOn(data, d) { return day(d) <= data.last; }          // 順番の表を見せてよい日か（最後の日の当日まで）
  function koushinOn(d) { return day(d) <= KOUSHIN_LAST; }
  function jaDay(s) { var p = s.split('-').map(Number); return p[0] + '年' + p[1] + '月' + p[2] + '日'; }

  return { LEVEL: LEVEL, KIHON: KIHON, KASAN: KASAN, BANDS: BANDS, MAX: MAX, KOUSHIN_LAST: KOUSHIN_LAST, nokori: nokori, total: total, band: band, junban: junban, day: day, junbanOn: junbanOn, koushinOn: koushinOn, jaDay: jaDay };
});
