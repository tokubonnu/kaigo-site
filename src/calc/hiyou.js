/*
 * 特養の月の費用（tokuyo-hiyou.html）— 計算だけ（純関数）。2026-12-11 growth-content
 * ・ブラウザでは window.HiyouCalc、node では module.exports で使う。画面・通信には触らない
 * ・数字の出どころ（どれも data/source_watch.json の見張りに載せた・台帳は 数字の台帳.md の #36）
 *     食費・部屋代（居住費）の1日の額と段階の条件：厚労省 介護保険最新情報 Vol.1506（令和8年5月29日・令和8年8月1日から）＝wam_vol1506
 *     介護の基本の単位（1日・定員30人以上の特養）：厚労省「介護報酬の算定構造」R8.6.1 の介護福祉施設サービス＝mhlw_santei_r8
 *     1単位の単価（人件費割合45%の群＝介護老人福祉施設）：その他 10円〜1級地 10.90円＝mhlw_unit_yen
 *     介護の自己負担の月の上限（高額介護サービス費）：厚労省リーフレット＝mhlw_kougaku（2割・3割の上限は「利用者又は同一世帯」の65歳以上の課税所得で決まる＝同じ Q&A）
 *       ／個人15,000円の年金などの額が令和8年8月から82.65万円＝mhlw_vol1516（政令第219号）。段階の82.65万円＝mhlw_vol1513
 *     職員の処遇の加算（介護職員等処遇改善加算）：所定単位×113〜176/1000＝mhlw_santei_r8（18枚目）。目安の注だけに使う（合計には入れない）
 *     住民税がかからない人と生活保護の人は1割＝sapporo_futanwariai ＝2割・3割の人は本人に住民税がかかる＝第4段階（Vol.1506 4枚目）
 * ・ひと月＝30日。介護の費用＝単位×30日×単価（1円未満は切って円に）。自己負担＝費用−保険から出る分（費用×給付の割合の1円未満を切る）
 *   ＝data/calc_tokuyo_roken.py（川崎市のページ）と同じ決め
 * ・入っていない物：施設ごとの加算・日用品や理美容などの実費・医療費（画面に書く。処遇改善の加算だけは上に乗る目安を出す）
 * ・上限（高額介護サービス費）は所得で決まり、預貯金や負担限度額の認定の有無は関係しない（2026-12-11 別の目の照合で直した）＝
 *   「認定なし」は2つ：'4'＝住民税がかかる世帯／'4n'＝住民税はかからないが認定を受けていない（預貯金が上限をこえる等）。'4n' は年金などの額で上限 15,000／24,600円
 * ・2027年4月の介護報酬の見直しで単位・単価が変わる＝VALID_UNTIL を過ぎたら画面は目安を止める（kaitei2027 の見張り）
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HiyouCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VALID_UNTIL = '2027-03-31';
  var DAYS = 30;

  // 部屋の型（安い順）。units＝要介護3・4・5 の1日の単位
  var ROOMS = [
    { key: 'tashou', name: '多床室', units: { 3: 732, 4: 802, 5: 871 } },
    { key: 'jurai', name: '従来型個室', units: { 3: 732, 4: 802, 5: 871 } },
    { key: 'unitTashou', name: 'ユニット型個室的多床室', units: { 3: 815, 4: 886, 5: 955 } },
    { key: 'unit', name: 'ユニット型個室', units: { 3: 815, 4: 886, 5: 955 } }
  ];
  // 段階（食費・部屋代の軽減＝負担限度額認定）。'4'＝認定なし（基準費用額）
  var STAGES = [
    { key: '1', name: '第1段階' },
    { key: '2', name: '第2段階' },
    { key: '3a', name: '第3段階①' },
    { key: '3b', name: '第3段階②' },
    { key: '4', name: '認定なし（住民税がかかる世帯）' },
    { key: '4n', name: '認定なし（住民税がかからない世帯）' }
  ];
  // 部屋代（居住費）の1日の額：段階ごと（Vol.1506 の表・令和8年8月から）
  var ROOM_DAY = {
    tashou: { 1: 0, 2: 430, '3a': 430, '3b': 530, 4: 915 },
    jurai: { 1: 380, 2: 480, '3a': 880, '3b': 980, 4: 1231 },
    unitTashou: { 1: 550, 2: 550, '3a': 1370, '3b': 1470, 4: 1728 },
    unit: { 1: 880, 2: 880, '3a': 1370, '3b': 1470, 4: 2066 }
  };
  // 食費の1日の額：段階ごと
  var FOOD_DAY = { 1: 300, 2: 390, '3a': 680, '3b': 1420, 4: 1545 };
  // 部屋代・食費の表の段階（認定なしの2つは同じ額＝'4n' は '4' の額を使う）
  function feeKey(stage) { return stage === '4n' ? '4' : stage; }
  // 職員の処遇の加算（介護職員等処遇改善加算）の率（1000分の）：（Ⅳ）113〜（Ⅰ）ロ 176
  var SHOGU = { low: 113, high: 176 };
  var SHOGU_ALL = [113, 136, 159, 163, 172, 176];           // （Ⅳ）（Ⅲ）（Ⅱ）イ（Ⅰ）イ（Ⅱ）ロ（Ⅰ）ロ
  // 1単位の単価（円の100倍＝小数を避ける）。地域で 10円〜10.90円
  var PRICE_X100 = { low: 1000, high: 1090 };
  var PRICE_ALL = [1000, 1014, 1027, 1045, 1054, 1068, 1072, 1090];   // その他・7級地〜1級地（人件費45%の群・mhlw_unit_yen）
  // 介護の自己負担の月の上限（高額介護サービス費）。
  //  kazei（2割・3割の人に聞く・本人か同じ世帯の65歳以上の人の課税所得）：a＝380万円未満・b＝380万〜690万円未満・c＝690万円以上
  //  nenkin（住民税がかからない世帯で認定なしの人に聞く）：le＝年金などが年82.65万円以下（15,000円）・gt＝こえる（24,600円）
  var CAP = { stage12: 15000, stage3: 24600, a: 44400, b: 93000, c: 140100 };

  function roomOf(key) { for (var i = 0; i < ROOMS.length; i++) if (ROOMS[i].key === key) return ROOMS[i]; return null; }
  function stageOf(key) { for (var i = 0; i < STAGES.length; i++) if (STAGES[i].key === String(key)) return STAGES[i]; return null; }

  // 介護の自己負担（上限の前）。units＝1日の単位、priceX100＝単価×100、rate＝1〜3（割）、shogu＝処遇改善の加算の率（1000分の・無ければ0）
  function careSelf(units, priceX100, rate, shogu) {
    var u = units * DAYS;
    if (shogu) u += Math.round(u * shogu / 1000);
    var cost = Math.floor(u * priceX100 / 100);
    var benefit = Math.floor(cost * (10 - rate) / 10);
    return { cost: cost, self: cost - benefit };
  }

  // 上限：第1・第2段階＝個人15,000円／第3段階＝世帯24,600円／認定なしで住民税がかからない世帯＝年金などの額で15,000円か24,600円／
  //       住民税がかかる世帯＝2割・3割は課税所得で 44,400／93,000／140,100円、1割は44,400円（1割の自己負担は最大でも約3.1万円＝どの上限にも届かない）
  function capFor(stage, rate, kazei, nenkin) {
    var s = String(stage);
    if (s === '1' || s === '2') return CAP.stage12;
    if (s === '3a' || s === '3b') return CAP.stage3;
    if (s === '4n') return nenkin === 'le' ? CAP.stage12 : nenkin === 'gt' ? CAP.stage3 : null;
    if (rate === 2 || rate === 3) return CAP[kazei] || null;
    return CAP.a;
  }

  // 2割・3割の人は住民税がかかる＝軽減の認定（世帯全員が住民税非課税の人だけ）の対象外。段階は「認定なし」で計算する
  function effectiveStage(stage, rate) { return rate === 1 ? String(stage) : '4'; }

  /*
   * 月の額。opt = { room: 'tashou'|'jurai'|'unitTashou'|'unit', level: 3|4|5, rate: 1|2|3, stage: '1'|'2'|'3a'|'3b'|'4'|'4n',
   *                 kazei: 'a'|'b'|'c'（2割・3割の時だけ要る）, nenkin: 'le'|'gt'（1割で '4n' の時だけ要る）, other: そのほかの費用（円・月・空なら0） }
   * 足りない時は null
   */
  function monthly(opt) {
    var o = opt || {};
    var r = roomOf(o.room);
    var level = Number(o.level), rate = Number(o.rate);
    if (!r || !r.units[level] || [1, 2, 3].indexOf(rate) < 0 || !stageOf(o.stage)) return null;
    if (rate !== 1 && !CAP[o.kazei]) return null;
    var stage = effectiveStage(o.stage, rate);
    var cap = capFor(stage, rate, o.kazei, o.nenkin);
    if (!cap) return null;
    // 食費と部屋代の段階は、遺族年金・障害年金も入れて決まる。月の上限は、入れずに決まる＝第3段階①・②の人は、上限が15,000円の人と24,600円の人がいる（2026-12-25。②は Astra 2回目で足した：老齢70万＋遺族60万の人）
    var capLow = stage === '3a' || stage === '3b' ? CAP.stage12 : cap;
    var lo = careSelf(r.units[level], PRICE_X100.low, rate);
    var hi = careSelf(r.units[level], PRICE_X100.high, rate);
    var care = { low: Math.min(lo.self, capLow), high: Math.min(hi.self, cap), rawLow: lo.self, rawHigh: hi.self, cap: cap, capLow: capLow, capped: hi.self > cap };
    // 処遇改善の加算がついた時に、介護の分がどれだけ上がるか（上限を当てた後）：同じ地域・同じ上限のまま、つく前と後の差を取り、その中の一番少ない差と多い差
    //  （2026-12-25 前は「低い地域・低い上限」と「高い地域・高い上限」の2通りだけを見て、一番多い差を落としていた）
    var ups = [];
    PRICE_ALL.forEach(function (p) {
      var mae = careSelf(r.units[level], p, rate).self;
      SHOGU_ALL.forEach(function (k) {
        var ato = careSelf(r.units[level], p, rate, k).self;
        [capLow, cap].forEach(function (c) { ups.push(Math.min(ato, c) - Math.min(mae, c)); });
      });
    });
    var shogu = { low: Math.min.apply(null, ups), high: Math.max.apply(null, ups) };
    var fk = feeKey(stage);
    var roomDay = ROOM_DAY[r.key][fk], foodDay = FOOD_DAY[fk];
    var other = Math.max(0, Math.floor(Number(o.other) || 0));
    var fixed = (roomDay + foodDay) * DAYS + other;
    return {
      room: r, level: level, rate: rate, stage: stageOf(stage), stageForced: stage !== String(o.stage), units: r.units[level],
      care: care, shogu: shogu, roomDay: roomDay, foodDay: foodDay, roomMonth: roomDay * DAYS, foodMonth: foodDay * DAYS, other: other,
      total: { low: care.low + fixed, high: care.high + fixed }
    };
  }

  // 部屋代＋食費（月・30日）の早見表：段階（行）×部屋の型（列）
  function roomFoodTable() {
    return STAGES.filter(function (s) { return s.key !== '4n'; }).map(function (s) {
      return { stage: s, cells: ROOMS.map(function (r) { return { room: r, yen: (ROOM_DAY[r.key][s.key] + FOOD_DAY[s.key]) * DAYS }; }) };
    });
  }

  // 1割の人の幅（要介護3〜5・全部の部屋と段階・地域の幅も含む）＝ページの頭の答え
  function range1wari() {
    var min = Infinity, max = 0;
    ROOMS.forEach(function (r) {
      [3, 4, 5].forEach(function (lv) {
        STAGES.forEach(function (s) {
          ['le', 'gt'].forEach(function (nk) {
            var m = monthly({ room: r.key, level: lv, rate: 1, stage: s.key, nenkin: nk });
            min = Math.min(min, m.total.low); max = Math.max(max, m.total.high);
          });
        });
      });
    });
    return { min: min, max: max };
  }

  // 期限（2027年4月の見直しの前の日まで）を過ぎたか
  function expired(today) {
    var d = today || new Date();
    var y = d.getFullYear(), m = ('0' + (d.getMonth() + 1)).slice(-2), dd = ('0' + d.getDate()).slice(-2);
    return (y + '-' + m + '-' + dd) > VALID_UNTIL;
  }

  // 円→「13.7万」（千円の位で四捨五入・.0 は外す）
  function man(yen) { var v = Math.round(yen / 1000) / 10; return String(v) + '万'; }
  // 円→「136,980」
  function yen(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  return {
    VALID_UNTIL: VALID_UNTIL, DAYS: DAYS, ROOMS: ROOMS, STAGES: STAGES, ROOM_DAY: ROOM_DAY, FOOD_DAY: FOOD_DAY, PRICE_X100: PRICE_X100, PRICE_ALL: PRICE_ALL, CAP: CAP, SHOGU: SHOGU, SHOGU_ALL: SHOGU_ALL,
    careSelf: careSelf, capFor: capFor, effectiveStage: effectiveStage, monthly: monthly, roomFoodTable: roomFoodTable, range1wari: range1wari,
    expired: expired, man: man, yen: yen
  };
});
