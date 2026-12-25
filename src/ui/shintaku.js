// 家族信託の費用（kazoku-shintaku-hiyou.html）：信託する財産の金額と公正証書にするかから、3つの道（全部自分で／登記だけ頼む／全部頼む）の額と内訳を出す。
// 計算は src/calc/shintaku.js（ShintakuCalc）。外へは何も送らない・保存もしない。
// 期限（土地の登記の税 0.3% は 2029-03-31 まで）を過ぎたら、計算と data-until の所を隠し、data-stopped の所に文（STOPPED）を入れて出す。
(function () {
  'use strict';
  var S = window.ShintakuCalc, Y = window.KaigoYomu;
  var box = document.getElementById('st-form');
  var out = document.getElementById('st-result');
  if (!S || !Y || !box || !out) return;

  // 止まった日から出す文。その日が来るまで HTML に文を書かない（2026-12-24：隠しておいても、文字だけ読む検索や AI は今の話として拾う）
  var STOPPED = '土地の登記の税の軽減（2029年3月31日まで）が終わったため、このページの額は確かめ直しています。';
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  // 期限を過ぎたら止める。開いたまま日をまたいだ時も、次に入力した時に同じ形で止まる（2026-12-25）
  function kigen() {
    if (!S.expired(new Date())) return false;
    // h2 と計算の段は CSS で display を決めている＝hidden だけでは消えない。style でも消す
    $$('[data-until]').forEach(function (e) { e.hidden = true; e.style.display = 'none'; });
    $$('[data-stopped]').forEach(function (e) { e.textContent = STOPPED; e.hidden = false; });
    out.innerHTML = '';
    return true;
  }
  if (kigen()) return;

  // 万円の欄を円の数にする（空は0。読めない欄は、すぐ下に何を直すかを出し、答えは出さない）
  var bad = [];
  function man(id) {
    var r = Y.field(document.getElementById(id), 'man');
    if (r.bad) bad.push(r.name);
    return r.value || 0;
  }
  function y(n) { return S.yen(n) + '円'; }
  function range(r) { return r.low === r.high ? y(r.low) : S.yen(r.low) + '〜' + y(r.high); }
  // 大きい数字：最後の数字と「円」は折り返さない（PC で「円」だけ落ちないように）。
  // 100万円を超える額は PC の札（3列）に34px で入らない＝今ある小さめの型（.cap-v）で出す
  function big(r) {
    var w = r.high >= 1000000 ? function (n) { return '<span class="cap-v">' + S.yen(n) + '</span>'; } : function (n) { return '<strong>' + S.yen(n) + '</strong>'; };
    return r.low === r.high
      ? '<span class="nw">' + w(r.low) + '円</span>'
      : '<span class="nw">' + w(r.low) + '〜</span><br><span class="nw">' + w(r.high) + '円</span>';
  }
  function row(k, v) { return '<li><span>' + k + '</span><span>' + v + '</span></li>'; }

  function calc() {
    var kosei = (box.querySelector('input[name="st-kosei"]:checked') || {}).value !== 'no';
    if (kigen()) return;
    bad = [];
    var r = S.roads({ land: man('st-land'), bldg: man('st-bldg'), cash: man('st-cash'), kosei: kosei });
    if (bad.length) { out.innerHTML = Y.stop(bad); return; }
    if (!r) { out.innerHTML = '<p class="wait">金額を1つ以上入力すると、3つの方法の費用が出ます。</p>'; return; }
    var taxRow = r.hasRe ? y(r.tax) : '0円（不動産なし）';
    var kasanRow = !r.kosei ? '0円（公正証書にしない）' : r.kasan ? y(r.kasan) : '0円';
    var toukiRow = r.touki ? range(r.touki) : '0円（不動産なし）';
    // 公証人の手数料表の額（目安）：合計に入れる（MEYASU_IN_TOTAL・2026-12-11 深夜 1号の決め）＝A の内訳の行に出す。
    // 入れない設定に戻した時だけ、合計のすぐ下に茶色の行で別に出す（内訳の足し算が合計と合うように）
    var tableOut = r.kosei && !r.meyasu ? '<span class="sum-sub road-meyasu">＋公証人の手数料表の額<span class="nw">（目安 ' + y(r.table) + '）</span></span>' : '';
    // 全部自分で（A）の札の合計のすぐ下に、銀行の壁を1行（自分でやるつもりで読み進めた人が、下の銀行の項目で初めて知らないように・growth-director 12/11 ★2）
    // 札は PC で3列＝狭い。折り返さない印（nw）を付けると札からはみ出して切れる（12/11 撮って確かめた）＝付けない
    var bankWall = '<span class="sum-sub road-meyasu">ただ、信託用の口座は、多くの銀行で専門家が作った契約書が要ります</span>';
    var buildLabel = r.build ? (r.build.count === 2 ? '信託契約の作成を頼む場合の報酬（見た2件では）' : '信託契約の作成を頼む場合の報酬（公開料金表' + r.build.count + '件）') : '';
    var aRows = row('登記の税金（土地0.3%・建物0.4%）', taxRow) + row('名義を移す登記の税金・不動産取得税', '0円') + row('公正証書の信託加算', kasanRow);
    if (r.kosei && r.meyasu) aRows += row('公証人の手数料表の額（目安）', y(r.table));
    // 札の頭＝色の帯（A 薄い藍・B 中の藍・C 濃い藍＝人に頼む所が多いほど濃い）。合計は大きく、内訳は「内訳」の札の下に小さく
    function card(cls, tag, name, who, body) {
      return '<li class="sum-card road-card ' + cls + '"><div class="road-head"><span class="road-tag">' + tag + '</span><span class="sum-name">' + name + '</span><span class="road-who">' + who + '</span></div><div class="road-body">' + body + '</div></li>';
    }
    function breakdown(rows) { return '<div class="sum-desc"><p class="road-bk">内訳</p><ul class="pf-calc">' + rows + '</ul></div>'; }
    var h = ['<ul class="sum-grid road-grid">'];
    h.push(card('road-a', 'A', '全部自分で', '<span class="nw">契約書の作成も</span><span class="nw">登記も自分で</span>', '<span class="sum-n">' + big(r.A) + '</span>' + tableOut + bankWall + breakdown(aRows)));
    h.push(card('road-b', 'B', '登記だけ頼む', '<span class="nw">契約書は自分で・</span><span class="nw">登記は司法書士に</span>', '<span class="sum-n">' + big(r.B) + '</span>' + tableOut +
      breakdown(row('Aの費用', y(r.A.low)) + (r.touki ? row('登記を頼む場合の報酬（公開料金表' + r.toukiCount + '件）', toukiRow) : row('登記がないので、Aの費用と同じ', '')))));
    h.push(card('road-c', 'C', '全部頼む', '<span class="nw">契約書の作成も</span><span class="nw">登記も専門家に</span>', r.C
      ? '<span class="sum-n">' + big(r.C) + '</span>' + tableOut + breakdown(row('Aの費用', y(r.A.low)) + row(buildLabel, range(r.build)) + row('登記を頼む場合の報酬', toukiRow))
      : '<span class="sum-desc">信託財産が1億円を超えると、確認した料金表の範囲外なので、計算していません。</span>'));
    h.push('</ul>');
    // 注は1つの箇条書きにまとめる（段落を7つ並べない）。銀行の条件は A の札の中に出した（注にくり返さない）。調べた銀行の数え方は出典の段だけ
    var notes = [];
    if (!r.kosei) notes.push('公正証書にしない場合、公正証書の手数料はかかりません。契約書について公証人の認証（宣誓認証）を受ける場合は、11,000円かかります。ただ、信託用の口座は、多くの銀行で公正証書にした信託契約書が要ります（下の銀行の項目）。');
    if (r.kosei) notes.push(r.meyasu
      ? '公証人の手数料表の額は、信託する財産の金額をそのまま当てはめた目安です。手数料表のどの区分に当てはまるかは、公証役場で決まります。'
      : '公証人の手数料表の額は合計に入っていません' + (r.kasan ? '（信託加算13,000円は入っています）' : '') + '。目安は、信託する財産の合計を手数料表に当てはめた額です。どの区分に当てはまるかは、公証役場で決まります（手数料表は下の公証役場の項目にあります）。');
    if (r.touki || (r.C && r.build)) notes.push('報酬は、各事務所が公開している料金表の額です（税込・事務所名は出典を参照）。登記の料金表4件のうち3件は、最低料金が記載されています。');
    if (r.touki) notes.push('登記を頼む場合の報酬の上限の165,000円は、不動産が1つの地域にある場合の額です（ほかの市の分は、別にかかります）。');
    if (r.kosei && !r.kasan) notes.push('信託財産が1億円を超えると、信託加算はつきません。');
    if (r.hasRe) notes.push('登記の税金は概算です。100円未満の端数は切り捨て、1,000円に満たない時は1,000円で計算しています。');
    if (r.land) notes.push('土地の税率0.3%は、2029年3月31日までの登記に適用されます。');
    h.push('<ul class="note-list">' + notes.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>');
    out.innerHTML = h.join('');
  }

  // 「例の数字が入っています」は、例のままの間だけ（変えた後・全部空にした後は出さない）
  var rei = document.getElementById('st-rei'), ran = $$('#st-form input[type="text"]');
  function reiMiru() { if (rei) rei.hidden = ran.some(function (i) { return i.value !== i.defaultValue; }); }
  box.addEventListener('input', reiMiru);
  reiMiru();
  box.addEventListener('input', calc);
  box.addEventListener('change', calc);
  Y.hiGaKawattara(calc);
  calc();
})();
