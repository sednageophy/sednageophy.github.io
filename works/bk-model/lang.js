/* 言葉の切り替え。サイトのビルドが <html data-lang="en"> か data-lang="plain" をつけたときだけ、日本語を置きかえる。
   # で始まるものは、index.html で data-t(中身)か data-ta(aria-label)に書いた名前。ほかは、app.js の中の日本語そのもの */
const REFS = `<ul class="ref"><li>Burridge, R., Knopoff, L. (1967) Model and theoretical seismicity. Bulletin of the Seismological Society of America, 57, 341–371. <a href="https://doi.org/10.1785/BSSA0570030341">doi:10.1785/BSSA0570030341</a></li>
<li>Dieterich, J. H. (1979) Modeling of rock friction 1. Experimental results and constitutive equations. Journal of Geophysical Research, 84, 2161–2168. <a href="https://doi.org/10.1029/JB084iB05p02161">doi:10.1029/JB084iB05p02161</a></li>
<li>Ruina, A. (1983) Slip instability and state variable friction laws. Journal of Geophysical Research, 88, 10359–10370. <a href="https://doi.org/10.1029/JB088iB12p10359">doi:10.1029/JB088iB12p10359</a></li>
<li>Erickson, B. A., Birnir, B., Lavallée, D. (2011) Periodicity, chaos and localization in a Burridge–Knopoff model of an earthquake with rate-and-state friction. Geophysical Journal International, 187, 178–198. <a href="https://doi.org/10.1111/j.1365-246X.2011.05123.x">doi:10.1111/j.1365-246X.2011.05123.x</a></li></ul>`;
const WORDS = {
plain: {
  '#head': '<h1><span>ばねでつないだブロックで、</span><span>くり返す地震をつくる</span></h1><p>断層の面を32,768個のブロックに分け、ばねでつないで、ゆっくり引っぱっています。ブロックはふだん摩擦で止まっていて、耐えきれなくなると一気にすべります。これが地震です。2つ目の図を指でなぞると、くっつきやすい場所を自分で作れます。</p>',
  '#vT': 'すべる速さ', '#vN': '図を押すと、その場所に力が加わります', '#vA': '断層の面がすべる速さの図', '#pause': '一時停止', '#reset': 'はじめから', '#view': '力を見る',
  '#fN': 'なぞると変わります。計算は続きます', '#fA': '摩擦の性質の図。なぞって変えられる', '#pre': '配置の見本', '#q': '何を変えるか', '#val': '塗る値', '#size': '筆の大きさ', '#fill': '全体をこの値にする', '#undo': '1つ戻す',
  '#amp': 'むらの強さ', '#len': 'むらの大きさ', '#dice': '別のむらにする', '#more': '引っぱる速さとばねの設定', '#vpl': '引っぱる速さ', '#H': 'まわりの岩の厚さ', '#eta': '揺れの弱まり方', '#moreN': '岩の厚さを変えると、はじめから計算し直します。',
  '#wT': 'すべる速さの移り変わり', '#wN': '横は上の図と同じ場所。下ほど昔で、丸は地震が始まった場所', '#wA': '横が場所、縦が時間の、すべる速さの図', '#cT': '起きた地震', '#cA': '横が年、縦が地震の大きさの図', '#gT': '大きさごとの回数', '#gN': 'その大きさ以上の回数', '#gA': '横が地震の大きさ、縦が回数の図',
  'a−b': 'くっつきやすさ', '法線応力 σ': '押しつける力', '臨界すべり量 Dc': '摩擦が弱まるまでの長さ', '法線応力': '押しつける力', 'Dc': '弱まる長さ', '{0}の分布': '{0}',
  '負(赤紫)は速度弱化で、固着して地震を起こします。正(青緑)は速度強化で、安定してすべります。すべり速度の図の白い線は、その境目です。': '赤紫のところは、ふだんくっついていて、地震のときに一気にすべります。青緑のところは、いつもゆっくりすべっています。上の図の白い線は、その境目です。',
  '大きいところほど強く固着し、応力降下量も大きくなります。': '断層の両側を押しつける力です。大きいところほど強くくっつき、地震のときに大きな力を出します。', '小さいところほど、小さな核から地震が始まります。大きいところは、破壊の広がりを妨げます。': 'すべり始めてから、摩擦が弱まるまでの長さです。短いところほど、小さな範囲から地震が始まります。長いところは、すべりが広がるのをじゃまします。',
  '速度弱化の領域がないので、地震は起きません。': 'くっつきやすい場所がないので、地震は起きません。', '破壊の先端に並ぶブロックは、最少で{0}個です(目安は3個以上)。': '計算の細かさは足りています(すべりの先端にブロック{0}個。目安は3個以上)。',
  '破壊の先端に並ぶブロックは、最少で{0}個です。3個を大きく下回ると、破壊が滑らかに広がらず、結果が正しくなくなります。Dcを大きくするか、σを小さくしてください。': '計算の細かさが足りません(すべりの先端にブロック{0}個。目安は3個以上)。「弱まる長さ」を長くするか、「押しつける力」を小さくしてください。',
  '繰り返し地震': 'くり返す小さな地震', ' 固着': ' くっつく', ' 安定すべり': ' すべり続ける', '固着': '停止', 'プレート速度': '引っぱる速さ', '1 m/s': '毎秒1 m', 'せん断応力(定常すべりとの差)': '力のかかり方(ふだんとの差)', 'すべり速度': 'すべる速さ',
  '最大すべり速度 {0} m/s': 'いちばん速いところで毎秒{0} m', '地震 Mw{0}': '地震(大きさ Mw{0})',
  '#art': `<section><h2>見どころ</h2>
<ul><li>地震がないあいだは何年も続きますが、地震でずれるのは数十秒だけです。画面では、地震のときだけ時間をゆっくり進めています。</li>
<li><b>大小いろいろ</b>: 最初の地震では、大きい2つの場所がまとめてずれます。そのあとは、右がずれてから2〜5年で左もずれる、という組が15〜18年おきに続きます。</li>
<li><b>2つ並べる</b>: 最初の地震のあとは、2つの場所が2〜11年の間をあけて、別々にずれます。あいだを「くっつきやすさ」−0.010で塗ってつなぐと、毎回まとめてずれて、地震が大きくなります(Mw7.4程度)。</li>
<li><b>くり返す小さな地震</b>: 右側の小さな2か所で、同じくらいの地震(Mw6.0程度)が5〜6年おきに起きます。大きい地震のあとは、間隔が少し短くなります。</li>
<li><b>帯</b>: 帯の全体がずれる回と、途中で止まる回があります。</li>
<li><b>ランダム</b>: くっつきやすさを、でたらめに散らしたものです。</li></ul></section>
<section><h2>何を計算しているか</h2>
<p>断層の面を、1辺500 mのブロックに分けています。ブロックは上下左右の4個とばねでつながり、別のばねで、動き続けるプレートに引っぱられています。1967年に、BurridgeとKnopoffという研究者が考えたモデルです。</p>
<p>ブロックと断層のあいだには摩擦があります。岩の実験でわかった決まりを使っていて、止まっている時間が長いほど強くくっつき、すべり始めると弱くなります。</p>
<p>ブロックを細かくしてあるので、すべりは1個ずつではなく、波のように滑らかに広がります。</p></section>
<section><h2>計算はどれくらい確かか</h2>
<p>断層の全体が同じ性質の場合、地震がくり返す間隔は118.1年になりました。別の方法でくわしく解いた答えは118.5年で、ほぼ同じです。</p>
<p>性質にむらがある場合、最初の地震は、計算を細かくしても同じでした。ただし2回目からは、小さな違いが大きくなります。ある例では、2回目の時刻が、計算の細かさによって23年から29年のあいだで変わりました。1つ1つの地震の時刻ではなく、大きさやくり返し方の傾向を見てください。</p></section>
<section><h2>気をつけること</h2>
<ul><li>力は、となりのブロックにだけ直接伝わります。本当の断層では、まわりの岩を通して遠くまで伝わります。</li>
<li>すべる向きは1つだけです。</li>
<li>最初の地震は、計算の始め方の影響を受けています。</li>
<li>値は説明のために選んだもので、特定の地域を再現したものではありません。</li></ul>
<p>式とくわしい確認は、<a href="./">ふつうの日本語のページ</a>にあります。</p></section>
<section><h2>文献</h2>${REFS}</section>`,
},
en: {
  '#head': '<h1>Earthquake Cycles in a <span>2-D</span> Burridge–Knopoff Model</h1><p>The fault plane is divided into 256×128 blocks, connected by springs and governed by rate-and-state friction. Drag your finger across the second map to redraw the frictional heterogeneity.</p>',
  '#vT': 'Slip rate', '#vN': 'Tap to add 5 MPa of stress there', '#vA': 'Map of slip rate on the fault plane', '#pause': 'Pause', '#reset': 'Restart', '#view': 'Show shear stress',
  '#fN': 'Drag to repaint. The run continues', '#fA': 'Map of frictional heterogeneity. Drag to repaint it', '#pre': 'Sample layouts', '#q': 'Quantity to paint', '#val': 'Value', '#size': 'Brush radius', '#fill': 'Fill the whole fault', '#undo': 'Undo',
  '#amp': 'Random variation', '#len': 'Patch size', '#dice': 'New random pattern', '#more': 'Springs and loading', '#vpl': 'Plate rate', '#H': 'Layer thickness H', '#eta': 'Radiation damping', '#moreN': 'Changing H restarts the run. Radiation damping is given relative to μ/2Vs.',
  '#wT': 'Slip rate through time', '#wN': 'Same horizontal position as above. Older toward the bottom; circles mark hypocenters', '#wA': 'Slip rate with position along strike on the horizontal axis and computation progress on the vertical axis', '#cT': 'Earthquakes', '#cA': 'Mw against time in years', '#gT': 'Frequency–magnitude', '#gN': 'Number at or above Mw', '#gA': 'Cumulative number against Mw',
  '法線応力 σ': 'Normal stress σ', '臨界すべり量 Dc': 'Characteristic slip distance Dc', '法線応力': 'σ', '{0}の分布': '{0}',
  '負(赤紫)は速度弱化で、固着して地震を起こします。正(青緑)は速度強化で、安定してすべります。すべり速度の図の白い線は、その境目です。': 'Negative values (magenta) are velocity-weakening: the fault locks and produces earthquakes. Positive values (teal) are velocity-strengthening: it creeps stably. The white line on the slip-rate map marks the boundary.',
  '大きいところほど強く固着し、応力降下量も大きくなります。': 'Where it is higher, the fault locks more strongly and the stress drop is larger.', '小さいところほど、小さな核から地震が始まります。大きいところは、破壊の広がりを妨げます。': 'Where it is small, earthquakes start from a small nucleus. Where it is large, it hinders rupture growth.',
  '速度弱化の領域がないので、地震は起きません。': 'There is no velocity-weakening area, so no earthquakes will occur.', '破壊の先端に並ぶブロックは、最少で{0}個です(目安は3個以上)。': 'The rupture front is resolved by at least {0} blocks (3 or more is the target).',
  '破壊の先端に並ぶブロックは、最少で{0}個です。3個を大きく下回ると、破壊が滑らかに広がらず、結果が正しくなくなります。Dcを大きくするか、σを小さくしてください。': 'The rupture front is resolved by only {0} blocks in places. Well below 3, rupture no longer spreads smoothly and the result is not reliable. Increase Dc or reduce σ.',
  '大小いろいろ': 'Mixed sizes', '1つ': 'One', '2つ並べる': 'Two', '繰り返し地震': 'Repeaters', '帯': 'Band', 'ランダム': 'Random', 'ゆっくり': 'Slow', 'ふつう': 'Normal', '速い': 'Fast', '一時停止': 'Pause', '再生': 'Play', '停止中': 'Paused',
  ' 固着': ' locked', ' 安定すべり': ' creeping', '固着': 'Locked', 'プレート速度': 'Plate rate', '1 m/s': '1 m/s', 'せん断応力(定常すべりとの差)': 'Shear stress (relative to steady creep)', 'すべり速度': 'Slip rate', '{0} cm/年': '{0} cm/yr',
  '年': 'yr', '{0}年': '{0} yr', '地震 Mw{0}': 'Earthquake Mw {0}', 'ゆっくりすべり': 'Slow slip', '静かな期間': 'Quiet period', '最大すべり速度 {0} m/s': 'Maximum slip rate {0} m/s', '実際の{0}倍の速さで表示中': 'Shown at {0}× real speed', '1秒で約{0}日ぶん進行中': 'About {0} days per second', '1秒で約{0}年ぶん進行中': 'About {0} years per second',
  '{0}回、最新は{1}年のMw{2}': '{0} so far. Latest: Mw {2} at {1} yr', 'まだありません': 'None yet', '計算を始められませんでした。ページを読み込み直してください。': 'The simulation could not start. Please reload the page.',
  '#art': `<section><h2>What to look for</h2>
<ul><li><b>Mixed sizes</b>: the two large locked patches rupture together in the first earthquake. After that, the right one ruptures every 15–18 years, and the left one follows 2–5 years later.</li>
<li><b>Two</b>: after the first earthquake, the patches rupture separately, 2–11 years apart. If you paint a bridge between them with a−b = −0.010, they rupture together every time, at about Mw 7.4.</li>
<li><b>Repeaters</b>: the two small patches on the right, surrounded by creep, produce earthquakes of about Mw 6.0 every 5–6 years. The interval becomes slightly shorter after a large earthquake.</li>
<li><b>Band</b>: because normal stress varies, some ruptures break the whole band and others stop partway.</li>
<li><b>Random</b>: a−b is distributed randomly. Use “New random pattern” to try another one.</li></ul></section>
<section><h2>Equations</h2>
<div class="eq">m ∂V/∂t = k<sub>c</sub> Σ(u<sub>nb</sub> − u) + k<sub>p</sub>(V<sub>pl</sub>t − u) − τ<sub>f</sub> − ηV<br>τ<sub>f</sub> = σ [ f<sub>0</sub> + a <i>ln</i>(V/V<sub>0</sub>) + b <i>ln</i>(V<sub>0</sub>θ/D<sub>c</sub>) ]<br>∂θ/∂t = 1 − Vθ/D<sub>c</sub></div>
<p>This is the spring-block model of Burridge and Knopoff (1967), extended in both directions of the fault plane and combined with rate-and-state friction (aging law). Each block is connected to its four neighbors by springs k<sub>c</sub> and pulled by plate motion through another spring k<sub>p</sub>. Inertia is included, so rupture propagates as a wave.</p>
<p>Blocks are 500 m on a side. Treating the medium as an elastic layer of thickness H resting on the fault gives, per unit area, m = ρH, k<sub>c</sub> = μH/Δx², and k<sub>p</sub> = μ/H (μ = 30 GPa, ρ = 2700 kg/m³, b = 0.016).</p>
<p>Coarse blocks can slip one at a time. Here at least three blocks span the zone at the rupture front where friction weakens, so rupture spreads smoothly. A very weak damping on the velocity difference between neighbors removes oscillations one or two blocks wide.</p></section>
<section><h2>Keeping it light</h2>
<ul><li>Friction and inertia are solved implicitly, and the springs between neighbors explicitly. The equation for one block has a closed-form solution in terms of the Wright omega function, so each step needs only one pass over the blocks.</li>
<li>The time step adapts from about 0.06 seconds during earthquakes to between hours and days in quiet periods. In quiet periods, apparent mass is added, by an amount that does not affect the motion, to allow longer steps.</li>
<li>The solver is a 5 KB WebAssembly module, with no external libraries. It stops when it is off screen. (<a href="bk.c">Solver source</a>)</li></ul></section>
<section><h2>Verification</h2>
<div class="scroll"><table><thead><tr><th>Quantity</th><th>This solver</th><th>Compared with</th></tr></thead><tbody>
<tr><td>Recurrence interval, uniform fault</td><td>118.1 yr</td><td>118.5 yr (single-block equation solved to high accuracy with a different method)</td></tr>
<tr><td>Slip per event and peak slip rate, same case</td><td>9.38 m, 1.55 m/s</td><td>9.40 m, 1.55 m/s (as above)</td></tr>
<tr><td>First earthquake with one locked patch</td><td>2.64 yr, Mw 7.47</td><td>2.64 yr, Mw 7.48 (250 m blocks)<br>2.64 yr, Mw 7.46 (time step roughly halved)</td></tr>
</tbody></table></div>
<p>On a heterogeneous fault, small differences grow with every earthquake. Even with one locked patch, the time of the second earthquake ranged from 23 to 29 years depending on block size and time step. Look at the tendencies in magnitude and recurrence, not at the timing or order of individual events.</p></section>
<section><h2>Limits</h2>
<ul><li>Force is passed directly only to neighboring blocks. Stress changes carried over long distances through the surrounding elastic medium are not included.</li>
<li>Slip has a single direction, and the edges of the fault are free.</li>
<li>The first earthquake is affected by the uniform initial conditions.</li>
<li>The values were chosen for illustration and do not represent a particular region.</li></ul></section>
<section><h2>References</h2>${REFS}</section>`,
} }[document.documentElement.dataset.lang] || {};
const tx = (ja, ...v) => (WORDS[ja] ?? ja).replace(/\{(\d)\}/g, (_, i) => v[i]);
for (const e of document.querySelectorAll('[data-t]')) if (WORDS['#' + e.dataset.t]) e.innerHTML = WORDS['#' + e.dataset.t];
for (const e of document.querySelectorAll('[data-ta]')) if (WORDS['#' + e.dataset.ta]) e.setAttribute('aria-label', WORDS['#' + e.dataset.ta]);
