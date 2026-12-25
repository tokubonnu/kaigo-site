/*
 * 家で介護、月いくら？ あと何回休める？（ie-de-ikura.html）— 計算だけ（純関数）。2026-12-24
 * ・ブラウザでは window.ZaitakuCalc、node では module.exports で使う。画面・通信には触らない
 * ・決まりと数字の正本＝../../naiyou_b_20261224/01_家で月いくら.md（§1 計算の決まり・§2 数字の表・§3 試験に使う答え）
 * ・全部、整数でかけてから割る（単価は100倍・保険の割合は10倍・加算の率は1000倍・ヘルパーの割り増しは100倍）
 * ・置き方は4つ：lo＝下・hi＝上（月の額の幅）／avg＝国の平均（国の統計の平均）・few＝加算が多い場合（あと何回）
 * ・統計は毎月出る。直すのは年1回（STAT の所だけ）。料金の見直し（2027年）は、数字だけでなく枠に入れる加算の種類も変わりうる
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ZaitakuCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VALID_UNTIL = '2027-03-31';
  var DAYS = 30, DAYS_LONG = 31;
  var STAY_MAX = 15;                       // 泊まりの日数の目安（認定の期間のおおむね半分）

  /* ---------- 数字（§2）。並びは要介護1〜5 ---------- */
  // 枠の額（月・単位）
  var WAKU = [16765, 19705, 27048, 30938, 36217];
  // デイサービス 1回の基本の単位：big＝定員19人以上・small＝18人以下
  var DAY = {
    '3': { name: '3時間台', big: [370, 423, 479, 533, 588], small: [416, 478, 540, 600, 663] },
    '4': { name: '4時間台', big: [388, 444, 502, 560, 617], small: [436, 501, 566, 629, 695] },
    '5': { name: '5時間台', big: [570, 673, 777, 880, 984], small: [657, 776, 896, 1013, 1134] },
    '6': { name: '6時間台', big: [584, 689, 796, 901, 1008], small: [678, 801, 925, 1049, 1172] },
    '7': { name: '7時間台', big: [658, 777, 900, 1023, 1148], small: [753, 890, 1032, 1172, 1312] },
    '8': { name: '8時間台', big: [669, 791, 915, 1041, 1168], small: [783, 925, 1072, 1220, 1365] }
  };
  // 泊まり 1日の基本の単位：low＝併設型・high＝単独型
  var STAY = {
    futsuu: { low: [603, 672, 745, 815, 884], high: [645, 715, 787, 856, 926] },
    unit: { low: [704, 772, 847, 918, 987], high: [746, 815, 891, 959, 1028] }
  };
  var ROOMS = {
    tashou: { name: '相部屋', units: 'futsuu' },
    jurai: { name: '個室（従来型）', units: 'futsuu' },
    unit: { name: 'ユニット型個室', units: 'unit' }
  };
  // ヘルパー 1回の基本の単位
  var HELP = {
    s20: { name: '体の手伝い 20分未満', units: 163 },            // 2026-12-25 に分けた（前は「30分未満」1つで、20分未満の人も244で数えていた）
    s30: { name: '体の手伝い 20分以上30分未満', units: 244 },
    s60: { name: '体の手伝い 30分〜1時間未満', units: 387 },
    s90: { name: '体の手伝い 1時間〜1時間半未満', units: 567 },
    k45: { name: '家事 20分以上45分未満', units: 179 },
    k46: { name: '家事 45分以上', units: 220 }
  };
  // 「国の平均」の元＝国の統計（介護給付費等実態統計 2026年9月審査分・介護給付費分科会 第271回 資料1）。直すのはここだけ
  var STAT = {
    dayMix: [77, 23],                      // 19人以上：18人以下の回数の割合
    stayMix: { futsuu: [66, 34], unit: [76, 24] },
    dayAdd: [84, 84, 78, 72, 69],          // デイ1回あたりの、枠に入る加算の平均
    stayAdd: [24, 24, 26, 27, 29],         // 泊まり1日あたり（送迎は別）
    helpX100: 107
  };
  // 月の額の「上」と、「加算が多い場合」に足す物
  var HI = { day: 96, stay: { futsuu: 25, unit: 30 }, helpX100: 110, outside: 22 };   // outside＝枠に入らない加算（デイ1回・泊まり1日）
  var FEW = { day: 236, dayMonth: 170, stay: { futsuu: 204, unit: 209 }, stayMonth: 100, helpX100: 123, helpAdd: 4 };
  var RIDE = 368;                          // 泊まりの送迎（行きと帰り）
  // 給料の加算（1000分の）と、1単位の単価（円の100倍）
  var KASAN = { day: { lo: 83, hi: 127 }, help: { lo: 170, hi: 287 }, stay: { lo: 113, hi: 176 } };
  var TANKA = { day: { lo: 1000, hi: 1090 }, help: { lo: 1000, hi: 1140 }, stay: { lo: 1000, hi: 1110 } };
  // 泊まりの食費と部屋代（1日）。食費は特養の費用のページ（hiyou.js）と段階で額が違う＝使い回さない
  var STAGES = {
    '1': { name: '第1段階', food: 300, room: { tashou: 0, jurai: 380, unit: 880 }, cap: 15000 },
    '2': { name: '第2段階', food: 600, room: { tashou: 430, jurai: 480, unit: 880 }, cap: 15000 },
    '3a': { name: '第3段階①', food: 1030, room: { tashou: 430, jurai: 880, unit: 1370 }, cap: 24600 },
    '3b': { name: '第3段階②', food: 1360, room: { tashou: 530, jurai: 980, unit: 1470 }, cap: 24600 },
    '4': { name: '受けていない（住民税がかかる世帯）', food: 1545, room: { tashou: 915, jurai: 1231, unit: 2066 }, cap: 44400 },
    '4n': { name: '受けていない（住民税がかからない世帯）', food: 1545, room: { tashou: 915, jurai: 1231, unit: 2066 }, cap: 24600 }
  };

  // 画面の初めの例（家族A）
  var EXAMPLE = { level: 2, day: 3, hours: '7', stay: 4, help: 0, helpKind: 'k46', rate: 1, other: 0, room: 'tashou', stage: '4', lunch: 700 };

  /* ---------- 小さい道具 ---------- */
  function div(a, b) { return Math.floor(a / b); }
  function round(a, b) { return div(2 * a + b, 2 * b); }   // 上÷下の四捨五入
  function ceil(a, b) { return div(a + b - 1, b); }

  // ① 月の回数（ひと月30日・泊まりの日は休む）と、多い月の回数（31日・曜日の並びで一番多い）
  function times(week, stay) { return round(week * Math.max(0, DAYS - stay), 7); }
  function timesMany(week, stay) {
    var left = Math.max(0, DAYS_LONG - stay), q = div(week, 7), r = week % 7;
    return Math.max(q * left + Math.min(r * 4 + Math.min(r, 3), left), times(week, stay));
  }

  // 1回・1日の単位（4つの置き方）
  function units(x) {
    var i = x.level - 1, d = DAY[x.hours], k = ROOMS[x.room].units, s = STAY[k], h = HELP[x.helpKind].units;
    return {
      lo: { day: d.big[i], dayMonth: 0, stay: s.low[i], ride: 0, stayMonth: 0, help: h },
      hi: { day: d.small[i] + HI.day, dayMonth: 0, stay: s.high[i] + HI.stay[k], ride: RIDE, stayMonth: 0, help: round(h * HI.helpX100, 100) },
      avg: {
        day: round(d.big[i] * STAT.dayMix[0] + d.small[i] * STAT.dayMix[1], 100) + STAT.dayAdd[i], dayMonth: 0,
        stay: round(s.low[i] * STAT.stayMix[k][0] + s.high[i] * STAT.stayMix[k][1], 100) + STAT.stayAdd[i], ride: RIDE, stayMonth: 0,
        help: round(h * STAT.helpX100, 100)
      },
      few: { day: d.small[i] + FEW.day, dayMonth: FEW.dayMonth, stay: s.high[i] + FEW.stay[k], ride: RIDE, stayMonth: FEW.stayMonth, help: round(h * FEW.helpX100, 100) + FEW.helpAdd }
    };
  }
  // ③ 使う単位
  function dayU(u, n) { return n > 0 ? n * u.day + u.dayMonth : 0; }
  function stayU(u, t) { return t > 0 ? t * u.stay + u.ride * ceil(t, 2) + u.stayMonth : 0; }
  function helpU(u, n) { return n * u.help; }

  // 「ほかに利用している介護サービス」の円は、月の額に足すだけ。単位には直さない（2026-12-25 Astra 5回目 🔴・決め69）：
  //  円には枠に数えない加算が混ざり、単価も違う＝円から単位は決まらない。1円＝1単位（〜4回目）も、11.40〜10円の幅（4回目の直し）も外れた

  /* ---------- ⑥〜⑨ 月の額（p＝lo か hi・n＝{ day, stay, help } の月の回数） ----------
     hami＝はみ出す分を、枠から数えずに決めてある時（{ key, units }）。ケアマネさんに聞いた残りの単位から数える時だけ使う
     zen＝別表の「利用者負担（全額負担分）」の円。その額をそのまま足し、同じ額をサービスの費用（1〜3割の側）から引く＝2回数えない。
     ほかのサービスもある家は、どちらの分かが決まらない＝下は画面のサービスの分・上はほかのサービスの分と見る */
  function moneyOne(x, p, n, hami, zen) {
    var u = units(x)[p], out = p === 'hi' ? HI.outside : 0, cut = 10 - x.rate;
    var use = { stay: stayU(u, n.stay), day: dayU(u, n.day), help: helpU(u, n.help) };
    var extra = { stay: out * n.stay, day: out * n.day, help: 0 };
    var over = hami ? hami.units : Math.max(0, use.stay + use.day + use.help - WAKU[x.level - 1]), hiku = zen && (p === 'lo' || !x.other) ? zen : 0;
    var r = { over: 0, self: 0, part: {}, units: use, overUnits: over };
    // はみ出した分は、泊まり → デイ → ヘルパーの順に当てる
    ['stay', 'day', 'help'].forEach(function (k) {
      var e = hami && hami.key !== k ? 0 : Math.min(over, use[k]); over -= e;
      var base = use[k] - e + extra[k];
      var cost = div((base + round(base * KASAN[k][p], 1000)) * TANKA[k][p], 100);
      var h = Math.min(hiku, cost); hiku -= h; cost -= h;
      r.part[k] = cost - div(cost * cut, 10);
      r.self += r.part[k];
      r.over += div((e + round(e * KASAN[k][p], 1000)) * TANKA[k][p], 100);
    });
    if (zen) r.over = zen;
    var st = STAGES[x.stage];
    r.lunch = n.day * x.lunch;
    r.board = n.stay * (st.food + st.room[x.room]);
    r.total = r.self + r.over + x.other + r.lunch + r.board;
    r.back = Math.max(0, r.self + x.other - st.cap);
    return r;
  }
  function capsOf(stage) { return stage === '3a' || stage === '3b' || stage === '4n' ? [15000, 24600] : [STAGES[stage].cap]; }
  function counts(x) { return { day: times(x.day, x.stay), stay: x.stay, help: times(x.help, x.stay) }; }

  // 別表から聞いた数で、何が分かるか。N＝残りの単位・Y＝「利用者負担（全額負担分）」の円（どちらも、空欄は null）
  //  zen＝超えた分の額が分かっている／naka＝超えていない（残りが1以上か、全額負担分が0円）／kara＝分からない。
  //  残りが0だけでは、ちょうど使い切ったのか、もう超えているのかが決まらない＝kara（Astra 5回目 🔴2）
  function jokyo(N, Y) { return Y > 0 ? 'zen' : N > 0 || Y === 0 ? 'naka' : 'kara'; }
  function nokoru(N, Y) { return Y > 0 ? 0 : N === undefined ? null : N; }

  // 増やす分が残りの単位を超えたら、超えた分は全額自己負担（2026-12-25 Astra 3回目 🔴1：残り0でも、保険が使える額が出ていた）
  function money(x0, N, Y) {
    var x = norm(x0), n = counts(x), jo = jokyo(N, Y), nashi = { units: 0 }, R = nokoru(N, Y);
    var kLo = moneyOne(x, 'lo', n), kHi = moneyOne(x, 'hi', n);      // 画面で回数を入れたサービスだけで数えた額
    var lo = jo === 'kara' ? kLo : moneyOne(x, 'lo', n, nashi, Y), hi = jo === 'kara' ? kHi : moneyOne(x, 'hi', n, nashi, Y);
    // ⑩ 1回（1日）足して、もう一度数えた額との差。ほかの回数は変えない
    function plus(k) {
      var m = { day: n.day, stay: n.stay, help: n.help }; m[k]++;
      if (R !== null) {
        var r = ['lo', 'hi'].map(function (p) {
          var mae = moneyOne(x, p, n, { key: k, units: 0 }), tasu = moneyOne(x, p, m, { key: k, units: 0 }).units[k] - mae.units[k], o = Math.max(0, tasu - R);
          return { yen: moneyOne(x, p, m, { key: k, units: o }).total - mae.total, over: o > 0 };
        });
        return { lo: r[0].yen, hi: r[1].yen, over: r[0].over || r[1].over };
      }
      var a = moneyOne(x, 'lo', m), b = moneyOne(x, 'hi', m);
      return { lo: a.total - kLo.total, hi: b.total - kHi.total, over: a.overUnits > 0 || b.overUnits > 0 };   // over＝増やした後に、枠をはみ出す
    }
    // 後から戻る額：第3段階①・②と「認定なし（住民税がかからない世帯）」は、月の上限が15,000円の人と24,600円の人がいる＝両方の幅で出す（2026-12-25）
    var caps = capsOf(x.stage), backs = [];
    [lo, hi].forEach(function (r) { caps.forEach(function (c) { backs.push(Math.max(0, r.self + x.other - c)); }); });
    if (caps.length > 1) { lo.back = Math.min.apply(null, backs); hi.back = Math.max.apply(null, backs); }
    return { counts: n, lo: lo, hi: hi, plus: { day: plus('day'), stay: plus('stay'), help: plus('help') } };
  }

  /* ---------- ④⑤ あと何回 ---------- */
  function usedUnits(x0, p) {
    var x = norm(x0), n = counts(x), u = units(x)[p];
    return dayU(u, n.day) + stayU(u, n.stay) + helpU(u, n.help);
  }
  function most(from, to, ok) { for (var t = to; t >= from; t--) if (ok(t)) return t; return -1; }

  function left(x0) {
    var x = norm(x0), waku = WAKU[x.level - 1], n = counts(x), all = units(x);
    if (!x.day && !x.stay && !x.help) return { state: 'zero' };
    var used = { lo: usedUnits(x, 'lo'), avg: usedUnits(x, 'avg'), few: usedUnits(x, 'few') };
    // over＝画面で回数を入れたサービスだけで、一番少なく見ても枠を超える。ほかのサービスの分は入っていない
    var state = used.few <= waku ? 'both' : used.avg <= waku ? 'avg' : used.lo <= waku ? 'edge' : 'over';
    var many = { day: timesMany(x.day, x.stay), help: timesMany(x.help, x.stay) };
    function one(p) {
      var u = all[p];
      // デイ：ヘルパーは多い月の回数で数える
      var d = most(0, DAYS - x.stay, function (t) { return dayU(u, t) + stayU(u, x.stay) + helpU(u, many.help) <= waku; });
      // 泊まり：ふつう＝30日の月で、泊まりの日もデイを休まないと置く／少なめ＝多い月の回数
      var base = p === 'avg' ? dayU(u, times(x.day, 0)) + helpU(u, times(x.help, 0)) : dayU(u, many.day) + helpU(u, many.help);
      var s = x.stay;
      // 「デイは減らさずに」＝泊まれるのは、30日からデイの日を引いた日数まで
      while (s + 1 <= Math.min(STAY_MAX, DAYS - n.day) && base + stayU(u, s + 1) <= waku) s++;
      // 「泊まる日はヘルパーを休む」＝家にいる日が1日も無ければ、増やせない（30日泊まる家に「あと約16回」と出ていた・2026-12-25）
      var h = x.stay >= DAYS ? 0 : div(waku - dayU(u, many.day) - stayU(u, x.stay), u.help);
      return { day: Math.max(0, d - n.day), dayAll: d, stay: s - x.stay, stayAll: s, help: Math.max(0, h - n.help) };
    }
    var avg = one('avg'), few = one('few');
    if (few.stay > avg.stay) { few.stay = avg.stay; few.stayAll = avg.stayAll; }
    return { state: state, used: used, waku: waku, counts: n, avg: avg, few: few, half: x.stay >= STAY_MAX || (state === 'both' || state === 'avg') && (avg.stayAll >= STAY_MAX || state === 'both' && few.stayAll >= STAY_MAX) };
  }

  // ⑤の2 ケアマネさんに聞いた残りの単位 N から
  function leftFromUnits(x0, N) {
    var x = norm(x0), all = units(x), n = counts(x);
    if (!x.day && !x.stay && !x.help) return { state: 'zero' };
    if (N > WAKU[x.level - 1]) return { state: 'toobig' };
    function one(p) {
      var u = all[p], d, s;
      d = most(0, Math.max(0, DAYS - x.stay - n.day), function (t) { return t * u.day + (t && !n.day ? u.dayMonth : 0) <= N; });
      s = most(0, Math.max(0, Math.min(STAY_MAX, DAYS - n.day) - x.stay), function (t) { return t * u.stay + u.ride * ceil(t, 2) + (t && !x.stay ? u.stayMonth : 0) <= N; });
      return { day: d, stay: s, stayAll: x.stay + s, help: x.stay >= DAYS ? 0 : div(N, u.help) };
    }
    var avg = one('avg'), few = one('few');
    return { state: 'asked', units: N, avg: avg, few: few, half: avg.stayAll >= STAY_MAX || few.stayAll >= STAY_MAX };
  }

  /* ---------- デイの早見表（デイだけ・7〜8時間・1割） ---------- */
  function weekFit(n) { var w = 0; while (w < 7 && timesMany(w + 1, 0) <= n) w++; return w; }
  function quick() {
    return WAKU.map(function (waku, i) {
      var x = norm({ level: i + 1, day: 0, stay: 0, help: 0, rate: 1, stage: '4', lunch: 0, other: 0 }), u = units(x);
      var a = div(waku, u.avg.day), f = div(waku - u.few.dayMonth, u.few.day), one = { day: 1, stay: 0, help: 0 };
      return { level: i + 1, avg: a, avgWeek: weekFit(a), few: f, fewWeek: weekFit(f), lo: moneyOne(x, 'lo', one).total, hi: moneyOne(x, 'hi', one).total, wakuLo: waku * 10, wakuHi: div(waku * TANKA.help.hi, 100) };
    });
  }

  // 足りない欄は例の数で埋める。2割・3割は「受けていない（住民税がかかる世帯）」で数える
  function norm(x) {
    var o = {}, k;
    for (k in EXAMPLE) o[k] = x && x[k] !== undefined && x[k] !== null && x[k] !== '' ? x[k] : EXAMPLE[k];
    ['level', 'day', 'stay', 'help', 'rate', 'other', 'lunch'].forEach(function (q) { o[q] = Number(o[q]); });
    if (o.rate > 1) o.stage = '4';
    return o;
  }

  function expired(today) {
    var d = today || new Date();
    var y = d.getFullYear(), m = ('0' + (d.getMonth() + 1)).slice(-2), dd = ('0' + d.getDate()).slice(-2);
    return (y + '-' + m + '-' + dd) > VALID_UNTIL;
  }

  return {
    VALID_UNTIL: VALID_UNTIL, DAYS: DAYS, WAKU: WAKU, DAY: DAY, HELP: HELP, ROOMS: ROOMS, STAGES: STAGES, EXAMPLE: EXAMPLE,
    norm: norm, times: times, timesMany: timesMany, units: units, usedUnits: usedUnits, counts: counts, capsOf: capsOf, jokyo: jokyo, nokoru: nokoru, money: money, left: left, leftFromUnits: leftFromUnits,
    quick: quick, expired: expired
  };
});
