/* 文の折れ方（2026-12-24 3周目に、組み方を2つに分けた）。
   1号の決め（BUBU「何で毎回毎回右側こうなるの？」）：
     長い文（その幅で3行以上）＝本や新聞と同じ普通の組み方。右の端まで字を詰めて両端をそろえる。言葉の途中で折れてよい。
       離さないのは、数と単位・日付・額・「CC BY 4.0」だけ（.su）。それも、守ると4字分より空く時は守らない（.wari）
     短い文（その幅で2行に入る続き。見出し・札・ボタン・リンク・短い説明・足元）＝必ず言葉のまとまりで折る（4周目・1号）。右は5字分まで空いてよい。
       1つの段の中に <br> で分かれた短い文と長い文が混ざる時も、続きごとに分けて折る
     最後の行を1〜4字にしない。字の間を ±4% の中で段ごとに変えて探す。そのために前の行に大きな穴を空けない
     字の間が目で見て開く行（9分より）は、その行だけ左にそろえる（<br class="hd">）
   短い文のやり方：「どこでも折れない」（CSS の word-break: keep-all）にして、折ってよい所だけに印（<wbr>）を入れる。
     k1＝「、。」や助詞の後など、自然な切れ目。いつも使う／k2＝言葉と言葉の境目。1番だけだと短くなりすぎる時／
     k3＝「公開｜情報」のような続いた漢字の間。4字分近く空く時だけ／k4＝短めのかっこの中・k5＝1字の言葉の前後。ほかに折る所が無い時
   文・数字は1字も変えない（印と包みを入れるだけ）。印刷の紙（.sheet）にも効く。広告のカードは触らない。
   この部品が動かない時は、ふつうの折り方になるだけ（CSS は .kire が付いた文にだけ効く）。
   点検＝tests/orikata.test.js（切る所）・tools/yohaku_rules.js の ⑪⑬⑮（画面） */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root.document) api.start(root);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------- 切る所を決める（字だけを見る） ---------- */
  var seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;
  var KANJI = /[一-龠々]/, HIRA = /[ぁ-ん]/, KATA = /[ァ-ヴー]/, NUM = /[0-9０-９]/, LATIN = /[A-Za-z0-9]/;
  // 行の頭に置かない字
  var NOHEAD = /[、。，．・：；！？）」』】〕ー〜～ぁぃぅぇぉっゃゅょァィゥェォッャュョ々／％%…‥,.:;!?)\]]/;
  // ひらがなで始まる言葉は、ここにある言葉の頭でだけ折ってよい（助詞・「ました」「ている」の頭では折らない）
  var HEAD = /^(いるのは|いくら|いつ|いない|いただ|おむつ|かかり|かかる|かから|かかっ|こづかい|ここ|これ|この|こちら|その|それ|さらに|しかし|すぐ|すべて|すでに|すすめ|そろえ|ただ(?!け)|おくと|たとえ|どう|どこ|どの|どれ|どち|どんな|なかには|なければ|なお|ほか|ほぼ|また|まだ|まず|まとめ|まかな|もう|もし(?![なまてく])|もら|もっと|やり|よく|ゆっくり|ふるまい|つける|つけて|つかめ|できれば|あわせ|ひと月|はじめ|くわしく|もともと|がん|けが|ご[一-龠]|お[一-龠])/;
  // 1字で前にくっつく漢字（「施設に入る／時」「負担／額」と割らない）
  var STICK = /^(時|事|所|物|者|人|方|分|額|中|後|前|際|上|下|内|外|間|点|側|年|月|日|円|市|区|町|村|都|県|費|代|料|的|性|用|等|法|書|証|型|割|件|回|名|歳|条|級|階|番|通|枚|社|会|化|感|度|率|表|版|例|頃|以上|以下|未満|以内|以外|以降|程度|場合|自身|同士|一覧)$/;
  // 途中で割らない言葉（区切りの道具が2つに分ける事がある物）
  var WHOLE = /(高額介護サービス費|おむつ使用証明書|親本人|千人当たり|源泉徴収税額|頻繁に|分かる|専門家|こちらの|認知症|看護師|生活状況等調書|提出し直|重要事項説明書|運転免許証|介護給付費分科会|完全予約制|登記事項証明書|不動産取得税|介護保険最新情報|半年間|入居申込|CC BY 4\.0|介護老人福祉施設|介護老人保健施設|社会福祉法人|司法書士法人|介護職員等処遇改善加算|いなければ|川崎市老人福祉施設事業協会|月いくら|サービス付き|介護付き|その場|分からなければ|介護サービス|介護保険証|訪問介護|見学時|今すぐ|入所申込|もう一人|特別養護老人ホーム|有料老人ホーム|入居時|退去時|申し込み時|市区町村|地域包括|老人ホーム|グループホーム|ケアマネジャー|ケアマネ|デイサービス|ショートステイ|チェックシート|申込チェックシート|オリックス銀行|オープンデータ|プライバシーポリシー|アフィリエイト|ホームページ|トップページ|まだ不明|別料金|見積書|手数料|権利証|事務所|受付センター|相談センター|支援センター|てくのかわさき|ゆめおおおかオフィスタワー|お金|お知らせ|問い合わせ|もう一度|一人ひとり|一人暮らし|二人|申し込み|申し込ん|申し込め|申し込む|受け付け|受け取|引き出|差し引|書き込|書ききれ|書き加え|書き直|切り取|取り下げ|取り消|取り崩|取り分け|引き継|話し合|歩き回|締め切り|払い戻|払い続け|見積も|組み合わせ|読み込|住み替え|待つ間|家の中|他の人|高齢者|被保険者|自己負担|負担割合証|負担限度額|要介護|要支援|特養|老健|サ高住|成年後見|家族信託|司法書士|行政書士|公正証書|公証人|公証役場|法務局|地域密着型|介護医療院|厚生労働省|全国銀行協会|日本公証人連合会|川崎市|横浜市|住民税|住民票|補足給付|介護保険|介護付き|住宅型)/g;
  var UNIT = '(?:億|万|千)?(?:円超|円台|円|年度|年分|年|か月分|か月目|か月|月分|月|日|時|分|件|か所|人分|人|食分|食|泊|組|名|種|級|問|コース|％|%|割|点|つ|回|倍|個|歳|条|字|施設|親等|週間|階|枚|通|番地|丁目|番|号館|号室|号|段階|単位|級地|ページ|px)?';
  var NOBREAK = [
    /約?[0-9][0-9,.]*万[0-9][0-9,.]*円(?:以下|未満)?/g,                 // 「82万6,500円以下」
    /親の夫・妻/g,
    /例：[0-9][0-9,]*/g,                                              // 「例：150000」
    /あと約?[0-9]+[回日]/g,                                           // 「あと約6回」
    /何年分/g,
    /あと何回|家の生活費/g,                                              // 「あと何回休める？」「家の生活費は？」
    /NAGOYAかいごネット/g,
    /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,                                // メールのアドレス
    /午[前後][0-9]+時(?:〜午[前後][0-9]+時)?/g,
    /(?:安い|高い)施設|真ん中/g,
    /[0-9.]+万円→[0-9.]+万円/g,
    /[0-9]割負担/g,
    /（月額が分かる[0-9]+件）/g,
    /[0-9]+年[0-9]+か月(?:分)?/g,                                     // 「8年4か月分」
    /（e-Gov 法令API）/g,
    /特養：[0-9]+か所/g,
    /(?:土地|建物|預金|定員|合計|貯金|入居金)約?[0-9][0-9,.]*(?:万)?(?:円|人)/g,   // 「建物500万円」
    /（R[0-9.]+・PDF）/g,
    /[一-龠ァ-ヴー]{2,12}(?:ふじた)?(?:事務所|銀行)/g,                // 事務所・銀行の名前
    /[0-9]+回[0-9]+分(?:以内)?/g,
    /約?[0-9][0-9,.]*(?:万)?円（[0-9]+件）/g,                          // 「約30.4万円（11件）」
    /月?　+円/g,                                                     // 紙の書き込む所「月　　　円」
    /(?:[〒第約月年]+\s?)?約?[0-9０-９][0-9０-９,.，．]*/g,
    new RegExp('(?:月\\s?)?(?:約\\s?)?[0-9][0-9,.]*' + UNIT + '(?:[〜～](?:約)?[0-9][0-9,.]*' + UNIT + ')?', 'g'),
    /(?:令和|平成|昭和)?[0-9]+年(?:[0-9]+月)?(?:[0-9]+日)?(?:(?:[（(][月火水木金土日][）)]))?/g,
    /[0-9]+月[0-9]+日/g,
    /[0-9]{2,4}\/[0-9]{2}\/[0-9]{2}/g,
    /(?:月|真ん中|安い施設|高い施設|[一-龠]{1,3}区|相部屋 月|個室 月) 約?[0-9][0-9,.]*(?:万)?円?/g,          // 「安い施設 約13.3万円」「月 約216,667円」
    /[（(][^（）()]{1,7}[）)]/g,                                     // 短いかっこは丸ごと
    /[（(][^（）()]{0,8}[0-9]+[年月][^（）()]{0,9}[）)]/g,            // 日付の入ったかっこも
    /「[^「」]{1,8}」/g,
    /[A-Za-z][A-Za-z.\-]*(?: [A-Za-z][A-Za-z.]*)+/g                  // Google Search Console
  ];

  /** @returns {number[]} 長さ s.length+1。0＝折らない・1＝自然な切れ目・2＝足りない時だけ・3＝4字分近く空く時だけ・4と5＝ほかに折る所が無い時だけ */
  function cuts(s) {
    var n = s.length, out = new Array(n + 1), i;
    for (i = 0; i <= n; i++) out[i] = 0;
    if (!seg || n < 2) return out;
    var toks = Array.from(seg.segment(s));
    for (var t = 1; t < toks.length; t++) {
      i = toks[t].index;
      var N = toks[t].segment, P = toks[t - 1].segment, a = s[i - 1], b = s[i];
      if (NOHEAD.test(b) || /[（「『【〔(\[〒第約]/.test(a)) continue;
      if (/\s/.test(a) && /[＝＋−÷×=+]\s$/.test(s.slice(0, i))) continue;          // 「− 手元に」＝記号を行の終わりに残さない
      if (/\s/.test(a)) { out[i] = HIRA.test(b) && !HEAD.test(s.slice(i)) && !NUM.test(s[i - 2] || '') ? 0 : 1; continue; }   // 「Cookie などを」は離さない・「1-6-10 てくのかわさき」は離してよい
      if (/\s/.test(b)) continue;                                      // 空白の後ろで折る
      if (/[、。！？）」』】，!?)]/.test(a)) { out[i] = /[）」』】)]/.test(a) && ((HIRA.test(b) && !HEAD.test(s.slice(i))) || (N.length < 2 && /[一-龠ぁ-ん]/.test(b))) ? 0 : 1; continue; }
      if (/[＝＋−=+]/.test(b)) { out[i] = 1; continue; }              // 式の記号は行の頭
      if (/[＝＋−=+÷×]/.test(a) || /[÷×]/.test(b)) continue;
      if (/[・：／]/.test(a)) { out[i] = NUM.test(b) && NUM.test(s[i - 2] || '') ? 0 : 1; continue; }
      if (/[:;.\-]/.test(a)) continue;
      if (/[〜～]/.test(a)) continue;
      if (/[（「『【〔(\[]/.test(b)) { out[i] = 1; continue; }
      if (NUM.test(a) || (LATIN.test(a) && LATIN.test(b))) continue;
      if (/^(この|その|あの|どの|こんな|どんな)$/.test(P)) continue;                 // 「この／金額」
      if (/^[おごご]$/.test(P)) continue;                                // 「お／金」「ご／覧」
      if (HIRA.test(b)) {
        var rest = s.slice(i);
        if (/^ください/.test(rest)) out[i] = 2;
        else if (/^でき(る|ま|な|れ|た)/.test(rest)) out[i] = /^(が|は|も|と|に|を|まで)$/.test(P) ? 1 : KANJI.test(a) || /[がはも]/.test(a) ? 2 : 0;
        else if (/^な(り|る|っ|ら)/.test(rest)) out[i] = /[にくと]/.test(a) ? 2 : 0;
        else if (/^あ(り|る|っ|れ)/.test(rest)) out[i] = /[はがもに]/.test(a) ? 2 : 0;
        else if (HEAD.test(rest)) out[i] = HIRA.test(a) ? (/[のなる]/.test(a) ? 2 : 1) : 2;
        continue;
      }
      // ここから、次の言葉が漢字・カタカナ・数字・英字
      if (/^(月\s?約?|年|第|約)\s?[0-9]/.test(s.slice(i)) && HIRA.test(a)) { out[i] = 1; continue; }
      if (/^(時|中|前|後|際|所|方)(に|は|の|も|で|が|から|、|。)/.test(s.slice(i)) && N.length < 3) continue; // 「入る／時に」
      if (STICK.test(N)) {
        var next = s.slice(i + 1);
        var verb = N.length === 1 && /^(か(?!ら)|[いけきっえるりみらめれわ]|[がげ][りるっら])/.test(next);   // 「分かる」「書いて」「上がる」＝動詞の頭
        if (!verb && /^(は|が|を|も|に|で|と|や|へ|から|まで|より|でも|ても)$/.test(P)) { out[i] = /^(以|程度|自身|同士)/.test(N) ? 0 : 1; continue; }   // 「日用品代は｜別です」
        if (!verb) { out[i] = /^場合$/.test(N) && HIRA.test(a) ? 2 : 0; continue; }
      }
      if (/[0-9][^0-9\s、。]{1,3}$/.test(s.slice(0, i)) && P.length < 2) { out[i] = 2; continue; }              // 「毎月51,000円¦足りません」
      if (HIRA.test(a)) {
        // 「差し／引き」「受け／取り」＝動詞2つの1語
        if (P !== '付き' && /^[一-龠々][しきけりみえちびせげめべぎれいて]$/.test(P) && KANJI.test(b) && !/^(多い|安い|高い|近い|長い|短い|良い|早い|無い|広い|狭い|古い|低い|重い|軽い|深い)$/.test(P) && /[しきけりみえちびせげめべぎれ]/.test(a)) continue;
        out[i] = a === 'の' || a === 'な' || (KANJI.test(P[0]) && !/[くて]/.test(a)) ? 2 : 1;
        continue;
      }
      if (KATA.test(a) && KATA.test(b)) continue;
      if (P.length < 2 || N.length < 2) { out[i] = P.length + N.length > 2 && !NUM.test(b) ? 5 : 0; continue; }     // 「何年分｜払える」＝短い文で右に4字分より空く時だけ
      out[i] = 3;                                                       // 漢字どうし・漢字とカタカナの境目（「公開｜情報」）
    }
    // 2番目の印のうち、丸ごと残す言葉の途中に入った物を消す（1番も）
    function clear(from, to) { for (var k = from + 1; k < to; k++) out[k] = 0; }
    s.replace(WHOLE, function (m, _g, at) { clear(at, at + m.length); return m; });
    NOBREAK.forEach(function (re) { re.lastIndex = 0; var m; while ((m = re.exec(s))) { if (!m[0]) { re.lastIndex++; continue; } clear(m.index, m.index + m[0].length); } });
    // 中くらいのかっこの中は、足りない時だけ折る。閉じる前の3字と、開いた後の2字は離さない
    s.replace(/[（(][^（）()]{8,16}[）)]/g, function (m, at) { for (var k = 1; k < m.length; k++) if (out[at + k]) out[at + k] = k < 3 || k > m.length - 4 ? 0 : /[・、。\s]/.test(m[k - 1]) ? 1 : m.length > 14 ? 3 : 4; return m; });
    // 式は、記号と「何がいくら」を1つにする（「＋家族の手取り80,000円」）
    s.replace(/(?:^|[＋−＝])[^＋−＝、。\s]{2,20}円(?=$|[＋−＝])/g, function (m, at) { if (/[＋−＝]/.test(s) && !/まで/.test(m) && m.length < 18) clear(at, at + m.length); else if (/[＋−＝]/.test(s)) { clear(at, at + m.length); out[at + m.search(/[0-9][0-9,.]*円$/)] = 4; } return m; });
    // 長い名前の、ここなら折ってよい所
    s.replace(/ケアマネジャー等(?=意見書)|ユニット型(?=個室)|個室的(?=多床室)|介護付き(?=有料)|サービス付き(?=高齢者)|高齢者向け(?=住宅)|毎月(?=足りない)|超えた額(?=[0-9])|だけなら(?=あと約)|万円未満の(?=人がいる)|円超〜(?=[0-9])|万円まで(?=ごと)|ケアマネ(?=などを)/g, function (m, at) { out[at + m.length] = 2; return m; });
    // ほかに良い所が無い時だけ折ってよい所：長い片仮名の名前・日付の「年」の後・「など」の前・「1,000人｜当たり」
    s.replace(/プライバシー(?=ポリシー)|源泉徴収(?=税額ま)|宣誓認証）として(?=いました)|都道府県ごとの(?=一覧)|こづかい(?=など)|[0-9]人(?=当たり)|変更(?=（辞退）)|に(?=よって)|川崎市老人福祉施設(?=事業協会)|手続き(?=なしで)/g, function (m, at) { if (at) out[at + m.length] = 4; return m; });
    // 6番＝「反映されて｜いません」「決まって｜いなくても」「教えて｜いただけますか」：本文の段落で、右が大きく空く時だけ
    s.replace(/[てで](?=い(?:ません|ます|ました|ない|なく|る|た)|いただけ)/g, function (m, at) { if (!out[at + 1]) out[at + 1] = 6; return m; });
    s.replace(/（介護保険被保険者証）(?=の)/g, function (m, at) { for (var k = 1; k < m.length; k++) out[at + k] = 0; out[at + m.length] = 4; return m; });
    s.replace(/（施設代なども入れた金額）/g, function (m, at) { for (var k = 1; k < m.length; k++) out[at + k] = 0; out[at] = 1; return m; });   // かっこごと次の行へ
    // 終わりの3字までの間では折らない（1〜3字だけ落とさない）。頭の1字も
    var end = s.replace(/\s+$/, '').length;
    for (i = Math.max(1, end - 3); i <= n; i++) out[i] = 0;
    for (i = 0; i < 2 && i <= n; i++) out[i] = 0;
    // せまい表のます：「月／15万円」「11年／10か月」「30年／以上」は、入らない時だけここで折る
    if (/^月\s?[0-9,]+万?円$/.test(s)) out[1] = 2;
    s.replace(/円 (?=(?:高い|低い|安い)$)/, function (m, at) { out[at + 2] = 4; return m; });                   // 「目安より／29,667円／高い」
    s.replace(/センター(?=[0-9]+号館\s*$)/, function (m, at) { out[at + 4] = 4; return m; });
    if (s === 'この施設の費用は' || s === '見積もりの日付') out[5] = 4;
    s.replace(/円〜(?=[0-9][0-9,.]*円(?:$|\s?（仮))/, function (m, at) { out[at + 2] = 4; return m; });        // 「8,000円〜／15,000円」
    s.replace(/^([0-9]+年)(?:[0-9]+か月|以上)$/, function (m, y) { out[y.length] = 2; return m; });
    return out;
  }

  // 本文＝右の端まで字を入れて両端をそろえる文（mitame.css の「折れ方」の1行目と同じ字。変える時は両方）
  var BUN = ':is(p, li, dd, .warn > strong, .sub, .src-wa, .road-sub, .sum-desc, .ng-t > span, .wait-in, .gyou, .lockline > span, figcaption):not(nav li, .word, .qlist li, .next-grid li, .points li, .iku li, .saki li, .ad-ways li, .stepper li, .road-list li, .sum-card, .pf-calc li, .src-links li, .crumb, .foot-links, .ad-above, .headline:has(.cap-num), .road-cap-sub, .vs-title, .tk-name > .sub, .kw-money, .calc-line, .sg-name, .tk-sum, .hero-cta, .sk, .flabel, td *, th *)';

  var KAMI = '.sheet :is(.card > p, .compare > p, .formula li, .checklist li, .questions li)';   // 紙の、箱の中の文と質問も同じ組み方（mitame.css と同じ字）

  /* ---------- 画面に印を入れる ---------- */
  function start(win) {
    var doc = win.document;
    var TARGET = 'p, li, dd, dt, td, th, h3, h4, label, legend, figcaption, caption, summary, .ward-tbl thead th > span, .sheet h1, .lockline > span, .tk-name, .tk-name > .sub, .sg-addr > span:first-child, .ng-t > span, .ng-t > strong, .more-q a > span:not(.arr), .qlist a > span, .more-t, .more-items > span, .sum-name, .sum-sub, .sum-desc, .road-name, .road-sub, .road-cap-sub, .road-who, .pf-calc li > span, .hl-k, .fill, .wait-in, .brand-caption, .kwb-k, .src-wa, .gyou, .w-t > strong, .w-t > span';
    /* 市の特養のページ（7市・頭に .kotae3 がある）だけの決まり（2026-12-26 絵の点検 1回目＝naiyou_b_20261224/80）：
       ①短いかっこ（中が12字まで）と「2月26日（金）」は、途中で折らない。入らない時は、かっこ（日付）の手前で折る ②短いリンクも割らない
       ③手順の太い字・選ぶ枠の字は、最後の行を1〜2字にしない。長いかっこは、ほかのページと同じ */
    var SHI = !!doc.querySelector('.app.mi .kotae3'), MIJIKAI = /[0-9]+月[0-9]+日[（(][月火水木金土日][）)]|[（(][^（）()]{1,12}[）)]|[0-9]+ページ目|要(?:介護|支援)[0-9](?:[・〜][0-9])+/g;
    if (SHI) TARGET += ', .order > li > strong:first-child, .st-na';
    var SKIP = '.src-to, .ad-zone:not(.ad-hiyou), .ad-slot, .ad-label, .sg-links-row, .cf-flow, .hero-cta, .tk-sum, .tk-pt, .cap-num, .stepper, .seg, .ward-tbl td, svg, button, select, option, .app h1, h2';
    var roots = Array.prototype.filter.call(doc.querySelectorAll('.app, .sheet'), Boolean);
    if (!roots.length || !doc.createTreeWalker || !seg) return;
    var BLOCK = /^(P|LI|UL|OL|DL|DT|DD|TABLE|THEAD|TBODY|TR|TD|TH|DIV|DETAILS|SUMMARY|SECTION|ARTICLE|FIGURE|FIELDSET|LEGEND|BR|H1|H2|H3|H4|INPUT|SELECT|BUTTON|LABEL|IMG|svg|SVG)$/;
    var done = win.WeakMap ? new WeakMap() : null;
    var all = [];     // { el, runs:[{ marks:[{w, lv}] }] }

    // 自分が直に持つ字の続き（<br>・中の一覧・別の対象で切れるまで）
    function runsOf(el) {
      var runs = [[]];
      (function walk(e) {
        Array.prototype.forEach.call(Array.prototype.slice.call(e.childNodes), function (n) {
          if (n.nodeType === 3) { if (n.textContent) runs[runs.length - 1].push(n); return; }
          if (n.nodeType !== 1) return;
          if (n.tagName === 'WBR') { n.remove(); return; }               // 前からある折れ目は、ここで決め直す
          if (BLOCK.test(n.tagName) || n.matches(SKIP) || (n !== el && n.matches(TARGET)) || /^(block|flex|grid|table)/.test(getComputedStyle(n).display)) { runs.push([]); return; }
          walk(n);
        });
      })(el);
      return runs.filter(function (r) { return r.length; });
    }
    // 付けた印が今も画面にあるか（同じ文が入れ直されると、字は同じでも印は無くなる）
    function fresh(el) { var x = all.filter(function (y) { return y.el === el; })[0]; return !x || x.runs.every(function (r) { return r.marks.every(function (m) { return el.contains(m.w); }); }); }
    function mark(el) {
      if (el.closest(SKIP) || !el.isConnected) return;
      var key = el.textContent;
      if (done.get(el) === key && fresh(el)) return;
      var rs = runsOf(el), runs = [];
      if (/flex|grid/.test(getComputedStyle(el).display)) rs.forEach(function (nodes) {
        if (nodes[0].parentNode !== el || !nodes.some(function (n) { return n.textContent.trim(); })) return;
        var box = doc.createElement('span'); box.className = 'kire-in';
        el.insertBefore(box, nodes[0]);
        nodes.forEach(function (n) { var t = n; while (t.parentNode !== el && t.parentNode !== box) t = t.parentNode; if (t.parentNode === el) box.appendChild(t); });
      });
      if (SHI) rs.forEach(kakko);                                      // 格子のますは、字を1つの箱（.kire-in）に入れた後に包む（包みだけが別のますに飛び出さないように）
      rs.forEach(function (nodes) {
        var s = nodes.map(function (n) { return n.textContent; }).join('');
        if (s.trim().length < 4) return;
        var c = cuts(s), marks = [], pos = s.length, k, m;
        if (SHI) s.replace(MIJIKAI, function (w, at) { for (var z = at + 1; z < at + w.length; z++) c[z] = 0; return w; });
        nodes.reduce(function (at, n) { var e = at + n.textContent.length; if (n.parentNode.closest('.kin')) for (var z = at + 1; z < e; z++) c[z] = 0; return e; }, 0);   // .kin（額の幅など）の中には折れ目を置かない
        // 空白・「・」など、もともと折れる所のうち、折らない所を包む（印を入れる前の字の位置で）
        var keep = [], got = [];                                        // got＝印で分かれた後の字の全部（端を測る）
        for (m = 1; m < s.length; m++) if ((/[\s・、。／）」〜～\-＝＋−÷×/]/.test(s[m - 1]) || /[（「]/.test(s[m])) && !c[m]) keep.push(m);
        for (k = nodes.length - 1; k >= 0; k--) {
          var node = nodes[k], from = pos - node.textContent.length;
          var end = pos;
          for (m = pos - 1; m >= from; m--) {
            if (!c[m] || m === 0) continue;
            // m の所に印を入れる
            var w = doc.createElement('wbr'); w.className = 'k' + c[m];
            if (m === from) node.parentNode.insertBefore(w, node);
            else { var right = node.splitText(m - from); right.parentNode.insertBefore(w, right); hold(right, m, end, keep); got.push(right); }
            if (m === from) hold(node, from, end, keep);
            marks.unshift({ w: w, lv: c[m] });
            end = m;
          }
          if (end > from && !(c[from] && from !== 0)) hold(node, from, end, keep);
          got.push(node);
          pos = from;
        }
        runs.push({ marks: marks, nodes: owari(Array.prototype.concat.apply([], got.map(tsutsumu))) });
      });
      el.classList.add('kire');
      if (el.matches('.tk-name, .tk-name > .sub')) el.setAttribute('data-kotoba', '');   // 選び肢は何行でも言葉のまとまりで折る（1号の決め46）
      Array.prototype.forEach.call(el.querySelectorAll('a'), function (a) { if (a.textContent.trim().length <= 9) a.classList.add('warazu'); });   // 短いリンク（「オリックス銀行」「横浜市」）は、名前の途中で折らない
      done.set(el, el.textContent);
      all = all.filter(function (x) { return x.el !== el && x.el.isConnected; });
      all.push({ el: el, runs: runs, key: '' });
    }
    // 短いかっこ・曜日つきの日付を、1つの包み（.kakko）に入れる。字は変えない。リンクなどをまたいで、きれいに包めない物はそのまま
    function kakko(ns) {
      var s = ns.map(function (n) { return n.data; }).join(''), R = [], m; MIJIKAI.lastIndex = 0;
      while ((m = MIJIKAI.exec(s))) R.push([m.index, m.index + m[0].length]);
      R.reverse().forEach(function (r) {
        function doko(at, owari) { for (var i = 0, p = 0; i < ns.length; p += ns[i].length, i++) if (owari ? at <= p + ns[i].length : at < p + ns[i].length) return [i, at - p]; }
        var z = doko(r[1], true), a, n;
        if (z[1] < ns[z[0]].length) { n = ns[z[0]].splitText(z[1]); ns.splice(z[0] + 1, 0, n); }
        a = doko(r[0]);
        if (a[1]) { n = ns[a[0]].splitText(a[1]); ns.splice(a[0] + 1, 0, n); a[0]++; }
        var hajime = ns[a[0]], owari = ns[doko(r[1], true)[0]];
        if (hajime.parentNode.closest('.kakko')) return;
        var oya = hajime; while (!oya.contains(owari) || oya === hajime) { oya = oya.parentNode; if (hajime === owari) break; }
        while (hajime.parentNode !== oya && !hajime.previousSibling) hajime = hajime.parentNode;
        while (owari.parentNode !== oya && !owari.nextSibling) owari = owari.parentNode;
        if (hajime.parentNode !== oya || owari.parentNode !== oya) return;
        var sp = doc.createElement('span'); sp.className = 'kakko'; oya.insertBefore(sp, hajime);
        while (sp.nextSibling && sp.lastChild !== owari) sp.appendChild(sp.nextSibling);
      });
    }
    // その箱に入らない長さの包みは、割ってよい（せまい表のます・細い画面）
    function kakkoHaba() {
      if (!SHI || doc.documentElement.clientWidth < 240) return;
      var K = Array.prototype.slice.call(doc.querySelectorAll('.kakko')).filter(function (k) { return k.getClientRects().length; });
      K.forEach(function (k) { k.classList.remove('hiroi'); });
      K.map(function (k) { var b = k.parentNode; while (/^(inline|contents)$/.test(getComputedStyle(b).display)) b = b.parentNode; return k.getBoundingClientRect().width > haba(b)[1] + 0.5; })
        .forEach(function (w, i) { if (w) K[i].classList.add('hiroi'); });
      hyouHaba();
    }
    // 表：包みのせいで表が画面の幅からはみ出す時は、長い包みから順にほどく（ほどいたら true）
    function hyouHaba() {
      var kawatta = false;
      if (SHI) Array.prototype.forEach.call(doc.querySelectorAll('.app.mi .tbl-wrap'), function (w) {
        if (w.scrollWidth <= w.clientWidth + 1) return;
        Array.prototype.slice.call(w.querySelectorAll('.kakko:not(.hiroi)')).map(function (k) { return [k.getBoundingClientRect().width, k]; }).sort(function (a, b) { return b[0] - a[0]; })
          .forEach(function (x) { if (w.scrollWidth > w.clientWidth + 1) { x[1].classList.add('hiroi'); kawatta = true; } });
      });
      return kawatta;
    }
    // 数と単位・「CC BY 4.0」を1つに包む（普通の組み方の時も、ここだけは途中で折らない）
    var SU = new RegExp('CC BY 4\\.0|約?[0-9][0-9,.]*万[0-9][0-9,.]*円|確認を：|例：[0-9][0-9,]*|高額介護サービス費|NAGOYAかいごネット|[0-9]割負担|[0-9]+年[0-9]+か月(?:分)?|(?:安い|高い)施設|真ん中|月いくら|午[前後][0-9]+時|[0-9]+月[0-9]+日|(?:毎?月\\s?)?(?:約\\s?)?[0-9][0-9,.]*' + UNIT + '|毎月', 'g');
    function tsutsumu(node) {
      var res = [], m;
      while (node && !(node.parentNode.classList && node.parentNode.closest('.su'))) {
        SU.lastIndex = 0;
        do { m = SU.exec(node.data); } while (m && m[0].length < 2);
        if (!m) break;
        if (m.index && node.data[m.index - 1] === '年' && !/[0-9]/.test(node.data[m.index - 2] || '')) { m.index--; m[0] = '年' + m[0]; }
        if (m.index) { res.push(node); node = node.splitText(m.index); }
        var rest = node.length > m[0].length ? node.splitText(m[0].length) : null;
        var sp = doc.createElement('span'); sp.className = 'su'; node.parentNode.insertBefore(sp, node); sp.appendChild(node);
        var kz = /^[年毎月約\s]*[0-9][0-9,.]*/.exec(node.data), ta = kz && kz[0].length < node.length ? node.splitText(kz[0].length) : null;
        res.push(kazu(node)); if (ta) res.push(kazu(ta));
        node = rest;
      }
      if (node) res.push(node);
      return res;
    }
    function kazu(n) { var k = doc.createElement('span'); k.className = 'kz'; n.parentNode.insertBefore(k, n); k.appendChild(n); return n; }
    // from〜end の1つのまとまりの中に「もともと折れる所」があれば、折らない包みに入れる（長すぎる時は入れない）
    function hold(node, from, end, keep) {
      if (end - from > 22 || node.parentNode.classList.contains('ori')) return;
      if (!keep.some(function (m) { return m > from && m < end; })) return;
      var sp = doc.createElement('span'); sp.className = 'ori';
      node.parentNode.insertBefore(sp, node); sp.appendChild(node);
    }

    /* 幅に合わせて、2番の印のどれを使うかを決める。測ってから、まとめて書く */
    function fit() { kakkoHaba(); masu(); kotoba(); honbunKumu(); if (hyouHaba()) honbunKumu(); hakoKumu(); }
    // 表のますの、文になっている物（16字から）：言葉で折ると右が大きく空く＝本文と同じ組み方に（mitame.css の td.bun）。ますの中が <p> の時は、その <p> ごとに見る。名前や日付が並ぶだけのます（data-namae）は、名前で折るまま
    function masu() {
      /* 縦に積む表：行の題と中身が上下に並んでいる表に、印を付ける（表の名前では見ない＝幅でも変わるので、置かれた形を見る）。
         題と中身の間の線は、mitame.css の .tatezumi が外す（設計メモ §6-2・点検＝余白の門の ⑲積） */
      Array.prototype.forEach.call(doc.querySelectorAll('.app.mi table'), function (t) {
        t.classList.remove('tatezumi');
        if (Array.prototype.some.call(t.querySelectorAll('tbody tr > :is(th, td[role="rowheader"]):first-child'), function (h) { var d = h.nextElementSibling; if (!d) return false; var a = h.getBoundingClientRect(), b = d.getBoundingClientRect(); return a.height > 0 && b.height > 0 && b.top >= a.bottom - 2; })) t.classList.add('tatezumi');
      });
      Array.prototype.forEach.call(doc.querySelectorAll('.app.mi .tbl:not(.quick, .plan, .quote, .ward-tbl, .zk-tbl) :is(td:not(:has(> p)), td > p)'), function (e) {
        if (!e.closest('[data-namae]') && !e.classList.contains('bun') && e.textContent.trim().length >= 16 && !/^[0-9,]+万?円/.test(e.textContent) && !/center|right|end/.test(getComputedStyle(e).textAlign)) e.classList.add('bun');
      });
    }
    function kotoba() {
      if (doc.documentElement.clientWidth < 240) return;                 // 写しを撮る道具が、撮る瞬間だけ窓を 4px にする
      var jobs = [], stale = [];
      all = all.filter(function (x) { return x.el.isConnected; });
      all.forEach(function (x) {
        if (!x.el.getClientRects().length) return;
        if (!fresh(x.el)) { done.delete(x.el); stale.push(x.el); return; }
        if (x.el.matches(KAMI) || (x.el.matches(HONBUN) || x.el.matches('.bun')) && x.el.closest('.app.mi')) return;                              // 本文は下の honbunKumu
        var cs = getComputedStyle(x.el), box = x.el.getBoundingClientRect();
        var inline = /^inline/.test(cs.display), host = inline ? x.el.parentElement : x.el;
        if (inline) { cs = getComputedStyle(host); box = host.getBoundingClientRect(); }
        var width = box.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
        var key = Math.round(width) + '|' + cs.fontSize;
        if (x.key === key) return;
        jobs.push({ x: x, key: key, width: width, fs: parseFloat(getComputedStyle(x.el).fontSize), cell: /^(TD|TH)$/.test(x.el.tagName) });
      });
      if (stale.length) { stale.forEach(mark); return kotoba(); }
      if (!jobs.length) return;
      jobs.forEach(function (j) { j.x.el.classList.remove('soroeru', 'nagai', 'owari', 'owari2', 'tsume'); j.x.el.style.letterSpacing = ''; Array.prototype.forEach.call(j.x.el.querySelectorAll('br.hd'), function (b) { b.remove(); }); j.x.el.classList.add('hakaru'); });
      jobs.forEach(function (j) {
        // 1行に伸ばした時の、印ごとの横の位置
        j.runs = j.x.runs.map(function (r) {
          var e = ends(r.nodes);
          return { marks: r.marks, xs: r.marks.map(function (m) { return edge(m.w, j.x.el); }), from: e[0], last: e[1] };
        });
      });
      jobs.forEach(function (j) { j.x.el.classList.remove('hakaru'); });
      jobs.forEach(function (j) {
        j.x.key = j.key; j.a = 0; j.nagai = false;
        if (j.cell && j.runs.length === 1) { var ko = j.runs[0].total / j.width; if (ko > 1 && ko < 1.045) j.x.el.style.letterSpacing = -(ko - 1 + 0.004) + 'em'; }
        j.runs.forEach(function (r) { r.marks.forEach(function (m) { m.w.classList.remove('off'); if (m.lv > 1) m.w.classList.toggle('on', j.cell && m.lv < 5); }); });
        j.runs.forEach(function (r, ri) { var x = j.x.runs[ri]; x.mijikai = false; r.total = r.last - r.from; if (!j.cell) x.mijikai = futatsu(j, r, x); if (!x.mijikai && r.total > j.width * 2.02) j.nagai = true; });
        j.runs.forEach(function (r, ri) {
          if (j.x.runs[ri].mijikai) return;
          var at = r.from, k = 0, n = r.marks.length, guard = 0;
          if (j.cell || !n) return;
          while (r.last - at > j.width + 0.02 && guard++ < 200) {
            var b = [0, -1, -1, -1, -1, -1], q;
            for (q = k; q < n && r.xs[q] - at <= j.width + 0.02; q++) b[r.marks[q].lv] = q;
            var gap = function (x) { return x < 0 ? 1e9 : j.width - (r.xs[x] - at); };
            var use = b[1];
            if (gap(use) > j.fs * 1.4 && gap(use) - gap(b[2]) > j.fs * 0.9) use = b[2];
            if (gap(use) > j.fs * 3.6 && gap(use) - gap(b[3]) > j.fs * 1.5) use = b[3];
            if (use < 0) use = b[4];
            if (!/〒/.test(j.x.el.textContent)) [4, 5].forEach(function (lv) { if (gap(use) > j.fs * 5 && gap(use) - gap(b[lv]) > j.fs * 1.5) use = b[lv]; });
            if (j.x.el.matches('.sg-name, .calc-line')) use = b[1] >= 0 ? b[1] : b[4];   // 事業所の名前は空白の所、式は記号の前で折る
            if (use < 0) break;
            if (r.marks[use].lv > 1) r.marks[use].w.classList.add('on');
            at = r.xs[use]; k = use + 1;
          }
        });
      });
      // 長い文（3行以上）は、本や新聞と同じ普通の組み方にする
      var naga = jobs.filter(function (j) {
        return j.nagai && futsuuOk(j) && miru(j).lines > 1;
      });
      jobs.forEach(function (j) { kiru(j, naga.indexOf(j) >= 0); });
      // 本文の説明の文：言葉で折った時に、詰めれば行が減る、または右が6.5字より空く続きだけ、右の端まで詰める（2026-12-25 検品）。
      // 判定は「続き」（<br> や中の一覧で切れるまで）ごと＝<br> の後の短い文や、かっこが丸ごと次の行に入る文は、言葉のまとまりのまま。
      // 詰めても、漢字の言葉・短いかっこ・「まで」「ません」などの助けの言葉・数と単位の途中では折らない（mamoru）
      jobs.forEach(function (j) {
        if (!honbun(j)) return;
        var naga0 = naga.indexOf(j) >= 0, hako = !!j.x.el.closest('.warn, .assume, [data-mamoru]');   // data-mamoru＝段ごと、長い文でも言葉を守る
        var pick = j.x.runs.filter(function (x, i) { return (x.mijikai || !naga0) && tsumeru(j, x, j.runs[i]); });
        if (!pick.length && !(naga0 && hako)) return;                    // ふつうの長い本文は、今までの組み方のまま（全部を守ると、守った分だけ右が空く）
        j.x.runs.forEach(function (x) {
          if (pick.indexOf(x) >= 0 || (!x.mijikai && naga0)) return;
          // 詰めない続き：今折れている所を、改行にして残す
          var kire = []; x.marks.forEach(function (m, q) { var a = side(m.w, j.x.el, true), b = side(m.w, j.x.el, false); if (a && b && b.top > a.top + a.height / 2) kire.push(q); });
          kire.forEach(function (q) { var w = x.marks[q].w, p = w.previousSibling; if (p && p.className === 'hd') return; var br = doc.createElement('br'); br.className = 'hd'; w.parentNode.insertBefore(br, w); });
          x.mijikai = true; x.kire = kire;
        });
        pick.forEach(function (x) { x.marks.forEach(function (m) { var p = m.w.previousSibling; if (p && p.className === 'hd') p.remove(); m.w.classList.remove('on', 'off'); }); x.mijikai = false; });
        j.x.runs.forEach(function (x) { if (!x.mijikai) mamoru(x); });
        j.tsume = true; j.x.el.classList.add('tsume'); if (!naga0) naga.push(j);
      });
      // 両端をそろえるかは、実際に折れた形を測って決める（計算と画面が食い違っても、字の間が開かないように）
      jobs.forEach(function (j) {
        j.ok = false;
        if (j.cell || getComputedStyle(j.x.el).getPropertyValue('--soroe').trim() !== '1') return;
        var worst = 0, lines = 0;
        j.runs.forEach(function (r) { r.marks.forEach(function (m) {
          var a = side(m.w, j.x.el, true), b = side(m.w, j.x.el, false);
          if (a && b && b.top > a.top + a.height / 2) { lines++; worst = Math.max(worst, j.width - (a.right - b.left)); }
        }); });
        // 両端をそろえる：どの行も、足りない分が幅の6%（1行36字より長い段は8%）までの文だけ（それより短い行があると、字の間が開いて見える）
        j.ok = lines > 0 && worst <= j.width * soroeHaba(j);
      });
      jobs.forEach(function (j) { j.x.el.classList.toggle('soroeru', j.ok && naga.indexOf(j) < 0); });
      if (naga.length) kumu(naga);
      jobs.forEach(function (j) { j.x.key = Math.round(haba(j.x.el)[1]) + '|' + getComputedStyle(j.x.el).fontSize; });
    }
    /* 本文の組み方（見た目「机と紙」＝右の端まで字を入れて両端をそろえる文）。決まりは1つ（2026-12-25 夜・1号の決め59の「根っこ」）：
         右の端まで入れる行は、言葉の途中で替わってよい。右を空けて替える行は、言葉・かっこ・日付の切れ目でだけ替える
       やり方：① 字の間を ±4% の中で段ごとに変え、「字の間が開く行が無い・最後の行が3字以上」になる物を選ぶ
               ② 残った行を上から見て、替わる所が悪い時だけ、いちばん近い切れ目まで戻して改行（<br class="mae">）を置く
                  ・日付・額・短いかっこ・英字の名前の途中 ・最後の行が1〜2字だけ ・字の間が1割より開く
               ③ 割らない物を守るための右の空きは、4字ぶんまで（1号の決め65）。それより空く時は、かっこは中の言葉の切れ目で替える。
                  だめなら、ほかの字の間（±4%）で組み直して、いちばん空かない物にする。それでもだめな物は、文の方を短くする
       どの文が本文かは mitame.css の「折れ方」の決まりと同じ（tests/orikata.test.js が、2つが同じかを見る）。
       画面での点検＝tools/naka_rules.js（余白の門の ⑲。この部品の決まりとは別に、出た形だけを見る） */
    var HONBUN = BUN, HAKO = /^(inline|contents)$/, KUTEN = /[、。，．）)」』】？！?!・\s]/, AKI = 0.1, KAGIRI = 4, KANKAKU = [0, -0.01, 0.01, -0.02, 0.02, -0.03, 0.03, -0.04, 0.04];
    var kunda = win.WeakMap ? new WeakMap() : null;
    function honbunKumu() {
      if (doc.documentElement.clientWidth < 240 || win.matchMedia('print').matches) return;
      var J = [];
      roots.forEach(function (root) {
        if (!root.matches('.app.mi, .sheet')) return;
        Array.prototype.forEach.call(root.querySelectorAll(root.matches('.sheet') ? KAMI : HONBUN + ', td.bun, td > p.bun' + (SHI ? ', td.bun > .kire-in' : '')), function (el) {
          if (el.closest('.ad-zone:not(.ad-hiyou)') || !el.getClientRects().length) return;
          var cs = getComputedStyle(el); if (cs.textAlign !== 'justify' || HAKO.test(cs.display)) return;
          var h = haba(el), key = Math.round(h[1]) + '|' + cs.fontSize + '|' + el.textContent, k = kunda.get(el);
          if (k && k.key === key && k.n === el.getElementsByTagName('*').length) return;
          J.push({ el: el, key: key, fs: parseFloat(cs.fontSize) });
        });
      });
      if (!J.length) return;
      J.forEach(function (j) {
        Array.prototype.forEach.call(j.el.querySelectorAll('br.mae'), function (b) { b.remove(); });
        j.el.style.removeProperty('letter-spacing'); j.el.style.setProperty('text-align', 'start', 'important');
      });
      J.forEach(function (j) { j.g = tsuzuki(j.el); j.best = null; });
      var rest = J.filter(function (j) { return j.g.length; });
      KANKAKU.forEach(function (a) {
        if (!rest.length) return;
        rest.forEach(function (j) { aida(j, a); });
        rest = rest.filter(function (j) {
          var v = hakaru(j), c = Math.abs(a) * 30;
          v.aki.forEach(function (d) { d += Math.max(0, a); c += d > AKI ? Math.min(6, 2 + (d - AKI) * 40) : d > 0.06 ? (d - 0.06) * 30 : 0; });
          if (v.owari < 2.9) c += 6;
          if (!j.best || c < j.best.c - 1e-6) j.best = { c: c, a: a };
          return c > 0.35;
        });
      });
      J.forEach(function (j) { if (j.best) aida(j, j.best.a); });
      J.forEach(kuminaosu);
      J.forEach(function (j) { j.el.style.removeProperty('text-align'); kunda.set(j.el, { key: j.key, n: j.el.getElementsByTagName('*').length }); });
    }
    function aida(j, a) { if (a) j.el.style.setProperty('letter-spacing', a + 'em', 'important'); else j.el.style.removeProperty('letter-spacing'); }
    // その箱が直に持つ字の続き（<br> と、中の別の箱で切れるまで）。mae＝自分で置いた改行では切らない
    function tsuzuki(el, mae, hd) {                                      // hd＝言葉で折る部品が置いた改行（br.hd）でも切らない
      var g = [[]];
      (function walk(e) {
        Array.prototype.forEach.call(e.childNodes, function (n) {
          if (n.nodeType === 3) { if (n.data.trim()) g[g.length - 1].push(n); return; }
          if (n.nodeType !== 1 || n.tagName === 'WBR') return;
          var d = getComputedStyle(n).display;
          if (d === 'none' || mae && n.className === 'mae' || hd && n.className === 'hd') return;
          if (n.tagName === 'BR' || !HAKO.test(d)) { g.push([]); return; }
          walk(n);
        });
      })(el);
      return g.filter(function (x) { return x.length; });
    }
    function gyou(ns) {
      var L = [];
      ns.forEach(function (n) { rg.selectNodeContents(n); Array.prototype.forEach.call(rg.getClientRects(), function (c) {
        if (c.width < 0.5) return;
        var y = (c.top + c.bottom) / 2, k = L.filter(function (q) { return Math.abs(q.y - y) < 8; })[0];
        if (!k) L.push(k = { y: y, l: c.left, r: c.right });
        k.l = Math.min(k.l, c.left); k.r = Math.max(k.r, c.right);
      }); });
      return L.sort(function (a, b) { return a.y - b.y; });
    }
    // aki＝途中の行ごとの、足りない分の割合／owari＝いちばん短い最後の行の、句点を除いた長さ（字）
    function hakaru(j) {
      var h = haba(j.el), v = { aki: [], owari: 99 };
      j.g.forEach(function (ns) {
        var L = gyou(ns), z = L[L.length - 1]; if (L.length < 2) return;
        for (var i = 0; i < L.length - 1; i++) v.aki.push((h[0] + h[1] - L[i].r) / (L[i].r - L[i].l));
        for (var a = ns.length - 1; a >= 0; a--) for (var k = ns[a].length - 1; k >= 0; k--) {
          if (KUTEN.test(ns[a].data[k])) continue;
          rg.setStart(ns[a], k); rg.setEnd(ns[a], k + 1);
          var c = rg.getBoundingClientRect(); v.owari = Math.min(v.owari, Math.abs((c.top + c.bottom) / 2 - z.y) < 8 ? (c.right - z.l) / j.fs : 0); return;
        }
      });
      return v;
    }
    /* 割らない物。字の並びで見るので、リンクや太字をまたいでいてもよい */
    var HITO = [
      /(?:(?:令和|平成|昭和)[0-9]+年|[0-9]{4}年)[0-9]+月(?:[0-9]+日|末)?/g, /[0-9]+月[0-9]+日/g, /[0-9]{4}\/[0-9]{2}\/[0-9]{2}/g,
      new RegExp('約?[0-9][0-9,.]*' + UNIT, 'g'), /約?[0-9][0-9,.]*万[0-9][0-9,.]*円/g,
      /[（(][^（）()]{1,9}[）)]/g, /[A-Za-z][A-Za-z0-9]*(?:[-.][A-Za-z0-9]+)+/g, /資料[0-9]+/g, /第[0-9]+表/g, /要(?:介護|支援)[0-9]/g, /[「（][0-9]+\s\S{2}/g
    ];
    // 続きごとに1回だけ：ひとまとまりの物の場所と、折ってよい切れ目（言葉の境目。助詞の前では折らない）
    function yomu(ns) {
      var s = ns.map(function (n) { return n.data; }).join(''), hito = [], c = cuts(s), kire = [], go = {}, i;
      HITO.forEach(function (re) { re.lastIndex = 0; var m; while ((m = re.exec(s))) { if (m[0].length > 1) hito.push([m.index, m.index + m[0].length]); } });
      var katai = [];                                                      // 7市：割らない短いかっこ（その箱に入らない長さの物＝.hiroi は、ほかのかっこと同じに割ってよい）
      if (SHI) s.replace(MIJIKAI, function (w, at) { var p = basho(ns, at); if (p && !p[0].parentNode.closest('.kakko.hiroi')) { katai.push(at); hito.push([at, at + w.length]); } return w; });
      Array.from(seg.segment(s)).forEach(function (t) { if (t.segment.trim().length > 1) for (i = 1; i < t.segment.length; i++) go[t.index + i] = 1; });   // go＝言葉の途中
      for (i = 1; i < s.length; i++) if (c[i] && !go[i] && !hito.some(function (h) { return h[0] < i && i < h[1]; })) kire.push(i);
      // uchi＝9字までのかっこの中の切れ目（「特例減額｜措置」のような漢字の続きは切らない）／kire2＝段のない、言葉の境目ぜんぶ
      var kakko = hito.filter(function (h) { return /[（(]/.test(s[h[0]]); }), hoka = hito.filter(function (h) { return kakko.indexOf(h) < 0; }), uchi = [], kire2 = [];
      for (i = 1; i < s.length; i++) {
        if (go[i] && !(/[てで]/.test(s[i - 1]) && /^(い[まるたな]|いただ)/.test(s.slice(i))) || hoka.some(function (h) { return h[0] < i && i < h[1]; }) || /[（(「『【〔]/.test(s[i - 1]) || /[、。，．）)」』】〕？！?!・ー〜\s]/.test(s[i])) continue;
        var yoi = /[・、。\s]/.test(s[i - 1]) || s[i] === '約' || /高額介護$/.test(s.slice(0, i)) && /^サービス費/.test(s.slice(i)) || /[てで]/.test(s[i - 1]) && /^(い[まるたな]|いただ|くだ)/.test(s.slice(i)) || /[はがをにのでともへや]/.test(s[i - 1]) && !go[i - 1] && !/[はがをにでともへ]/.test(s[i]) || /[ぁ-ん]/.test(s[i - 1]) && !/[ぁ-ん]/.test(s[i]);
        var k = kakko.filter(function (h) { return h[0] < i && i < h[1]; })[0];
        if (k) { if (katai.indexOf(k[0]) >= 0) continue; if (yoi && i > k[0] + 2 && i < k[1] - 2) uchi.push(i); }
        else if (yoi || /[一-龠々]/.test(s[i - 1]) !== /[一-龠々]/.test(s[i]) && !/[ぁ-ん]/.test(s[i])) kire2.push(i);
      }
      var doko = [];                                                       // 言葉の途中も入れた、割らない物と句読点のほかの全部（右が2字までの行だけに使う）
      for (i = 1; i < s.length; i++) if (!hito.some(function (h) { return h[0] < i && i < h[1]; }) && !/[（(「『【〔〜\s]/.test(s[i - 1]) && !/[、。，．）)」』】〕？！?!・ー〜ぁぃぅぇぉっゃゅょァィゥェォッャュョ\s]/.test(s[i])) doko.push(i);
      return { s: s, hito: hito, kire: kire, go: go, uchi: uchi, kire2: kire2, doko: doko };
    }
    function basho(ns, m) { for (var a = 0; a < ns.length; a++) { if (m < ns[a].length) return [ns[a], m]; m -= ns[a].length; } return null; }
    // その行の頭の字が、続きの何字目か（字は上から順に並ぶ＝半分ずつ絞る）
    function atama(ns, s, y) {
      var lo = 0, hi = s.length - 1;
      function shita(i) { while (i < s.length && /\s/.test(s[i])) i++; var p = basho(ns, i); if (!p) return true; rg.setStart(p[0], p[1]); rg.setEnd(p[0], p[1] + 1); var c = rg.getBoundingClientRect(); return !c.width || (c.top + c.bottom) / 2 > y - 8; }
      while (lo < hi) { var mid = (lo + hi) >> 1; if (shita(mid)) hi = mid; else lo = mid + 1; }
      while (lo < s.length && /\s/.test(s[lo])) lo++;
      return lo;
    }
    /* 上の行から1つずつ見て、替わる所が悪い行を直す */
    function naosu(j) {
      if (!j.g.length) return;
      var h = haba(j.el), migi = h[0] + h[1], a = Math.max(0, (j.best || 0).a || 0);
      for (var g = 0; g < j.g.length; g++) {
        var moto = null, oita = {};
        for (var kai = 0; kai < 24; kai++) {
          var ns = tsuzuki(j.el, true)[g]; if (!ns) break;
          var L = gyou(ns); if (L.length < 2) break;
          moto = moto || yomu(ns);
          var A = L.map(function (k, i) { return i ? atama(ns, moto.s, k.y) : 0; }), oku = -1;
          for (var i = 1; i < L.length && oku < 0; i++) {
            var m = A[i], ue = A[i - 1]; if (oita[m]) continue;
            var hito = moto.hito.filter(function (q) { return q[0] < m && m < q[1] && q[0] > ue; }).sort(function (x, y) { return x[0] - y[0]; })[0];   // 入れ子の時は外側
            var aki = migi - L[i - 1].r, naka = !!moto.go[m], hiraku = aki / (L[i - 1].r - L[i - 1].l) + a > AKI, to;
            var aku = function (k) { return k > 0 ? (migi - migiNo(ns, moto.s, k)) / j.fs : 99; };   // k の前で替えると、右が何字ぶん空くか
            if (hito) {                                                            // ひとまとまりの途中 → その手前。4字より空くなら、かっこの中の切れ目
              oku = modoru(moto, ue, hito[0], true);
              if (aku(oku) > KAGIRI) [chikai(moto.kire2, ue, hito[0]), chikai(moto.uchi, Math.max(ue, hito[0]), m)].forEach(function (k) { if (k > 0 && aku(k) < aku(oku) - 0.01) oku = k; });
            } else if (i === L.length - 1 && !tariru(moto.s, m)) {                 // 最後の行が短い → 終わりが3字以上になる切れ目
              oku = modoru(moto, ue, m, false, true);
              if (aku(oku) > KAGIRI) { to = chikai(moto.kire2, ue, m, moto.s); if (to > 0 && aku(to) < aku(oku)) oku = to; }
            } else if (hiraku && !naka) {
              oku = m;                                                            // 切れ目で替わっている → この行だけ左にそろえる
              if (aki / j.fs > KAGIRI) moto.uchi.forEach(function (k) {              // かっこごと落ちて4字より空いた → 入る分だけ、かっこの中の切れ目まで上の行に残す
                if (moto.hito.some(function (q) { return q[0] === m && k > m && k < q[1]; }) && migiNo(ns, moto.s, k) - L[i].l <= aki) oku = k;
              });
            } else if (hiraku) {                                                     // 言葉の途中 → 手前の切れ目。空きすぎる時は、右まで入れる
              to = modoru(moto, ue, m, false);
              if (aku(to) > KAGIRI) { var t2 = chikai(moto.kire2, ue, m); if (aku(t2) <= KAGIRI) to = t2; else if (aki / j.fs <= 2) to = m; }   // 2字までなら、そこで替えて左にそろえる（字の間を開けない）
              if (to > 0 && (aki / j.fs > 2 || m - to < 7)) oku = to;
            }
          }
          if (oku <= 0 || oita[oku]) { if (oku > 0) { oita[oku] = 1; continue; } break; }
          oita[oku] = 1;
          kaigyou(j, basho(ns, oku));
        }
      }
    }
    // k の1つ前の字の、右の端
    function migiNo(ns, s, k) { k--; while (k > 0 && /\s/.test(s[k])) k--; var p = basho(ns, k); if (!p) return 0; rg.setStart(p[0], p[1]); rg.setEnd(p[0], p[1] + 1); return rg.getBoundingClientRect().right; }
    // ue と m の間（m も入る）の、m にいちばん近い切れ目。s を渡すと、終わりが3字以上になる所だけ
    function chikai(L, ue, m, s) { for (var i = L.length - 1; i >= 0; i--) if (L[i] <= m && L[i] > ue + 1 && (!s || tariru(s, L[i]))) return L[i]; return -1; }
    // 出来ばえ（小さいほど良い）：4字より空く行・短い終わり・字の間
    function ten(j) {
      var h = haba(j.el), c = Math.abs((j.best || 0).a || 0) * 15; j.waru = false;
      j.aita = null;                                                       // 4字より空く最初の行（続きの番号・行・その行の頭の字）
      tsuzuki(j.el, true).forEach(function (ns, g) {
        var L = gyou(ns), s = ns.map(function (n) { return n.data; }).join('');
        for (var i = 0; i < L.length - 1; i++) { var d = (h[0] + h[1] - L[i].r) / j.fs; if (d > KAGIRI) { c += 10 + d - KAGIRI; j.waru = true; if (!j.aita) j.aita = { g: g, i: i }; } else if (d > 1.5) c += (d - 1.5) * 0.4; }
        if (L.length > 1 && !tariru(s, atama(ns, s, L[L.length - 1].y))) { c += 6; j.waru = true; }
      });
      return c;
    }
    // 1回で4字の中に収まらない時だけ、ほかの字の間でも組んでみて、いちばん良い物にする
    function kuminaosu(j) {
      naosu(j); if (!j.best) return;
      var c = ten(j), hajime = j.best.a, yoi = hajime; if (!j.waru) return;
      function yaru(a, g, k) { Array.prototype.forEach.call(j.el.querySelectorAll('br.mae'), function (b) { b.remove(); }); j.best.a = a; aida(j, a); j.g = tsuzuki(j.el); if (k) kaigyou(j, basho(j.g[g], k)); naosu(j); }
      KANKAKU.forEach(function (a) { if (a === hajime) return; yaru(a); var d = ten(j); if (d < c - 1e-6) { c = d; yoi = a; } });
      if (j.best.a !== yoi) yaru(yoi);
      // まだ空くなら、その上の行（だめならもう1つ上）を少し早く替えて、言葉を下へ送る。どの行も4字までに収まる組み方があれば、それにする
      ten(j); if (!j.waru || !j.aita || !j.aita.i) return;
      var at = j.aita, ns0 = tsuzuki(j.el, true)[at.g], q = yomu(ns0), L0 = gyou(ns0), A0 = L0.map(function (k, i) { return i ? atama(ns0, q.s, k.y) : 0; }), h = haba(j.el), migi = h[0] + h[1], KO = [], best = null;
      [at.i, at.i - 1].forEach(function (i) { if (i > 0) q.kire2.concat(q.uchi).forEach(function (k) { if (k > A0[i - 1] + 1 && k < A0[i] && (migi - migiNo(ns0, q.s, k)) / j.fs <= KAGIRI && KO.indexOf(k) < 0) KO.push(k); }); });
      [at.i, at.i - 1].forEach(function (i) { if (i > 0) q.doko.forEach(function (k) { if (k > A0[i - 1] + 1 && k < A0[i] && (migi - migiNo(ns0, q.s, k)) / j.fs <= 1.9 && KO.indexOf(k) < 0) KO.push(k); }); });
      c = ten(j);
      KO.forEach(function (k) { yaru(yoi, at.g, k); var d = ten(j); if (d < c - 1e-6) { c = d; best = k; } });
      yaru(yoi, at.g, best);
    }
    /* 選ぶ箱の言葉と説明（.tk-name・その中の .sub）：言葉の切れ目だけで折る決まり（46）のまま、途中の行の右の空きを4字までに。
       kotoba() で4字より空いた時・「※」が行の終わりに残った時だけ、折る所を選び直す（1行ごとの空きがいちばん小さくなる組） */
    function hakoKumu() {
      if (doc.documentElement.clientWidth < 240 || win.matchMedia('print').matches) return;
      Array.prototype.forEach.call(doc.querySelectorAll('.app.mi .tk-name, .app.mi .tk-name > .sub'), function (el) {
        if (!el.getClientRects().length) return;
        var h = haba(el), migi = h[0] + h[1], fs = parseFloat(getComputedStyle(el).fontSize), n = tsuzuki(el, true, true).length;
        for (var g = 0; g < n; g++) {
          var ns = tsuzuki(el, true, true)[g], L = gyou(ns); if (L.length < 2) continue;
          var q = yomu(ns), s = q.s, A = L.map(function (k, i) { return i ? atama(ns, s, k.y) : 0; });
          if (!L.some(function (k, i) { return i < L.length - 1 && ((migi - k.r) / fs > KAGIRI || /※$/.test(s.slice(0, A[i + 1])) || SHI && i === L.length - 2 && !tariru(s, A[i + 1])); })) continue;
          ns.forEach(function (t) { var b = t.previousSibling; if (b && b.className === 'hd') b.remove(); });
          Array.prototype.forEach.call(el.querySelectorAll('br.hd'), function (b) { if (ns.some(function (t) { return b.compareDocumentPosition(t) & 4; }) && ns.some(function (t) { return b.compareDocumentPosition(t) & 2; })) b.remove(); });
          el.classList.add('hakaru');
          var x = [], i, k; for (i = 0; i < s.length; i++) { var p = basho(ns, i); rg.setStart(p[0], p[1]); rg.setEnd(p[0], p[1] + 1); var c = rg.getBoundingClientRect(); x.push(c.width ? [c.left, c.right] : [x.length ? x[i - 1][1] : 0, x.length ? x[i - 1][1] : 0]); }
          el.classList.remove('hakaru');
          var KO = [0]; for (i = 2; i < s.length; i++) {
            if (s[i - 1] === 'も' && /^し[てなまた]/.test(s.slice(i))) { KO.push(i); continue; }   // 「育児も｜している」（区切りの道具は「もし」を1語に数える）
            if (/[※（(「『週月年約]/.test(s[i - 1]) || /[、。）)」』\s]/.test(s[i])) continue;
            if (q.kire.indexOf(i) >= 0) KO.push(i); else if (q.kire2.indexOf(i) >= 0 || q.uchi.indexOf(i) >= 0 || /[0-9]万?[円点回日歳]$/.test(s.slice(0, i)) && /^[未以]/.test(s.slice(i)) || /[一-龠]$/.test(s[i - 1]) && /^など/.test(s.slice(i))) { KO.push(i); KO['n' + i] = 1; }
          }
          var best = { 0: { c: 0, mae: -1 } }, owari = { c: 1e9 };
          KO.forEach(function (a, ai) {
            var B = best[a]; if (!B) return;
            if (x[s.length - 1][1] - x[a][0] <= h[1] + 0.02) { var o = B.c + 2 + (tariru(s, a) ? 0 : 30); if (o < owari.c) owari = { c: o, mae: a }; }
            for (k = ai + 1; k < KO.length; k++) {
              var b = KO[k], w = x[b - 1][1] - x[a][0]; if (w > h[1] + 0.02) break;
              var d = (h[1] - w) / fs, t = B.c + 2 + d * d * 0.12 + (d > KAGIRI + 0.04 ? 100 + d * 5 : 0) + (KO['n' + b] ? 1 : 0);
              if (!best[b] || t < best[b].c) best[b] = { c: t, mae: a };
            }
          });
          var kiru2 = []; for (k = owari.mae; k > 0; k = best[k].mae) kiru2.push(k);
          kiru2.forEach(function (k) { var p = basho(tsuzuki(el, true, true)[g], k), t = p[1] ? p[0].splitText(p[1]) : p[0], br = doc.createElement('br'); br.className = 'hd'; t.parentNode.insertBefore(br, t); });
        }
      });
    }
    // m から先に、句点を除いて3字あるか
    function tariru(s, m) { return s.slice(m).replace(/[、。，．）)」』】？！?!・\s]/g, '').length >= 3; }
    // m より前の、いちばん近い切れ目（soko＝m そのものでよい・owari＝終わりが3字以上になる所）。無ければ -1
    function modoru(q, ue, m, soko, owari) {
      while (soko && m > 0 && /[（(「『【〔]/.test(q.s[m - 1])) m--;                // 開きかっこを、行の終わりに残さない
      if (soko && m > ue && !q.go[m]) return m;
      for (var i = q.kire.length - 1; i >= 0; i--) { var k = q.kire[i]; if (k > m || (k === m && !soko)) continue; if (k <= ue + 1) break; if (!owari || tariru(q.s, k)) return k; }
      return -1;
    }
    function kaigyou(j, p) {
      if (!p) return;
      var n = p[1] ? p[0].splitText(p[1]) : p[0], br = doc.createElement('br'); br.className = 'mae';
      while (!n.previousSibling && n.parentNode !== j.el && n.parentNode.tagName === 'SPAN') n = n.parentNode;
      if (n.previousSibling && n.previousSibling.className === 'mae') return;
      n.parentNode.insertBefore(br, n);
    }
    /* 2行で入る続き（少しはみ出す物も）：折る所を選ぶ。右の空きは5字分まで・最後の行は5字以上・自然な切れ目を先に。
       2行に入る所が無い時は、字の間を少しだけ（5%まで）詰めて探す。それでも無ければ、言葉ごとに3行 */
    var DAN = [0, 0, 0.3, 1.5, 1.8, 1.8, 1.8], MIJIKA = 2.12;
    function futatsu(j, r, x) {
      if (r.total <= j.width + 0.02) { x.kire = []; return true; }
      if (r.total > j.width * MIJIKA || !r.marks.length || j.x.el.matches('.calc-line, .sg-name, .fill') || /〒/.test(j.x.el.textContent)) return false;
      var n = r.marks.length, fs = j.fs, best = null;
      // 選び肢と施設の名前：かっこの中では折らない＝かっこが次の行に入るなら、その手前で折る（2026-12-25 夕）
      if (j.x.el.matches('.tk-name, .sum-name, h4')) for (var kk = 0; kk < n; kk++) if (/^[（(]/.test(tsugi(r.marks[kk].w, j.x.el)) && r.last - r.xs[kk] <= j.width + 0.02 && r.xs[kk] - r.from <= j.width + 0.02 && j.width - (r.xs[kk] - r.from) <= fs * (j.x.el.matches('h4') ? 10 : 6.5)) { x.kire = [kk]; return true; }
      function ana(w, from, to) { var a = (w - (to - from)) / fs; return to - from > w + 0.02 ? 1e6 : Math.max(0, a - 1.3) * 0.6 + Math.max(0, a - 5) * 4; }
      function owa(w, from) { var a = (r.last - from) / fs; return r.last - from > w + 0.02 ? 1e6 : a < 4.6 ? 4 + (4.6 - a) : 0; }
      // 言葉のまとまりだけだと1行目の右が5字より空く時は、6番の切れ目で折った2行を先に選ぶ（本文の段落だけ。リンク・一覧・足元・電話と時間は、言葉のまとまりのまま）
      if (honbun(j)) {
        var mae = 1e9, roku = -1, migi = -1e9;
        for (var f = 0; f < n; f++) { var aki = (j.width - (r.xs[f] - r.from)) / fs; if (aki < -0.01 || r.xs[f] < migi) break; migi = r.xs[f];   // 位置が前に戻る＝後ろにある別の箱の中
          if (r.marks[f].lv < 6) mae = aki; else if (r.last - r.xs[f] <= j.width + 0.02 && r.last - r.xs[f] > fs * 4) roku = f; }
        if (roku >= 0 && mae > 5 && (j.width - (r.xs[roku] - r.from)) / fs < Math.min(5, mae - 1)) { x.kire = [roku]; return true; }
      }
      for (var a = 0; a >= -0.051; a -= 0.01) {
        var w = j.width * (1 - a) - (a ? 1 : 0); best = null;
        if (a && r.total <= w) { x.kire = []; j.a = Math.min(j.a, a); return true; }   // 少し詰めれば1行に入る
        for (var q = 0; q < n; q++) {
          if (r.marks[q].lv > 5) continue;
          var c = ana(w, r.from, r.xs[q]) + owa(w, r.xs[q]) + DAN[r.marks[q].lv];
          if (!best || c < best.c) best = { c: c, kire: [q] };
        }
        if (best.c < 4.5) { x.kire = best.kire; j.a = Math.min(j.a, a); return true; }
      }
      if (r.total > j.width * 2.02) return false;                      // もともと3行の文＝普通の組み方（下の kumu）
      best = null;
      for (var e = 0; e < n; e++) for (var g = e + 1; g < n; g++) {
        if (r.marks[e].lv > 5 || r.marks[g].lv > 5) continue;
        var c3 = ana(j.width, r.from, r.xs[e]) + ana(j.width, r.xs[e], r.xs[g]) + owa(j.width, r.xs[g]) + DAN[r.marks[e].lv] + DAN[r.marks[g].lv];
        if (!best || c3 < best.c) best = { c: c3, kire: [e, g] };
      }
      if (best && best.c < 20) { x.kire = best.kire; return true; }
      return false;
    }
    // 本文の段落か（リンクだけの行・行き先の一覧・足元・電話と時間は入らない）
    function honbun(j) {
      var el = j.x.el, a = el.querySelector('a');
      return el.matches('p, li, dd') && futsuuOk(j) && !el.closest('nav, .more-q, .qlist, .foot, .src-list, .src, a') && !(a && a.textContent.length > el.textContent.length * 0.6) && !/^\s*電話|電話\s*[0-9]|午[前後][0-9]/.test(el.textContent);   // 電話番号・時刻の行（文の中の「電話で頼める」は本文）
    }
    // この続きを詰めるか：言葉で折った行の数と右の空きを測って決める
    function tsumeru(j, x, r) {
      var L = [], h = haba(j.x.el), ns = x.nodes.filter(function (n) { return n.isConnected; }).sort(junban);
      ns.forEach(function (n) {
        rg.selectNodeContents(n);
        Array.prototype.forEach.call(rg.getClientRects(), function (c) {
          if (c.width < 0.5) return;
          var y = (c.top + c.bottom) / 2, k = L.filter(function (q) { return Math.abs(q.y - y) < 8; })[0];
          if (!k) L.push(k = { y: y, r: c.right });
          k.r = Math.max(k.r, c.right);
        });
      });
      if (L.length < 2) return false;
      L.sort(function (a, b) { return a.y - b.y; });
      if (/[）)]$/.test(ns.map(function (n) { return n.data; }).join('').trim())) return false;   // 「…（追加料金など別）」＝かっこが丸ごと次の行に入る折れ方がよい
      if (L.length >= 3 && r.total <= j.width * (L.length - 1) * 1.03) return true;
      return L.some(function (k, i) { return i < L.length - 1 && h[0] + h[1] - k.r > j.fs * 6.5; });
    }
    // リンクの行（行き先の一覧・リンクだけの行）と足元：何行になっても、言葉のまとまりで折る
    function rinku(el) {
      return !!el.closest('.more-q, .qlist, .next-grid, .ng-t, .foot, nav, a') || Array.prototype.some.call(el.querySelectorAll('a'), function (a) { return a.textContent.trim().length >= el.textContent.trim().length * 0.9; });
    }
    // 詰める文の中で、途中で折らない言葉を包む（.tsume の時だけ効く）
    var TASUKE = /チェック|シート|ショート|ステイ|サービス|システム|センター|グループ|ホーム|リハビリ|マネジャー|アフィリエイト|アナリティクス|申し込|申込|[ぁ-ん一-龠][てで](?=い[まるなた]|いただ|くださ)|い?ませんでした|い?ません|い?ました|い?ます|でしょう|ください|いただけますか|できます|できる|だけ|まで|から|より|など|ため|こと|もの|です|なりま|なる|なり|ない|なく|ので|のに|とき|ほか|[っん][てでただ]|[一-龠][しりきみえけせめびっ](?![ぁ-ん]?[、。])/g;
    // 印（.mamori）を付けるだけ。.tsume の中は割らない。ふつうの長い本文では、字の間を選ぶ時に「途中で折れた数」を減点に使う（kumu）
    function mamoru(x, karui) {
      if (x.mamotta) return; x.mamotta = true;
      var ns = x.nodes.filter(function (n) { return n.isConnected; }).sort(junban), s = ns.map(function (n) { return n.data; }).join(''), R = [], m;
      Array.from(seg.segment(s)).forEach(function (t) { if (/^[一-龠々]{2,4}$|^[ァ-ヴー]{2,5}$|^[A-Za-z]+$/.test(t.segment)) R.push([t.index, t.index + t.segment.length]); });
      s.replace(/[（(][^（）()]{1,9}[）)]/g, function (w, at) { R.push([at, at + w.length]); return w; });                      // 短いかっこは丸ごと
      s.replace(/[一-龠々]+/g, function (w, at) { if (w.length > 1 && w.length < 5) R.push([at, at + w.length]); return w; });   // 「日用品」＝続いた漢字4字まで
      s.replace(/[ァ-ヴー]+/g, function (w, at) { if (w.length > 1 && w.length < 7) R.push([at, at + w.length]); return w; });   // 「ワタミ」「トップページ」
      TASUKE.lastIndex = 0;
      while ((m = TASUKE.exec(s))) R.push([m.index, m.index + m[0].length]);
      s.replace(WHOLE, function (w, _g, at) { if (w.length < 9) R.push([at, at + w.length]); return w; });
      R.sort(function (a, b) { return a[0] - b[0]; });
      R = R.reduce(function (o, r) { var l = o[o.length - 1]; if (l && r[0] < l[1]) l[1] = Math.max(l[1], r[1]); else o.push(r.slice()); return o; }, []);
      R.forEach(function (r) {
        var pos = 0, naka = [], i;
        for (i = 0; i < ns.length; i++) {                              // r の端で字の入れ物を切って、中の分を集める
          var n = ns[i], to = pos + n.length;
          if (to > r[0] && pos < r[1]) {
            if (pos < r[0]) { ns.splice(i + 1, 0, n.splitText(r[0] - pos)); to = r[0]; }
            else { if (to > r[1]) { ns.splice(i + 1, 0, n.splitText(r[1] - pos)); to = r[1]; } naka.push(n); }
          }
          pos = to;
        }
        if (!naka.length) return;
        if (karui && naka.length > 1 && naka.some(function (n) { return /^ow2?$/.test(n.parentNode.className); })) return;   // 終わりの言葉の包みは、そのまま使う
        naka.forEach(function (n) { var p = n.parentNode; if (naka.length > 1 && /^ow2?$/.test(p.className)) { while (p.firstChild) p.parentNode.insertBefore(p.firstChild, p); p.remove(); } });   // 終わりの言葉の包みをまたぐ時は、包みの方をほどく
        var a = naka[0], z = naka[naka.length - 1];
        if (a.parentNode !== z.parentNode || a.parentNode.closest('.su, .mamori')) return;
        var sp = doc.createElement('span'); sp.className = a.parentNode.closest('a') ? 'mamori itsumo' : 'mamori'; a.parentNode.insertBefore(sp, a);
        while (sp.nextSibling && sp.lastChild !== z) sp.appendChild(sp.nextSibling);
      });
      x.nodes = ns;
      // 終わりの5字の包み（.ow）をほどいた時は、守る言葉の切れ目に合わせて包み直す（最後の行を1〜4字にしない）
      if (!karui && ns.length && !ns[ns.length - 1].parentNode.closest('.ow, .ow2')) {
        var oya = function (n) { var p = n.parentNode.closest('.mamori, .su') || n; while (p.parentNode.closest && p !== n && p.parentNode.closest('.mamori, .su')) p = p.parentNode.closest('.mamori, .su'); return p; }, len = 0, t = ns.length, from = null;
        while (t-- > 0 && len < 5) { from = oya(ns[t]); len += ns[t].length; }
        if (len > 9 && from.nodeType === 3 && from.length > 5) { from = from.splitText(from.length - 5); x.nodes.push(from); }
        var end = oya(ns[ns.length - 1]);
        if (from && from.parentNode === end.parentNode) { var ow = doc.createElement('span'); ow.className = 'ow'; from.parentNode.insertBefore(ow, from); while (ow.nextSibling && ow.lastChild !== end) ow.appendChild(ow.nextSibling); }
      }
    }
    // 普通の組み方にしてよい文か
    function futsuuOk(j) {
      if (rinku(j.x.el)) return false;
      if (j.cell && j.x.el.textContent.trim().length <= 20) return false;    // 表の短いますは、言葉で折るだけ
      if (/〒/.test(j.x.el.textContent)) return false;                      // 住所は、建物の名前の前で折る
      return j.x.el.matches(FUTSUU) && !j.x.el.closest(NOFUTSUU) && !/center|right|end/.test(getComputedStyle(j.x.el).textAlign);
    }
    // 両端をそろえてよい、足りない分の割合（1行36字より長い段は8%・それより短い段は6%）
    function soroeHaba(j) { return j.width > j.fs * 36 ? 0.08 : 0.06; }
    function kiru(j, nagai) {
      if (j.a && !nagai) j.x.el.style.letterSpacing = j.a + 'em';
      j.x.runs.forEach(function (x) {
        if (!x.mijikai) return;
        // 右の空きが小さい時は、改行を置かずに「その先の印を使わない」だけにする＝両端をそろえられる
        if (!nagai && x.kire.length === 1 && getComputedStyle(j.x.el).getPropertyValue('--soroe').trim() === '1') {
          var q0 = x.kire[0], jr = j.runs[j.x.runs.indexOf(x)], w = j.width * (1 - j.a), ato = '', g;
          if (w - (jr.xs[q0] - jr.from) <= w * soroeHaba(j)) {
            var t = doc.createTreeWalker(j.x.el, 4), nn; t.currentNode = x.marks[q0].w;
            for (g = q0 + 1; g < x.marks.length && jr.xs[g] - jr.from <= w; g++) x.marks[g].w.classList.add('off');
            while ((nn = t.nextNode()) && ato.length < 8) ato += nn.data;
            if (!/[、。」）・／\s〜]/.test(ato.slice(0, Math.ceil((w - (jr.xs[q0] - jr.from)) / j.fs) + 1))) { x.marks[q0].w.classList.add('on'); return; }
            x.marks.forEach(function (m) { m.w.classList.remove('off'); });
          }
        }
        x.kire.forEach(function (q) { var br = doc.createElement('br'); br.className = 'hd'; x.marks[q].w.parentNode.insertBefore(br, x.marks[q].w); });
      });
    }
    /* 普通の組み方：右の端まで字を詰める。字の間を ±4% の中で段ごとに変え、
       「行の右の穴（数を割らないために空く）が小さい」「最後の行が1〜3字にならない」ものを選ぶ */
    var FUTSUU = '.src-wa, p, li, dd, td, th, figcaption, .tk-name, .tk-name > .sub, .lockline > span, .ng-t > span, .sum-sub, .sum-desc, .road-sub, .road-cap-sub, .more-q a > span:not(.arr), .qlist a > span';
    var NOFUTSUU = '.kw-money, .tk-name, .sg-name, .echo, [data-kotoba], .calc-line, .headline:has(.cap-num), .pf-calc, .sg-item, .tbl-band, .tbl.quick, .tbl.plan, .tbl.quote, .vs table, thead, .kv';
    var AIDA = [0, -0.01, 0.01, -0.02, 0.02, -0.03, 0.03, -0.04, 0.04, 0.015, -0.015, 0.025, -0.025, -0.035];
    function wareta(j) { var c = 0; j.x.mamori.forEach(function (e) { if (e.getClientRects().length > 1) c += e.className === 'mamori' ? 1 : 2; }); return c; }   // リンクの中の割れは2つ分に数える
    function kumu(naga) {
      naga.forEach(function (j) { j.x.runs.forEach(function (x) { if (!x.mijikai) mamoru(x, true); }); j.x.mamori = Array.prototype.slice.call(j.x.el.querySelectorAll('.mamori')); });
      naga.forEach(function (j) { j.x.el.classList.add('nagai'); j.x.el.style.textAlign = 'start'; j.best = null; });
      var rest = naga;
      naga.forEach(function (j) { Array.prototype.forEach.call(j.x.el.querySelectorAll('.wari'), function (e) { e.classList.remove('wari'); }); });
      [0, 1, 2].forEach(function (ow) {
      if (ow) { rest = naga.filter(function (j) { return j.best.mijikai; }); rest.forEach(function (j) { j.x.el.classList.toggle('owari', ow === 1); j.x.el.classList.toggle('owari2', ow === 2); }); }
      AIDA.forEach(function (a) {
        rest.forEach(function (j) { j.x.el.style.letterSpacing = a ? a + 'em' : ''; });
        rest = rest.filter(function (j) {
          if (j.a < 0 && a > j.a && j.best) return true;                               // 2行の続きを詰めた段は、広げない
          var v = miru(j), gap = v.gap / j.fs, last = v.last / j.fs;
          var cost = (gap <= 2 ? Math.max(0, gap - 1.1) : 2.4 + (gap - 2) * 3) + (last < 4.7 ? (4.7 - last) * 1.2 + 1 + (last < 2.7 ? 5 : last < 3.7 ? 4 : 0) : 0) + (v.yabure ? 20 : 0) + (j.a < 0 && a > j.a ? 30 : 0) + Math.abs(a) * 12 + wareta(j) * 0.7 + Math.min(0.04, Math.max(0, gap * j.fs / haba(j.x.el)[1] + a - 0.085)) * 60;   // 最後＝字の間が合わせて9分より開かないように
          if (!j.best || cost < j.best.cost) j.best = { cost: cost, a: a, ow: ow, mijikai: last < 4.7 };
          return cost > 0.5;
        });
      });
      });
      naga.forEach(function (j) { j.x.el.classList.toggle('owari', j.best.ow === 1); j.x.el.classList.toggle('owari2', j.best.ow === 2); j.x.el.style.letterSpacing = j.best.a ? j.best.a + 'em' : ''; });
      // 字の間を変えても4字分より空く時は、額も守らない（数と単位の間で折る）
      naga.forEach(function (j) {
        for (var g = 0; g < 4 && miru(j).gap > j.fs * 4; g++) {
          var at = ana(j, haba(j.x.el), 0, j.fs * 4), su = at && at[0].parentNode.closest('.su');
          if (j.cell || !su || su.classList.contains('wari') || !/[0-9]/.test(su.textContent)) break;
          su.classList.add('wari');
        }
      });
      // それでも字の間が目で見て開く行（9分より）は、その行だけ左にそろえる＝次の行の頭の額の前に改行を置く
      for (var guard = 0, go = naga; go.length && guard < 6; guard++) {
        go = go.filter(function (j) {
          var h = haba(j.x.el);
          if (miru(j).gap <= h[1] * 0.06) return false;
          var at = ana(j, h, Math.max(0, j.best.a));
          if (!at) return false;
          var br = doc.createElement('br'); br.className = 'hd';
          var node = at[1] ? at[0].splitText(at[1]) : at[0];
          if (at[1]) at[2].nodes.push(node);
          if (!at[1]) { var ue = node.parentNode.closest('.su.wari'); node = ue && ue.firstChild !== node.parentNode ? node.parentNode : sutoma(node); }
          var kin = (node.nodeType === 3 ? node.parentNode : node).closest('.kin'); if (kin) { node = kin; for (var mk = kin.previousSibling; mk && mk.nodeType === 1 && /^(WBR|BR)$/.test(mk.tagName); mk = mk.previousSibling) if (mk.className === 'hd') return false; }
          node.parentNode.insertBefore(br, node); return true;
        });
      }
      naga.forEach(function (j) { j.x.el.style.textAlign = ''; });
    }
    // 字の間が開きすぎる行の、次の行の頭の字：[字の入れ物, 何字目, どの続き]
    function ana(j, h, a0, min) {
      for (var q = 0; q < j.x.runs.length; q++) {
        if (j.x.runs[q].mijikai) continue;
        var run = j.x.runs[q], P = null, ns = run.nodes.filter(function (n) { return n.isConnected; }).sort(junban);
        for (var a = 0; a < ns.length; a++) for (var i = 0; i < ns[a].length; i++) {
          if (/\s/.test(ns[a].data[i])) continue;
          rg.setStart(ns[a], i); rg.setEnd(ns[a], i + 1);
          var c = rg.getBoundingClientRect(); if (!c.width) continue;
          if (P && c.top > P.top + P.height / 2) {
            var d = h[0] + h[1] - P.right, e = sutoma(ns[a]); if (e.className === 'su wari' && e.firstChild !== ns[a].parentNode) e = ns[a].parentNode;
            if (d > (min || (h[1] - d) * (0.085 - a0)) && !(i === 0 && e.previousSibling && e.previousSibling.className === 'hd')) return [ns[a], i, run];
          }
          P = c;
        }
      }
      return null;
    }
    function junban(a, b) { return a === b ? 0 : a.compareDocumentPosition(b) & 4 ? -1 : 1; }
    // 終わりの5字を包んでおく（.owari が付いた時だけ、途中で折らない＝最後の行を1〜4字にしない）
    function soto(t) { return /^(su|ori|kz)( |$)/.test(t.parentNode.className) ? soto(t.parentNode) : t; }
    function sutoma(t) { return t.parentNode.closest('.su') || t; }                  // その字の入っている「数と単位」の包み
    function owari(ns) {
      var L = ns.filter(function (q) { return q.data.trim(); }).sort(junban), n = L[L.length - 1], add = [];
      if (!n) return ns;
      var top = soto(n), first = top, end = top, len = 0;
      for (var e = top; e; e = e.previousSibling) {
        if (e.nodeType === 1 && !/^(WBR|SPAN)$/.test(e.tagName)) break;
        var t = e.textContent.replace(e === top ? /\s+$/ : /$^/, ''), rest = 5 - len;
        if (e.nodeType === 3 && t.length > rest) { first = e.splitText(t.length - rest); if (e === top) end = first; if (ns.indexOf(e) >= 0) add.push(first); break; }
        first = e; len += t.length;
        if (len >= 5) break;
      }
      var sp = doc.createElement('span'); sp.className = 'ow';
      first.parentNode.insertBefore(sp, first);
      for (var x = sp.nextSibling, nx; x; x = nx) { nx = x === end ? null : x.nextSibling; sp.appendChild(x); }
      var z = sp.lastChild;
      if (z.nodeType === 3 && z.data.trim().length > 2) {
        var z2 = z.splitText(z.data.replace(/\s+$/, '').length - 2), s2 = doc.createElement('span'); s2.className = 'ow2';
        z2.parentNode.insertBefore(s2, z2); s2.appendChild(z2); add.push(z2);
      }
      return ns.concat(add);
    }
    // 中身の左の端と幅
    // 中身の左の端と幅
    function haba(el) {
      var host = /^inline/.test(getComputedStyle(el).display) ? el.parentElement : el, cs = getComputedStyle(host), r = host.getBoundingClientRect();
      var l = r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
      return [l, r.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth) - l];
    }
    // 今の折れ方：いちばん多い行の数・途中の行の右の空きの最大・いちばん短い「最後の行」の長さ（2行以上の続きだけ）
    function miru(j) {
      var h = haba(j.x.el), right = h[0] + h[1], v = { lines: 1, gap: 0, last: Infinity };
      j.x.runs.forEach(function (r) {
        var L = [];
        r.nodes.forEach(function (n) {
          if (!n.isConnected) return;
          rg.selectNodeContents(n);
          Array.prototype.forEach.call(rg.getClientRects(), function (c) {
            if (c.width < 0.5) return;
            var y = (c.top + c.bottom) / 2, k = L.filter(function (q) { return Math.abs(q.y - y) < 8; })[0];
            if (!k) L.push(k = { y: y, l: c.left, r: c.right });
            k.l = Math.min(k.l, c.left); k.r = Math.max(k.r, c.right);
          });
        });
        L.sort(function (a, b) { return a.y - b.y; });
        v.lines = Math.max(v.lines, L.length);
        if (r.mijikai) { if (L.length > r.kire.length + 1) v.yabure = true; return; }
        if (L.length === 2 && !j.tsume) v.yabure = true;                             // 長い文が詰まって2行になると、言葉の途中で折れた2行になる
        for (var i = 0; i < L.length - 1; i++) v.gap = Math.max(v.gap, right - L[i].r);
        if (L.length > 1) v.last = Math.min(v.last, L[L.length - 1].r - L[L.length - 1].l);
      });
      return v;
    }
    var rg = doc.createRange();
    // 印の次の字の左の端（印そのものは、隠れている時に場所を持たない）
    function edge(w, host) {
      var t = doc.createTreeWalker(host, 4), n; t.currentNode = w;
      while ((n = t.nextNode())) { if (!n.length) continue; rg.setStart(n, 0); rg.setEnd(n, 1); var r = rg.getBoundingClientRect(); if (r.width) return r.left; }
      return 0;
    }
    // 印の次の字
    function tsugi(w, host) { var t = doc.createTreeWalker(host, 4), n; t.currentNode = w; while ((n = t.nextNode())) if (n.data.trim()) return n.data.trim(); return ''; }
    // 印のすぐ前（before）か後の字の場所
    function side(w, host, before) {
      var t = doc.createTreeWalker(host, 4), n; t.currentNode = w;
      while ((n = before ? t.previousNode() : t.nextNode())) {
        var k = before ? n.data.replace(/\s+$/, '').length - 1 : 0; if (k < 0 || !n.length) continue;
        rg.setStart(n, k); rg.setEnd(n, k + 1); var r = rg.getBoundingClientRect(); if (r.width) return r;
      }
      return null;
    }
    // 1続きの字の、左の端と右の端
    function ends(nodes) {
      var a = Infinity, b = -Infinity;
      nodes.forEach(function (n) { if (!n.isConnected) return; rg.selectNodeContents(n); Array.prototype.forEach.call(rg.getClientRects(), function (r) { if (r.width) { a = Math.min(a, r.left); b = Math.max(b, r.right); } }); });
      return [a, b];
    }

    function run(scope) {
      if (scope.matches && scope.matches(TARGET)) mark(scope);
      Array.prototype.forEach.call(scope.querySelectorAll(TARGET), mark);
    }
    roots.forEach(run);
    fit();
    var timer = 0;
    function later() { clearTimeout(timer); timer = setTimeout(fit, 60); }
    win.addEventListener('resize', later);
    roots.forEach(function (root) {
      if (win.ResizeObserver) { var lastW = root.clientWidth; new ResizeObserver(function () { if (root.clientWidth !== lastW) { lastW = root.clientWidth; fit(); } }).observe(root); }
      root.addEventListener('toggle', fit, true);                        // 畳んだ所は、開いた時に測る
      if (win.MutationObserver) new MutationObserver(function (list) {
        var hit = false;
        list.forEach(function (m) {
          var own = m.target.nodeType === 1 && m.target.closest(TARGET);
          Array.prototype.forEach.call(m.addedNodes, function (n) {
            if (n.nodeType === 1 && (n.tagName === 'WBR' || n.className === 'hd' || n.className === 'mae' || n.className === 'ow' || n.classList.contains('ori') || n.classList.contains('kakko') || n.classList.contains('kire-in') || n.classList.contains('su') || n.classList.contains('kz') || n.classList.contains('ow2'))) return;
            if (n.nodeType === 1 && n.isConnected) { run(n); hit = true; }
            else if (n.nodeType === 3 && own && own.isConnected && (done.get(own) !== own.textContent || !fresh(own))) { mark(own); hit = true; }
          });
          if (m.type === 'attributes') hit = true;
        });
        if (hit) fit();
      }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    });
    win.KaigoOrikata = { narau: fit, cuts: cuts };                       // 点検が、畳む所を開いた直後に呼ぶ
  }
  return { cuts: cuts, start: start, BUN: BUN, KAMI: KAMI };
});
