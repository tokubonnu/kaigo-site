// 市区町村から介護事業所を探す（sagasu.html・2026-12-21）。
// 選んだ市区町村のファイルだけを、このサイトの src/sagasu/ から読む（作る所＝data/build_sagasu.py）。選んだ内容の保存・ほかの会社への送信はしない。
// 選んだ物は URL の # の後ろに残す（例 sagasu.html#city=141313&kind=toku）＝ほかのページから種類を選んだ形で開ける・家族に送れる
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var prefSel = $('sg-pref'), citySel = $('sg-city'), kindSel = $('sg-kind'), out = $('sg-out'), next = $('sg-next');
  if (!prefSel || !citySel || !kindSel || !out || !window.fetch) return;

  var DIR = 'src/sagasu/';
  var PAGE = 30;            // はじめに出す数。続きは「もっと見る」
  var FILTER_FROM = 10;     // これより多い時だけ、町名で絞る欄を出す
  var SHORT = { toku: '特養', roken: '老健', iryoin: '介護医療院', gh: 'グループホーム', yuryo: '介護付き有料老人ホームなど', shoki: '小規模多機能', day: 'デイサービス', dayca: 'デイケア', short: 'ショートステイ', houmon: '訪問介護', cm: 'ケアマネジャーの事業所' };
  var CAP = { shoki: '登録の定員', day: '定員', dayca: '定員' };
  var index = null, cache = {}, turn = 0;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // 絞る時の比べ方：全角の英数字を半角に・大文字小文字と空白を無視
  function flat(s) { return String(s).replace(/[！-～]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/\s+/g, '').toLowerCase(); }
  function get(file) {
    if (!cache[file]) {
      cache[file] = fetch(DIR + file).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
      cache[file].catch(function () { delete cache[file]; });
    }
    return cache[file];
  }

  /* ---------- 選ぶ所 ---------- */
  function prefOf(code) {
    for (var i = 0; i < index.prefs.length; i++) for (var j = 0; j < index.prefs[i][1].length; j++) if (index.prefs[i][1][j][0] === code) return i;
    return -1;
  }
  // 「川崎市（全部の区）」＝区に分かれた市。値は最初の区のコードに + を付けた形
  function cityGroups(list) {
    var by = {}, order = [];
    list.forEach(function (c) {
      var m = c[1].match(/^(.+?市)(.+区)$/);
      if (!m) return;
      if (!by[m[1]]) { by[m[1]] = []; order.push(m[1]); }
      by[m[1]].push(c);
    });
    return { by: by, order: order.filter(function (k) { return by[k].length > 1; }) };
  }
  function fillCities(p, code) {
    if (p < 0) { citySel.innerHTML = '<option value="">都道府県を先に選ぶ</option>'; citySel.disabled = true; return; }
    var list = index.prefs[p][1], g = cityGroups(list), done = {}, h = ['<option value="">選ぶ</option>'];
    list.forEach(function (c) {
      var name = g.order.filter(function (k) { return c[1].indexOf(k) === 0 && g.by[k].indexOf(c) >= 0; })[0];
      if (name && !done[name]) { done[name] = 1; h.push('<option value="' + g.by[name][0][0] + '+">' + esc(name) + '（全部の区）</option>'); }
      h.push('<option value="' + c[0] + '">' + esc(c[1]) + '</option>');
    });
    citySel.innerHTML = h.join('');
    citySel.disabled = false;
    citySel.value = code || '';
    if (citySel.selectedIndex < 0) citySel.value = '';
  }
  // 選んだ市区町村の一覧（全部の区なら、その市の区ぜんぶ）
  function pickedCities() {
    var p = Number(prefSel.value), v = citySel.value;
    if (prefSel.value === '' || !v) return null;
    var list = index.prefs[p][1];
    if (v.slice(-1) !== '+') return { name: citySel.options[citySel.selectedIndex].text, cities: list.filter(function (c) { return c[0] === v; }) };
    var g = cityGroups(list), name = g.order.filter(function (k) { return g.by[k][0][0] + '+' === v; })[0];
    return { name: name, cities: g.by[name] };
  }

  /* ---------- URL の # ---------- */
  function readHash() {
    var q = {};
    location.hash.replace(/^#/, '').split('&').forEach(function (x) { var i = x.indexOf('='); if (i > 0) try { q[x.slice(0, i)] = decodeURIComponent(x.slice(i + 1)); } catch (e) { /* 途中で切れたアドレス（%…）＝無かった事にして、初めの画面で開く */ } });
    return q;
  }
  function writeHash() {
    var a = [];
    if (citySel.value) a.push('city=' + citySel.value);
    else if (prefSel.value !== '') a.push('pref=' + index.prefs[Number(prefSel.value)][1][0][0].slice(0, 2));
    if (kindSel.value) a.push('kind=' + kindSel.value);
    if (window.history && history.replaceState) history.replaceState(history.state, '', a.length ? '#' + a.join('&') : location.pathname);
  }
  function applyHash() {
    var q = readHash();
    if (q.kind && SHORT[q.kind]) kindSel.value = q.kind;
    var code = String(q.city || ''), p = -1;
    if (/^\d{6}\+?$/.test(code)) p = prefOf(code.slice(0, 6));
    else if (/^\d{2}$/.test(q.pref || '')) index.prefs.forEach(function (x, i) { if (x[1][0][0].slice(0, 2) === q.pref) p = i; });
    if (p >= 0) prefSel.value = String(p);
    fillCities(p, p >= 0 ? code : '');
  }

  /* ---------- 着く場所（2026-12-25） ---------- */
  // ほかのページから市区町村を選んだ形で来た人は、件数の見出しに着く（頭の「国の事業所検索は利用できません」で画面が埋まり、壊れて見えた）。種類だけなら、選ぶ所に着く。
  //  ・自分で選んだ時は動かさない　・読む人が先に触ったら、もう動かさない
  //  ・再読み込みと「戻る」は、前に見ていた所に戻す（一覧は後から出るので、ブラウザ任せだと途中で止まる）。場所は、このページの履歴の中（history.state）にだけ置く
  var LAND = 16;            // 見出しの上に残す空き
  var tsuku = '', fureta = false, modoru = null, modoruN = 0, deteru = 0;   // modoruN＝前に「もっと見る」で開いていた数・deteru＝今出している数
  function eki(q) { return /^\d{6}\+?$/.test(q.city || '') && SHORT[q.kind] ? 'city' : q.city || q.pref || SHORT[q.kind] ? 'erabu' : ''; }
  function chaku() {
    if (!tsuku || fureta) return;
    var y;
    if (modoru !== null) y = modoru;
    else {
      var e = tsuku === 'city' ? $('sg-head') || out : $('h-find') || out;
      y = e.getBoundingClientRect().top + window.pageYOffset - LAND;
    }
    window.scrollTo(0, Math.max(0, y));
  }
  // 一覧が出た後も、絵や字の組み直しで上の高さが変わる＝少しの間だけ合わせ直す
  function tsuita() {
    chaku();
    [60, 200, 500, 1000].forEach(function (ms) { setTimeout(chaku, ms); });
    setTimeout(function () { tsuku = ''; }, 1100);
  }
  function tsukuJunbi() {
    var nav = window.performance && performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    var back = nav && /^(reload|back_forward)$/.test(nav.type), st = window.history && history.state;
    tsuku = eki(readHash());
    if (back) { modoru = st && typeof st.sgY === 'number' ? st.sgY : null; if (modoru === null) tsuku = ''; else { tsuku = tsuku || 'erabu'; modoruN = Number(st.sgN) || 0; } }
    if (tsuku === 'city') out.innerHTML = '<p class="sg-wait" aria-live="polite">読み込んでいます…</p>';
    ['wheel', 'touchstart', 'mousedown', 'keydown'].forEach(function (t) { window.addEventListener(t, function () { fureta = true; }, { passive: true, once: true }); });
    chaku();
    var ato = 0;
    window.addEventListener('scroll', function () {
      if (ato) clearTimeout(ato);
      ato = setTimeout(function () { if (window.history && history.replaceState) history.replaceState({ sgY: Math.round(window.pageYOffset), sgN: deteru }, '', location.href); }, 400);
    }, { passive: true });
  }

  /* ---------- 一覧 ---------- */
  function rowHtml(x, cityName) {
    var r = x.r, addr = r[3] || '';
    if (addr.charAt(0) === '!') {
      addr = addr.slice(1);
      var pref = index.prefs[Number(prefSel.value)][0];
      if (addr.indexOf(pref) !== 0 && addr.indexOf(cityName.slice(0, 2)) !== 0) addr = cityName + addr;
    } else addr = cityName + addr;
    var tag = index.subs[r[1]], tel = r[4] || '', cap = r[5] || 0, url = r[6] || '', kind = index.kinds[r[0]];
    var href = url ? (url.charAt(0) === '!' ? 'http://' + url.slice(1) : 'https://' + url) : '';
    return '<li class="sg-item">' +
      '<p class="sg-name">' + esc(r[2]) + (tag ? ' <span class="sg-tag">' + esc(tag) + '</span>' : '') + '</p>' +
      '<p class="sg-addr"><span>' + esc(addr) + '</span>' + (cap ? '<span class="sg-cap">' + (CAP[kind] || '定員') + ' ' + cap + '人</span>' : '') + '</p>' +
      '<p class="sg-links-row">' +
      (tel === '?' ? '<span class="sg-none">' + (href ? '電話番号は公式サイトで確認してください' : '電話番号は、市区町村の介護保険の窓口で確認してください。') + '</span>' :   // 国のデータの番号が打ち間違いで、かからない（data/build_sagasu.py の kakaru）
        tel ? '<span class="sg-telbox"><span class="sg-k">電話</span><a class="sg-tel" href="tel:' + esc(tel.replace(/-/g, '')) + '">' + esc(tel) + '</a></span>' : '<span class="sg-none">電話番号の登録なし</span>') +
      (href ? '<a class="sg-site" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">公式サイト</a>' : '<span class="sg-site sg-nashi" aria-hidden="true"></span>') +
      '</p></li>';
  }

  function show(list, name, kind) {
    var shown = Math.max(PAGE, modoruN), word = '';
    modoruN = 0;
    out.innerHTML =
      '<h3 id="sg-head" class="sg-head">' + esc(name) + 'の' + SHORT[kind] + ' <span class="nw">' + list.length.toLocaleString() + '件</span></h3>' +
      '<p class="note sg-kazoe">同じ建物でも、国の番号が別なら2件に数えます。</p>' +
      '<p class="sg-caution">この一覧では、空き状況や料金、現在も営業しているかどうかは分かりません。事業所へ電話して確かめてください。</p>' +
      (list.length > FILTER_FROM ? '<div class="sg-filter"><label for="sg-word">町名や事業所名で絞り込む</label><input id="sg-word" type="text" autocomplete="off" placeholder="例：本町"></div>' : '') +
      '<p id="sg-count" class="sg-count" aria-live="polite"></p>' +
      '<ul class="sg-list" id="sg-list"></ul>' +
      '<p class="sg-more"><button type="button" class="ghost" id="sg-more">もっと見る</button></p>';
    var ul = $('sg-list'), more = $('sg-more'), count = $('sg-count'), input = $('sg-word');
    function hits() { return word ? list.filter(function (x) { return x.key.indexOf(word) >= 0; }) : list; }
    function draw(from) {
      var h = hits();
      if (!from) ul.innerHTML = '';
      ul.insertAdjacentHTML('beforeend', h.slice(from, shown).map(function (x) { return rowHtml(x, x.city); }).join(''));
      deteru = shown;
      more.parentNode.hidden = h.length <= shown;
      more.textContent = 'もっと見る（残り ' + (h.length - shown).toLocaleString() + '件）';
      count.textContent = word ? (h.length ? '「' + input.value.trim() + '」で ' + h.length.toLocaleString() + '件' : '「' + input.value.trim() + '」で事業所が見つかりませんでした。') : '';
      count.hidden = !word;
    }
    more.addEventListener('click', function () {
      var from = shown; shown += PAGE; draw(from);
      var li = ul.children[from], a = li && li.querySelector('a'); if (a) a.focus();
    });
    if (input) input.addEventListener('input', function () { word = flat(input.value); shown = PAGE; draw(0); });
    draw(0);
  }

  // 0件の時：その種類がある、近くの市区町村を6つまで（事業所の緯度・経度の真ん中どうしの近さ。県をまたぐ事もある）
  function showNone(picked, kind) {
    var k = index.kinds.indexOf(kind), here = picked.cities[0], me = Number(prefSel.value), near = [];
    if (here.length > 4) index.prefs.forEach(function (p, i) {
      p[1].forEach(function (c) {
        if (!c[2][k] || c.length < 5) return;
        var y = c[3] - here[3], x = (c[4] - here[4]) * Math.cos(here[3] * Math.PI / 180);
        near.push({ c: c, pref: i === me ? '' : p[0], d: x * x + y * y });
      });
    });
    near = near.sort(function (a, b) { return a.d - b.d; }).slice(0, 6);
    out.innerHTML = '<h3 id="sg-head" class="sg-head">' + esc(picked.name) + 'の' + SHORT[kind] + ' <span class="nw">0件</span></h3>' +
      '<p>この市区町村には、選んだ種類の事業所の登録がありません。</p>' +
      (near.length ? '<p class="sg-near-h">' + SHORT[kind] + 'がある近くの市区町村</p><ul class="sg-near">' + near.map(function (x) {
        return '<li><button type="button" class="ghost" data-code="' + x.c[0] + '">' + esc(x.pref + x.c[1]) + '（' + x.c[2][k] + '件）</button></li>';
      }).join('') + '</ul>' : '');
    Array.prototype.forEach.call(out.querySelectorAll('[data-code]'), function (b) {
      b.addEventListener('click', function () { var code = b.getAttribute('data-code'), p = prefOf(code); prefSel.value = String(p); fillCities(p, code); go(); citySel.focus(); });
    });
  }

  /* ---------- 次のページへの道・広告（選んだ種類に合わせる） ---------- */
  function sync(picked, kind) {
    if (next) Array.prototype.forEach.call(next.children, function (li) {
      var kinds = (li.getAttribute('data-kinds') || '').split(' '), at = li.getAttribute('data-city');
      var ok = kinds.indexOf(kind || '-') >= 0;
      if (ok && at) ok = !!picked && at.split(' ').some(function (h) { return picked.cities.some(function (c) { return c[0].indexOf(h) === 0; }); });
      li.hidden = !ok;
    });
    var ad = $('sg-ad');
    if (!ad) return;                                      // 広告の中身が空の間は、枠そのものが無い
    var on = !!picked && (ad.getAttribute('data-kinds') || '').split(' ').indexOf(kind) >= 0;
    if (on && !ad.querySelector('.ad-slot')) { var t = $('sg-ad-body'); t.parentNode.insertBefore(t.content.cloneNode(true), t); }
    ad.hidden = !on;
  }

  function go() {
    var picked = pickedCities(), kind = kindSel.value, me = ++turn;
    writeHash();
    sync(picked && kind ? picked : null, kind);
    if (!picked || !kind) { out.innerHTML = '<p class="sg-wait">' + (prefSel.value === '' ? '都道府県・市区町村・種類を選ぶと、ここに事業所の一覧が出ます。' : !picked ? '市区町村を選んでください。' : '種類を選んでください。') + '</p>'; return; }
    var k = index.kinds.indexOf(kind);
    var n = picked.cities.reduce(function (s, c) { return s + c[2][k]; }, 0);
    if (!n) { showNone(picked, kind); if (tsuku) tsuita(); return; }
    out.innerHTML = '<p class="sg-wait" aria-live="polite">読み込んでいます…</p>';
    Promise.all(picked.cities.map(function (c) { return get('c/' + c[0] + '.json').then(function (rs) { return { c: c, rs: rs }; }); })).then(function (all) {
      if (me !== turn) return;                            // 読んでいる間に選び直した
      var list = [];
      all.forEach(function (a) { a.rs.forEach(function (r) { if (r[0] === k) list.push({ r: r, city: a.c[1], key: flat(a.c[1] + (r[3] || '') + r[2]) }); }); });
      show(list, picked.name, kind);
      if (tsuku) tsuita();
    }).catch(function () {
      if (me !== turn) return;
      out.innerHTML = '<p class="sg-wait">一覧を読み込めませんでした。</p><p><button type="button" class="ghost" id="sg-retry">もう一度読み込む</button></p>';
      $('sg-retry').addEventListener('click', go);
    });
  }

  tsukuJunbi();
  get('index.json').then(function (x) {
    index = x;
    prefSel.insertAdjacentHTML('beforeend', index.prefs.map(function (p, i) { return '<option value="' + i + '">' + esc(p[0]) + '</option>'; }).join(''));
    applyHash();
    go();
    if (tsuku === 'erabu') tsuita();
    prefSel.addEventListener('change', function () { fillCities(prefSel.value === '' ? -1 : Number(prefSel.value), ''); go(); });
    citySel.addEventListener('change', go);
    kindSel.addEventListener('change', go);
    // ページの中のリンク（#h-find など）から「戻る」時は、選んだ物が同じ＝一覧を作り直さない（見ていた所が動いてしまう）
    window.addEventListener('hashchange', function () {
      if (!/[=]/.test(location.hash)) return;
      var q = readHash();
      if ((q.city || '') === citySel.value && (q.kind || '') === kindSel.value && citySel.value) return;
      applyHash(); fureta = false; modoru = null; tsuku = eki(q); go();
    });
  }).catch(function () {
    out.innerHTML = '<p class="sg-wait">一覧を読み込めませんでした。ページを開き直してください。</p>';
  });
})();
