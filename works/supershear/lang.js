/* 言葉の切り替え。サイトのビルドが <html data-lang="en"> か data-lang="plain" をつけたときだけ、日本語を置きかえる。
   # で始まるものは、index.html で data-t(中身)か data-ta(aria-label)に書いた名前。ほかは、プログラムの中の日本語そのもの */
const WORDS = {
plain: {
  '#head': '<h1><span style="display:inline-block">断層の割れが、</span><span style="display:inline-block">地震の波を</span><span style="display:inline-block">追いこす瞬間</span></h1><p>地震は、断層の割れ目が広がることで起きます。割れ目はふつう、自分の出した揺れ(S波)より遅く広がりますが、追いこすこともあります。その瞬間を、いまこの端末で計算しています。</p>',
  '#aWave': '断層のまわりの揺れ。茶色が押し引きの波(P波)、青が横揺れの波(S波)', '#capS': '断層にかかる力(MPa)<br>丸は、割れ目より先に進む力の山', '#paint': '力のかかり方を描く', '#aStress': '断層にかかる力',
  '#capT': '断層がずれる速さ(下へ行くほど、あとの時刻)<br>色が濃いほど速い。白丸は、別の方法で計算した答え', '#aSt': '横が場所、縦が時刻。断層がずれる速さ', '#aTime': '表示する時刻',
  '#pause': '一時停止', '#jump': '追いこす瞬間へ', '#mode': '力の増減で見る',
  '#r1': '先頭の速さ(S波の何倍か)', '{0} Vs': '{0}倍', '#r2': '先にできた割れ目', '#r3': 'もとの割れ目との距離',
  '#S': '割れにくさ(S比) <output id="So">0.80</output>', '#Sp': '断層が割れるまでに、あとどれくらい力が要るかを表す数です。小さいほど、もう少しで割れる状態です。上の「断層にかかる力」の図では、力のかかり方を指で描いて試せます。',
  '#grp': '場所による揺れの違いを比べる', '#wait': '計算が終わると、A組とB組の違いをここに表示します。', '#gA': 'A組に置く', '#gB': 'B組に置く', '#undo': '1つ戻す',
  '#aMap': '揺れの強さの地図と、置いた地震計', '#tap': '図を押すと地震計が置かれ、もう一度押すと消えます。色が濃いところほど、強く揺れます。断層の上と下は同じ揺れになるので、片側だけに置きます。', '#aCmp': 'A組とB組の揺れの比較',
  '#sec1': `<h2>追いこせるかどうかの境目は、1.77</h2>
  <p>割れ目が広がると、その先に力の山ができます。力の山は、S波と同じ速さで進みます。</p>
  <p>この山の力が、断層が耐えられる限界に届くと、もとの割れ目より先の場所が、先に割れはじめます。こうして、割れ目がS波を追いこします。</p>
  <p>計算すると、割れにくさ(S比)が<b>1.77</b>より小さい断層で、これが起こりえます。<span id="need"></span></p>
  <p class="note">この1.77は、岩の伸び縮みのしかたが標準的な場合の値です。実際に追いこすかどうかは、断層の長さなどにもよります。</p>`,
  '#fig1': '割れ目の速さと、その先にできる力の山の高さ', '#aC1': '割れ目が速くなるほど、力の山が高くなるグラフ。いちばん右で1.775', '#fig2': '岩の性質(ポアソン比)による、境目の違い', '#aC2': 'ポアソン比0で1.03、0.25で1.775、0.45で2.70',
  '#sec2': `<h2>別の方法で計算しても、ほぼ同じ答えになった</h2>
  <p>計算がまちがっていないかを確かめるために、まったく別の方法でも同じ問題を解きました。画面の計算は、地面を50 mのマス目に区切る方法です。もう1つは、断層の面だけを細かく計算する方法です。</p>
  <p>どの場所がいつ割れるかを比べると、30 km先までの違いは、最大で0.012秒でした(追いこしが起きる9〜12 kmを除く)。</p>
  <p>苦手なのは、揺れのいちばん強いところです。本当の値より2割ほど、場所によっては25%ほど小さく出ます。</p>`,
  '#tab2': `<thead><tr><th>計算の方法</th><th>追いこす前の<br>違い(最大)</th><th>追いこした後の<br>違い(最大)</th><th>追いこした場所</th></tr></thead>
 <tbody><tr><td>断層の面だけ 25 m</td><td>基準</td><td>基準</td><td>10.25 km</td></tr><tr><td>マス目 100 m</td><td>0.027 s</td><td>0.048 s</td><td>10.00 km</td></tr><tr><td>マス目 50 m</td><td>0.012 s</td><td>0.008 s</td><td>10.40 km</td></tr><tr class="me"><td>この端末 50 m</td><td id="v1">計算中</td><td id="v2">計算中</td><td id="v3">計算中</td></tr></tbody>`,
  '#sec3': `<h2><span>割れにくい断層ほど、</span><span>追いこすまでに</span><span>長い距離が要る</span></h2>
  <p>割れにくさ(S比)を変えて、どこで追いこすかを調べました。S比が大きいほど、追いこすまでの距離が長くなります。</p>
  <p>昔から使われている計算式と比べると、S比が0.8と0.9ではほぼ同じでした。1.2では、計算式の答えの7割くらいの距離で追いこしました。</p>
  <p>S比が0.6以下のときは、離れた場所が先に割れることはなく、割れ目の先頭がそのまま速くなって、S波を追いこします。</p>`,
  '#fig3': '追いこすまでの距離(割れ目が広がりはじめる長さの何倍か)', '#aC3': 'S比に対する、追いこすまでの距離。計算はS比1.2で36、計算式は53', '#nums': '数字で見る', '#note3': '縦の目盛りは、同じ幅ごとに同じ倍率で増えます。計算式は Lu ほか (2009) にのっているものです。',
  '#sec4': `<h2>本物の地震と違うところ</h2><ul>
  <li>断層の奥行きが、どこまでも続くことにしています。本物の断層には幅の限りがあるので、これより追いこしにくくなります。</li>
  <li>地面の表面はなく、岩はどこも同じ性質だとしています。</li>
  <li>断層のまわりの岩が壊れることや、ずれたあとに断層がまたくっつくことは、入れていません。</li>
  <li>断層に端がないので、割れが止まりません。S比0.8では、最後に20 m以上もずれます。本物の地震では、割れは断層の端などで止まり、揺れもやがて収まります。</li></ul>`,
  '#refs': '参考にした論文',
  '計算中 {0}%': '計算中 {0}%', '破壊は{0}秒で右端(32 km)に到達。その10秒後の{1}秒まで計算しました。': '割れ目は{0}秒で右端(32 km)に着きました。その10秒後の{1}秒まで計算しました。', '(この端末では高速計算が使えないため、通常の計算で解きました)': '(この端末では速い計算が使えないので、ふつうの計算で解きました)',
  '破壊が右端(32 km)に届かないため、{0}秒で計算を終えました。': '割れ目が右端(32 km)まで届かないので、{0}秒で計算を終えました。',
  'マッハ角 {0}°': '波の先の角度 {0}°', 'daughter crack': '先にできた割れ目', '誕生した場所': '追いこした場所', 'P波(体積変化)': '押し引きの波(P波)', 'S波(回転)': '横揺れの波(S波)', 'せん断応力の増加': '力が増えたところ', '低下': '減ったところ',
  '強度 {0}': '割れる力 {0}', '動摩擦 {0}': 'すべる間の力 {0}', '初期応力 {0}': 'はじめの力 {0}', '{0} km、断層から{1} km': '{0} km、断層から{1} km',
  '遷移の前と後': '追いこす前と後', '断層に近い・遠い': '断層に近い・遠い', '重ねて比較': '重ねて比べる', '並べる FP': '断層に沿う揺れ', '並べる FN': '断層に直角な揺れ', '観測点を置いてください': '地震計を置いてください', '断層平行 FP': '断層に沿う揺れ', '断層直交 FN': '断層に直角な揺れ', '破壊の通過': '割れ目が通過',
  '縦線は震源からのP波とS波の到達時刻、茶色の丸は破壊が真横を通過した時刻です。右端に着いた10秒後まで描いています。振幅の縮尺は全観測点で共通です。': '縦の線は、P波とS波が届いた時刻です。茶色の丸は、割れ目が真横を通った時刻です。揺れの大きさの目盛りは、どの地震計も同じです。',
  '破壊が真横を通過した時刻でそろえました。太線が群の平均、細線が各観測点です。': '割れ目が真横を通った時刻でそろえました。太い線が組の平均、細い線が地震計1つずつです。', '最大値は2割ほど小さく出ることがあります。': 'いちばん強い揺れは、2割ほど小さく出ることがあります。',
  '計算が終わると、A群とB群の違いをここに表示します。': '計算が終わると、A組とB組の違いをここに表示します。',
  '<thead><tr><th>中央値と範囲</th><th class="gA">A群({0}点)</th><th class="gB">B群({1}点)</th></tr></thead><tbody>': '<thead><tr><th>真ん中の値と範囲</th><th class="gA">A組({0}か所)</th><th class="gB">B組({1}か所)</th></tr></thead><tbody>',
  'FPの最大(m/s)': '断層に沿う揺れの最大(m/s)', 'FNの最大(m/s)': '断層に直角な揺れの最大(m/s)', 'FP ÷ FN': '沿う揺れ ÷ 直角な揺れ', '破壊速度(÷Vs)': '割れ目の速さ(S波の何倍か)',
  '{0}点は、計算時間内に破壊が通過しきらないので、平均と表から外しました。': '{0}か所は、計算が終わるまでに割れ目が通りきらないので、平均と表から外しました。', 'A群とB群の両方に観測点を置くと、違いを比べられます。': 'A組とB組の両方に地震計を置くと、違いを比べられます。',
  '{0}はB群がA群の{1}倍': '{0}はB組がA組の{1}倍', '{0}はA群がB群の{1}倍': '{0}はA組がB組の{1}倍', '{0}は両群でほぼ同じ': '{0}はどちらもほぼ同じ', '中央値で比べると、{0}、{1}、{2}です。': '真ん中の値で比べると、{0}、{1}、{2}です。', '断層平行(FP)の最大速度': '断層に沿う揺れの強さ', '断層直交(FN)': '断層に直角な揺れの強さ', '両者の比 FP÷FN': '沿う揺れ÷直角な揺れ',
  '{0} 秒に誕生': '{0} 秒にできた', '誕生したときの先行': 'できたときの距離', '先頭がそのまま加速': '先頭がそのまま速くなった',
  '応力の島': '力の強い場所をつくる', '応力の谷': '力の弱い場所をつくる', '描き終えて走らせる': 'この力で割ってみる', '初期応力を描く': '力のかかり方を描く', 'すぐ追い越す': 'すぐ追いこす', '追い越せない': '追いこせない',
  'いま選んでいるS = {0}なら、{1} Vsまで加速した時点で、この理想化ではピークが強度に届きます。': 'いま選んでいるS比は{0}です。割れ目の速さがS波の{1}倍になると、力の山が限界に届く計算です。', 'いま選んでいるS = {0}はこれを上回るので、一様な応力ではピークが強度に届きません。': 'いま選んでいるS比は{0}で、これより大きいので、力の山は限界に届きません。',
  'レイリー波速度': 'ふつうの割れの上限', 'いまのS = {0}': 'いまのS比 {0}', 'v={0}Vs 境界積分法 {1} / 解析解 {2}': 'S波の{0}倍 別の計算 {1} / 式の答え {2}', '線: 解析解': '線: 式の答え', '境界積分法': '別の計算', '破壊速度 ÷ Vs': '割れ目の速さ ÷ S波の速さ', 'Andrewsの近似式': '昔からの計算式',
  '<thead><tr><th>S</th><th>計算(÷Lc)</th><th>近似式(÷Lc)</th><th>計算(km)</th></tr></thead><tbody>': '<thead><tr><th>S比</th><th>今回の計算(倍)</th><th>昔からの計算式(倍)</th><th>今回の計算(km)</th></tr></thead><tbody>',
},
en: {
  '#head': '<h1>Supershear Lab</h1><p>Your device is computing, right now, the moment a fault rupture overtakes its own S waves.</p>',
  '#aWave': 'Wave field on both sides of the fault. Brown is P waves and blue is S waves. Can be switched to stress change', '#capS': 'Shear stress on the fault (MPa)<br>The dot is the stress peak running ahead', '#paint': 'Draw the stress', '#aStress': 'Shear stress along the fault',
  '#capT': 'Slip rate over time (time runs downward)<br>Stronger color is faster. White dots: solution by another method', '#aSt': 'Slip rate, with distance across and time down', '#aTime': 'Time shown',
  '#pause': 'Pause', '#jump': 'Jump to the transition', '#mode': 'Show stress change',
  '#r1': 'Speed of the front', '#r2': 'Daughter crack', '#r3': 'Distance from main rupture',
  '#S': 'S ratio <output id="So">0.80</output>', '#Sp': 'S = (strength − initial stress) ÷ (initial stress − dynamic friction). A smaller S means the fault is closer to failure. You can also trace on the stress plot to run a rupture with any stress distribution you like.',
  '#grp': 'Compare two groups of stations', '#wait': 'When the run finishes, the difference between groups A and B appears here.', '#gA': 'Place in A', '#gB': 'Place in B', '#undo': 'Undo',
  '#aMap': 'Peak velocity map and station layout', '#tap': 'Tap the map to add a station, and tap it again to remove it. The background is peak velocity, with darker meaning higher. Vertical distance is exaggerated. The two sides of the fault are symmetric, so stations go on one side only.', '#aCmp': 'Velocity waveforms of groups A and B',
  '#sec1': `<h2>The threshold of 1.77 holds for a Poisson’s ratio of 0.25</h2>
  <p>I computed the height of the stress peak at the S-wave front from the analytical solution for a self-similar crack growing at constant speed. When the peak reaches the S ratio, the fault starts to break ahead of the main rupture.</p>
  <p>As the rupture speed approaches the Rayleigh wave speed (0.919 Vs), the limit is <b>1.775</b>, which reproduces the threshold of 1.77 given by Andrews. <span id="need"></span></p>
  <p>The limit depends on Poisson’s ratio. It is 1.98 for 0.30 and 2.20 for 0.35.</p>
  <p class="note">These values are for an idealized crack with a prescribed speed and no cohesive zone. Whether a spontaneous rupture actually makes the transition also depends on the fault length and the friction law.</p>`,
  '#fig1': 'Stress peak at the S-wave front (divided by stress drop) against rupture speed', '#aC1': 'Stress peak against rupture speed, reaching 1.775 at the Rayleigh wave speed', '#fig2': 'Threshold against Poisson’s ratio', '#aC2': '1.03 at a Poisson’s ratio of 0, 1.775 at 0.25, and 2.70 at 0.45',
  '#sec2': `<h2>A different method breaks the same place at the same time</h2>
  <p>This page uses a finite-difference method that divides the whole medium into a grid (50 m cells). To check it, I wrote a separate spectral boundary integral method that solves only the fault surface with an integral equation in the wavenumber domain (25 m cells). The two share only the material properties, the friction law, and the way the rupture is nucleated.</p>
  <p>With uniform stress at S = 0.8, rupture times differ by at most 0.012 s out to 30 km, excluding the 9–12 km range where the transition occurs. There, the birth positions differ by 0.15 km. Halving the grid size reduces the difference.</p>
  <p>The small damping in the finite-difference method was tuned at S = 0.8. In cases not used for tuning, rupture times differ by at most 0.007 s at S = 0.5. At S = 1.0 the maximum is 0.013 s before the transition and 0.049 s after it.</p>
  <p>Station records were compared with waveforms obtained by propagating the slip from the boundary integral method through a uniform medium with the exact solution. For the preset layouts, the root-mean-square difference is 0.03 m/s or less, up to 10 s after the rupture reaches the right edge. Sharp peaks are the weak point. On the 50 m grid, the peak at the Mach front comes out about 20% too small, and about 25% in some places.</p>
  <p class="note">The kernel of the boundary integral method agreed with the exact Laplace-transformed Rayleigh function to within one part in a billion at the three points checked. The white dots in the space-time plot above are the boundary integral solution (shown only for S = 0.8 with uniform stress).</p>`,
  '#tab2': `<thead><tr><th>Method</th><th>Max. diff.<br>before</th><th>Max. diff.<br>after</th><th>Born at</th></tr></thead>
 <tbody><tr><td>Boundary integral 25 m</td><td>ref.</td><td>ref.</td><td>10.25 km</td></tr><tr><td>Finite difference 100 m</td><td>0.027 s</td><td>0.048 s</td><td>10.00 km</td></tr><tr><td>Finite difference 50 m</td><td>0.012 s</td><td>0.008 s</td><td>10.40 km</td></tr><tr class="me"><td>Your device 50 m</td><td id="v1">running</td><td id="v2">running</td><td id="v3">running</td></tr></tbody>`,
  '#sec3': `<h2>Above S = 1, the transition distance came out shorter than the approximation based on Andrews</h2>
  <p>The plot shows where the daughter crack is born, divided by the critical length Lc. At S = 0.8 and 0.9 the results nearly match the approximation. At S = 1.2 the transition comes at 36 Lc, short of the 53 Lc it gives. The finite-difference method also gives a shorter distance at S = 1.0, 19.7 Lc against 21.5 Lc.</p>
  <p>Changing the speed of the nucleation front from 0.3 to 0.7 Vs moved the results at S = 1.0 and 1.2 by no more than 4%. Lu et al. (2009) report that dynamic nucleation makes the transition distance about 30–50% shorter than predictions based on quasi-static nucleation. Nucleation is dynamic here too, but I have not checked whether that accounts for the whole difference.</p>
  <p>At S = 0.3–0.6 no daughter crack appears, and the front itself passes the S-wave speed. The result at S = 0.7 depends on how the rupture is nucleated, so treat it as a guide only.</p>`,
  '#fig3': 'Transition distance ÷ critical length Lc (log scale)', '#aC3': 'Transition distance against S ratio. At S = 1.2 the computed value is 36 and the approximation gives 53', '#nums': 'Show the numbers',
  '#note3': 'The approximation is L = 9.8 (1.77 − S)<sup>−3</sup> Lc, as given in Lu et al. (2009). It is sometimes written with 9.8 in the denominator (for example, Eq. 2 in version 2 of the preprint <a href="https://arxiv.org/abs/1901.01771">arXiv:1901.01771</a>; I have not checked the published version). That form gives 0.11 Lc at S = 0.8, about two orders of magnitude away from the computation.',
  '#sec4': `<h2>What is left out</h2><ul>
  <li>Three dimensions. The model is two-dimensional and extends forever in the third direction, so the transition is easier than on a real fault of limited width. For an unbounded fault in 3D, the threshold drops to 1.19 (Dunham 2007).</li>
  <li>The ground surface and velocity structure. The medium is uniform and infinite (Vp 6.0 km/s, Vs 3.464 km/s, density 2670 kg/m³).</li>
  <li>Plastic deformation off the fault, and healing after slip. Friction follows a linear slip-weakening law only (strength 81.24 MPa, dynamic friction 63 MPa, Dc 0.4 m).</li>
  <li>The ends of the fault. This fault continues beyond the screen and slip never stops. The ground keeps moving after the rupture has passed, and at S = 0.8 slip finally exceeds 20 m. On a real fault of limited length, the rupture stops at the ends and the shaking dies away.</li></ul>`,
  '#refs': 'References',
  '一時停止': 'Pause', '再生': 'Play', 'もう一度見る': 'Replay', '計算中': 'Running', '計算中 {0}%': 'Running {0}%',
  '破壊は{0}秒で右端(32 km)に到達。その10秒後の{1}秒まで計算しました。': 'The rupture reached the right edge (32 km) at {0} s. The run continues to {1} s, 10 s later.', '(この端末では高速計算が使えないため、通常の計算で解きました)': ' (Fast computation is not available on this device, so the standard solver was used.)',
  '破壊が右端(32 km)に届かないため、{0}秒で計算を終えました。': 'The rupture does not reach the right edge (32 km), so the run ended at {0} s.', '計算を始められませんでした。ページを再読み込みしてください。': 'The computation could not start. Please reload the page.', 'なし': 'None', 'まだ': 'Not yet',
  'マッハ角 {0}°': 'Mach angle {0}°', '誕生した場所': 'born here', '{0} 秒': '{0} s', 'P波(体積変化)': 'P waves (volume change)', 'S波(回転)': 'S waves (rotation)', 'せん断応力の増加': 'Shear stress increase', '低下': 'Decrease',
  '強度 {0}': 'Strength {0}', '動摩擦 {0}': 'Dynamic friction {0}', '初期応力 {0}': 'Initial stress {0}', 'P波': 'P', 'S波': 'S', '最大 {0} m/s': 'Max. {0} m/s', '{0} km、断層から{1} km': '{0} km along, {1} km off the fault',
  '遷移の前と後': 'Before and after transition', '断層に近い・遠い': 'Near and far', '全部消す': 'Clear all', '重ねて比較': 'Overlay', '並べる FP': 'List FP', '並べる FN': 'List FN', '観測点を置いてください': 'Place some stations', '断層平行 FP': 'Fault-parallel FP', '断層直交 FN': 'Fault-normal FN', '破壊の通過': 'rupture passes',
  '縦線は震源からのP波とS波の到達時刻、茶色の丸は破壊が真横を通過した時刻です。右端に着いた10秒後まで描いています。振幅の縮尺は全観測点で共通です。': 'Vertical lines are the P and S arrivals from the hypocenter, and brown dots mark when the rupture passes the station. Records run until 10 s after the rupture reaches the right edge. All stations share one amplitude scale. ',
  '破壊が真横を通過した時刻でそろえました。太線が群の平均、細線が各観測点です。': 'Aligned at the time the rupture passes each station. Thick lines are group means and thin lines are single stations. ', '最大値は2割ほど小さく出ることがあります。': 'Peaks may come out about 20% too small.',
  '計算が終わると、A群とB群の違いをここに表示します。': 'When the run finishes, the difference between groups A and B appears here.',
  '<thead><tr><th>中央値と範囲</th><th class="gA">A群({0}点)</th><th class="gB">B群({1}点)</th></tr></thead><tbody>': '<thead><tr><th>Median and range</th><th class="gA">A (n = {0})</th><th class="gB">B (n = {1})</th></tr></thead><tbody>',
  'FPの最大(m/s)': 'Peak FP (m/s)', 'FNの最大(m/s)': 'Peak FN (m/s)', '破壊速度(÷Vs)': 'Rupture speed (÷ Vs)',
  '{0}点は、計算時間内に破壊が通過しきらないので、平均と表から外しました。': 'Stations left out of the mean and table because the rupture does not fully pass them during the run: {0}.', 'A群とB群の両方に観測点を置くと、違いを比べられます。': 'Place stations in both groups to compare them.',
  '{0}はB群がA群の{1}倍': '{0} is {1} times as large in B as in A', '{0}はA群がB群の{1}倍': '{0} is {1} times as large in A as in B', '{0}は両群でほぼ同じ': '{0} is about the same in both', '中央値で比べると、{0}、{1}、{2}です。': 'Comparing medians, {0}, {1}, and {2}.', '断層平行(FP)の最大速度': 'peak fault-parallel (FP) velocity', '断層直交(FN)': 'peak fault-normal (FN) velocity', '両者の比 FP÷FN': 'the ratio FP ÷ FN',
  '通過': 'Passed', '画面の外へ': 'off the screen', '{0} 秒に誕生': 'born at {0} s', '(左側)': ' (left side)', '誕生したときの先行': 'lead at birth', '先頭がそのまま加速': 'the front itself sped up',
  'すぐ追い越す': 'Overtakes at once', '追い越せない': 'Never overtakes', '応力の島': 'High-stress patch', '応力の谷': 'Low-stress patch', '描き終えて走らせる': 'Done, run it', '初期応力を描く': 'Draw the stress', 'daughter crack': 'Daughter crack',
  'いま選んでいるS = {0}なら、{1} Vsまで加速した時点で、この理想化ではピークが強度に届きます。': 'With the current S = {0}, the peak in this idealization reaches the strength once the rupture accelerates to {1} Vs.', 'いま選んでいるS = {0}はこれを上回るので、一様な応力ではピークが強度に届きません。': 'The current S = {0} is above this, so with uniform stress the peak never reaches the strength.',
  'レイリー波速度': 'Rayleigh wave speed', 'いまのS = {0}': 'Current S = {0}', 'v={0}Vs 境界積分法 {1} / 解析解 {2}': 'v = {0} Vs, boundary integral {1} / analytical {2}', '線: 解析解': 'Line: analytical', '境界積分法': 'Boundary integral', '破壊速度 ÷ Vs': 'Rupture speed ÷ Vs', 'ポアソン比': 'Poisson’s ratio', 'Andrewsの近似式': 'Approximation', '今回の計算': 'This work', 'S比': 'S ratio',
  '<thead><tr><th>S</th><th>計算(÷Lc)</th><th>近似式(÷Lc)</th><th>計算(km)</th></tr></thead><tbody>': '<thead><tr><th>S</th><th>Computed (÷ Lc)</th><th>Approximation (÷ Lc)</th><th>Computed (km)</th></tr></thead><tbody>',
  'Burridge (1973) 自己相似せん断クラックの許容速度': 'Burridge (1973), admissible speeds of self-similar shear cracks', 'Andrews (1976) 平面ひずみせん断クラックの破壊速度': 'Andrews (1976), rupture velocity of plane-strain shear cracks', 'Andrews (1985) 境界積分法によるすべり弱化破壊': 'Andrews (1985), slip-weakening rupture by a boundary integral method', 'Geubelle & Rice (1995) スペクトル境界積分法': 'Geubelle & Rice (1995), spectral boundary integral method', 'Aagaard & Heaton (2004) スーパーシアの近地強震動': 'Aagaard & Heaton (2004), near-source ground motion from supershear ruptures', 'Dalguer & Day (2007) スタガード格子の分割節点法': 'Dalguer & Day (2007), split-node method on a staggered grid', 'Dunham (2007) 3次元での遷移条件': 'Dunham (2007), conditions for the transition in 3D', 'Lu, Lapusta & Rosakis (2009) 核形成と遷移距離': 'Lu, Lapusta & Rosakis (2009), nucleation and transition distance',
} }[document.documentElement.dataset.lang] || {};
const tx = (ja, ...v) => (WORDS[ja] ?? ja).replace(/\{(\d)\}/g, (_, i) => v[i]);
for (const e of document.querySelectorAll('[data-t]')) if (WORDS['#' + e.dataset.t]) e.innerHTML = WORDS['#' + e.dataset.t];
for (const e of document.querySelectorAll('[data-ta]')) if (WORDS['#' + e.dataset.ta]) e.setAttribute('aria-label', WORDS['#' + e.dataset.ta]);
