/* 言葉の切り替え。サイトのビルドが <html data-lang="en"> か data-lang="plain" をつけたときだけ、日本語を置きかえる。
   # で始まるものは、index.html で data-t(中身)か data-ta(aria-label)に書いた名前。ほかは、app.js の中の日本語そのもの */
const part = q => document.querySelector(q)?.outerHTML ?? '', EQS = part('.eq'), RAD = part('#rad'), REFS = part('.ref'), F = k => part(`[data-f=${k}]`);      // 式、表、文献は、日本語のページのものを使う
const swap = (s, m) => Object.entries(m).reduce((a, [k, v]) => a.replaceAll(k, v), s);
const WORDS = {
plain: {
  '#head': '<h1><span>地震の揺れは、</span><span>震源の近くと遠くで</span><span>どう違うか</span></h1><p>地震の波を、震源の近くで大きい部分、遠くまで届く部分、その中間の部分に分けて計算しています。4枚の図は同じ時刻で、色の濃さが動いた大きさです。▼を動かすと、その場所の揺れ方がグラフに出ます。</p>',
  '合計': '全部を足したもの', '近地項': '近くで大きい部分', '中間項': '中間の部分', '遠地項': '遠くまで届く部分', '#tag1': '近く', '#tag2': '中間', '#tag3': '遠く',
  '横ずれ': '横ずれ', '逆断層': '逆断層', '正断層': '正断層', '爆発': '爆発', 'シングルフォース': '1つの力', '片側パルス': '1回だけ押す', '往復(地すべり)': '地すべり', '#shA': '力のかかり方', 'この震源では0': 'この揺れ方では0',
  '東': '東', '西': '西', '北': '北', '南': '南', '上': '上', '下': '下', ' 秒': ' 秒', '{0} 秒': '{0} 秒', '再生': '再生', '一時停止': '一時停止', '#tA': '時刻',
  '#s1': '見るもの', '変位': '動いた大きさ', '速度': '動く速さ', '加速度': '揺れの強さ', '大きさ': '大きさ', '動径方向': '離れる向き', '接線方向': '横向き', '面外方向': '手前と奥',
  '動径方向(震源から外向き)': '震源から離れる向きの動き(下は近づく向き)', '接線方向(面内)': '横向きの動き', '面外方向(図の面に垂直)': '図の手前と奥の動き', '#s2': '見る面', '水平面': '上から見る', '東西の断面': '東西に切る', '南北の断面': '南北に切る',
  '#wT': '▼の場所の揺れ方', '震源から{0} km({1} {2}、{3} {4} km)': '震源から{0} km({1}へ{2}、{3}へ{4} km)', '#gA': '▼の場所の揺れ方を、近くで大きい部分、中間の部分、遠くまで届く部分、全部を足したものに分けたグラフ', 'いまの値': 'いまの値',
  '揺れが終わったあとも、{0}の変位が残ります。近地項と中間項の和です。': '揺れが終わっても、地面は元の場所に戻らず、{0}ずれたままになります。', '力が働かなくなるので、揺れが終わると変位は0に戻ります。': '力がかからなくなるので、揺れが終わると地面は元の場所に戻ります。', '灰色の帯は、P波とS波の到着のあいだです。': '灰色の帯は、P波が届いてからS波が届くまでの間です。',
  '#dT': '離れると、どのくらい弱くなるか', '#dN': '▼の方向での、いちばん大きい値。左右に動かすと、▼の距離が変わります(4枚の図の範囲まで)', '#dA': '震源からの距離と、それぞれの部分のいちばん大きい値の関係',
  '観測点の距離は、S波の波長(β×T = {0} km)の{1}倍です。': '▼の距離は、S波のひと揺れの長さ({0} km)の{1}倍です。', '観測点の距離は、P波の波長(α×T = {0} km)の{1}倍です。': '▼の距離は、P波のひと揺れの長さ({0} km)の{1}倍です。',
  'この方向では、{0} kmより近いと、近地項と中間項の和が遠地項より大きくなります。': 'この方向では、{0} kmより近いと、遠くまで届く部分よりも、ほかの2つを足したもののほうが大きくなります。', 'この方向では、図の範囲のどこでも、近地項と中間項の和が遠地項より大きくなります。': 'この方向では、グラフの範囲のどこでも、遠くまで届く部分よりも、ほかの2つを足したもののほうが大きくなります。', 'この方向では、図の範囲のどこでも、遠地項のほうが大きくなります。': 'この方向では、グラフの範囲のどこでも、遠くまで届く部分がいちばん大きくなります。',
  '#s3': '地震の起こり方', '力の最大値': '力の大きさ', 'Mw': 'マグニチュード', '#T': '続く時間', 'Mw{0}の地震の平均的な長さは{1}秒程度です。': 'マグニチュード{0}の地震では、平均{1}秒程度です。', '#Tf': 'この長さにする', '衝突や重りの落下のように、外から一方向に加わる力です。': '重い物が落ちたときのように、外から1回だけ押す力です。', '地すべりでは、加速から減速に移るときに力の向きが逆になり、力積の合計は0になります。向きの設定は前半のもので、すべる向きの反対です。': '地すべりが地面を押す力は、すべり出すときと止まるときで、向きが逆になります。下の向きは、すべり出すときのものです。',
  '走向': '断層の向き', '傾斜': '断層の傾き', 'すべり角': 'ずれる向き', '方位': '押す方角', '上向きの傾き': '上向きの角度', '#bA': '震源から見て、押される方向(黒)と引かれる方向(白)', '#s4': '図の広さと地下の岩盤', '#R': '図の広さ', '#a': 'P波の速さ', '#k': 'P波はS波の何倍速いか', '#rho': '岩盤の重さ(密度)',
  '{0}の分布。押した場所に観測点が動く': '{0}の図。押した場所に▼が動く', '矢印キーで観測点を動かせます': '矢印キーで▼を動かせます',
  '#art': `<section><h2>わかること</h2>
<ul><li><b>震源に近いほど、ちがう揺れが混ざる</b>: 離れた場所で記録される地震の波は、ほとんどが「遠くまで届く部分」です。震源の近くでは、ほかの2つの部分も大きくなります。この2つは、離れると急に弱くなります。距離が2倍になると、遠くまで届く部分は2分の1、ほかの2つは4分の1になります。</li>
<li><b>S波が届く前から、地面が動く</b>: 「近くで大きい部分」は、P波が届いたときに始まり、S波が通り過ぎるまで、ゆっくり大きくなります。</li>
<li><b>揺れのあとに、ずれが残る</b>: 遠くまで届く部分は、揺れが終わると0に戻ります。ほかの2つを足したものは0に戻らず、地面はずれたままになります。大きい地震のあとに、土地の位置が動いたり、高さが変わったりするのは、このためです。</li>
<li><b>ゆっくりした地震ほど、近くの部分が目立つ</b>: 地震の大きさを変えずに続く時間を2倍にすると、遠くまで届く部分は半分に弱まります。残るずれの大きさは変わりません。</li>
<li><b>爆発と1つの力</b>: 爆発では「近くで大きい部分」が0になり、S波も出ません。重い物の落下や地すべりのように、1つの力が地面を押すときは、「中間の部分」がありません。</li></ul></section>
<section><h2>計算のしかた</h2>
<p>どこまでも同じ岩盤が続いているとして、その中の1点で地震が起きたときの揺れを計算しています。この場合の答えは、数式で正確にわかっています(Aki and Richards, 2002)。その式を、離れたときの弱まり方で3つに分けました。式の導き方は、日本語版と英語版に載せています。</p>
<p>別の方法で計算した答えと比べて、一致することを確かめました。</p></section>
<section><h2>結果を見るときの注意</h2>
<ul><li>本物の断層には広がりがありますが、ここでは1つの点とみなしています。そのため、断層のすぐ近くの本物の揺れとは違います。</li>
<li>地表や、地下の岩盤の重なり方は入れていません。地表での揺れは、これより複雑で大きくなります。</li>
<li>続く時間の目安は、たくさんの地震の平均です(Duputel et al., 2013)。地震によって大きく違います。</li></ul></section>
<section><h2>参考にした文献</h2>${REFS}</section>`,
},
en: {
  '#head': '<h1><span>Wavefield from a Point Source:</span> <span>Near-, Intermediate-,</span> <span>and Far-Field Terms</span></h1><p>The waves from a point source, split into near-, intermediate-, and far-field terms. The four maps share one moment in time and one color scale. The solid circle is the P front and the dashed circle is the S front. Move the station (▼) to see the waveforms there.</p>',
  '合計': 'Total', '近地項': 'Near-field', '中間項': 'Intermediate', '遠地項': 'Far-field', '横ずれ': 'Strike-slip', '逆断層': 'Reverse', '正断層': 'Normal', '爆発': 'Explosion', 'シングルフォース': 'Single force', '片側パルス': 'One-sided pulse', '往復(地すべり)': 'Two-sided (landslide)', '#shA': 'Force history', 'この震源では0': 'Zero for this source',
  '東': 'E', '西': 'W', '北': 'N', '南': 'S', '上': 'Up', '下': 'Down', ' 秒': ' s', '{0} 秒': '{0} s', '再生': 'Play', '一時停止': 'Pause', '#tA': 'Time',
  '#s1': 'Quantity shown', '変位': 'Displacement', '速度': 'Velocity', '加速度': 'Acceleration', '大きさ': 'Magnitude', '動径方向': 'Radial', '接線方向': 'Transverse', '面外方向': 'Out of plane',
  '動径方向(震源から外向き)': 'Radial (positive away from the source)', '接線方向(面内)': 'Transverse (in plane)', '面外方向(図の面に垂直)': 'Out of plane', '#s2': 'Plane shown', '水平面': 'Horizontal', '東西の断面': 'E–W section', '南北の断面': 'N–S section',
  '#wT': 'Waveforms at the station', '震源から{0} km({1} {2}、{3} {4} km)': '{0} km from the source ({1} {2}, {3} {4} km)', '#gA': 'Waveforms at the station, split into near-field, intermediate, and far-field terms and their total', 'いまの値': 'Value now',
  '揺れが終わったあとも、{0}の変位が残ります。近地項と中間項の和です。': 'A displacement of {0} remains after the shaking ends. It is the sum of the near-field and intermediate terms.', '力が働かなくなるので、揺れが終わると変位は0に戻ります。': 'The force has ended, so the displacement returns to zero.', '灰色の帯は、P波とS波の到着のあいだです。': 'The gray band is the time between the P and S arrivals.',
  '#dT': 'Decay with distance', '#dN': 'Peak values in the direction of the station. Drag sideways to change its distance, within the map range', '#dA': 'Peak value of each term against distance from the source',
  '観測点の距離は、S波の波長(β×T = {0} km)の{1}倍です。': 'The station is {1} S wavelengths away (β×T = {0} km). ', '観測点の距離は、P波の波長(α×T = {0} km)の{1}倍です。': 'The station is {1} P wavelengths away (α×T = {0} km). ',
  'この方向では、{0} kmより近いと、近地項と中間項の和が遠地項より大きくなります。': 'In this direction, the near-field and intermediate terms together exceed the far-field term within {0} km.', 'この方向では、図の範囲のどこでも、近地項と中間項の和が遠地項より大きくなります。': 'In this direction, the near-field and intermediate terms together exceed the far-field term over the whole range plotted.', 'この方向では、図の範囲のどこでも、遠地項のほうが大きくなります。': 'In this direction, the far-field term is the larger one over the whole range plotted.',
  '#s3': 'Source', '力の最大値': 'Peak force', '#T': 'Duration T', 'Mw{0}の地震の平均的な長さは{1}秒程度です。': 'An Mw {0} earthquake lasts about {1} s on average.', '#Tf': 'Use this duration', '衝突や重りの落下のように、外から一方向に加わる力です。': 'An external force in one direction, as in an impact or a weight drop.', '地すべりでは、加速から減速に移るときに力の向きが逆になり、力積の合計は0になります。向きの設定は前半のもので、すべる向きの反対です。': 'In a landslide, the force reverses as acceleration turns to deceleration, and its total impulse is zero. The direction set below is that of the first half, opposite to the sliding.',
  '走向': 'Strike', '傾斜': 'Dip', 'すべり角': 'Rake', '方位': 'Azimuth', '上向きの傾き': 'Upward tilt', '#bA': 'Focal sphere, lower hemisphere', '#s4': 'Range and medium', '#R': 'Map range', '#a': 'P velocity', '#k': 'Vp/Vs', '#rho': 'Density',
  '{0}の分布。押した場所に観測点が動く': '{0} map. Press to move the station there', '矢印キーで観測点を動かせます': 'Use the arrow keys to move the station',
  '#art': `<section><h2>What to look for</h2>
<ul><li><b>Displacement before S</b>: The near-field term starts at the P arrival and grows until the S wave has passed. Part of the intermediate term also travels at the P velocity. So even due north, on a P node, the ground moves before S arrives. At 15 km with the initial settings, this reaches 27% of the peak displacement, in the direction opposite to the S wave.</li>
<li><b>Displacement that remains</b>: The far-field term follows the time derivative of the moment, so it returns to zero. The permanent displacement is the sum of the near-field and intermediate terms, and falls off as the square of distance. For a fault, the two have opposite signs. With α/β = 1.73, the size of their sum is 44% of the near-field term in the radial component and 17% in the transverse component.</li>
<li><b>Duration</b>: Doubling the duration at the same Mw halves the far-field peak and leaves the permanent displacement unchanged. The region where the near-field and intermediate terms together exceed the far-field term doubles in radius. This radius is proportional to β×T, the S wavelength, and does not change with Mw alone.</li>
<li><b>Direction</b>: For a strike-slip fault in the horizontal plane, 22.5° from strike, the near-field and intermediate terms together exceed the far-field term within 1.2 times β×T. At 45°, on a node of the far-field S wave, this extends to 7.7 times.</li>
<li><b>Velocity and acceleration</b>: Each differentiation raises the share of the far-field term. At 22.5°, the boundary is at 1.2 times β×T for displacement, 0.74 for velocity, and 0.48 for acceleration.</li>
<li><b>Explosion and single force</b>: For an isotropic explosion, the near-field term cancels to zero and no S wave is radiated. A single force has no intermediate term.</li></ul></section>
<section><h2>Equations</h2>
<p>The page uses the analytical solution for a point source in a homogeneous, isotropic, unbounded medium. The moment-tensor solution (Eq. 4.29 of Aki and Richards, 2002) is split into three terms by its dependence on distance r.</p>
${swap(EQS, { 近地項: 'Near-field', 中間項: 'Intermediate', 遠地項: 'Far-field' })}
<p>α and β are the P and S velocities, ρ is density, and M<sub>0</sub>(t) is the moment released by time t. A gives the dependence on direction. Let m be the moment tensor divided by the seismic moment, and γ the unit vector from the source to the station. The radial component of A is γ·mγ, and the transverse component is the part of mγ perpendicular to γ, each multiplied by the number below (for a source with no volume change).</p>
${swap(RAD, { 近地項: 'Near-field', 中間項: 'Intermediate', 遠地項: 'Far-field', '(P波)': ' (P)', '(S波)': ' (S)', 動径方向: 'Radial', 接線方向: 'Transverse' })}
<p>The near-field term contains r<sup>−4</sup>, but the integral runs from the P time to the S time and widens with distance. Its peak displacement therefore decays as r<sup>−2</sup>.</p>
<p>The moment rate has the form sin⁴(πt/T), and its integrals and derivatives are evaluated in closed form.</p>
<p>The single force (Eq. 4.23) can be a one-sided pulse or a two-sided one. The one-sided pulse has the same shape as the moment rate. The two-sided one represents a landslide, whose mass starts and ends at rest, so the total impulse is zero (Kawakatsu, 1989). In both cases the displacement returns to zero once the force ends.</p></section>
<section><h2>Derivation</h2>
<p>The near-field term already appears in the single-force solution. The intermediate term arises from the differentiation that turns single forces into couples. The steps below start from the equation of motion and follow Chapter 4 of Aki and Richards (2002).</p>
<details id="how"><summary>Steps</summary>
<h3>1. Split the force into P and S parts</h3>
<p>Let a force F(t) act at the origin in the direction of the unit vector <b>e</b>. Bold symbols are vectors. The equation of motion is</p>
${F('eom')}
<p>With ∇²(1/r) = −4πδ(<b>x</b>), the force separates into a gradient and a curl.</p>
${F('split')}
<p>Writing the displacement as <b>u</b> = ∇φ + ∇×<b>ψ</b> gives one wave equation for P and one for S, with α² = (λ+2μ)/ρ and β² = μ/ρ.</p>
${F('wave')}${F('wave2')}
<h3>2. Solve the wave equations</h3>
<p>The right-hand sides fill all of space, not just the origin. Waves from a sphere of radius ατ around the station arrive with a delay τ, so the solution is a sum over all τ.</p>
<p>The average of 1/r over such a sphere equals its value at the center when the origin lies outside (ατ &lt; r). When the origin lies inside, the average does not depend on the station position. The right-hand sides contain the gradient of 1/r, so the part with ατ &gt; r vanishes and the integral stops at r/α. The same holds for S.</p>
${F('pot')}${F('pot2')}
<h3>3. Single-force solution</h3>
<p>Now evaluate ∇φ + ∇×<b>ψ</b>. The parts with two derivatives of 1/r have the same form for φ and <b>ψ</b> but opposite signs. Only the difference of the two integrals remains, from r/α to r/β, and this is the near-field term. Differentiating the upper limits gives the far-field term (Eq. 4.23). <b>γ</b> is the unit vector from the source to the station.</p>
${F('force')}
<h3>4. From forces to couples</h3>
<p>Faults and explosions are represented by pairs of opposite forces a small distance apart. Their displacement is the derivative of the solution in step 3 with respect to the position of the force, which is minus the derivative with respect to the position of the station. G<sub>np</sub>∗M<sub>pq</sub> is the n component of the step 3 solution, with the force replaced by M<sub>pq</sub>(t) in the p direction.</p>
${F('mt')}
<h3>5. Sort by where the derivative acts</h3>
<p>The derivative acts on every factor of each product, which gives parts with different dependence on distance. The numbers are the radial and transverse coefficients, for a source with no volume change.</p>
<div class="scroll" id="der"><table><thead><tr><th>Derivative acts on</th><th>Distance</th><th>Goes into</th><th>Coefficients</th></tr></thead><tbody><tr><th>r<sup>−3</sup> and direction in the near-field term</th><td>r<sup>−4</sup></td><td>Near-field</td><td>9, −6</td></tr><tr><th>Integral limits in the near-field term</th><td>r<sup>−2</sup></td><td>Intermediate</td><td>P 2, −1<br>S −2, 1</td></tr><tr><th>r<sup>−1</sup> and direction in the far-field term</th><td>r<sup>−2</sup></td><td>Intermediate</td><td>P 2, −1<br>S −1, 2</td></tr><tr><th>Arrival time in the far-field term</th><td>r<sup>−1</sup></td><td>Far-field</td><td>P 1, 0<br>S 0, 1</td></tr></tbody></table></div>
<p>Rows 2 and 3 add up to (4, −2) for P and (−3, 3) for S, as in the table under Equations. The intermediate term comes from both the near-field and the far-field terms of the single force. In the far-field term the derivative acts on time, which brings in the moment rate and the cube of the velocity.</p>
<h3>6. Permanent displacement</h3>
<p>After the shaking, M<sub>0</sub>(t) is constant and the near-field integral becomes M<sub>0</sub>r²(1/β² − 1/α²)/2. Multiplied by r<sup>−4</sup>, it decays as r<sup>−2</sup>, like the intermediate term. The far-field term is zero, so the remaining displacement is as follows, where ⊥ marks the part perpendicular to <b>γ</b>.</p>
${F('last')}
</details></section>
<section><h2>Checks</h2>
<ul><li>The single-force solution agrees with numerical integration of the convolution, to about 10<sup>−14</sup> of the peak for both pulse shapes.</li>
<li>The moment-tensor solution agrees with force couples built by differencing the single-force solution, to within 2×10<sup>−8</sup> of the peak.</li>
<li>The total displacement satisfies the elastic wave equation (checked by finite differences, residual 3.5×10<sup>−4</sup> or less).</li>
<li>The permanent displacement agrees with the static elastic solution (derivative of the Kelvin solution).</li>
<li>Steps 1 to 6 of the derivation were checked with a computer algebra system. The two sides agree in every step.</li></ul></section>
<section><h2>Limits</h2>
<ul><li>The source is a point. The region where the near-field and intermediate terms are large, about β×T, is comparable to the size of the fault. Real records very close to a fault depend strongly on its extent and on how the rupture propagates.</li>
<li>There is no ground surface, layering, or attenuation, so surface reflections and surface waves do not appear.</li>
<li>The typical duration comes from an empirical relation proportional to the cube root of the moment (Duputel et al., 2013). Individual earthquakes vary widely.</li></ul></section>
<section><h2>References</h2>${REFS}</section>`,
} }[document.documentElement.dataset.lang] || {};
const tx = (ja, ...v) => (WORDS[ja] ?? ja).replace(/\{(\d)\}/g, (_, i) => v[i]);
for (const e of document.querySelectorAll('[data-t]')) if (WORDS['#' + e.dataset.t]) e.innerHTML = WORDS['#' + e.dataset.t];
for (const e of document.querySelectorAll('[data-ta]')) if (WORDS['#' + e.dataset.ta]) e.setAttribute('aria-label', WORDS['#' + e.dataset.ta]);
