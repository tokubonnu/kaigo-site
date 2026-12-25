// 世田谷区の特養の申し込み（setagaya-tokuyo.html）の画面：選んだ物から点数の合計を出し、希望する施設での順番の目安を見せる。
// 計算＝src/calc/tokuyo_setagaya.js（SetagayaCalc）／区の表＝src/calc/tokuyo_setagaya.data.js（SetagayaData・毎月替わる）。外へは何も送らない・保存もしない。
// 日付で変わる所（開くたびに見比べる。人が何もしなくても替わる）：
//   ① 表の「見せる最後の日」を過ぎたら、番号・施設を選ぶ欄・41施設の表・読み方の箱を出さず、区のページへの案内に替える（data-junban の文も替える）
//   ② 更新の書類の提出期限（2027-01-20）を過ぎたら、頭の札（data-koushin="fuda"）は窓口への案内に替え、6の表の1行（"gyo"）は消す
// 「◯番」と言い切らない：上の点数帯・同じ点数帯の人数を先に見せ、番号は幅で添える（08_世田谷区.md 5-3）
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root.document) root.SetagayaPage = api.start(root);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var KU = 'https://www.city.setagaya.lg.jp/02082/2420.html';
  var HEYA = { '従来型': ['4人部屋が中心（従来型）', '4人部屋が中心'], 'ユニット型': ['全室個室（ユニット型）', '全室個室'], 'ユニット型と従来型': ['個室と4人部屋の両方がある（ユニット型・従来型）', '個室と4人部屋の両方'] };
  // 点数帯の中の並び。点数帯の順（100〜80点・75と70点・65と60点・55と50点・45点以下）
  var SAKI = ['点数では点の高い人が先になります。', '点数では75点の人が70点の人より先になります。', '点数では65点の人が60点の人より先になります。', '点数では55点の人が50点の人より先になります。', '点数では点の高い人が先になります。'];
  // 表の最後の日を過ぎた時の文（その日が来るまで HTML に書かない）
  var OWARI = {
    atama: 'このページで、入居を希望する人の合計点を計算できます。',
    midashi: '点数を確かめる',
    setsumei: '当てはまるものを選ぶと、点数の合計が出ます。選んだ内容は保存も送信もされません。'
  };
  // 更新の書類の提出期限を過ぎた時の、頭の札の文
  var KOUSHIN_ATO = '<p>更新の書類を出していない人は、申し込んだ窓口へ電話してください。<a href="#h-madoguchi">窓口の電話番号を見る</a></p>';
  // 箱の終わり「次にする事」（3市で同じ形）
  // 要介護1・2の人には、書き忘れると受け付けてもらえない理由の1行を足す（区の案内「要介護1・2の方の入所希望理由…必ずその理由をご記入下さい」）
  var RIYUU = '<li>申込書に、やむを得ない理由を必ず書きます。<a class="kin st-cho" href="#h-who" data-jijou>当てはまる事情を見る</a></li>';
  // 要介護3以上の人：点数のすぐ下（どの市も同じ所・同じ形）
  var DEKIRU = '<p class="tk-dekiru"><strong>要介護3以上は、点数に関係なく申し込めます。</strong></p>';
  function tsugi(low) { return '<div class="tsugi"><p class="tsugi-h">次にする事</p><ul><li>見学の前に、施設へ電話します。<a href="#h-flow">施設の選び方を見る</a></li>' + (low ? RIYUU : '') + '<li>「入所希望調査書」（申込書）を、本人の住所を担当する保健福祉課へ出し<span class="su">ます。</span><a class="kin st-cho" href="#h-madoguchi">窓口を見る</a></li></ul></div>'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // 合計の箱。junban＝順番の表を見せてよい日か
  function totalHtml(C, a, junban) {
    var t = C.total(a), n = C.nokori(a);
    if (t === null) return '<p class="wait">問1〜問' + (kikanai(a) ? 3 : 4) + 'に答えると、合計の点数が出ます。（あと' + n.length + 'つ' + (n.length < (kikanai(a) ? 3 : 4) ? '：' + n.map(function (x) { return '問' + (kikanai(a) && x > 3 ? x - 1 : x); }).join('・') : '') + '）</p>';
    var i = C.band(t), b = C.BANDS[i], h = [];
    h.push('<div class="res-main"><p class="tk-sum"><span class="tk-dai">合計</span> <span class="kin st-cho"><strong>' + t + '</strong>点</span><span class="tk-max">（最大' + C.MAX + '点）</span></p>' + (kikanai(a) ? '' : DEKIRU));
    if (junban) {
      h.push('<p><span class="gyou">区の順番の表では、近い点数の人をまとめて数えています。</span><span class="gyou">' + t + '点は「' + b.kata + '」の点数帯です。</span></p>');
    } else {
      // 「-」の時：左の欄の最後の番号の次が、その点の人の番号（全施設で計算と合う事は tests/setagaya.test.js）
      // 区の表は「75・70点」の列に「50〜106番」、「100〜80点」の列だけ「〜49番」（始まりを書かない）と番号が入っている。人がいない所は「-」
      h.push('<p>区の最新の順番の表（ポイント分布表）で施設名を探します。その行の<span class="kin st-cho">「' + b.retsu + '」の</span>欄' + (i ? 'の番号が、順番の目安です。' : 'を見ます。1番から、表に書かれた番号までが、順番の目安です。') + '</p>');
      if (i > 0) h.push('<p>「-」なら、その点数帯の人はいません。左へ順に見て、最初に番号がある欄の一番大きい番号の次が目安です。<span class="kin st-cho">「48〜60番」なら</span>61番です。</p>');
      h.push('<p><a href="' + KU + '" target="_blank" rel="noopener noreferrer">区のページを開く</a></p>');
    }
    if (kikanai(a)) h.push('<p class="st-chui">要介護1・2の人が申し込めるのは、やむを得ない事情がある場合だけです。</p>');
    h.push(tsugi(kikanai(a)));
    h.push('</div>');
    return h.join('');
  }
  function kikanai(a) { return !!a.level && Number(a.level) < 3; }   // 要介護1・2＝問3を聞かない（後ろの番号を1つずつ詰める）

  function teiin(f) { return (f.kunai ? '定員' : '区民枠') + f.teiin + '人'; }   // 区外の施設の数は、定員のうち世田谷区民が入れる人数（区民枠）
  function namae(f) { return esc(f.na) + (f.kunai ? '' : ' <span class="st-kugai">区外</span>'); }
  // 選んだ施設の結果の前に1回だけ出す（施設の数だけくり返さない・番号より先に読む所）
  function maeokiHtml(C, fs, t) {
    var i = C.band(t), b = C.BANDS[i], aru = fs.some(function (f) { return f.nin[i] > 0; });   // 選んだ全部の施設で、同じ点数帯が0人なら言わない
    return '<div class="st-mae"><p><strong>何か月待つかは、区の資料では分かりません。</strong></p>' +
      (aru ? '<p>' + b.kata + 'の人の中で何番目かも分かりません。' + SAKI[i] + (t === 80 ? '80点の人は後ろの方です。' : '') + '</p>' : '') +
      '<p>定員は、空きの数ではなく入居できる人数の上限です。</p></div>';
  }
  // 1つの施設の結果
  function shisetsuHtml(C, f, t) {
    var j = C.junban(f, t), b = C.BANDS[C.band(t)], h = [];
    var seg = [['ue', j.ue, '上の点数帯'], ['on', j.onaji, '同じ点数帯（' + b.kata + '）'], ['sh', j.shita, '下の点数帯']];
    h.push('<div class="st-kekka"><h3>' + namae(f) + '</h3><p class="st-heya">' + teiin(f) + '・' + HEYA[f.kata][0] + '</p>');
    h.push('<div class="st-obi" aria-hidden="true">' + seg.filter(function (s) { return s[1]; }).map(function (s) { return '<span class="st-' + s[0] + '" style="flex-grow:' + s[1] + '"></span>'; }).join('') + '</div>');
    h.push('<ul class="st-hanrei">' + seg.map(function (s) { return '<li><span class="st-iro st-' + s[0] + '" aria-hidden="true"></span><span class="st-na">' + s[2] + '</span> <strong>' + s[1] + '人</strong></li>'; }).join('') + '</ul>');
    h.push('<p class="st-ban">順番の目安は<strong>' + j.text + '</strong></p>');
    if (!j.onaji) h.push('<p>同じ点数帯に人はいません。上の点数帯に' + j.ue + '人います。</p>');
    h.push('</div>');
    return h.join('');
  }

  // 番号の読み方の箱（折りたたまない）
  function yomikataHtml(C, D) {
    return '<div class="example st-yomikata"><p class="ex-title">順番の目安で分かる事と分からない事</p><ul>' + [
      C.jaDay(D.asOf) + '現在の区の表に、本人が1人加わった場合の目安です。名簿は毎月変わります。',
      '番号が小さくても、早く入れるとは限りません。施設は男女別の部屋の空きや体の状態なども見て決めます。',
      '1人で3つの施設まで申し込めるため、同じ人が複数の施設で数えられてい<span class="su">ます。</span>',
      '正式な点数は、区が申込書を確認して決めます。'
    ].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>';
  }

  // 全施設の表（区の表の順のまま。順番の近い順に並べ替えない）。細い画面では、名前と順番・部屋と定員の2行にまとめる（上と同じの人数は、順番の始まりと終わりに入っている）
  function zenbuHtml(C, D, t) {
    var L = [['施設', ''], ['部屋', ''], ['定員', 'st-te'], ['上の点数帯', 'st-nin'], ['同じ点数帯', 'st-nin'], ['順番の目安', 'st-jun']];
    return '<p class="st-migi">右の番号は、' + t + '点の人の順番の目安<span class="su">です。</span></p><table class="tbl st-zenbu"><thead><tr>' + L.map(function (x) { return '<th scope="col">' + x[0] + '</th>'; }).join('') + '</tr></thead><tbody>' + D.shisetsu.map(function (f) {
      var j = C.junban(f, t), v = [HEYA[f.kata][1].split(/(?=4人)/).map(function (x) { return '<span class="kin st-cho">' + x + '</span>'; }).join('<wbr>'), f.kunai ? '<span class="st-l">定員</span>' + f.teiin + '人' : '<span class="kin st-cho">区民枠</span><wbr><span class="kin st-cho">' + f.teiin + '人</span>', j.ue + '人', j.onaji + '人', j.text];
      return '<tr><th scope="row">' + namae(f) + '</th>' + v.map(function (x, i) { return '<td class="' + (i ? 'st-su ' + L[i + 1][1] : 'st-he') + '">' + x + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
  }

  function start(win) {
    var doc = win.document, C = win.SetagayaCalc, D = win.SetagayaData;
    var form = doc.getElementById('st-form'), out = doc.getElementById('st-total');
    if (!C || !D || !form || !out) return null;
    var $ = function (id) { return doc.getElementById(id); };
    var $$ = function (sel, from) { return Array.prototype.slice.call((from || doc).querySelectorAll(sel)); };
    var today = null;   // null＝その時の今日。点検の道具（tools/shot_states.js など）だけが、決めた日を渡す
    function now() { return today || new Date(); }
    function val(name) { var c = form.querySelector('input[name="' + name + '"]:checked'); return c ? c.value : ''; }
    function set(name, v) { $$('input[name="' + name + '"]', form).forEach(function (r) { r.checked = r.value === v; }); }
    function count(name) { return $$('input[name="' + name + '"]:checked', form).length; }
    function answers() { return { level: val('st-level'), kihon: val('st-kihon'), kasan: val('st-kasan'), kazoku: val('st-kazoku'), riyuu: count('st-riyuu'), koudou: count('st-koudou') }; }

    // 施設を選ぶ欄（3つ・区内と区外で分ける・始めは空）。ほかの欄で選んだ施設は選べない
    var sel = $$('#st-erabu select');
    sel.forEach(function (s) {
      s.innerHTML = '<option value="">選んでください</option>' + [[true, '世田谷区内'], [false, '世田谷区外']].map(function (g) {
        return '<optgroup label="' + g[1] + '">' + D.shisetsu.filter(function (f) { return f.kunai === g[0]; }).map(function (f) { return '<option value="' + f.id + '">' + esc(f.na) + '</option>'; }).join('') + '</optgroup>';
      }).join('');
    });
    function chosen() { return sel.map(function (s) { return s.value; }).filter(Boolean); }

    // 日付で変わる所
    var futa = $$('[data-junban]').map(function (e) { return { e: e, moto: e.innerHTML, ato: OWARI[e.getAttribute('data-junban')], ima: true }; });
    var fuda = $$('[data-koushin="fuda"]').map(function (e) { return { e: e, moto: e.innerHTML, ima: true }; })[0];
    function hizuke() {
      var on = C.junbanOn(D, now()), kou = C.koushinOn(now());
      futa.forEach(function (x) { if (x.ima !== on) { x.e.innerHTML = on ? x.moto : x.ato; x.ima = on; } });
      if (fuda && fuda.ima !== kou) { fuda.e.innerHTML = kou ? fuda.moto : KOUSHIN_ATO; fuda.ima = kou; }
      $$('[data-junban-src]').forEach(function (e) { e.hidden = !on; });   // 番号を出さない間は、12月の表の出典も出さない
      $$('[data-koushin="gyo"]').forEach(function (e) { e.hidden = !kou; });
      return on;
    }

    function put(e, html) { if (e.__html !== html) { e.innerHTML = html; e.__html = html; } }   // 同じ中身なら書き直さない（折り方の部品がやり直さないように）
    function draw() {
      var on = hizuke(), a = answers(), t = C.total(a);
      $('st-toi3').hidden = kikanai(a);
      $$('.st-no', form).forEach(function (e, i) { var no = String((kikanai(a) ? 3 : 4) + i); if (e.textContent !== no) e.textContent = no; });
      $('st-riyuu-box').hidden = a.kazoku !== 'iru';
      put(out, totalHtml(C, a, on));
      var ids = chosen(), dasu = on && t !== null, aru = dasu && ids.length > 0, fs = ids.map(function (id) { return D.shisetsu.filter(function (f) { return f.id === id; })[0]; });
      sel.forEach(function (s) { $$('option', s).forEach(function (o) { o.disabled = !!o.value && o.value !== s.value && ids.indexOf(o.value) >= 0; }); });
      $('st-erabu').hidden = !dasu;
      $('st-kekka').hidden = !aru; $('st-hoka').hidden = !aru;
      put($('st-kekka'), aru ? maeokiHtml(C, fs, t) + fs.map(function (f) { return shisetsuHtml(C, f, t); }).join('') + yomikataHtml(C, D) : '');
      put($('st-zenbu'), aru ? zenbuHtml(C, D, t) : '');
    }
    form.addEventListener('change', function (ev) {
      var n = ev && ev.target && ev.target.name;
      // 要介護3以上が2年以上なら、要介護1以上も必ず2年以上。後から選んだ方に、もう片方を合わせる
      if (val('st-kasan') === 'y2' && val('st-kihon') !== 'y2') { if (n === 'st-kihon') set('st-kasan', 'u2'); else set('st-kihon', 'y2'); }
      draw();
    });
    sel.forEach(function (s) { s.addEventListener('change', draw); });
    out.addEventListener('click', function (ev) { if (ev.target.closest && ev.target.closest('[data-jijou]') && $('st-jijou')) $('st-jijou').open = true; });   // 事情の一覧は畳んである＝行った先で開いておく
    $('st-tojiru').addEventListener('click', function () { var d = $('st-hoka'), m = d.querySelector('summary'); d.open = false; m.focus(); m.scrollIntoView({ block: 'center' }); });   // 長い一覧の下から、頭へ戻る
    draw();
    return { show: function (d) { today = d || null; draw(); }, data: D };
  }
  return { start: start, totalHtml: totalHtml, maeokiHtml: maeokiHtml, shisetsuHtml: shisetsuHtml, yomikataHtml: yomikataHtml, zenbuHtml: zenbuHtml, OWARI: OWARI, KOUSHIN_ATO: KOUSHIN_ATO, HEYA: HEYA };
});
