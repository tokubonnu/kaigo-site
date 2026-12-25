// 親の介護で税金は戻る？（modoru-zeikin.html）：5つの質問を1問ずつ開き、答えの表・一言・必要な書類と申告先の札と、印刷の紙を出す。
// 計算と出し分けは src/calc/zeikin.js（ZeikinCalc）。外へは何も送らない・保存もしない。
// 文の正本は naiyou_b_20261224/02f_画面の文_最終.md。文を直す時は、先に 02f を直してからここへ（tests/zeikin.test.js が1字ずつ照らす）。
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../calc/zeikin.js') : root.ZeikinCalc, node ? require('../calc/yomu.js') : root.KaigoYomu);
  if (node) module.exports = api;
  else if (root.document) api.start(root.document, root);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Z, Y) {
  'use strict';

  var TEXT = {
    wait: '質問に答えると、ここに結果が出ます。',
    zero: ['戻る税金は0円です', '所得税も住民税も払っていない場合は、控除を受けても戻る税金はありません。', 'ただ、介護の費用を減らせる制度はほかにもあります。'],
    zeroLinks: [['介護費の月の上限を確認する', 'tokuyo-hiyou.html#h-shinsei'], ['特養の食費・部屋代の軽減を確認する', 'tokuyo-hiyou.html#h-shinsei']],
    mae: ['親が障害者控除の対象になるかによって、税金が軽くなる額は変わります。', '「特別障害者」は、障害が重い人の区分です。区分は、認定書や手帳の等級で分かります。'],
    caption: '1年で軽くなる税金の目安（2026年分）',
    cols: [['所得税', '（戻る額）'], ['住民税', '（翌年減る額）'], ['合計', '']],
    rows: { none: '障害者控除がない時', sho: '「障害者」と認められた時', toku: '「特別障害者」と認められた時' },
    under: {
      awanai: '所得税と住民税は、それぞれ別の場合の上限の額なので、足した額と合計は合いません。',
      gobu: '所得が200万円未満の人は、年間の対象費用が10万円ではなく、所得の5%を超えた分が控除の対象です。所得を聞いていないため、金額に幅があります。',
      sonogaku: '源泉徴収税額が表の「所得税」の額より少ない人は、戻るのは源泉徴収税額まで。',
      nenkin433: '年金が年間433万円より多い人は、表の額より多くなることがあります。',
      juminMado: '障害者控除を受けた時の住民税は、市の税の窓口で確認してください。',
      mou: 'もう障害者控除を受けている人は、その分は増えません。',
      itsumo: '控除の対象になるかは、市や税務署が判断します。住民税は、納めている額を超えて減ることはありません。'
    },
    alt: { hyou: '源泉徴収票が見つかったら、もう一度計算してください。', jumin: '住民税を払っているかは、市の税の窓口で確認できます。', mado: '戻る額は、税務署と市の税の窓口で確認してください。' },
    hayami: '障害者控除だけなら、目安は次のとおりです。',
    notes: {
      gaku: '今の回答では、税金が軽くなる額を計算できませんでした。',
      fuyouDake: '家族の税金で障害者控除を受けられるのは、親が税金の扶養に入っている時です。',
      zeimusho: '障害者控除を受けられるかは、税務署で確認してください。',
      jyuman: '医療費控除で引けるのは、年間の対象費用の合計が10万円を超えた分です。所得が200万円未満の場合は、所得の5%を超えた分です。医療費控除の上限は200万円です。'
    },
    nothing: '今の答えでは、利用できそうな控除が見つかりませんでした。病院代が増えた年に、もう一度確認してみてください。',
    cardsHead: '必要な書類と申告先', doko: 'どこで', shorui: '必要な書類',
    cards: {
      shoYes: ['障害者控除', '親が住む区の高齢・障害の窓口', '障害者控除対象者認定書', '認定書が届いたら申告（下の3）。'],
      shoTecho: ['障害者控除', '税務署', '障害者手帳', '手帳をもらった後に状態が重くなった場合は、市の認定書のことも聞けます。'],
      shoUnknown: ['障害者控除', '親が住む区の高齢・障害の窓口', '障害者控除対象者認定書', '申し込むと、市が書類を確認して判断します。認定書が届いたら申告（下の3）。'],
      iryou: ['医療費控除（介護の費用・病院代）', '税務署', '領収書・医療費控除の明細書', ''],
      omutsu: ['医療費控除（おむつ代）', '親が住む区の高齢・障害の窓口', 'おむつの確認書', '「主治医意見書」のコピーか、担当の医師の「おむつ使用証明書」でも申告できます。確認書と意見書は、要介護認定の期間や書かれている内容によって使えない場合があります。市の窓口で確認してください。書類が届いたら申告します（下の3）。'],
      fuyou: ['扶養控除', '勤務先の年末調整か、税務署での申告', '親の年金の額が分かる書類', '']
    },
    print: 'この結果を印刷する',
    err: Y.MSG.suuji('yen'),
    sheet: ['親の介護で税金は戻る？　うちの結果（2026年分）', 'の結果', 'どこに行って何を用意する？', 'ここで計算した金額は目安です。申告については税務署へ、認定書や確認書については区役所へお問い合わせください。　kaigo.bibon.net']
  };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  // 額の幅は「〜」の後で折る。折る所が1つだけなので、数の途中で割れない
  function money(c) {
    var s = Z.cell(c), at = s.indexOf('〜');
    if (at > 0) return '<span class="zk-s tk-pt">' + s.slice(0, at + 1) + '</span><wbr><span class="zk-s tk-pt">' + s.slice(at + 1) + '</span>';
    var m = /^(多くて)(約.*)$/.exec(s) || /^(約.*円より)(多い見込み)$/.exec(s);
    return m ? '<span class="zk-s tk-pt">' + m[1] + '</span><wbr><span class="zk-s tk-pt">' + m[2] + '</span>' : '<span class="zk-s tk-pt">' + s + '</span>';
  }
  function table(r) {
    var h = ['<div class="tbl-wrap"><table class="tbl zk-tbl"><caption>' + TEXT.caption + '</caption><thead><tr><td></td>'];
    TEXT.cols.forEach(function (c) { h.push('<th scope="col">' + c[0] + (c[1] ? '<span class="zk-soe">' + c[1] + '</span>' : '') + '</th>'); });
    h.push('</tr></thead><tbody>');
    r.rows.forEach(function (x) {
      h.push('<tr><th scope="row">' + TEXT.rows[x.key] + '</th>' + [x.it, x.ju, x.sum].map(function (c, i) {
        return '<td data-k="' + TEXT.cols[i][0] + '" data-soe="' + TEXT.cols[i][1] + '"' + (i === 2 ? ' class="zk-sum"' : '') + '><span class="zk-gaku">' + money(c) + '</span></td>';
      }).join('') + '</tr>');
    });
    h.push('</tbody></table></div>');
    return h.join('');
  }
  function list(cls, keys, dict) { return keys.length ? '<ul class="' + cls + '">' + keys.map(function (k) { return '<li>' + dict[k] + '</li>'; }).join('') + '</ul>' : ''; }
  // 表の「合計」の上の端が、左の2つの上の端の足し算と合わない行がある時だけ、わけを1行
  function under(r) {
    var zure = r.rows.some(function (x) { return x.it.hi && x.ju.hi && x.sum.hi && Math.round(x.it.hi / 1000) + Math.round(x.ju.hi / 1000) !== Math.round(x.sum.hi / 1000); });
    return zure ? ['awanai'].concat(r.under) : r.under;
  }
  // 額が出せない時の1文は、ほかのどの一言よりも先に出す
  function gaku(r) { return r.notes.indexOf('gaku') < 0 ? '' : '<p class="assume">' + TEXT.notes.gaku + '</p>'; }
  function hoka(r) { return r.notes.filter(function (k) { return k !== 'gaku'; }); }
  function cards(r, tag) {
    if (!r.cards.length) return '';
    return '<' + tag + ' class="zk-cards-h">' + TEXT.cardsHead + '</' + tag + '><ul class="kw-list zk-cards">' + r.cards.map(function (k) {
      var c = TEXT.cards[k];
      return '<li class="kw-row"><h4>' + c[0] + '</h4><dl><dt>' + TEXT.doko + '</dt><dd>' + c[1] + '</dd><dt>' + TEXT.shorui + '</dt><dd>' + c[2] + '</dd></dl>' + (c[3] ? '<p>' + c[3] + '</p>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  // 表の代わりに出す文と、源泉徴収票が無い人に出す早見表（hayami＝ページの早見表の HTML。写しを持たない）
  function alt(r, hayami) {
    if (!r.alt) return '';
    return '<p class="assume">' + TEXT.alt[r.alt] + '</p>' + (r.hayami ? '<p class="zk-kochira">' + TEXT.hayami + '</p>' + (hayami || '') : '');
  }
  // 答えの段の中身。r＝ZeikinCalc.answer の返り（null＝まだ答えが無い）。ng＝読めない欄の名前の並び（あれば、答えを出さずに直す欄を言う）
  function render(r, hayami, ng) {
    if (!r) return '<p class="wait">' + TEXT.wait + '</p>';
    if (ng && ng.length && !r.zero) return Y.stop(ng.map(function (n) { return n ? '「' + n + '」' : n; }));   // 「病院代・薬代」のように、名前の中に「・」がある
    if (r.zero) {
      return '<div class="res-main zk-zero"><p class="headline"><strong>' + TEXT.zero[0] + '</strong></p><p>' + TEXT.zero[1] + '</p><p>' + TEXT.zero[2] + '</p><ul class="qlist">' +
        TEXT.zeroLinks.map(function (l) { return '<li><a href="' + l[1] + '"><span>' + l[0] + '</span><span class="arr" aria-hidden="true">›</span></a></li>'; }).join('') + '</ul></div>';
    }
    var h = [];
    if (r.rows.some(function (x) { return x.key !== 'none'; })) h.push('<p>' + TEXT.mae.join('<br>') + '</p>');
    if (r.rows.length) h.push(table(r));
    h.push(gaku(r));
    h.push(list('zk-notes', under(r), TEXT.under));
    h.push(alt(r, hayami));
    h.push(list('zk-notes', hoka(r), TEXT.notes));
    if (r.nothing) h.push('<p class="assume">' + TEXT.nothing + '</p>');
    h.push(cards(r, 'h3'));
    if (r.rows.length || r.cards.length) h.push('<div class="actions zk-print"><button type="button" class="ghost" data-zk-print>' + TEXT.print + '</button></div>');
    return h.join('');
  }
  // 印刷の紙：答えの表・表の下の一言・札・行く順番の1〜3（steps＝ページの段から取った文。1つ＝見出し, 文, 文… の並び）
  function sheet(r, day, steps, hayami, ng) {
    if (!r || r.zero || (ng && ng.length) || !(r.rows.length || r.cards.length)) return '';
    return '<h1>' + TEXT.sheet[0] + '</h1><p class="meta">' + day + TEXT.sheet[1] + '</p>' + (r.rows.length ? table(r) : '') + gaku(r) + list('note-list', under(r), TEXT.under) + (r.hayami ? alt(r, hayami) : '') + list('zk-notes', hoka(r), TEXT.notes) + cards(r, 'h2') +
      '<h2>' + TEXT.sheet[2] + '</h2><ol class="zk-iku">' + steps.map(function (s) { return '<li><strong>' + esc(s[0]) + '</strong>' + s.slice(1).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</li>'; }).join('') + '</ol><p class="scope">' + TEXT.sheet[3] + '</p>';
  }
  // 円の欄の読み方（全ページ同じ＝src/calc/yomu.js）。空＝0・読めない物＝NaN
  function num(s) { var r = Y.read(s, 'yen'); return r.ok ? r.value || 0 : NaN; }

  // 「5年さかのぼれる」の表：その年の分は、次の年の1月から5年間。今日の日付から列を決める（年が明けると進み、期限が過ぎた年は消える・2026-12-25）
  function nen(today) {
    var y = today.getFullYear(), a = [];
    for (var n = y - 5; n <= Math.max(2026, y - 1); n++) a.push([n + '年分', (n + 5) + '年末まで']);
    return a;
  }
  function nenHtml(today) {
    return '<thead><tr>' + nen(today).map(function (x) { return '<th scope="col">' + x[0] + '</th>'; }).join('') + '</tr></thead><tbody><tr>' + nen(today).map(function (x) { return '<td>' + x[1] + '</td>'; }).join('') + '</tr></tbody>';
  }
  function nenpyou(doc, today) {
    var t = doc.querySelector('.zk-nen'); if (!t) return;
    var cap = t.querySelector('caption');
    var h = nenHtml(today); if (t.getAttribute('data-nen') === h) return;
    t.setAttribute('data-nen', h); t.innerHTML = h; if (cap) t.insertBefore(cap, t.firstChild);
  }

  function start(doc, win) {
    var box = doc.getElementById('zk-form'), out = doc.getElementById('zk-result'), paper = doc.getElementById('print-sheet');
    if (!Z || !box || !out) return;
    var MONEY = ['a', 'e', 'c', 'd'];
    var pressed = false, last = null;                      // pressed＝「計算する」を押した後（答えを変えると、その場で出し直す）
    function $(id) { return doc.getElementById(id); }
    function val(name) { var c = box.querySelector('input[name="' + name + '"]:checked'); return c ? c.value : ''; }
    function clear(names) { names.forEach(function (n) { Array.prototype.forEach.call(box.querySelectorAll('input[name="' + n + '"]'), function (r) { r.checked = false; }); }); }
    function read() {
      var q = { who: val('zk-who'), jumin: val('zk-jumin'), where: val('zk-where'), shogai: val('zk-shogai'), toku: $('zk-toku').checked };
      q.band = q.who === 'work' ? val('zk-band-work') : val('zk-band-nenkin');
      q.fuyou = q.who === 'spouse' ? val('zk-n172') : val('zk-fuyou');   // 夫か妻は、扶養でなく年金の額で聞く（はい＝入っている と同じ計算）
      q.ng = [];                                             // 読めない欄の名前
      MONEY.forEach(function (k) { var n = num($('zk-' + k).value), l = $('zk-' + k).labels; if (isNaN(n)) q.ng.push(l && l[0] ? l[0].textContent.replace(/（[^）]*）/g, '') : ''); q[k] = n || 0; });
      return q;
    }
    function show(id, on) { var e = $(id); if (e.hidden === on) e.hidden = !on; }
    // 質問を1問ずつ開く・「分からない」などの一言を出す
    function sync(q) {
      var v = Z.steps(q);
      function has(k) { return v.indexOf(k) >= 0; }
      show('zk-q-band-work', has('band') && q.who === 'work');
      show('zk-q-band-nenkin', has('band') && q.who !== 'work');
      show('zk-q-fuyou', has('fuyou') && q.who !== 'spouse');
      show('zk-q-n172', has('fuyou') && q.who === 'spouse');
      ['jumin', 'where', 'shogai', 'cost'].forEach(function (k) { show('zk-q-' + k, has(k)); });
      show('zk-go', has('cost'));
      show('zk-h-who', q.who === 'unknown');
    }
    // 入力の誤り（何を直すかを、欄のすぐ下に出す）。誤りのある欄を返す
    function check() {
      var bad = null;
      MONEY.forEach(function (k) { var e = $('zk-' + k); if (Y.field(e, 'yen').bad) bad = bad || e; });
      return bad;
    }
    function draw(q) {
      var ok = Z.isZero(q) || pressed;
      last = ok ? Z.answer(q) : null;
      if (!last && Z.steps(q).indexOf('cost') < 0) pressed = false;   // 質問に戻ったら、もう一度「計算する」から
      var h = render(last, hayami, q.ng);
      if (out.dataset.now !== h) { out.dataset.now = h; out.innerHTML = h; }
      if (paper) {
        paper.innerHTML = sheet(last, today(), route(), hayami, q.ng);
        doc.body.classList.toggle('kami', !!paper.innerHTML);   // 答えが出る前の「印刷」は、画面の中身がそのまま出る（style.css の @media print）
      }
    }
    function today() { var d = new Date(); return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日'; }
    var hyou = doc.getElementById('hayami'), hayami = hyou ? hyou.outerHTML.replace(' id="hayami"', '') : '';   // 折り方の部品が印を入れる前に取っておく
    function route() {                                     // 行く順番の1〜3は、ページの段の文をそのまま紙へ（写しを持たない。日付で替わる文があるので、その都度取る）
      return Array.prototype.map.call(doc.querySelectorAll('#zk-iku > li'), function (li) { return Array.prototype.reduce.call(li.querySelectorAll(':scope > h3, :scope > p, :scope > ul > li'), function (o, e) {
        var t = e.textContent.trim(); if (!t) return o;
        if (e.tagName === 'LI') o[o.length - 1] += '　・' + t; else o.push(t);     // 箇条書きは前の文に続ける＝紙を1枚に収める
        return o;
      }, []); });
    }
    function goTo(e) {
      var calm = win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches;
      e.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
    }

    box.addEventListener('change', function (ev) {
      var n = ev.target.name;
      // 上の答えを変えたら、その下の続きの答えは消して選び直してもらう
      if (n === 'zk-who') clear(['zk-band-work', 'zk-band-nenkin', 'zk-jumin', 'zk-fuyou', 'zk-n172', 'zk-where']);
      if (n === 'zk-band-work' || n === 'zk-band-nenkin') clear(['zk-jumin']);
      if (n === 'zk-fuyou' || n === 'zk-n172') clear(['zk-where']);
      var q = read();
      nenpyou(doc, new Date());                           // 開いたまま年をまたいだ時も、今日の表に
      sync(q);
      check();
      draw(q);
    });
    box.addEventListener('input', function (ev) {
      if (ev.target.type !== 'text') return;
      var q = read();
      if (ev.target.getAttribute('aria-invalid') || pressed) check();
      nenpyou(doc, new Date());
      if (pressed) draw(q);
    });
    function go() {
      var q = read(), bad = check();
      pressed = true;
      draw(q);
      if (bad) bad.focus(); else goTo($('h-result'));
    }
    $('zk-go').querySelector('button').addEventListener('click', go);
    box.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.type === 'text') { ev.preventDefault(); go(); } });
    out.addEventListener('click', function (ev) { if (ev.target.closest('[data-zk-print]')) win.print(); });
    nenpyou(doc, new Date());
    Y.hiGaKawattara(function () { nenpyou(doc, new Date()); draw(read()); });
    var q0 = read();                                       // 戻るボタンで帰って来た時、選んだ印が残っている事がある
    sync(q0);
    draw(q0);
  }
  return { nen: nen, nenHtml: nenHtml, TEXT: TEXT, render: render, sheet: sheet, num: num, start: start };
});
