// 大田区の特養の申し込み（ota-tokuyo.html）：選んだ答えから点数と、施設ごとの順番の目安を出す。締め切りなど日付で変わる所も、開いた日で書き替える。
// 計算と日付は src/calc/tokuyo_ota.js（TokuyoOta）・順番の表は src/calc/tokuyo_ota.data.js。外へは何も送らない・保存もしない。
// 文の正本＝shirabe_20261225_shi/07_大田区.md（1字も変えない）。HTML の文字を作る関数は node のテスト（tests/tokuyo_ota.test.js）からも読む。
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../calc/tokuyo_ota.js') : root.TokuyoOta);
  if (node) module.exports = api;
  else api.start(root.document, new Date());
})(typeof globalThis !== 'undefined' ? globalThis : this, function (T) {
  'use strict';
  var TEL = '<a class="su" href="tel:0357441258">03-5744-1258</a>';
  var KUMI = [['yonin', '4人部屋が中心'], ['koshitsu', '個室']];
  var MATSU = '何か月待つかは、区の資料では分かりません。';
  var TOORI = '1人で何か所も申し込めるので、この番号どおりに待つとは限りません。';   // 番号のすぐ下に置く（番号だけが大きいと、もう入れないと早合点する・19 の1）
  var TOMETA = '順番の表を新しくする間は、点数だけを出しています。';

  /* ---------- 日付で変わる文 ---------- */
  function md(h) { return h.m + '月' + h.d + '日'; }
  function mdw(h) { return md(h) + '（' + h.w + '）'; }
  function nw(t) { return '<span class="kin">' + t + '</span>'; }               // 日にちと「（金）まで」を離さない
  // 頭の答えの3行目。どの形も「次は」から＝逃しても年3回あると分かる
  function itsuHtml(s) {
    if (s.kata === 'doyou') return '次は' + s.do.y + '年' + nw(mdw(s.do) + 'まで。') + '地域包括支援センターの窓口だけです。';
    if (s.kata === 'nichiyou') return '次は' + s.kin.y + '年' + nw(mdw(s.kin) + 'まで。') + '地域包括支援センターの窓口だけ' + nw((s.kin.m === s.do.m ? s.do.d + '日（土）' : mdw(s.do)) + 'まで。');
    return '次は' + s.owari.y + '年' + nw(mdw(s.owari) + 'まで。') + '郵送は当日の消印まで。';
  }
  // 次の締め切りの囲み。s が無い（決まった日が無い）時は、聞く先だけ
  function shimeHtml(s) {
    var kiku = '<p>分からない時は介護保険課へ：<span class="gyou">' + TEL + '</span></p>';
    if (!s) return kiku;
    // 区が決めている事（区の締め切り・当日の消印）と、うちの勧め（金曜までに出すと確実）を分ける。日曜の消印で間に合うかは、区の資料では決まらない（07b §4）
    var nichi = '<p>区の締め切りは' + mdw(s.owari) + 'です。日曜は窓口が休みで、区は最終日が日曜なら受け付けないと案内しています。郵送は当日の消印が有効ですが、日曜の消印で間に合うかは書かれていません。</p>';
    if (s.kata === 'doyou') return '<p class="ex-title">次は' + s.do.y + '年' + nw(mdw(s.do)) + nw('までに出す') + '</p>' +
      '<ul><li>地域包括支援センターの窓口だけ：' + nw(mdw(s.do)) + nw('午後5時まで') + '</li>' +
      '<li>地域福祉課・介護保険課の窓口：' + nw('土曜と日曜は休みです') + '</li></ul>' + nichi + kiku;
    if (s.kata === 'nichiyou') return '<p class="ex-title">次は' + s.kin.y + '年' + nw(mdw(s.kin)) + nw('までに出す') + '</p>' +
      '<ul><li>地域福祉課・介護保険課の窓口：' + nw(mdw(s.kin)) + nw('午後5時まで') + '</li>' +
      '<li>郵送：' + nw(mdw(s.kin) + 'までに') + nw('出すと確実') + '</li>' +
      '<li>地域包括支援センターの窓口だけ：' + nw(mdw(s.do)) + nw('午後5時まで') + '</li></ul>' +
      nichi + kiku;
    return '<p class="ex-title">次は' + s.owari.y + '年' + nw(mdw(s.owari)) + nw('までに出す') + '</p>' +
      '<ul><li>窓口：それぞれの受付時間の中</li><li>郵送：' + md(s.owari) + 'の消印まで</li></ul>' + kiku;
  }

  /* ---------- 結果 ---------- */
  function ban(j) { return j.kara + '〜' + j.made + '番'; }
  function tenHtml(mae, n, max) { return '<p class="tk-sum"><span class="tk-dai">' + mae + '</span> ' + nw('<strong>' + n + '</strong>点') + '<span class="tk-max">（最大' + max + '点）</span></p>'; }
  function kotoba(j) { return '<p class="note">点数帯は、区の表で一緒に数えられている点の幅です（' + T.obiKotoba(j.lo, j.hi) + '）。</p>'; }
  // 希望した施設だけの表。並びは申込書の番号の順
  function hyouHtml(ten, names) {
    var h = '<div class="tbl-wrap"><table class="tbl ot-jun"><thead><tr><th scope="col">施設</th><th scope="col">順番の目安</th><th scope="col" class="ot-pc">上の点数帯</th><th scope="col" class="ot-pc">同じ点数帯</th><th scope="col" class="ot-pc">下の点数帯</th></tr></thead>';
    KUMI.forEach(function (k) {
      var fs = T.D.shisetsu.filter(function (f) { return f.kata === k[0] && names.indexOf(f.name) >= 0; });
      if (!fs.length) return;
      h += '<tbody><tr class="ot-kumi"><th scope="rowgroup" colspan="5">' + k[1] + '</th></tr>';
      fs.forEach(function (f) {
        var j = T.junban(f.name, ten);
        h += '<tr><th scope="row">' + f.name + '</th><td><span class="ot-ban">' + ban(j) + '</span></td>' +
          '<td class="ot-pc">' + j.ue + '人</td><td class="ot-pc">' + j.onaji + '人</td><td class="ot-pc">' + j.shita + '人</td><td class="ot-sp">上の点数帯 ' + j.ue + '人・同じ ' + j.onaji + '人・下 ' + j.shita + '人</td></tr>';
      });
      h += '</tbody>';
    });
    return h + '</table></div>';
  }
  function kiHtml() {
    return '<ul class="note-list ot-ki"><li>' + T.D.hyouka + 'に点数がついた人たちの中に、本人1人が加わった場合の目安です。今後の申し込みは含みません。</li>' +
      '<li>同じ点数帯の中で何番目かは分かりません。</li><li>順番は年3回の評価で変わります。男女別の部屋の空きや体の状態でも前後します。</li><li>正式な点数は、区が申込書を見てつけます。</li></ul>';
  }
  // [3,4,5,7] → 「問3〜問5・問7」
  function toi(a) {
    return a.reduce(function (g, n) { var l = g[g.length - 1]; if (l && l[1] === n - 1) l[1] = n; else g.push([n, n]); return g; }, [])
      .map(function (g) { return '問' + g[0] + (g[1] > g[0] ? (g[1] - g[0] > 1 ? '〜' : '・') + '問' + g[1] : ''); }).join('・');
  }
  // 番号が下の表にある時は「この」を付けない
  function matsuHtml(shita) { return '<p class="ot-matsu"><strong>' + (shita ? TOORI.replace('この番号', '番号') : TOORI) + '</strong>' + MATSU + '</p>'; }

  // 要介護3以上の人：点が低くても「申し込めない」と早合点しないように、点数のすぐ下（どの市も同じ所・同じ形）
  var DEKIRU = '<p class="tk-dekiru"><strong>要介護3以上は、点数に関係なく申し込めます。</strong></p>';
  // 要介護1・2の人の1文と、箱の終わりの「次にする事」（世田谷・神戸と同じ所・同じ形）
  var HIKUI = '<p class="ot-hikui">要介護1・2の人が申し込むには、条件に当てはまる必要があります。<a class="gyou" href="#h-who">当てはまる条件を見る</a></p>';
  // soto＝問7で「大田区ではない」を選んだ人：この人だけ、出す紙が1つ増える（出す書類の表の3行目）
  var HOKENSHOU = '<li>介護保険が大田区以外の人は、介護保険証の<span class="kin">コピーも</span>付けます。</li>';
  function tsugi(soto) { return '<div class="tsugi"><p class="tsugi-h">次にする事</p><ul><li>入居してもよい施設だけを選びます。<a class="kin" href="#h-erabu">選ぶ前に見ておくこと</a></li><li>申込書の4ページ目は、ケアマネジャーに記入を頼みます。<a class="kin" href="#h-shorui">出す書類を見る</a></li>' + (soto ? HOKENSHOU : '') + '<li>「入所（変更）申込書」を、次の締め切りまでに区の窓口（地域福祉課など）へ出します。<a class="kin" href="#h-shime">締め切りを見る</a></li></ul></div>'; }
  // r＝T.tensu の答え／daiichi＝第一希望の施設（まだなら ''）／hoka＝ほかに希望する施設の名前の並び／day＝今日（2027-01-31 の形）／hikui＝要介護1・2の人か／soto＝区の外の人か → { matome: 読み上げる所, hyou: 表と注 }
  function kekka(r, daiichi, hoka, day, hikui, soto) {
    var owari = (hikui ? HIKUI : '') + tsugi(soto) + '</div>', dekiru = hikui ? '' : DEKIRU;
    if (r.nokori) return { matome: '<p class="wait">問1〜問7に答えると、合計の点数が出ます。（あと' + r.nokori + 'つ' + (r.nokori < 7 ? '：' + toi(r.mada) : '') + '）</p>', hyou: '' };
    var d = T.hyou(day);
    if (d === 'nashi') return { matome: '<div class="res-main ot-tendake">' + tenHtml('合計', r.kihon, T.MAX) + tenHtml('第一希望の施設では', r.daiichi, T.MAX1) + dekiru + '<p>' + TOMETA + '</p>' + owari, hyou: '' };
    hoka = hoka.filter(function (n) { return n !== daiichi; });                  // 1つの施設に番号は1組だけ
    var h = daiichi || hoka.length ? '<p class="ot-kotowari">' + (d === 'furui' ? '1つ前の評価の表です。' : '') + nw(T.D.hyouka + 'の') + '区の表で出した目安です。</p>' : '';
    if (daiichi) {
      var j = T.junban(daiichi, r.daiichi);
      h += '<div class="res-main ot-ichi">' + tenHtml('第一希望の施設では', r.daiichi, T.MAX1) + dekiru +
        '<p class="ot-dai"><span class="ot-na">' + j.name + '</span><span class="ot-me">順番の目安</span> <span class="cap-num">' + ban(j) + '</span></p>' + matsuHtml() +
        '<div class="ot-obi" aria-hidden="true"><i class="ue" style="flex-grow:' + j.ue + '"></i><i class="onaji" style="flex-grow:' + j.onaji + '"></i><i class="shita" style="flex-grow:' + j.shita + '"></i></div>' +
        '<ul class="ot-nin"><li class="ue">上の点数帯 <b>' + j.ue + '人</b></li><li class="onaji">同じ点数帯 <b>' + j.onaji + '人</b></li><li class="shita">下の点数帯 <b>' + j.shita + '人</b></li></ul>' + owari + kotoba(j);
      return { matome: h, hyou: (hoka.length ? '<div class="ot-hoka"><strong><span class="tk-dai">ほかの希望の施設では</span> <span class="nw">' + r.kihon + '点</span></strong><span class="tk-max">（最大' + T.MAX + '点）</span></div>' + hyouHtml(r.kihon, hoka) : '') + kiHtml() };
    }
    h += '<div class="res-main">' + tenHtml('合計', r.kihon, T.MAX) + dekiru + (hoka.length ? '' : '<p>問8・問9で施設を選ぶと、<span class="kin">順番の目安が</span>出ます。</p>') + '<p>第一希望の施設は10点を足して順番の目安を出します。点数が高いほど番号は小さくなります。</p>' + (hoka.length ? matsuHtml(true) : '') + owari;
    if (!hoka.length) return { matome: h, hyou: '' };
    return { matome: h + kotoba(T.junban(hoka[0], r.kihon)), hyou: hyouHtml(r.kihon, hoka) + kiHtml() };
  }

  /* ---------- 画面 ---------- */
  function start(doc, now) {
    var box = doc.getElementById('ot-points');
    if (!box) return;
    var day = T.hi(now);
    function id(x) { return doc.getElementById(x); }
    function each(sel, f) { Array.prototype.forEach.call(doc.querySelectorAll(sel), f); }

    // 日付で変わる所（今と同じ文なら触らない）
    var s = T.shimekiri(day), itsu = id('ot-itsu'), shime = id('ot-shime');
    if (s) itsu.innerHTML = itsuHtml(s);
    else each('[data-ot="itsu"]', function (e) { e.remove(); });                 // 決まった日が無い＝頭の答えの3行目ごと出さない
    shime.innerHTML = shimeHtml(s);
    if (T.teishi(day)) id('ot-tamagawa').textContent = '停止中。再開は未定';
    if (!T.ryoukin(day)) each('[data-ot="ryoukin"]', function (e) { e.remove(); });
    if (T.hyou(day) === 'nashi') {                                              // 順番を出さない間は、「順番が出ます」と言わない
      each('[data-ot="junban"]', function (e) { e.remove(); });
      id('ot-tometa').textContent = TOMETA + ' ';
      id('ot-midashi').textContent = '点数を見る';
      id('ot-annai').innerHTML = 'このページで点数が分かります。';
    }

    var out = id('ot-total'), hyou = id('ot-hyou'), sel = id('ot-daiichi'), karada = id('ot-karada'), tobi = id('ot-tobi'), jouken = id('ot-jouken');
    function erabi(name) { return Array.prototype.map.call(box.querySelectorAll('input[name="ot-' + name + '"]:checked'), function (e) { return e.value; }); }
    function kotae() {
      var k = {};
      T.DOSA.forEach(function (d) { var v = erabi(d)[0]; if (v !== undefined) k[d] = Number(v); });
      return { level: erabi('level')[0], shojo: erabi('shojo'), karada: k, kaigo: erabi('kaigo'), ie: erabi('ie'), zaitaku: erabi('zaitaku')[0], kumin: erabi('kumin')[0] };
    }
    var mae = {};
    function kaku(e, html) { if (mae[e.id] !== html) { mae[e.id] = html; e.innerHTML = html; } }
    function calc() {
      var a = kotae(), r = T.tensu(a), ichi = sel ? sel.value : '';
      // 第一希望にした施設は「ほか」からは選べない（番号は1組だけ）
      Array.prototype.forEach.call(box.querySelectorAll('input[name="ot-hoka"]'), function (e) { e.disabled = e.value === ichi; if (e.disabled) e.checked = false; });
      var hikui = a.level === '1' || a.level === '2', k = kekka(r, ichi, erabi('hoka'), day, hikui, a.kumin === 'no');
      karada.hidden = r.tobasu;
      tobi.hidden = !r.tobasu;
      jouken.hidden = !hikui;
      kaku(out, k.matome);
      kaku(hyou, k.hyou);
    }
    box.addEventListener('change', function (ev) {
      var e = ev.target, name = String(e.name || '').replace('ot-', ''), hitori = T.HITORI[name];
      // 「どれも週1回はない」「介護する家族がいない」などは、ほかと同時に選べない
      if (hitori && e.checked) {
        var self = hitori.indexOf(e.value) >= 0;
        Array.prototype.forEach.call(box.querySelectorAll('input[name="ot-' + name + '"]:checked'), function (x) { if (x !== e && (self || hitori.indexOf(x.value) >= 0)) x.checked = false; });
      }
      calc();
    });
    calc();
  }

  return { itsuHtml: itsuHtml, shimeHtml: shimeHtml, kekka: kekka, start: start };
});
