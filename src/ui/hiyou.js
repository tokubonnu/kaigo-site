// 特養の月の費用（tokuyo-hiyou.html）：選んだ部屋の型・要介護度・負担の割合・段階から、月の額と内訳を出す。
// 計算は src/calc/hiyou.js（HiyouCalc）。外へは何も送らない・保存もしない。
// 期限（2027年4月の介護報酬の見直し）を過ぎたら、計算と data-until の所（頭の答え・早見表）を隠し、data-stopped の所に文（STOPPED）を入れて出す。
(function () {
  'use strict';
  var H = window.HiyouCalc, Y = window.KaigoYomu;
  var box = document.getElementById('hy-form');
  var out = document.getElementById('hy-result');
  if (!H || !Y || !box || !out) return;

  // 止まった日から出す文。その日が来るまで HTML に文を書かない（2026-12-24：隠しておいても、文字だけ読む検索や AI は今の話として拾う）
  var STOPPED = '2027年度の介護料金の見直しに合わせて、新しい金額を確認しています。';
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  // 期限を過ぎたら止める。開いたまま日をまたいだ時も、次に入力した時に同じ形で止まる（2026-12-25）
  function kigen() {
    if (!H.expired(new Date())) return false;
    // h2 と PC の計算の段は CSS で display を決めている＝hidden だけでは消えない。style でも消す
    $$('[data-until]').forEach(function (e) { e.hidden = true; e.style.display = 'none'; });
    $$('[data-stopped]').forEach(function (e) { e.textContent = STOPPED; e.hidden = false; });
    out.innerHTML = '';
    return true;
  }
  if (kigen()) return;

  var kazeiBox = document.getElementById('hy-kazei-box');
  var nenkinBox = document.getElementById('hy-nenkin-box');
  var stageNote = document.getElementById('hy-stage-note');
  function val(name) { var c = box.querySelector('input[name="' + name + '"]:checked'); return c ? c.value : ''; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function range(lo, hi, f) { return lo === hi ? f(lo) : f(lo) + '〜' + f(hi); }
  function yenRange(lo, hi) { return range(lo, hi, H.yen) + '円'; }
  function manRange(lo, hi) {
    var a = H.man(lo), b = H.man(hi);
    return a === b ? '<span class="nw">月 約' + a + '円</span>' : '<span class="nw">月 約' + a + '</span><span class="nw">〜' + b + '円</span>';
  }

  // 2割・3割の人は「認定なし（住民税がかかる世帯）」で計算する＝段階の選び肢を止めて、課税所得を聞く。
  // 1割で「認定なし（住民税がかからない世帯）」の人には、年金などの額を聞く（月の上限が 15,000円か 24,600円かで変わる）
  function needKazei() { var r = val('hy-rate'); return r === '2' || r === '3'; }
  function needNenkin() { return val('hy-rate') === '1' && val('hy-stage') === '4n'; }
  // 割合を1割に戻したら、前に選んだ段階も戻す（2026-12-25・前は「認定なし」に替わったままで、額が何も言わずに上がっていた）
  var wasLow = false, kept = '';
  function syncForm() {
    var low = needKazei();
    if (low && !wasLow) kept = val('hy-stage');
    $$('input[name="hy-stage"]').forEach(function (r) {
      r.disabled = low && r.value !== '4';
      if (low) r.checked = r.value === '4'; else if (wasLow) r.checked = r.value === kept;
    });
    wasLow = low;
    if (stageNote) stageNote.hidden = !low;
    if (kazeiBox) kazeiBox.hidden = !low;
    if (nenkinBox) nenkinBox.hidden = !needNenkin();
  }

  function calc() {
    if (kigen()) return;
    syncForm();
    var other = Y.field(document.getElementById('hy-other'), 'yen');
    if (other.bad) { out.innerHTML = Y.stop([other.name]); return; }
    var rate = val('hy-rate');
    var need = ['hy-room', 'hy-level', 'hy-rate', 'hy-stage'].concat(needKazei() ? ['hy-kazei'] : []).concat(needNenkin() ? ['hy-nenkin'] : []);
    var left = need.filter(function (n) { return !val(n); }).length;
    if (left) {
      out.innerHTML = '<p class="wait"><span class="wait-in">' + need.length + 'つとも選ぶと額が出ます。あと' + left + 'つ。</span></p>';
      return;
    }
    var m = H.monthly({ room: val('hy-room'), level: val('hy-level'), rate: Number(rate), stage: val('hy-stage'), kazei: val('hy-kazei'), nenkin: val('hy-nenkin'), other: other.value || 0 });
    if (!m) { out.innerHTML = '<p class="wait">選び直してください。</p>'; return; }
    var who = m.room.name.replace(/^多床室$/, '相部屋（多床室）') + '・要介護' + m.level + '・' + m.rate + '割・' + m.stage.name;
    var h = [];
    h.push('<div class="res-main">');
    h.push('<p class="headline"><span class="hl-k">' + esc(who) + '</span><span class="cap-num">' + manRange(m.total.low, m.total.high) + '</span></p>');
    h.push('<ul class="pf-calc">');
    h.push('<li><span>介護の自己負担（' + m.rate + '割）</span><span>' + yenRange(m.care.low, m.care.high) + '</span></li>');
    h.push('<li><span>部屋代（1日' + H.yen(m.roomDay) + '円×30日）</span><span>' + H.yen(m.roomMonth) + '円</span></li>');
    h.push('<li><span>食費（1日' + H.yen(m.foodDay) + '円×30日）</span><span>' + H.yen(m.foodMonth) + '円</span></li>');
    if (m.other) h.push('<li><span>そのほか（入れた額）</span><span>' + H.yen(m.other) + '円</span></li>');
    h.push('<li class="pf-total"><span><strong>合計</strong></span><span>' + yenRange(m.total.low, m.total.high) + '</span></li>');
    h.push('</ul></div>');
    // 注は1つの箇条書きにまとめる（家族信託の費用のページと同じ形・2026-12-11）
    var notes = [];
    if (m.care.low !== m.care.high) notes.push('施設のある地域' + (m.care.capLow < m.care.cap ? 'や月の自己負担の上限' : '') + 'によって、介護の自己負担額が変わるため、金額に幅があります。');
    // 第3段階は、上限が15,000円の人と24,600円の人がいる＝1つの額で言い切らない（2026-12-25）
    var futatsu = m.care.capLow < m.care.cap;
    if (futatsu || m.care.capped) notes.push((futatsu ? '介護の自己負担の上限は、月' + H.yen(m.care.capLow) + '円か' + H.yen(m.care.cap) + '円です。' : '介護の自己負担は月' + H.yen(m.care.cap) + '円が上限です。') + '超えた分は、市区町村に一度申請すると後から戻ります（上の金額は払い戻しを受けた後の負担額です）。');
    // 遺族年金・障害年金は、食費と部屋代の段階には入り、月の上限には入らない（第3段階の人だけ、上限が下がりうる）
    if (futatsu) notes.push('遺族年金や障害年金がある人は、介護の自己負担の上限が月15,000円になる場合があります。');
    if (m.stage.key === '4' || m.stage.key === '4n') notes.push('軽減の認定を受けていない人の部屋代と食費は、施設との契約で決まります。上の金額は国が決めた目安で、これより高い施設が多くあります。');
    var kLo = Math.min(m.shogu.low, m.shogu.high), kHi = Math.max(m.shogu.low, m.shogu.high);
    notes.push(kHi > 0
      ? '施設ごとの加算は入っていません。たとえば介護職員等処遇改善加算がつくと、介護の自己負担は月に' + (kLo > 0 ? '約' + yenRange(kLo, kHi) + '増えます' : '最大約' + H.yen(kHi) + '円増える場合があります') + '（施設の区分と地域による）。ほかの加算が付くと、月の自己負担額は上限に達するまで増えます。'
      : '施設ごとの加算は入っていません。すでに介護の自己負担が月の上限額に達しているため、加算がついても負担額は増えません。');
    if (!m.other) notes.push('日用品・理美容などの費用は入っていません。施設に聞いた金額を「そのほかの費用」に入れると、合計に加わります。');
    h.push('<ul class="note-list">' + notes.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>');
    out.innerHTML = h.join('');
  }

  box.addEventListener('change', calc);
  box.addEventListener('input', calc);
  Y.hiGaKawattara(calc);
  calc();
})();
