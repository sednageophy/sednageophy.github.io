/* 言葉の切り替え。サイトのビルドが <html data-lang="en"> か data-lang="plain" をつけたときだけ、日本語を置きかえる。
   # で始まるものは、index.html で data-t(中身)か data-ta(aria-label)に書いた名前。ほかは、プログラムの中の日本語そのもの */
const WORDS = {
plain: {
  "#h1": "<span style=\"display:inline-block\">熊本地震のあと、</span><span style=\"display:inline-block\">余震はどこで起きたか</span>",
  "#lead": `<span class="mono" id="ntot"></span> 個の地震（<span id="period"></span>）の場所を、くわしく計算し直しました。北東と南西を結ぶ線に沿って、地面を切った断面を動かしながら見られます。濃い点ほど、場所がよくわかっている地震です。`,
  "#aStats": "いま見ている断面のまとめ",
  "#kS": "いま見ている断面", "#kN": "地震の数", "#kH": "場所の誤差 横（真ん中の値）", "#kZ": "場所の誤差 深さ（真ん中の値）", "#kF": "参考: 計算プログラムが出す深さの誤差",
  "#extrap": "ここの誤差は、ほかの場所の結果から見積もった値です",
  "#s0": "断面の場所", "#hw": "断面の幅（片側）", "#ver": "誤差の出し方", "#verR": "外れた値に強い（おすすめ）", "#verS": "標準偏差",
  "#mag": "地震の大きさ", "#mmin": `<option value="-99">すべて</option><option value="1">M1 以上</option><option value="2">M2 以上</option><option value="3">M3 以上</option>`,
  "#bars": "地震ごとの誤差を十字で描く",
  "#map": "上から見た地図 <span>押したりなぞったりすると、断面が動きます</span>", "#aMap": "地震の場所の地図と、選んだ断面の帯",
  "#aChips": "決まった断面 C1〜C15", "#chips": "C1〜C15 を押すと、決まった場所の断面に切り替わります。",
  "#sec": "断面 <span>左が北西、右が南東。下にいくほど深い</span>", "#aSec": "選んだ断面の中の地震",
  "#zin": "拡大", "#zout": "縮小", "#zreset": "表示を元に戻す",
  "#hint": "＋と−で大きさを変え、なぞって動かします。⟲ で元に戻ります。点に合わせると、その地震の場所の誤差を描きます。",
  "#err": `<summary>誤差はどうやって求めたか</summary>
    <ul>
      <li>場所を決める計算のもとになるのは、地震計に波が届いた時刻です。この時刻には、わずかな読み取りのずれがあります。</li>
      <li>そこで、時刻にわざと小さなずれを加えて、20 回計算し直しました。そのたびに場所がどのくらい変わるかを見て、誤差としました。</li>
      <li>ここに出している誤差は「95% の誤差」です。20 回のうち 19 回くらいは、この範囲に収まるという意味です。</li>
      <li>地震計を 2 組に分けて別々に計算しても、本震の近くでは、同じくらいのずれになりました。</li>
      <li>20 回の計算をしたのは 3 つの範囲だけです。ほかの地震の誤差は、その結果から見積もりました。深さの誤差の見積もりは、4 割ほど外れることがあります。</li>
      <li>計算プログラム（HypoDD）が自分で出す誤差は、本当の誤差より 10 分の 1 以下に小さく出るので、使っていません。</li>
    </ul>`,
  "#data": `<summary>データと注意</summary>
    <ul>
      <li>もとの地震の場所と、波が届いた時刻は、気象庁の記録（暫定の値）です。気象庁が文部科学省と協力して、防災科学技術研究所や大学などの観測データも使ってまとめています。時刻の記録は、防災科学技術研究所の Hi-net から入手しました。</li>
      <li>正しく比べられるのは、地震どうしの位置関係です。全体が同じ向きに少しずれている可能性は、残っています。</li>
      <li>地震の大きさは、気象庁の値です。</li>
      <li>11 月 19 日の M5.7 は、<a href="../../plain/works/amakusa-m57-2026/">天草・芦北地方の地震（M5.7）</a>にまとめています。</li>
      <li>計算に使った方法: Waldhauser &amp; Ellsworth (2000) <a href="https://doi.org/10.1785/0120000006">doi:10.1785/0120000006</a></li>
    </ul>`,
  "深さ誤差 < 0.6 km": "深さの誤差 0.6 km より小さい",
  "M5 以上と 95% 誤差の楕円": "M5 以上の地震と、場所の誤差の範囲",
  "95% 誤差 水平 / 深さ": "場所の誤差 横 / 深さ", "HypoDD 形式誤差": "プログラムが出す誤差", "誤差は外挿": "誤差は、ほかの場所からの見積もり",
  "95% 誤差の中央値（同じ縮尺）": "場所の誤差（図と同じ縮尺）", "95% 誤差の中央値": "場所の誤差（真ん中の値）", "水平": "横",
},
en: {
  "#h1": "Kumamoto hypocenter cross-sections",
  "#lead": `<span class="mono" id="ntot"></span> earthquakes (<span id="period"></span>) relocated with HypoDD, viewed in cross-sections perpendicular to a strike of N40E. Darker dots have smaller 95% errors in relative depth.`,
  "#aStats": "Summary of this section",
  "#kS": "Section", "#kN": "Earthquakes", "#kH": "Median 95% error, horizontal", "#kZ": "Median 95% error, depth", "#kF": "For reference: HypoDD formal depth error",
  "#extrap": "Errors here are extrapolated (outside the resampled range, s = −36 to +6 km)",
  "#s0": "Section position s", "#hw": "Half-width", "#ver": "Error estimate", "#verR": "Robust σ (recommended)", "#verS": "Std. dev.",
  "#mag": "Magnitude", "#mmin": `<option value="-99">All</option><option value="1">M ≥ 1</option><option value="2">M ≥ 2</option><option value="3">M ≥ 3</option>`,
  "#bars": "Draw error bars for each event",
  "#map": "Epicenter map <span>Click or drag to move the section</span>", "#aMap": "Epicenter map with the band of the selected section",
  "#aChips": "Preset sections C1 to C15", "#chips": "C1 to C15 switch to preset sections with a half-width of 1.7 km.",
  "#sec": "Section <span>NW ← n → SE, depth downward, equal scales</span>", "#aSec": "Hypocenters and errors in the selected section",
  "#zin": "Zoom in", "#zout": "Zoom out", "#zreset": "Reset the view",
  "#hint": "Zoom with the wheel or the + and − buttons, drag to move, double-click to reset. Point at a dot to draw its 95% error.",
  "#err": `<summary>How the errors were estimated</summary>
    <ul>
      <li>The formal errors of HypoDD (LSQR) are not used, because they underestimate relative errors by more than an order of magnitude. The causes are strong damping and the treatment of hundreds of differential times that share one pick as if they were independent.</li>
      <li>In three intervals (near the mainshock, s −5 to +9 km; F07/F08, −26 to −12 km; the southwest, −39 to −25 km), I added noise to each pick (event × station × P/S), rebuilt the differential times, and solved the problem again 20 times with the same settings. The noise was drawn with replacement from the final residuals divided by √2 (26–32 ms for P and 72–88 ms for S per pick).</li>
      <li>After removing the overall shift of each run, the scatter of each event is taken as 1σ and doubled to give the 95% error. The median 1σ is 143–155 m horizontally and 357–716 m in depth.</li>
      <li>As a check that does not depend on the assumed noise, the stations were split into two groups and solved separately. Near the mainshock the differences were 119–155 m horizontally and 288–374 m in depth, in rough agreement.</li>
      <li>Errors for the full catalog are predicted by regression from the number of differential times, depth, number of stations, azimuthal gap, and distance to the nearest station. When one interval is left out, the prediction is good to about ±6% horizontally and ±40% in depth.</li>
      <li>These are errors in the positions of events relative to each other. They do not include errors in absolute position, where all events shift together because of the velocity model.</li>
    </ul>`,
  "#data": `<summary>Data and caveats</summary>
    <ul>
      <li>Initial hypocenters and picks are from the JMA unified catalog (preliminary), processed by JMA in cooperation with MEXT using data from NIED, universities, and other institutions. The picks were obtained through NIED Hi-net.</li>
      <li>Only the relative positions of the earthquakes are meaningful. The absolute position of the whole set comes from the original JMA hypocenters.</li>
      <li>Magnitudes are JMA values.</li>
      <li>The M5.7 of November 19 is covered in <a href="../../en/works/amakusa-m57-2026/">The M5.7 earthquake in Amakusa-Ashikita, Kumamoto</a>.</li>
      <li>HypoDD: Waldhauser &amp; Ellsworth (2000), Bulletin of the Seismological Society of America, 90, 1353–1368. <a href="https://doi.org/10.1785/0120000006">doi:10.1785/0120000006</a></li>
    </ul>`,
  "深さ誤差 < 0.6 km": "Depth error < 0.6 km", "断面 s {0}（±{1} km） ": "Section s {0} (±{1} km) ",
  "M5 以上と 95% 誤差の楕円": "M ≥ 5 with 95% error ellipse",
  "M / 深さ": "M / depth", "95% 誤差 水平 / 深さ": "95% error, horiz. / depth", "HypoDD 形式誤差": "HypoDD formal error", "誤差は外挿": "Error is extrapolated",
  "深さ (km)": "Depth (km)", "95% 誤差の中央値（同じ縮尺）": "Median 95% error (to scale)", "95% 誤差の中央値": "Median 95% error", "水平": "Horizontal", "深さ": "Depth",
} }[document.documentElement.dataset.lang] || {};
const tx = (ja, ...v) => (WORDS[ja] ?? ja).replace(/\{(\d)\}/g, (_, i) => v[i]);
for (const e of document.querySelectorAll("[data-t]")) if (WORDS["#" + e.dataset.t]) e.innerHTML = WORDS["#" + e.dataset.t];
for (const e of document.querySelectorAll("[data-ta]")) if (WORDS["#" + e.dataset.ta]) e.setAttribute("aria-label", WORDS["#" + e.dataset.ta]);
