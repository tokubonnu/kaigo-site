// 家で介護すると月いくら？ あと何回休める？（ie-de-ikura.html）：入れた回数から、月の額と、あと何回増やせるかを出す。
// 計算は src/calc/zaitaku.js（ZaitakuCalc）。文の正本＝../../naiyou_b_20261224/01f_画面の文_最終.md（1字も変えない）
// 外へは何も送らない・保存もしない。
// 期限（2027年3月31日）を過ぎたら、data-until の所（額・回数・入れる欄・早見表）を隠し、data-stopped の所に文（STOPPED）を入れて出す。
// 上の半分（view）は文字を作るだけ＝ページに初めから書いてある例の字と同じかを、tests/zaitaku.test.js が照らす。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../calc/zaitaku.js'), require('../calc/yomu.js'));
  else if (root.ZaitakuCalc && root.KaigoYomu && root.document) { var v = factory(root.ZaitakuCalc, root.KaigoYomu); root.ZaitakuView = v; v.start(root); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Z, Y) {
  'use strict';

  // 止まった日から出す文。その日が来るまで HTML に文を書かない（隠しておいても、文字だけ読む検索や AI は今の話として拾う）
  var STOPPED = '料金の見直しに伴い、現在は計算を停止しています。';
  var ZERO = 'デイサービス・泊まり・ヘルパーのどれかに1以上を入力してください。';
  var HOKA_DAKE = '「ほかに利用している介護サービス」だけの費用は、この計算の対象外です。介護保険の自己負担が月の上限を超えた分は、市区町村に申請すると戻ります。介護保険の枠を超えて全額自分で払った分は、戻りません。';
  // ほかのサービスの円から、使う単位は決まらない＝合わせて枠に収まるかは言わない（2026-12-25 Astra 5回目・決め69）。行き先＝下の2つの欄
  var WAKARAN = 'ほかのサービスも含めて枠に収まっているかは、この計算では分かりません。ケアマネさんの<a href="#h-tashikameru">「サービス利用票別表」</a>で確かめてください。枠を超えた分は、全額自己負担です。';
  // 残りが0：ちょうど使い切った家も、もう超えている家も0を入れる
  //  画面のサービスだけで超えていると分かっている家には、後ろの文だけ（「超えています」の次に「ちょうど使い切っているか」と言わない）
  var ZENBUN = '別表の<a href="#h-tashikameru">「利用者負担（全額負担分）」</a>に額があれば、その額も入れてください。', REI0 = '介護保険の枠をちょうど使い切っているか、もう超えているかで、月の費用が変わります。' + ZENBUN;
  function rei0(x) { return Z.left(x).state === 'over' ? ZENBUN : REI0; }
  var IRERU = '残りの単位を入れると、あと何回使えるかの目安が出ます。';
  var RYOU = '残りの単位があるのに、枠を超えた分の額も入っています。別表を確かめて、どちらか1つにしてください。';
  var KESHITA = '回数などを変えたので、「残りの単位」と「利用者負担（全額負担分）」を空に戻しました。変えた後の別表の数字を入れてください。';
  var NOBASU = '「泊まり 1日」は、今の泊まりを1日延ばす時の額です。別の日に新しく泊まる時は、送り迎えの費用が加わります。';
  var PLUS_IN = '介護保険の枠内で<br class="sp">1回・1日増やした時の費用', PLUS_OUT = '1回・1日増やした時の費用';
  var REI = '例えばこんな場合', UCHI = 'うちの場合';
  var TOOBIG = '介護保険の枠を超える単位数です。もう一度確認してください。';

  /* ---------- 数の書き方 ---------- */
  function comma(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function near(v, unit) { var r = Math.floor((2 * v + unit) / (2 * unit)) * unit; return r || v; }
  // 百円（ヘルパー1回は十円）の位で四捨五入：「9,300」「1万3,600」
  function hyaku(v, unit) { var r = near(v, unit || 100), m = Math.floor(r / 10000), a = r % 10000; return (m ? comma(m) + '万' : '') + (a || !m ? comma(a) : ''); }
  // 千円の位で四捨五入：「3万」「3.6万」。1万円より少ない時は百円の位で：「1,500」
  function man(v) { var r = v < 10000 ? near(v, 100) : near(v, 1000); return r < 10000 ? comma(r) : comma(Math.floor(r / 10000)) + (r % 10000 ? '.' + (r % 10000) / 1000 : '') + '万'; }
  // 枠を超えると、サービスごとの額は「上」の方が安くなる事がある＝いつも小さい方を先に書く
  function haba(lo, hi, f) { var a = f(Math.min(lo, hi)), b = f(Math.max(lo, hi)); return a === b ? a : a + '〜' + b; }
  function k(s) { return '<span class="zt-k">' + s + '</span>'; }
  // 表のますの額：入らない時だけ「〜」の後で2行に折る（「〜」を行の頭に置かない）
  function yen(lo, hi, unit) {
    var a = hyaku(Math.min(lo, hi), unit), b = hyaku(Math.max(lo, hi), unit);
    return '<span class="zt-h">約' + a + (a === b ? '円</span>' : '〜</span><span class="zt-h">' + b + '円</span>');
  }
  function tsuki(m) {
    var a = man(m.lo.total), b = man(m.hi.total);
    return a === b ? '<span class="nw">約' + a + '円</span>' : '<span class="nw">約' + a + '〜</span><span class="nw">' + b + '円</span>';
  }
  function ko(s) { return '<span class="zt-ko">' + s + '</span>'; }

  /* ---------- 3 月の費用 ---------- */
  function hs(a) { return a.map(function (t) { return '<span class="zt-h">' + t + '</span>'; }).join(''); }
  function zero(x) { return !x.day && !x.stay && !x.help; }
  function tsukau(x) {
    var n = Z.money(x).counts, a = [x.day ? 'デイを月' + n.day + '回' : '', x.stay ? '泊まりを月' + n.stay + '日' : '', x.help ? 'ヘルパーを月' + n.help + '回' : ''].filter(Boolean);
    return a.join('、');
  }
  // 週の回数を、ひと月30日で月の回数に直して数えている＝4週の月や、休んだ月は超えない事がある。何回で数えたかを必ず添える（2026-12-25 Astra 6回目 🟡1）
  function koe(x) { return tsukau(x) + 'として計算すると、これだけで介護保険の枠を超えます。'; }
  var JISSAI = '実際に枠を超えるかは、その月の<a href="#h-tashikameru">「サービス利用票別表」</a>で確かめられます。';
  var MOTTO = 'ほかのサービスも合わせると、全額自己負担の額がもっと増える場合があります。';
  // 月の額に付ける断り（画面と相談メモで同じ物を使う）。N＝聞いた残りの単位・Y＝別表の「利用者負担（全額負担分）」の円（無い時は null）
  function kotowari(x, N, Y) {
    var jo = Z.jokyo(N, Y), a = [];
    if (jo === 'zen') return ['枠を超えて全額自己負担になる ' + comma(Y) + '円も入れて計算しています。'];
    // 枠の中の家にも、いつも出す（入れた事が、月の費用と紙で空欄と見分けられるように・Astra 6回目 🟡4）
    if (jo === 'naka') return [N > 0 ? '残り' + comma(N) + '単位で計算（枠を超えた分は0円）' : '枠を超えた分は0円で計算しています。'];
    if (Z.left(x).state === 'over') a.push(koe(x) + (x.other ? MOTTO : '') + (N === 0 ? '' : JISSAI));
    else if (x.other && N !== 0) a.push(WAKARAN);
    if (N === 0) a.push(rei0(x));
    return a;
  }
  // 月の額・内訳・相談メモも、同じ N と Y から数える
  function answer(x0, N, Y) {
    var x = Z.norm(x0), h = [];
    h.push('<ul class="zt-joken">' + ['要介護' + x.level + '・' + x.rate + '割負担', x.day ? 'デイサービス 週' + x.day + '回' : '', x.stay ? '泊まり 月' + x.stay + '日' : '', x.help ? 'ヘルパー 週' + x.help + '回' : ''].filter(Boolean).map(function (t) { return '<li>' + k(t) + '</li>'; }).join('') + '</ul>');
    if (zero(x)) return h.join('') + '<p class="zt-zero">' + ZERO + '</p>' + (x.other ? '<p class="note">' + HOKA_DAKE + '</p>' : '');
    var m = Z.money(x, N, Y);
    h.push('<p class="headline"><span class="hl-k">1か月の費用</span><span class="cap-num">' + tsuki(m) + '</span></p>');
    // 使っている物だけ書く（ヘルパーだけの家は行ごと出さない）
    var komi = x.day && x.stay ? 'デイのお昼代・泊まりの食費と部屋代' : x.day ? 'デイのお昼代' : x.stay ? '泊まりの食費と部屋代' : '';
    if (komi) h.push('<p class="zt-soe">' + komi + '込み</p>');
    if (x.stay && (x.day || x.help)) {
      var y = x.day && x.help ? 'デイやヘルパー' : x.day ? 'デイ' : 'ヘルパー';
      h.push('<p class="zt-kazoe">泊まりの日は' + y + 'を休むとして計算しています。</p>');
    }
    kotowari(x, N, Y).forEach(function (t) { h.push('<p class="' + (/単位で計算|計算しています/.test(t) ? 'zt-soe' : 'zt-modoru') + '">' + t + '</p>'); });
    var bMin = Math.min(m.lo.back, m.hi.back), bMax = Math.max(m.lo.back, m.hi.back);
    // 合わせて枠を超えるか分からない家は、戻る額も言わない（枠を超えた分は戻らないため）
    if (bMax > 0 && x.other && Z.jokyo(N, Y) === 'kara') {
      h.push('<p class="zt-modoru">市区町村に申請すると戻る額は、費用の内訳によって変わります。領収書の内訳を確認してください。</p>');
    } else if (bMax > 0) {
      // 「下」が0で「上」だけある時は「最大」
      var back = bMin > 0 ? '約' + haba(bMin, bMax, man) + '円' : '最大 約' + man(bMax) + '円';
      h.push('<p class="zt-modoru">このうち' + k(back) + 'は、市区町村に申請すると後から戻る見込みです。' + (x.rate > 1 ? '<br>※所得が多い世帯は、戻る額が減ります。' : '') +
        (/^(3a|3b|4n)$/.test(x.stage) ? '<br>※遺族年金や障害年金がある人は、介護の自己負担の上限が月15,000円になる場合があります。収入によって上限が違うため、金額に幅があります。' : '') + '</p>');
    }
    return h.join('');
  }
  function table2(head, rows) {
    return '<div class="tbl-wrap"><table class="tbl zt-kane"><thead><tr><th scope="col">' + head[0] + '</th><th scope="col">' + head[1] + '</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><th scope="row">' + r[0] + '</th><td>' + r[1] + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function uchiwake(x0, N, Y) {
    var x = Z.norm(x0); if (zero(x)) return '';
    return table2(['内訳', '月額'], uchiGyo(x, N, Y).map(function (r) { return [r[0], r[1] || !r[2] ? yen(r[1], r[2]) : k('最大 約' + hyaku(r[2]) + '円')]; }));
  }
  // 内訳の行＝[名前, 下, 上]。縦に足すと、月の額の下と上にぴったり合う（tests/zaitaku.test.js）。
  // 枠を超えると、加算が多いほど安くなる行がある（その分が「枠を超えた分」へ移るため）。小さい順に直すと足して合わなくなるので、その行は「枠を超えた分」と1つにまとめる
  function uchiGyo(x0, N, Y) {
    var x = Z.norm(x0), m = Z.money(x, N, Y), n = m.counts, a = [], lo = m.lo, hi = m.hi, to = [], oLo = lo.over, oHi = hi.over;
    function part(key, name, yobi) {
      if (!x[key]) return;
      if (lo.part[key] > hi.part[key]) { to.push(yobi); oLo += lo.part[key]; oHi += hi.part[key]; } else a.push([name, lo.part[key], hi.part[key]]);
    }
    part('day', 'デイ（月' + n.day + '回）', 'デイ（月' + n.day + '回）');
    part('stay', '泊まり（' + n.stay + '日）', '泊まり（' + n.stay + '日）');
    if (lo.lunch) a.push(['デイのお昼代', lo.lunch, hi.lunch]);
    if (lo.board) a.push(['泊まりの食費・部屋代', lo.board, hi.board]);
    part('help', 'ヘルパー（月' + n.help + '回）', 'ヘルパー（月' + n.help + '回）');
    if (x.other) a.push(['ほかの介護サービス', x.other, x.other]);
    if (oLo || oHi) a.push([to.length ? to.join('・') + 'と枠を超えた分' : '枠を超えた分', oLo, oHi]);
    return a;
  }
  // 1回・1日増やした時の費用（4 の開け閉め）。出ている行のどれかで枠をはみ出す家は、題を替えて1文足す
  // N＝聞いた残りの単位（無い時は null）。上の「あと何回」と同じ残りから数える
  // 送り迎えは、泊まり2日で1往復と数えている＝今が奇数の日の家だけ、1日増やしても送り迎えの分が増えない（NOBASU を添える）。偶数の日の家は、上の額に1往復が入っている
  function fuyasu(x0, N, Y) {
    var x = Z.norm(x0); if (zero(x)) return { title: PLUS_IN, html: '' };
    // 月の日数がいっぱいの物は出さない（泊まり30日の家に「泊まり 1日」、毎日デイの家に「デイ 1回」「泊まり 1日」が出ていた・2026-12-25）。
    //  デイも泊まりも、空いている日が1日も無ければ足せない（上の「あと何回」と同じ数え方）。ヘルパーは、家にいる日が無ければ足せない
    var m = Z.money(x, N, Y), p = m.plus, dayOk = m.counts.day + x.stay < Z.DAYS, stayOk = dayOk, helpOk = x.help > 0 && x.stay < Z.DAYS;
    var over = (dayOk && p.day.over) || (stayOk && p.stay.over) || (helpOk && p.help.over), b = [];
    if (dayOk) b.push(['デイ 1回', yen(p.day.lo, p.day.hi) + ko('（お昼代込み）')]);
    if (stayOk) b.push(['泊まり 1日', yen(p.stay.lo, p.stay.hi) + ko('（食費・部屋代込み）')]);
    if (helpOk) b.push(['ヘルパー 1回', yen(p.help.lo, p.help.hi, 10)]);
    if (!b.length) return { title: PLUS_IN, html: '' };
    return { title: over ? PLUS_OUT : PLUS_IN, html: (over ? '<p>枠を超えた分は、全額自己負担で計算しています。</p>' : '') + table2(['増やすサービス', '月に増える費用'], b) +
      (stayOk && x.stay % 2 ? '<p class="note">' + NOBASU + '</p>' : '') };
  }

  /* ---------- 4 あと何回（N＝聞いた残りの単位・無い時は null） ---------- */
  var FULL = hs(['増やす', '余裕なし']);
  var SODAN = '回数の組み方を、ケアマネさんに相談してみてください。';
  // 表のすぐ下の注意：太い1文 → 線で区切った2つ → 小さい1文（閉じた所に入れない）
  function chui(hyo, kasan, help) {
    return (hyo ? '<p class="zt-dake">' + (help ? 'どれか1つだけを増やす場合の目安です。' : 'デイと泊まりの、どちらか一方だけを増やす場合の目安です。') + '</p>' : '') +
      '<ul class="zt-chui">' + (kasan ? '<li><strong>「加算」</strong>は入浴や体の訓練などの追加料金で、事業所ごとに違います。' + (hyo ? 'まず平均の行を、回数を少なめに見積もるなら多い行を見てください。' : '') + '</li>' : '') +
      '<li>介護保険で利用できるサービスには、<strong>1か月ごとの上限（枠）</strong>があります。枠を超えた分は、全額自己負担です。</li></ul>' +
      '<p class="note zt-meyasu">費用も回数も、国の料金と統計を基にした目安です。</p>';
  }
  // uchi＝1つでも変えた後（「うちの場合」）。初めは上の例の家の回数だと分かるように書く
  // 何を出すか：回数の表を出すのは both・avg・asked だけ。ほかのサービスがあって残りが分からない家には、回数を出さない（ほかの分が枠を使っていて、多く言ってしまう）
  function kata(x, N, Y) {
    var s = Z.left(x).state, jo = Z.jokyo(N, Y);
    if (s === 'zero' || jo === 'zen') return s === 'zero' ? s : jo;
    if (N > 0 && Z.leftFromUnits(x, N).state === 'asked') return 'asked';
    if (N === 0) return jo === 'kara' && s === 'over' ? 'over' : 'asked';
    if (Y === 0) return !x.other && s === 'both' ? s : 'ireru';
    return x.other && s !== 'over' && s !== 'edge' ? 'wakaran' : s;
  }
  function nokori(x0, N, uchi, Y) {
    var x = Z.norm(x0), K = kata(x, N, Y), asked = K === 'asked', L = asked ? Z.leftFromUnits(x, N) : Z.left(x);
    if (K === 'zero') return '<p class="wait">' + ZERO + '</p>';
    var h = [], half = L.half && (asked || K === 'both' || K === 'avg' || x.stay >= 15) ? '<p class="note">泊まりの日数は、要介護認定の有効期間の半分程度までが目安です。</p>' : '';
    if (K === 'wakaran') return '<div class="warn"><p>' + WAKARAN + '</p><p>' + IRERU + '</p></div>' + half + chui(false, false);
    if (K === 'ireru') return '<div class="warn"><p>' + IRERU + '</p></div>' + half + chui(false, false);
    if (K === 'zen') return '<div class="warn"><p><strong>介護保険の枠を超えています。</strong><br>' + '枠を超えた分の' + k('月 ' + comma(Y) + '円') + 'が、全額自己負担です。' + SODAN + '</p></div>' + half + chui(false, false);
    if (K === 'edge') return '<div class="warn"><p><strong>介護保険の枠ぎりぎりです。</strong><br>加算が平均でも、枠を超える場合があります。' + SODAN + '</p>' + (x.other ? '<p>' + WAKARAN + '</p>' : '') + '<p>' + IRERU + '</p></div>' + half + chui(false, true);
    if (K === 'over') return '<div class="warn"><p><strong>' + koe(x) + '</strong><br>' + k('少なくとも月 約' + man(Z.money(x).lo.over) + '円') + 'が、全額自己負担となる見込みです。' + (x.other ? MOTTO : '') + (N === 0 ? '' : JISSAI) + SODAN.replace('組み方を', '組み方は') + '</p></div>' + half + chui(false, false);
    var cols = ['day', 'stay'].concat(x.help ? ['help'] : []);
    var HEAD = { day: 'デイだけ増やすなら', stay: '泊まりだけ増やすなら', help: 'ヘルパーだけ増やすなら' };
    function row(name, o, yaku) {
      return '<tr class="' + (yaku ? 'zt-futsu' : 'zt-few') + '"><th scope="row">' + name + '</th>' + cols.map(function (c) {
        var n = o[c], soe = n < 1 ? '' : c === 'day' && !asked ? ko(hs(['（合わせて', '月' + o.dayAll + '回）'])) : c === 'stay' && yaku && x.day ? ko(hs(['（デイは', '減らさずに）'])) : '';
        return '<td><span class="zt-n' + (n > 0 ? '' : ' zt-nashi') + '">' + (n > 0 ? 'あと' + (yaku ? '約' : '') + n + (c === 'stay' ? '日' : '回') : FULL) + '</span>' + soe + '</td>';
      }).join('') + '</tr>';
    }
    if (asked) h.push('<p class="zt-kiita"><span class="zt-fuda">残り' + comma(N) + '単位で計算</span></p>');
    h.push('<p class="zt-dare"><strong>' + (uchi ? 'うちの場合' : '上の例') + '</strong>' + (x.day ? '（今のデイは月' + Z.money(x).counts.day + '回）' : '') + '</p>');
    h.push('<div class="tbl-wrap"><table class="tbl zt-tbl zt-c' + cols.length + '"><thead><tr><td></td>' + cols.map(function (c) { return '<th scope="col">' + HEAD[c] + (c === 'stay' && atarashi(x, N) ? ko(hs(['（新しく', '泊まる時・', '送り迎え込み）'])) : '') + '</th>'; }).join('') + '</tr></thead><tbody>');
    h.push(row('加算が平均の場合', L.avg, true));
    if (L.state === 'avg') h.push('<tr class="zt-bun"><td colspan="' + (cols.length + 1) + '">加算が多い場合は、今の回数でも枠を超えることがあります。</td></tr>');
    else h.push(row('加算が多い場合', L.few, false));
    h.push('</tbody></table></div>' + half + chui(true, true, x.help > 0));
    return h.join('');
  }
  // 今の泊まりが奇数の日の家は、「1日延ばす費用」（送り迎えは増えない）と「あと何日」（新しく泊まる＝送り迎えが1往復増える）が並ぶ＝回数の方に、どちらの話かを付ける（Astra 5回目 🟡）
  function atarashi(x, N) { return N > 0 && x.stay % 2 === 1; }
  // 6 の欄のすぐ下に出す答え
  function nOut(x0, N, Y) {
    var x = Z.norm(x0); if (zero(x)) return '<p>' + ZERO + '</p>';
    if (Y > 0) return '<p>枠を超えて全額自己負担になる' + comma(Y) + '円を、1か月の費用に入れました。</p>';
    if (N === null) return Y === 0 ? '<p>枠を超えた分は0円として計算しました。</p>' : '';
    return nokoriBun(x, N) + (N === 0 && Y !== 0 ? '<p>' + rei0(x) + '</p>' : '') + (atarashi(x, N) ? '<p>泊まりの日数は、今の泊まりとは別に、新しく泊まる時の目安です（送り迎えを含む）。</p>' : '');
  }
  // 残りの単位の1文（4 の表は上にあって見えないため）
  function nokoriBun(x0, N) {
    var L = Z.leftFromUnits(x0, N); if (L.state === 'zero') return '<p>' + ZERO + '</p>'; if (L.state !== 'asked') return '';
    var help = Z.norm(x0).help > 0, d = L.avg.day > 0, s = L.avg.stay > 0, h = help && L.avg.help > 0;
    function a(name, n, u) { return name + 'だけなら<strong>あと約' + n + u + '</strong>'; }
    var nokori = '<p>残り' + comma(N) + '単位';
    if (!d && !s && !h) return nokori + 'では、デイも泊まりも' + (help ? 'ヘルパーも' : '') + '増やす余裕がありません。</p>';
    if (d && s) return nokori + 'なら、' + a('デイ', L.avg.day, '回') + '、' + a('泊まり', L.avg.stay, '日') + 'が目安です。</p>';
    // 増やせる物だけ額を出し、増やせない物は次の文で（2026-12-24 1号）
    if (!d && !s) return nokori + 'なら、' + a('ヘルパー', L.avg.help, '回') + 'が目安です。デイと泊まりを増やす余裕はありません。</p>';
    return nokori + 'なら、' + (d ? a('デイ', L.avg.day, '回') : a('泊まり', L.avg.stay, '日')) + 'が目安です。' + (d ? '泊まり' : 'デイ') + 'を増やす余裕はありません。</p>';
  }

  /* ---------- 8 デイの早見表 ---------- */
  function hayami() {
    return '<div class="tbl-wrap"><table class="tbl zt-tbl zt-hayami"><thead><tr><th scope="col">要介護度</th><th scope="col">加算が<br class="sp">平均の場合</th><th scope="col">加算が<br class="sp">多い場合</th><th scope="col">1回の自己負担</th></tr></thead><tbody>' +
      Z.quick().map(function (q) {
        return '<tr><th scope="row">要介護' + q.level + '</th><td>' + k('月' + q.avg + '回くらい') + ko('（週' + q.avgWeek + '回）') + '</td><td>' + k('月' + q.few + '回まで') + ko('（週' + q.fewWeek + '回）') + '</td><td>' + yen(q.lo, q.hi) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ---------- 印刷した紙（A4 1枚）。欄を変えていない時と、計算が止まった後は、例の家の数を入れずに空けておく ---------- */
  // tomeru＝読めない欄がある間：回数は書き、額は空けておく
  // 額が入る紙は、断りの文と長いヘルパーの名前で行が増える＝書く枠を少し低くして、A4 1枚に収める（2026-12-25 Astra 5回目 🟢）
  function kami(x0, tomeru, N, Y) {
    var x = x0 ? Z.norm(x0) : null, S = '　', m = x && !zero(x) && !tomeru ? Z.money(x, N, Y) : null;
    var hour = x ? Z.DAY[x.hours].name : S + S + '時間台';
    var now = [
      ['デイサービス', '週' + (x ? x.day : S + S) + '回' + (!x || x.day ? '（1回' + hour + '）' : ''), '週' + S + S + '回'],
      ['泊まり（ショートステイ）', '月' + (x ? x.stay : S + S) + '日', '月' + S + S + '日'],
      ['ヘルパー', '週' + (x ? x.help : S + S) + '回' + (!x ? '（' + S + S + S + S + '）' : x.help ? '（' + Z.HELP[x.helpKind].name + '）' : ''), '週' + S + S + '回']
    ];
    return '<div class="zt-kami-top"><h1>家での介護　回数の相談メモ</h1><p class="zt-hi">　　　　年　　月　　日</p></div>' +
      '<table class="tbl zt-ima"><thead><tr><td></td><th scope="col">今の回数</th><th scope="col">増やした後の回数</th></tr></thead><tbody>' +
      now.map(function (r) { return '<tr><th scope="row">' + r[0] + '</th><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<p class="zt-jibun"><span>要介護' + (x ? x.level : S + S) + '・' + (x ? x.rate : S + S) + '割負担</span>　<span>計算した月額の目安：約' + (m ? haba(m.lo.total, m.hi.total, man) : S + S + '万〜' + S + S + '万') + '円</span></p>' +
      (m ? kotowari(x, N, Y).map(function (t) { return '<p class="note">' + t.replace(/<[^>]+>/g, '') + '</p>'; }).join('') : '') +
      '<h2>聞きたい事</h2><ul class="zt-kiku">' + ['今月はあと何単位残っていますか？（　　　　単位）', '回数を増やした場合、月の自己負担はいくらになりますか？', '空きのある事業所はありますか？', '急に泊まりが必要になった時は、どこに連絡すればいいですか？'].map(function (t) { return '<li><span class="zt-shikaku">□ </span>' + t + '</li>'; }).join('') + '</ul>' +
      '<h2>困っている事（夜・トイレ・仕事・自分の体など）</h2><div class="zt-kaku"' + (m ? ' style="height:62mm"' : '') + '></div>' +
      '<p class="zt-owari">費用も回数も目安です。　kaigo.bibon.net</p>';
  }

  // 円の欄の読み方（全ページ同じ＝src/calc/yomu.js）。読めない物は null・空は 0
  function parse(s) { var r = Y.read(s, 'yen'); return r.ok ? r.value || 0 : null; }

  /* ---------- 画面につなぐ ---------- */
  function start(win) {
    var doc = win.document;
    function $(id) { return doc.getElementById(id); }
    function $$(sel) { return Array.prototype.slice.call(doc.querySelectorAll(sel)); }
    function on(el, type, fn) { if (el) el.addEventListener(type, fn); }
    function put(id, html) { var e = $(id); if (e && e.innerHTML !== html) e.innerHTML = html; }

    var touched = false, stopped = Z.expired(new Date()), x = Z.norm({}), N = null, Yen = null, keshita = false;   // Yen＝別表の「利用者負担（全額負担分）」

    // 印刷：押した時と、ブラウザの「印刷」から来た時の両方で紙を作る（計算が止まった後も、書き込む紙として使える）
    var warui = [], waruiN = [];                     // 読めない欄 { 欄, 名前 }。waruiN＝「残りの単位」と「全額負担分」の欄（別の時に読むので分ける）。どれかが読めない間は、額も回数も出さない
    // 別表の欄だけを入れた時も「入れた」と数える（額が変わるのに、紙は空欄のままだった・Astra 6回目 🟡2）
    function ireta() { return touched || [nIn, yIn].some(function (e) { return e && e.value !== ''; }); }
    function sheet() { put('print-sheet', kami(ireta() && !stopped ? x : null, warui.length + waruiN.length > 0, N, Yen)); }
    var nIn = $('zt-n'), yIn = $('zt-zengaku');
    [nIn, yIn].forEach(function (e) { if (e) e.value = ''; });       // 戻るボタンで前の数が残っても、画面とずれないように
    sheet();
    on($('zt-print'), 'click', function () {
      if (!stopped && Z.expired(new Date())) tomaru();   // 開いたまま期限の日をまたいで、そのまま押した時
      var w = stopped ? null : warui.concat(waruiN)[0];
      if (w) {                                       // 読めない欄がある間は刷らない＝直す欄へ
        for (var e = w.inp; e; e = e.parentNode) if (e.tagName === 'DETAILS') e.open = true;
        w.inp.focus(); return;
      }
      sheet(); win.print();
    });
    if (win.addEventListener) win.addEventListener('beforeprint', function () { if (!stopped && Z.expired(new Date())) tomaru(); else sheet(); });

    function tomaru() {
      stopped = true; sheet();
      // main-tool などは CSS で display を決めている＝hidden だけでは消えない事がある。style でも消す
      $$('[data-until]').forEach(function (e) { e.hidden = true; e.style.display = 'none'; });
      $$('[data-stopped]').forEach(function (e) { e.textContent = STOPPED; e.hidden = false; });
    }
    if (stopped) { tomaru(); return; }

    var box = $('zt-form'), out = $('zt-answer');
    if (!box || !out) return;
    if (box.reset) box.reset();                      // 戻るボタンで前の数が残っても、画面の例とずれないように

    function pick(name, d) { var c = box.querySelector('input[name="' + name + '"]:checked'); return c ? c.value : d; }
    function sel(id, d) { var e = $(id); return e && e.value !== '' ? Number(e.value) : d; }
    // 数字の欄：読めない時は、すぐ下に何を直すかを出し、答えは止める（前は、前の数のまま何も言わなかった・2026-12-25）
    function num(id) {
      var e = $(id); if (!e) return 0;
      var r = Y.field(e, 'yen');
      if (r.bad) warui.push({ inp: e, name: r.name });
      return r.value || 0;
    }
    function read() {
      var E = Z.EXAMPLE, rate = pick('zt-rate', '1');
      warui = [];
      x = Z.norm({
        level: Number(pick('zt-level', E.level)), day: sel('zt-day', E.day), hours: pick('zt-hours', E.hours), stay: sel('zt-stay', E.stay),
        help: sel('zt-help', E.help), helpKind: pick('zt-kind', E.helpKind), rate: rate === 'x' ? 1 : Number(rate), other: num('zt-other'),
        room: pick('zt-room', E.room), stage: pick('zt-stage', E.stage), lunch: num('zt-lunch')
      });
    }
    function show(id, yes) { var e = $(id); if (e) e.hidden = !yes; }
    function draw() {
      show('zt-hours-box', x.day > 0); show('zt-kind-box', x.help > 0); show('zt-stage-box', x.rate === 1);
      var f = fuyasu(x, N, Yen), t = $('h-hiyou'), pt = $('zt-plus-t');
      if (t && t.textContent !== (ireta() ? UCHI : REI)) t.textContent = ireta() ? UCHI : REI;
      var dame = warui.concat(waruiN);
      if (dame.length) {
        // 前の答えも、その欄を抜いた答えも出さない。お昼代の欄は畳んだ中にある＝どの欄かを名前で言う
        var tome = Y.stop(dame.map(function (w) { return w.name; }));
        put('zt-answer', tome); put('zt-left', tome); put('zt-uchi', ''); put('zt-plus', '');
        ['zt-uchi-box', 'zt-plus-box', 'zt-heru-box', 'zt-n-out'].forEach(function (i) { show(i, false); });
        return;
      }
      put('zt-answer', answer(x, N, Yen) + (keshita ? '<p class="zt-modoru">' + KESHITA + '</p>' : '')); put('zt-uchi', uchiwake(x, N, Yen)); show('zt-uchi-box', !zero(x));
      put('zt-left', nokori(x, N, ireta(), Yen));
      if (pt && pt.getAttribute('data-t') !== f.title) { pt.setAttribute('data-t', f.title); pt.innerHTML = f.title; }
      put('zt-plus', f.html); show('zt-plus-box', !!f.html); show('zt-heru-box', /^(both|avg|asked)$/.test(kata(x, N, Yen)));   // 回数が出ている時だけ
      var no = keshita ? '<p>' + KESHITA + '</p>' : nOut(x, N, Yen);
      put('zt-n-out', no); show('zt-n-out', !!no);
    }
    function readN() {
      if (!nIn) return;
      var r = Y.field(nIn, 'tani', function (v) { return v !== null && v > Z.WAKU[x.level - 1] ? TOOBIG : ''; });
      N = r.value; waruiN = r.bad ? [{ inp: nIn, name: r.name }] : [];
      if (!yIn) return;
      // 残りが0なら、両方入れてよい（使い切って、もう超えている家）。残りがあるのに全額負担分もあるのは、どちらかが違う
      var s = Y.field(yIn, 'yen', function (v) { return v > 0 && N > 0 ? RYOU : ''; });
      Yen = s.value; if (s.bad) waruiN.push({ inp: yIn, name: s.name });
    }
    function changed(ev) {
      if (Z.expired(new Date())) { tomaru(); return; }   // 開いたまま期限の日をまたいだ時
      touched = true;
      // 使う単位が変わる物を変えたら、別表から写した数は空に戻して知らせる（前の回数の時の数だから）。食費の段階とお昼代だけは、単位が変わらない＝戻さない
      //  泊まりの部屋は、単位が変わる（相部屋の残り199のまま、ユニット型の額を「超過0円」と出していた・Astra 5回目 🔴3）
      var t = ev && ev.target;
      if (nIn && !(t && (t.name === 'zt-stage' || t.id === 'zt-lunch'))) {
        if (nIn.value !== '' || (yIn && yIn.value !== '')) keshita = true;
        nIn.value = ''; if (yIn) yIn.value = ''; readN();
      }
      read(); draw();
    }
    on(box, 'change', changed); on(box, 'input', changed);
    on(box, 'submit', function (e) { e.preventDefault(); });
    Y.hiGaKawattara(function () { if (!stopped && Z.expired(new Date())) tomaru(); });
    [nIn, yIn].forEach(function (e) { on(e, 'input', function () { if (Z.expired(new Date())) { tomaru(); return; } keshita = false; readN(); draw(); }); });
    on($('zt-open'), 'click', function () {
      var tool = $('zt-tool'); if (!tool) return;
      tool.hidden = false; this.setAttribute('aria-expanded', 'true');
      var wrap = this.closest('.hero-cta'); if (wrap) wrap.hidden = true;
      tool.focus({ preventScroll: true }); tool.scrollIntoView({ block: 'start' });
    });
    read(); draw();
  }

  return { answer: answer, uchiwake: uchiwake, uchiGyo: uchiGyo, fuyasu: fuyasu, nokori: nokori, nokoriBun: nokoriBun, nOut: nOut, kata: kata, REI: REI, UCHI: UCHI, hayami: hayami, kami: kami, parse: parse, man: man, hyaku: hyaku, start: start, STOPPED: STOPPED, ZERO: ZERO, TOOBIG: TOOBIG };
});
