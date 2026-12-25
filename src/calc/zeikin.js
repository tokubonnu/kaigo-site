/*
 * 親の介護で、税金は戻る？（modoru-zeikin.html）— 計算と出し分けだけ（純関数）。2026-12-24 web-coder
 * ・ブラウザでは window.ZeikinCalc、node では module.exports で使う。画面・通信には触らない
 * ・決まりの正：naiyou_b_20261224/02_戻る税金.md §1「計算の決まり」と 02f_画面の文_最終.md の B（答えの表の出し分け）
 * ・毎年直す所：BAND（源泉徴収税額の境目に当たる課税所得と、住民税の線）・税率の表・1.021 の名前。今は 2026年分の数
 * ・円より細かい数が混ざらないよう、1.021 は 1021/1000 の整数の掛け算でする（1,000円の所での切り捨て・切り上げがずれない）
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ZeikinCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CAP = 2000000, ASHI = 100000;                       // 医療費控除の上限・引く10万円
  // 障害者控除（所得税・住民税）と、住民税だけの人・年金の人の額に足す分（調整控除の分）
  var SHO = {
    none: { it: 0, ju: 0, add: 0 },
    sho: { it: 270000, ju: 260000, add: 500 },
    toku: { it: 400000, ju: 300000, add: 5000 },
    tokuSame: { it: 750000, ju: 530000, add: 11000 }      // 「同じ家」の特別障害者だけ
  };
  // 会社員の、源泉徴収税額の幅：lo・hi＝課税所得の両端／line＝住民税の線（無ければ Infinity）
  var BAND = {
    b4: { line: 600000 },
    // hi＝その幅の源泉徴収税額（1.021を掛けて100円未満を切った額）に収まる、一番大きい課税所得（2026-12-25・前は税率の境目を使い、上の端が千円ほど大きかった）
    b9: { lo: 784000, hi: 1939000, line: 900000 },
    b23: { lo: 1950000, hi: 3296000, line: 2100000 },
    b98: { lo: 3300000, hi: 6937000, line: Infinity },
    over: { lo: 6950000, line: Infinity }
  };

  function tax(k) {
    k = Math.floor(k / 1000) * 1000;
    if (k <= 0) return 0;
    if (k <= 1949000) return k * 5 / 100;
    if (k <= 3299000) return k * 10 / 100 - 97500;
    if (k <= 6949000) return k * 20 / 100 - 427500;
    return k * 23 / 100 - 636000;
  }
  function diff(k, d) { return Math.round(tax(k) - tax(k - d)); }  // 1.021 を掛ける前（いつも円の単位）
  function F(k, d) { return diff(k, d) * 1021 / 1000; }
  // x は千円を1とした数。割り算のごく小さいずれで、隣の千円へ動かないようにする
  function down(x) { return Math.floor(x + 1e-7) * 1000; }
  function up(x) { return Math.ceil(x - 1e-7) * 1000 || 0; }   // -0 を出さない

  // 医療費控除の額。o＝a 介護の費用・toku 払い戻しの「全部、特養の分」の印（e だけに効く）・e 払い戻し・c 病院と薬・d おむつ
  function iryou(o) {
    var kaigo = Math.max(0, (o.a || 0) - (o.toku ? (o.e || 0) / 2 : (o.e || 0)));
    return Math.min(CAP, Math.max(0, kaigo + (o.c || 0) + (o.d || 0) - ASHI));
  }

  /* 所得が200万円未満の人（年金の人・住民税だけの人・源泉徴収税額4万円未満の人）の、いちばん多く戻る時の額（2026-12-25・1号の決め 41 の11）
     医療費控除で引くのは「10万円」と「所得の5%」の少ない方。所得は聞いていない＝所得を1万円ずつ動かして、一番大きい所を取る。
     引けるのは課税所得まで：所得税の基礎控除104万円・住民税43万円（ほかの控除は0と置く＝多い側）。cost＝費用（10万円を引く前） */
  var KISO = { it: 1040000, ju: 430000 }, SANKAKU = 2000000;
  function saidai(kind, cost, s) {
    var m = { it: 0, ju: 0, sum: 0 };
    for (var inc = kind === 'jumin' ? KISO.ju : KISO.it; inc <= SANKAKU; inc += 10000) {
      var med = Math.min(CAP, Math.max(0, cost - Math.min(ASHI, inc * 5 / 100)));
      var it = kind === 'jumin' ? 0 : Math.min(inc - KISO.it, med + s.it) * 5105 / 1e5;
      if (kind === 'b4') it = Math.min(40000, it);
      var ju = Math.min(inc - KISO.ju, med + s.ju) / 10 + (kind === 'b4' ? 0 : s.add);
      m.it = Math.max(m.it, it); m.ju = Math.max(m.ju, ju); m.sum = Math.max(m.sum, it + ju);
    }
    return m;
  }
  // 費用（10万円を引く前）
  function hiyou(o) {
    return Math.max(0, (o.a || 0) - (o.toku ? (o.e || 0) / 2 : (o.e || 0))) + (o.c || 0) + (o.d || 0);
  }

  // ますの形：about＝約◯円（幅なら lo〜hi）／upto＝多くて約◯円／over＝約◯円より多い見込み／dash＝—
  function about(lo, hi) { return { k: 'about', lo: lo, hi: hi === undefined ? lo : hi }; }
  function upto(hi) { return { k: 'upto', hi: hi }; }
  function over(lo) { return { k: 'over', lo: lo }; }

  // 1行分。kind＝pension（年金・0円ではない）か jumin（住民税だけ）か BAND の名前。med＝医療費控除、s＝SHO の1つ
  //  cost＝費用（10万円を引く前。渡さない時は、5%の人の幅を付けない）
  function row(kind, med, s, cost) {
    var r = row0(kind, med, s);
    if (!cost || (kind !== 'jumin' && kind !== 'pension' && kind !== 'b4')) return r;
    var m = saidai(kind, cost, s);
    function haba(c, hi) { return about(c.lo, Math.max(c.hi, up(hi / 1000))); }
    // 4万円未満の人の所得税は、もう引かれた税金までしか戻らない＝0円から。いちばん多い時の額で「多くて」と言う
    r.it = kind === 'b4' ? upto(Math.min(40000, Math.max(r.it.hi, up(m.it / 1000)))) : haba(r.it, m.it); r.ju = haba(r.ju, m.ju); r.sum = haba(r.sum, m.sum);
    return r;
  }
  function row0(kind, med, s) {
    var di = med + s.it, dj = med + s.ju, it, ju;
    var five = up(di * 5105 / 1e8);                       // Di×5%×1.021 を切り上げ
    if (kind === 'jumin' || kind === 'pension') {
      // 「多くて」と言わない（2026-12-25）：所得が200万円未満の人は、10万円でなく所得の5%を超えた分から引けるので、この額より多く戻る人がいる
      ju = about(up((dj + s.add * 10) / 1e4));
      if (kind === 'jumin') return { it: about(0), ju: ju, sum: about(ju.hi) };
      return { it: about(five), ju: ju, sum: about(five + ju.hi) };
    }
    var b = BAND[kind];
    ju = dj <= b.line ? about(down(dj / 1e4)) : about(down(b.line / 1e4), up(dj / 1e4));
    if (kind === 'b4') {
      // 源泉徴収税額が4万円より少ない人＝4万円より多くは戻らない
      it = upto(Math.min(40000, five));
      return { it: it, ju: ju, sum: about(ju.lo, ju.hi + it.hi) };
    }
    var x = diff(b.lo, di);
    if (kind === 'over') {
      it = over(down(x * 1021 / 1e6));
      return { it: it, ju: ju, sum: over(it.lo + ju.lo) };
    }
    var y = diff(b.hi, di);
    it = x === y ? about(down(x * 1021 / 1e6)) : about(down(x * 1021 / 1e6), up(y * 1021 / 1e6));
    return { it: it, ju: ju, sum: about(it.lo + ju.lo, it.hi + ju.hi) };
  }

  /* 今の答えで、出す質問の並び（1問ずつ開く）。答えの鍵：
     who＝work 働いている家族／self 親本人／spouse 親の配偶者／none 誰も払っていない／unknown
     band＝働いている家族は 0 b4 b9 b23 b98 over loan unknown・年金の人は 0 some unknown
     jumin＝yes no unknown（band が 0 の時だけ）／fuyou＝in out unknown（親の夫か妻は「年金が172万円以下か」の はい＝in・いいえ＝out）／where＝same shisetsu other／shogai＝yes techo no unknown */
  function steps(q) {
    var v = ['who'];
    if (!q.who || q.who === 'none' || q.who === 'unknown') return v;
    v.push('band');
    if (!q.band) return v;
    if (q.band === '0') { v.push('jumin'); if (!q.jumin || q.jumin === 'no') return v; }
    if (q.who !== 'self') {
      v.push('fuyou');
      if (!q.fuyou) return v;
      if (q.fuyou === 'in') { v.push('where'); if (!q.where) return v; }
    }
    v.push('shogai');
    if (!q.shogai) return v;
    v.push('cost');
    return v;
  }
  function isZero(q) { return q.who === 'none' || (!!q.who && q.who !== 'unknown' && q.band === '0' && q.jumin === 'no'); }

  // 答え。質問がまだ残っている時は null
  function answer(q) {
    if (isZero(q)) return { zero: true, rows: [], under: [], alt: '', hayami: false, notes: [], cards: [], nothing: false };
    var v = steps(q);
    if (v[v.length - 1] !== 'cost') return null;
    var self = q.who === 'self', pension = self || q.who === 'spouse';
    var med = iryou(q), cost = hiyou(q), own = self || q.fuyou === 'in';
    var sho = own && (q.shogai === 'yes' || q.shogai === 'techo');
    // 表の代わりに出す文：源泉徴収票が無い・住民税が分からない・住宅ローン
    var alt = q.band === 'unknown' ? 'hyou' : q.band === '0' && q.jumin === 'unknown' ? 'jumin' : q.band === 'loan' ? 'mado' : '';
    var hayami = alt === 'hyou' && !self && sho;          // その場に早見表も出す
    var kind = q.band === '0' ? 'jumin' : pension ? 'pension' : q.band;
    var rows = [];
    function add(key, s, dash) {
      var r = row(kind, med, s, cost);
      if (dash) { r.ju = { k: 'dash' }; r.sum = { k: 'dash' }; }
      r.key = key;
      rows.push(r);
    }
    if (!alt) {
      // 費用が10万円までの人も、所得が200万円未満なら引ける事がある＝0円からの幅で出す
      if (med > 0 || (cost > 0 && (kind === 'jumin' || kind === 'pension' || kind === 'b4') && row(kind, 0, SHO.none, cost).sum.hi > 0)) add('none', SHO.none);
      if (sho && !(self && kind === 'jumin')) {           // 親本人の、障害者控除の住民税は、いつも出さない
        add('sho', SHO.sho, self);
        add('toku', !self && q.where === 'same' ? SHO.tokuSame : SHO.toku, self);
      }
    }
    // 表のすぐ下（この順）。住民税だけ払っている親本人は、表が無くても窓口の一言を出す
    var paid = (q.a || 0) + (q.e || 0) + (q.c || 0) + (q.d || 0) > 0;
    var under = [];
    if (rows.length && paid && (kind === 'jumin' || kind === 'pension' || kind === 'b4')) under.push('gobu');   // 5%の一言は、表のすぐ下にいつも（費用が入っている時）
    if (rows.length && (kind === 'b4' || kind === 'pension')) under.push('sonogaku');
    if (rows.length && kind === 'pension') under.push('nenkin433');
    if (self && sho && !alt) under.push('juminMado');
    if (q.shogai === 'techo' && !alt && (rows.length || self)) under.push('mou');
    if (rows.length) under.push('itsumo');
    var iru = rows.some(function (r) { return r.key === 'none'; });   // 医療費控除の行が出ている
    var notes = [];
    if (!own && q.shogai !== 'no') notes.push(q.who === 'work' ? 'fuyouDake' : 'zeimusho');
    if (paid && med === 0 && !iru) notes.push('jyuman');
    var cards = [];
    if (own && q.shogai !== 'no') cards.push(q.shogai === 'yes' ? 'shoYes' : q.shogai === 'techo' ? 'shoTecho' : 'shoUnknown');
    if (med > 0 || iru) cards.push('iryou');
    if ((q.d || 0) > 0) cards.push('omutsu');
    if (q.who === 'work' && !own) cards.push('fuyou');
    var nothing = !rows.length && !cards.length && !notes.length && !under.length && !alt;
    // 答えの表も、表の代わりの文も出ない時は、先に「額を出せませんでした」と言う（何の計算の話か分からない一言だけが出ていた・2026-12-24）
    if (!rows.length && !alt && !nothing) notes.unshift('gaku');
    return { zero: false, med: med, rows: rows, under: under, alt: alt, hayami: hayami, notes: notes, cards: cards, nothing: nothing };
  }

  /* ---------- 書き方 ---------- */
  function yen(n) {                                       // 12000 → 1万2,000円
    var man = Math.floor(n / 10000), rest = n % 10000;
    return (man ? man + '万' : '') + (rest || !man ? String(rest).replace(/\B(?=(\d{3})+$)/g, ',') : '') + '円';
  }
  function yaku(n) { return n === 0 ? '0円' : '約' + yen(n); }  // 0 には「約」を付けない
  function cell(c) {
    if (c.k === 'dash') return '—';
    if (c.k === 'upto') return c.hi === 0 ? '0円' : '多くて' + yaku(c.hi);
    if (c.k === 'over') return yaku(c.lo) + 'より多い見込み';
    if (c.lo === c.hi) return yaku(c.lo);
    return c.lo === 0 ? '0円〜' + yaku(c.hi) : yaku(c.lo) + '〜' + yen(c.hi);
  }

  return { SHO: SHO, BAND: BAND, tax: tax, F: F, iryou: iryou, hiyou: hiyou, saidai: saidai, row: row, steps: steps, isZero: isZero, answer: answer, yen: yen, cell: cell };
});
