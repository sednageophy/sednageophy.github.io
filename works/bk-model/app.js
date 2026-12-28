/* 画面と入力。計算は bk.c(bk.wasm)。言葉は words.toml にあり、tx() で取り出す */
'use strict';
const NX = 256, NY = 128, W = 264, KM = .5, YR = 3.15576e7, MU = 3e4, RHO = 2700, B = .016, VS = 3333;
const $ = s => document.getElementById(s), clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const [KC, KP, M, ETA, VPL, DT, T, VMAX, , RATIO, ZMAX, ACC, XI, EPS, VLIM, CFL, DTMAX, STEPS, MOM, BETA, EDGE] = Array(21).keys();
let X, F, P, playing = !matchMedia('(prefers-reduced-motion:reduce)').matches, seen = true;

// ---------- 色 ----------
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function ramp(stops, n = 1024) {           // [位置, 色]… → ImageData 用の色表
  const out = new Uint32Array(n); let k = 0;
  for (let i = 0; i < n; i++) { const x = i / (n - 1); while (k < stops.length - 2 && x > stops[k + 1][0]) k++;
    const [a, c] = stops[k], [b, d] = stops[k + 1], u = clamp((x - a) / (b - a), 0, 1), p = hex(c), q = hex(d), m = j => Math.round(Math.sqrt(p[j] * p[j] * (1 - u) + q[j] * q[j] * u));
    out[i] = 255 << 24 | m(2) << 16 | m(1) << 8 | m(0); }
  return out;
}
const css = s => `linear-gradient(90deg,${s.map(([x, c]) => `${c} ${x * 100}%`).join()})`;
const LO = -12, HI = 0, at = v => (v - LO) / (HI - LO), VPOS = at(Math.log10(.08 / YR));
const VC = [[0, '#0a1230'], [.17, '#1c3163'], [VPOS, '#59626e'], [.42, '#7d4a45'], [.58, '#b8432b'], [.78, '#ee8a35'], [.92, '#ffdf85'], [1, '#fffbe6']];
const TC = [[0, '#0b4a52'], [.25, '#1c6a6c'], [.5, '#33383f'], [.7, '#8f6f1f'], [1, '#ffe27a']], TMAX = 10;     // せん断応力(MPa)
const dark = matchMedia('(prefers-color-scheme:dark)');
const mid = () => dark.matches ? '#30363d' : '#eceef0';
const vLut = ramp(VC), tLut = ramp(TC);

// ---------- 摩擦の不均質: もとの値(塗ったもの) × ばらつき ----------
const Q = {
  ab: { min: -.012, max: .012, step: .001, val: -.01, col: () => [[0, '#9c2f5f'], [.5, mid()], [1, '#1f7d84']], show: v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(3), mix: (b, r, a) => b + .012 * a * r },
  sig: { min: 10, max: 100, step: 5, val: 90, col: () => [[0, mid()], [1, dark.matches ? '#b9a2f2' : '#4a2f8f']], show: v => v + ' MPa', mix: (b, r, a) => b * Math.exp(.8 * a * r) },
  dc: { min: 2, max: 40, step: 1, val: 30, col: () => [[0, mid()], [1, dark.matches ? '#e6b86a' : '#8a5a00']], show: v => v + ' mm', mix: (b, r, a) => b * Math.exp(.8 * a * r) },
};
const qName = { ab: tx('a−b'), sig: tx('法線応力 σ'), dc: tx('臨界すべり量 Dc') };
const qNote = { ab: tx('負(赤紫)は速度弱化で、固着して地震を起こします。正(青緑)は速度強化で、安定してすべります。すべり速度の図の白い線は、その境目です。'),
  sig: tx('大きいところほど強く固着し、応力降下量も大きくなります。'), dc: tx('小さいところほど、小さな核から地震が始まります。大きいところは、破壊の広がりを妨げます。') };
for (const k in Q) Object.assign(Q[k], { base: new Float32Array(NX * NY), over: new Float32Array(NX * NY), cover: new Float32Array(NX * NY), bg: 0, now: new Float32Array(NX * NY), amp: 0, len: 16, seed: 1, rnd: null });
let cur = 'ab', line = null, stale = true, undo = [];

const random = s => () => (s = s * 48271 % 2147483647) / 2147483647;
function noise(seed, len) {                // 相関長 len km の、大小の入りまじったばらつき(平均0、標準偏差1)
  const r = random(seed * 7919 + 13), out = new Float32Array(NX * NY), n = 512; let w = 1, turn = .4;
  for (let l = len / KM / 1.5; l >= 2; l /= 2, w *= .55, turn += 1.1) {      // 格子のくせが出ないように、段ごとに向きを変えて重ねる
    const g = Float32Array.from({ length: n * 64 }, () => r() + r() + r() - 1.5), c = Math.cos(turn) / l, s = Math.sin(turn) / l, ox = r() * 50 + 150, oy = r() * 50 + 150;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = i * c - j * s + ox, y = i * s + j * c + oy, a = Math.round(x), b = Math.round(y), u = x - a, v = y - b;
      const p = (.5 - u) ** 2 / 2, q = .75 - u * u, t = (.5 + u) ** 2 / 2, at = k => { const o = ((b + k) & 63) * n; return p * g[o + (a - 1 & 511)] + q * g[o + (a & 511)] + t * g[o + (a + 1 & 511)]; };
      out[j * NX + i] += w * ((.5 - v) ** 2 / 2 * at(-1) + (.75 - v * v) * at(0) + (.5 + v) ** 2 / 2 * at(1)); }
  }
  let a = 0, v = 0; for (const x of out) a += x; a /= out.length; for (const x of out) v += (x - a) ** 2; v = Math.sqrt(v / out.length);
  return out.map(x => (x - a) / v);
}
function apply() {                         // 塗った値とばらつきから、計算に渡す係数を作る
  for (const k in Q) { const q = Q[k]; if (q.amp && !q.rnd) q.rnd = noise(q.seed, q.len);
    const lo = k === 'ab' ? -.013 : q.min * .6, hi = k === 'ab' ? .03 : q.max;
    for (let i = 0; i < q.now.length; i++) q.now[i] = clamp(q.amp ? q.mix(q.base[i], q.rnd[i], q.amp) : q.base[i], lo, hi); }
  let low = 1e9; const kc = P[KC], { ab, sig, dc } = Q;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const n = j * NX + i, k = j * W + i, s = sig.now[n], d = dc.now[n] / 1000, a = (B + ab.now[n]) * s, b = B * s;
    F[3][k] = a; F[4][k] = b; F[5][k] = 1 / d; F[7][k] = Math.log(a); F[8][k] = 1 / a;
    if (ab.now[n] < 0) { const r = kc * d / b; if (r < low) low = r; } }
  low = low < 1e8 ? Math.sqrt(low) : 0; const e = $('res'); e.className = low && low < 2.5 ? 'warn' : '';
  e.textContent = !low ? tx('速度弱化の領域がないので、地震は起きません。') : tx(low < 2.5 ? '破壊の先端に並ぶブロックは、最少で{0}個です。3個を大きく下回ると、破壊が滑らかに広がらず、結果が正しくなくなります。Dcを大きくするか、σを小さくしてください。' : '破壊の先端に並ぶブロックは、最少で{0}個です(目安は3個以上)。', low.toFixed(1));
  line = border(ab.now); stale = dirty = true; spotUi();
}
function border(z) {                       // a−b = 0 の線
  const p = new Path2D(), t = (a, b) => a / (a - b);
  for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const n = j * NX + i, a = z[n], b = z[n + 1], c = z[n + NX + 1], d = z[n + NX], q = [];
    if (a < 0 === b < 0 && b < 0 === c < 0 && c < 0 === d < 0) continue;
    if (a < 0 !== b < 0) q.push([i + t(a, b), j]); if (b < 0 !== c < 0) q.push([i + 1, j + t(b, c)]); if (d < 0 !== c < 0) q.push([i + t(d, c), j + 1]); if (a < 0 !== d < 0) q.push([i, j + t(a, d)]);
    for (let k = 0; k + 1 < q.length; k += 2) { p.moveTo(q[k][0] + .5, q[k][1] + .5); p.lineTo(q[k + 1][0] + .5, q[k + 1][1] + .5); } }
  return p;
}
// アスペリティは楕円 {x, y: 中心, a, b: 半径(km), v: a−b の値, dc, sig: その場所の Dc(mm)と法線応力(MPa)(なければ背景と同じ), name}。その上に、指で塗った分(over と、どれだけ覆うかの cover)を重ねる
let spots = [], pickd = -1, mode = 'spot', preset = 0;
function compose(k) {
  const q = Q[k], own = k === 'ab' ? [] : spots.filter(s => s[k]).sort((p, r) => r.a * r.b - p.a * p.b);      // Dc とσは、小さいアスペリティの値を優先する
  for (let j = 0, n = 0; j < NY; j++) for (let i = 0; i < NX; i++, n++) { let v = q.bg;
    for (const s of own) { const e = (Math.hypot(((i + .5) * KM - s.x) / s.a, ((j + .5) * KM - s.y) / s.b) - 1) * Math.min(s.a, s.b) / 1.5; if (e < 12) v += (s[k] - v) / (1 + Math.exp(e)); }
    if (k === 'ab') { const x = (i + .5) * KM, y = (j + .5) * KM; let m = 0, p = 0, r = 0; for (const s of spots) { const e = (Math.hypot((x - s.x) / s.a, (y - s.y) / s.b) - 1) * Math.min(s.a, s.b) / 1.5, w = e > 12 ? 0 : 1 / (1 + Math.exp(e)); const h = w ** 6; p += h; r += h * s.v; if (w > m) m = w; } if (p) v += (r / p - v) * m; }
    const c = q.cover[n]; q.base[n] = c ? v + (q.over[n] - v) * c : v; }
}
const shape = () => { for (const k in Q) compose(k); };
const at3 = l => l.map(([x, y, a, b, name, v = -.01, dc, sig]) => ({ x, y, a, b, v, ...(name && { name }), ...(dc && { dc }), ...(sig && { sig }) }));
const PRE = [
  [tx('大小いろいろ'), { spots: at3([[80, 36, 24, 20], [30, 34, 20, 18], [112, 20, 10, 9], [60, 12, 7, 6], [56, 54, 6, 5], [116, 48, 7, 7], [10, 10, 5, 5]]), dc: 8 }],
  [tx('1つ'), { spots: at3([[58, 32, 36, 20]]), dc: 10 }],
  [tx('2つ並べる'), { spots: at3([[35, 32, 23, 18], [92, 32, 23, 18]]), dc: 10 }],
  [tx('繰り返し地震'), { spots: at3([[108, 44, 8, 8], [90, 22, 8, 8], [42, 32, 32, 21]]), dc: 6 }],
  [tx('帯'), { spots: at3([[64, 32, 1e4, 23]]), dc: 14, sigAmp: .5, sigLen: 20 }],
  [tx('ランダム'), { spots: [], ab: -.003, dc: 8, abAmp: .6, abLen: 24 }],
  [tx('日本海溝(模式)'), { spots: at3([[64, 18, 28, 20, tx('東北沖'), -.01, 16], [66, 43, 9, 7.5, tx('宮城県沖'), -.011, 8], [18, 39, 11, 10, tx('三陸沖北部'), -.01, 10], [112, 41, 9, 8, tx('茨城県沖'), -.01, 8], [44, 55, 8, 7, tx('釜石沖'), -.012, 6], [17, 12, 17, 9.5, tx('スロー'), -.006, 6], [111, 13, 17, 9.5, tx('スロー'), -.006, 6]]), dc: 12, sigAmp: .15, eps: .05, note: 'JT', words: [[tx('クリープ'), 88, 57], [tx('クリープ'), 12, 58]] }],
  [tx('南海トラフ(模式)'), { spots: at3([[42, 42.8, 23, 10.2, tx('南海'), -.01, 9.2], [89, 42.8, 22, 10.2, tx('東南海'), -.01, 9.2], [64, 8.6, 1e4, 6.9, tx('深部スロー'), -.006, 5.5], [20, 23.4, 13, 7.3, tx('豊後水道'), -.006, 5.5], [60, 23, 13, 7, tx('紀伊水道'), -.006, 5.5], [106, 23.4, 13, 7.3, tx('東海'), -.006, 5.5], [12, 64, 13, 8.8, tx('浅部スロー'), -.006, 5.8], [51, 64, 13, 8.8, tx('浅部スロー'), -.006, 5.8], [91, 64, 13, 8.8, tx('浅部スロー'), -.006, 5.8]]), dc: 12, vpl: 5, sigAmp: .06, eps: .05, note: 'NT', words: [[tx('クリープ'), 40, 27], [tx('クリープ'), 83, 27], [tx('クリープ'), 9, 42]] }],
];
const NOTE = { JT: tx('上が海溝側、左が北です。地震、スロー地震、クリープの領域の並び方をまねて、約5分の1に縮めたものです。Mwや間隔は、実際の値と対応しません。「すべり方」を選ぶと、計算でどう分かれたかが見られます。'), NT: tx('上が陸側(深いほう)、左が西です。地震、スロー地震、クリープの領域の並び方をまねて、約5分の1に縮めたものです。Mwや間隔は、実際の値と対応しません。「すべり方」を選ぶと、計算でどう分かれたかが見られます。') };
function load(n) {
  preset = n; const d = PRE[n][1]; spots = d.spots.map(s => ({ ...s })); pickd = spots.length && !d.note ? 0 : -1; $('vpl').value = d.vpl || 8; $('vplo').textContent = tx('{0} cm/年', $('vpl').value); $('pn').textContent = d.note ? NOTE[d.note] : ''; $('pn').hidden = !d.note; Q.ab.bg = d.ab ?? .01; Q.sig.bg = 50; Q.dc.bg = d.dc;
  for (const k in Q) { Object.assign(Q[k], { amp: d[k + 'Amp'] || 0, len: d[k + 'Len'] || 16, seed: 1, rnd: null }); Q[k].cover.fill(0); compose(k); }
  undo = []; $('undo').disabled = $('undo2').disabled = true; $('all').value = 100; [...$('pre').children].forEach((b, i) => b.setAttribute('aria-pressed', i === n)); pick(cur); reset();
}
// 地震になる大きさの目安(円形のときの直径)。理論上の不安定になる波長 λ に、このモデルの計算で調べた倍率をかける(a−b = −0.012 で約1.1倍、−0.004 で約2倍)
function limit(s) { const i = clamp(s.x / KM | 0, 0, NX - 1), j = clamp(s.y / KM | 0, 0, NY - 1), n = j * NX + i, H = +$('H').value * 1000, k = (Q.sig.now[n] * -s.v / (Q.dc.now[n] / 1000) - MU / H) / (MU * H); return k > 0 ? (.65 + .335 * B / -s.v) * 2 * Math.PI / Math.sqrt(k) / 1000 : Infinity; }
const round = s => Math.SQRT2 / Math.hypot(1 / (2 * s.a), 1 / (2 * s.b));      // 楕円を、同じ条件になる円の直径に直す

// ---------- 計算のはじまりと、地震の記録 ----------
let quakes = [], hot = null, rows = 0, marks = [], lastTen = 0, last = 0;
const phys = () => { const H = +$('H').value * 1000, dx = KM * 1000, v = +$('vpl').value / 100 / YR; P[KC] = MU * H / dx / dx; P[KP] = MU / H; P[M] = RHO * H * 1e-6; P[ETA] = +$('eta').value * MU / 2 / VS; P[BETA] = .1 * dx / VS; P[EDGE] = dx / VS; P[VPL] = v; dirty = true; };
const tie = () => { const b = Math.fround(P[BETA]), [s, v] = F, g = F[9]; for (let k = 0; k < g.length; k++) g[k] = s[k] + Math.fround(b * v[k]); };      // 隣とのばねに渡す量 s + βV
function reset() {
  phys(); P[XI] = .2; P[EPS] = PRE[preset][1].eps || .02; P[CFL] = .6; P[DTMAX] = 3e7; P[DT] = 1; P[T] = P[STEPS] = P[MOM] = 0; P[ACC] = 1e-30; P[VLIM] = 1e-2; apply();
  const v = P[VPL], r = random(5); F[0].fill(0); F[6].fill(0); let a = 0, z = 0;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * W + i; F[1][k] = v; F[2][k] = Math.exp(.1 * r()) / F[5][k] / v; a = Math.max(a, F[8][k]); z = Math.max(z, F[5][k]); }
  tie(); P[VMAX] = v; P[RATIO] = v * a; P[ZMAX] = v * z;
  quakes = []; marks = []; hot = flash = null; seeking = false; lit = tally = 0; wasT = 0; was.fill(0); for (const s of SHARE) s.fill(0); rows = lastTen = last = 0; fall.x.fillStyle = '#59626e'; fall.x.fillRect(0, 0, NX, ROWS); graphs(); draw();
}
function crossed() {                       // Vmax が 1 cm/s を超えたら地震の始まり、1 mm/s を下回ったら終わり
  if (!hot) { let m = 0, at = 0; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const v = F[1][j * W + i]; if (v > m) { m = v; at = j * NX + i; } }
    hot = { t: P[T], x: at % NX, y: at / NX | 0, row: rows }; P[MOM] = 0; P[VLIM] = 1e-3; marks.push(hot); }
  else { hot.m = size(); hot.dur = P[T] - hot.t; quakes.push(hot); hot = null; P[VLIM] = 1e-2; graphs(); }
}
const size = (mom = P[MOM]) => (Math.log10(Math.max(mom, 1e-9) * MU * 1e6 * (KM * 1000) ** 2) - 9.1) / 1.5;

// ---------- 図 ----------
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h); return { c, x, im, px: new Uint32Array(im.data.buffer) }; };
const ROWS = 340, vs = sheet(NX, NY), fs = sheet(NX, NY), fall = sheet(NX, ROWS), strip = sheet(NX, 1);
function fit(c) { const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * r), h = Math.round(c.clientHeight * r); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; stale = true; } const x = c.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0); x.imageSmoothingQuality = 'high'; return [x, c.clientWidth, c.clientHeight]; }
const FONT = getComputedStyle(document.body).fontFamily;
let bits, state, look = 0, pokes = [];      // look: 上の図に出すもの。0 すべり速度、1 せん断応力、2 すべり方
const LN2 = Math.LN2 / 8388608, L2 = Math.log10(2) / 8388608, S0 = 1023 / (HI - LO);
const crest = new Int32Array(NX);
const highest = a => { for (let j = 0; j < NY; j++) for (let i = 0, k = j * W; i < NX; i++, k++) if (a[k] > crest[i]) crest[i] = a[k]; };
function record() {                        // 時間変化の図に1行足す。傾き方向で最大のすべり速度
  highest(bits);
  for (let i = 0; i < NX; i++) strip.px[i] = vLut[clamp(((crest[i] - 1065353216) * L2 - LO) * S0, 0, 1023) | 0];
  fall.x.drawImage(fall.c, 0, 0, NX, ROWS - 1, 0, 1, NX, ROWS - 1); fall.x.putImageData(strip.im, 0, 0); rows++; last = P[STEPS]; crest.fill(0);
  const ten = Math.floor(P[T] / YR / 10); if (ten > lastTen) { lastTen = ten; marks.push({ row: rows, year: ten * 10 }); }
  while (marks.length && rows - marks[0].row > ROWS) marks.shift();
}
// すべり方の内訳: 各ブロックのすべりを、速さで 地震(1 mm/s 以上)、スロー(プレート速度の10倍以上)、クリープ に分けて足す。古いものは15年ほどで薄れる
const KIND = [[238, 119, 51], [74, 163, 223], [107, 116, 128], [22, 34, 77]], FADE = 15 * YR, SHARE = [0, 1, 2].map(() => new Float32Array(W * NY - 8)), was = new Float32Array(W * NY - 8); let wasT = 0;
const asBits = v => new Int32Array(new Float32Array([v]).buffer)[0], FAST = asBits(1e-3);
function sort(top) {                       // top: 前回からの最大すべり速度(なければ、いまの速度で分ける)
  const dt = P[T] - wasT; if (dt <= 0) return; wasT = P[T]; const slow = asBits(10 * P[VPL]), all = P[VPL] * dt, d = Math.exp(-dt / FADE), u = F[0], [a, b, c] = SHARE;
  for (let k = 0; k < u.length; k++) { const s = u[k] - was[k] + all, v = top && top[k] > bits[k] ? top[k] : bits[k]; was[k] = u[k]; a[k] *= d; b[k] *= d; c[k] *= d; if (v > FAST) a[k] += s; else if (v > slow) b[k] += s; else c[k] += s; }
}
function kinds(px) {
  const full = .3 * P[VPL] * FADE * (1 - Math.exp(-Math.max(P[T], 1) / FADE)), [a, b, c] = SHARE, [p, q, r, z] = KIND;
  for (let j = 0; j < NY; j++) for (let i = 0, k = j * W, n = j * NX; i < NX; i++, k++, n++) { const f = Math.max(a[k], 0), g = Math.max(b[k], 0), h = Math.max(c[k], 0), s = f + g + h + 1e-9, m = Math.min(1, s / full), at = l => (f * p[l] + g * q[l] + h * r[l]) / s * m + z[l] * (1 - m);
    px[n] = -16777216 | at(2) << 16 | at(1) << 8 | at(0); }
}
function draw() {
  const px = vs.px, lv = Math.log(P[VPL]), stress = look === 1;
  if (look === 2) kinds(px); else for (let j = 0; j < NY; j++) for (let i = 0, k = j * W, n = j * NX; i < NX; i++, k++, n++) {
    const b = lit && glow[k] > bits[k] ? glow[k] : bits[k];                       // 単精度の指数部をそのまま対数とみなす(色を決めるには十分)
    if (!stress) { const c = ((b - 1065353216) * L2 - LO) * S0; px[n] = vLut[c < 0 ? 0 : c > 1023 ? 1023 : c | 0]; }
    else { const c = (F[3][k] * ((b - 1065353216) * LN2 - lv) + F[4][k] * ((state[k] - 1065353216) * LN2 + lv + Math.log(F[5][k]))) / TMAX * 512 + 512; px[n] = tLut[c < 0 ? 0 : c > 1023 ? 1023 : c | 0]; }
  }
  vs.x.putImageData(vs.im, 0, 0);

  let [x, w, h] = fit($('v')); x.drawImage(vs.c, 0, 0, w, h);
  x.save(); x.scale(w / NX, h / NY); x.lineWidth = NX / w; x.strokeStyle = 'rgba(255,255,255,.42)'; if (line) x.stroke(line); x.restore();
  x.font = `500 12px ${FONT}`; x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 2; const k20 = 20 / KM / NX * w; x.beginPath(); x.moveTo(12, h - 12); x.lineTo(12 + k20, h - 12); x.stroke(); x.textAlign = 'left'; label(x, '20 km', 12, h - 19);
  pokes = pokes.filter(p => p.a < 1); for (const p of pokes) { p.a += .03; x.globalAlpha = 1 - p.a; x.beginPath(); x.arc(p.x * w, p.y * h, 6 + p.a * w * .06, 0, 7); x.stroke(); } x.globalAlpha = 1;

  [x, w, h] = fit($('w')); const show = Math.min(ROWS, h), dy = h / show; x.drawImage(fall.c, 0, 0, NX, show, 0, 0, w, h); x.font = `500 12px ${FONT}`;
  for (const m of marks) { const y = (rows - m.row) * dy; if (y > h) continue;
    if (m.year) { x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, y); x.lineTo(10, y); x.stroke(); x.textAlign = 'left'; label(x, tx('{0}年', m.year), 13, y + 4); }
    else { const u = (m.x + .5) / NX * w; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.arc(u, y, 4, 0, 7); x.stroke(); if (m.m) { const r = u > w - 70; x.textAlign = r ? 'right' : 'left'; label(x, 'Mw' + m.m.toFixed(1), u + (r ? -8 : 8), Math.max(y + 4, 12)); } } }
  if (stale) field();
}
const label = (x, s, u, v) => { x.lineJoin = 'round'; const l = x.lineWidth, c = x.strokeStyle; x.lineWidth = 3; x.strokeStyle = 'rgba(8,14,34,.75)'; x.strokeText(s, u, v); x.fillStyle = '#fff'; x.fillText(s, u, v); x.lineWidth = l; x.strokeStyle = c; };
function field() {
  stale = false; const q = Q[cur], lut = ramp(q.col()), g = 1023 / (q.max - q.min);
  for (let n = 0; n < q.now.length; n++) fs.px[n] = lut[clamp((q.now[n] - q.min) * g, 0, 1023) | 0];
  fs.x.putImageData(fs.im, 0, 0); const [x, w, h] = fit($('f')); stale = false; x.drawImage(fs.c, 0, 0, w, h);
  x.scale(w / NX, h / NY); x.lineWidth = NX / w; x.strokeStyle = dark.matches ? 'rgba(255,255,255,.55)' : 'rgba(20,26,34,.55)'; if (line) x.stroke(line);
  const s = cur === 'ab' && mode === 'spot' && spots[pickd], u = w / (NX * KM), ink = dark.matches ? '#fff' : '#14191f', back = dark.matches ? '#14191f' : '#fff';
  x.setTransform(1, 0, 0, 1, 0, 0); fit($('f')); stale = false; x.textAlign = 'center'; x.lineJoin = 'round';
  const word = (t, a, b, size) => { x.font = `600 ${size}px ${FONT}`; x.lineWidth = 4; x.strokeStyle = back; const l = x.measureText(t).width / 2 + 4; a = clamp(a, l, w - l); b = clamp(b, 14, h - 7); x.globalAlpha = .8; x.strokeText(t, a, b); x.globalAlpha = 1; x.fillStyle = ink; x.fillText(t, a, b); };
  for (const p of spots) if (p.name && p !== s) word(p.name, p.x * u, p.y * u + 4, 11);
  if (cur === 'ab') for (const [t, a, b] of PRE[preset][1].words || []) { x.font = `500 11px ${FONT}`; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText(t, a * u, b * u + 4); }
  if (!s) return;                          // 選んだアスペリティの輪郭と取っ手
  x.lineWidth = 2; x.strokeStyle = ink; x.beginPath(); x.ellipse(s.x * u, s.y * u, s.a * u, s.b * u, 0, 0, 7); x.stroke();
  for (const [p, q] of Object.values(grips(s))) { x.beginPath(); x.moveTo(s.x * u + (q === s.y ? Math.sign(p - s.x) * Math.min(s.a * u, Math.abs(p - s.x) * u) : 0), s.y * u + (p === s.x ? Math.sign(q - s.y) * Math.min(s.b * u, Math.abs(q - s.y) * u) : 0)); x.lineTo(p * u, q * u); x.stroke(); x.beginPath(); x.arc(p * u, q * u, 8, 0, 7); x.fillStyle = back; x.fill(); x.stroke(); }
  const ty = clamp(s.y * u + 4 + (s.a * u < 52 ? (s.y + Math.max(s.b, 30 / u)) * u + 28 > h ? -Math.max(s.b * u, 30) - 18 : Math.max(s.b * u, 30) + 24 : 0), 14, h - 6);
  word((s.name ? s.name + ' ' : '') + wide(s) + '×' + Math.round(2 * s.b) + ' km', s.x * u, ty, 13);
}
const wide = s => 2 * s.a > NX * KM ? tx('端まで') : Math.round(2 * s.a);
function grips(s) {                        // 取っ手の位置(km)。小さいときは外に離し、図の外に出るときは、反対側か端に置く
  const X = NX * KM - 2.5, Z = NY * KM - 2.5, far = 30 / $('f').clientWidth * NX * KM, o = (c, r, hi) => (r = Math.max(r, far), c + r <= hi ? c + r : c - r >= 2.5 ? c - r : c > hi / 2 && r < hi ? 2.5 : hi); return { a: [o(s.x, s.a, X), s.y], b: [s.x, o(s.y, s.b, Z)] };
}
function graphs() {
  const ink = getComputedStyle(document.body).color, sub = getComputedStyle($('cn')).color, top = quakes.at(-1), end = Math.max(50, P[T] / YR), t0 = Math.max(0, end - 200);
  $('cn').textContent = quakes.length ? tx('{0}回、最新は{1}年のMw{2}', quakes.length, (top.t / YR).toFixed(1), top.m.toFixed(1)) : tx('まだありません');
  let [x, w, h] = fit($('cat')), l = 26, b = h - 22, X0 = t => l + (t - t0) / (end - t0) * (w - l - 6), lo = 5, hi = 8, Y0 = m => b - (clamp(m, lo, hi + .2) - lo) / (hi + .2 - lo) * (b - 8);
  const axis = () => { x.clearRect(0, 0, w, h); x.font = `12px ${FONT}`; x.fillStyle = sub; x.strokeStyle = sub; x.lineWidth = 1; x.globalAlpha = .3; };
  axis(); for (let m = lo; m <= hi; m++) { x.beginPath(); x.moveTo(l, Y0(m) + .5); x.lineTo(w, Y0(m) + .5); x.stroke(); } x.globalAlpha = 1; x.textAlign = 'right'; for (let m = lo; m <= hi; m++) x.fillText(m, l - 8, Y0(m) + 4);
  x.textAlign = 'center'; const st = end - t0 > 120 ? 50 : 10; for (let t = Math.ceil(t0 / st) * st; t <= end - st * .2; t += st) if (X0(t) > l + 8) x.fillText(tx('{0}年', t), X0(t), h - 5);
  for (const q of quakes) { const t = q.t / YR; if (t < t0) continue; x.strokeStyle = x.fillStyle = q === top ? getComputedStyle($('lab')).getPropertyValue('--hot') && hotColor() : ink; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X0(t), b); x.lineTo(X0(t), Y0(q.m)); x.stroke(); x.beginPath(); x.arc(X0(t), Y0(q.m), 3.5, 0, 7); x.fill(); }
  [x, w, h] = fit($('gr')); b = h - 22; l = 30; const nmax = Math.max(10, quakes.length), dec = Math.ceil(Math.log10(nmax)), Xm = m => l + 6 + (clamp(m, lo, hi) - lo) / (hi - lo) * (w - l - 20), Yn = n => b - Math.log10(n) / dec * (b - 10);
  axis(); for (let d = 0; d <= dec; d++) { x.beginPath(); x.moveTo(l, Yn(10 ** d) + .5); x.lineTo(w, Yn(10 ** d) + .5); x.stroke(); } x.globalAlpha = 1; x.textAlign = 'right'; for (let d = 0; d <= dec; d++) x.fillText(10 ** d, l - 6, Yn(10 ** d) + 4); x.textAlign = 'center'; for (let m = lo; m <= hi; m++) x.fillText(m, Xm(m), h - 5);
  x.fillStyle = ink; quakes.map(q => q.m).sort((p, q) => q - p).forEach((m, i) => { x.beginPath(); x.arc(Xm(m), Yn(i + 1), 3, 0, 7); x.fill(); });
}
const hotColor = () => dark.matches ? '#f08a4b' : '#b3401f';

// ---------- 進める ----------
const SPEED = [[tx('ゆっくり'), 12, 1], [tx('ふつう'), 45, 3], [tx('速い'), 150, 12]]; let spd = 1, prev = 0, debt = 0, pace = 0, frame = 0;
function tick(now) {
  requestAnimationFrame(tick); const real = Math.min(now - prev, 60); prev = now; if (!playing || !seen) { if (stale || pokes.length) draw(); return; }
  if (even) return follow(real, now);
  // 静かなときは多く、地震のときは少なく進めて、破壊が広がる様子を見えるようにする
  const [, slow, fast] = SPEED[spd], u = clamp((Math.log10(P[VMAX]) + 4.5) / 2.5, 0, 1); debt = Math.min(debt + slow ** (1 - u) * fast ** u * real / 16.7, 400);
  const t0 = P[T], until = performance.now() + 9;
  while (debt >= 1) { const n = Math.min(debt | 0, 6), was = hot; debt -= X.run(n); if (P[VMAX] > P[VLIM] !== !!was) crossed(); if (P[STEPS] - last >= (P[VMAX] > 1e-7 ? 25 : 80)) record(); if (performance.now() > until) { debt = 0; break; } }
  if (!(P[VMAX] >= 0)) { reset(); return; }                              // 極端な設定で計算が壊れたら、はじめから
  const r = (P[T] - t0) / Math.max(real, 1) * 1000; pace = pace ? Math.exp(Math.log(pace) * .85 + Math.log(Math.max(r, .01)) * .15) : r;
  sort(); draw(); if (frame++ % 4 === 0) status(); if (frame % 60 === 0) graphs();
}
// 速さを一定にして進める。別のスレッド(ahead.js)が先に計算したコマを、時刻どおりに出す。F と P には、いつも画面に出ている時点の値を入れておく
const DAY = 86400, RATE = [[1, tx('1秒')], [5, tx('5秒')], [20, tx('20秒')], [60, tx('1分')], [600, tx('10分')], [3600, tx('1時間')], [6 * 3600, tx('6時間')], [DAY, tx('1日')], [5 * DAY, tx('5日')], [15 * DAY, tx('15日')], [YR / 12, tx('1か月')], [YR / 4, tx('3か月')], [YR / 2, tx('6か月')], [YR, tx('1年')]];
const FPS = 30, LEN = W * NY - 8, DECADE = 8388608 * Math.log2(10);
let even = false, rate = 12, dirty = true, code = null, mate = null, turn = 0, queue = [], got = 0, clock = 0, hold = 1, since = 0, dry = 0, seeking = false, tally = 0, glow = null, lit = 0, flash = null;
function follow(real, now) {
  if (dirty) {                             // 設定が変わったら、いま画面に出ている時点から計算し直す
    dirty = false; queue = []; got = 0; hold = P[STEPS] || seeking ? 1 : 60; since = now; clock = P[T]; const a = new Float32Array(9 * LEN); for (let k = 0; k < 9; k++) a.set(F[k], k * LEN);
    if (!mate) { mate = new Worker('ahead.js'); mate.postMessage({ code }); mate.onmessage = heard; glow = new Int32Array(LEN); }
    mate.postMessage({ id: ++turn, start: a.buffer, P: P.slice(), step: RATE[rate][0] / FPS, hot: !!hot, seek: seeking }, [a.buffer]);
  }
  let n = 0;
  if (queue.length >= hold) {
    hold = 1; dry = 0; clock += real / 1000 * RATE[rate][0]; if (queue[0].jump) clock = queue[0].P[T];
    while (queue.length && queue[0].P[T] <= clock) { take(queue.shift(), now); n++; }
    if (!queue.length) { clock = Math.min(clock, P[T]); hold = now - since < 1500 ? 2 : 30; }       // 計算が追いつかないときは、少したまるまで待つ
    if (n) mate.postMessage({ id: turn, seen: got });
  } else dry += real;
  if (n || stale || pokes.length) draw(); if (frame++ % 4 === 0) status(); if (frame % 60 === 0) graphs();
}
function heard({ data: d }) {
  if (d.id !== turn || dirty || !even) { if (d.buf) mate.postMessage({ back: d.buf }, [d.buf]); return; }
  if (d.bad) reset(); else if (d.buf) queue.push(d); else seeking = d.at;
}
function take(f, now) {
  const a = new Float32Array(f.buf); for (let k = 0; k < 3; k++) F[k].set(a.subarray(k * LEN, (k + 1) * LEN)); P.set(f.P); got++; mate.postMessage({ back: f.buf }, [f.buf]);
  if (f.jump) { seeking = false; lit = 0; tally = 0; record(); marks.push({ row: rows, year: (P[T] / YR).toFixed(1) }); lastTen = Math.floor(P[T] / YR / 10); if (f.none) flash = { none: true, until: now + 4000 }; }
  if (f.peak || lit) {                     // コマの間隔より短い地震は、そのあいだの最大すべり速度を出し、1秒ほどかけて消す
    const q = f.peak, d = .3 * DECADE | 0; lit = q ? 40 : lit - 1; for (let k = 0; k < LEN; k++) { const g = glow[k] - d; glow[k] = q && q[k] > g ? q[k] : g > 0 ? g : 0; } }
  if (f.jump) { was.set(F[0]); wasT = P[T]; } else sort(f.peak);
  if (f.peak) highest(f.peak); highest(bits);
  for (const e of f.ev) if (e.mom === undefined) marks.push(hot = { ...e, row: rows }); else if (hot) { hot.m = size(e.mom); hot.dur = e.t - hot.t; quakes.push(hot); flash = { q: hot, v: f.top, until: now + 1500 }; hot = null; graphs(); }
  if (flash && f.top > (flash.v || 1e9)) flash.v = f.top;
  if (++tally >= 3) { tally = 0; record(); }
}
function choose(on) {                      // 自動と一定の切り替え
  even = on; dirty = true; queue = []; seeking = false; lit = tally = debt = pace = 0; flash = null; crest.fill(0); last = P[STEPS];
  if (!on) { if (mate) mate.postMessage({ stop: true }); tie(); }
  $('spd').hidden = on; $('even').hidden = !on; stale = true; status();
}
function status() {
  const now = performance.now(), s = flash && flash.until > now ? flash : null, v = s?.v || P[VMAX], r = RATE[rate][0], num = x => x < 20 ? x.toFixed(0) : (+x.toPrecision(2)).toLocaleString();
  $('yr').innerHTML = `${((seeking > 1 ? seeking : P[T]) / YR).toFixed(1)}<small>${tx('年')}</small>`;
  const n = even ? seeking ? tx('次の地震まで計算しています') : dry > 200 ? hold === 60 ? tx('先に計算しています({0}%)', Math.round(queue.length / .6)) : tx('計算が追いつくのを待っています') : r === 1 ? tx('実際と同じ速さで表示中') : r <= 60 ? tx('実際の{0}倍の速さで表示中', num(r)) : tx('1秒で{0}ぶん、一定の速さで進行中', RATE[rate][1])
    : pace < 2e5 ? tx('実際の{0}倍の速さで表示中', num(pace)) : pace < YR ? tx('1秒で約{0}日ぶん進行中', (pace / 86400).toFixed(0)) : tx('1秒で約{0}年ぶん進行中', (pace / YR).toFixed(1));
  const what = hot ? tx('地震 Mw{0}(開始から{1}秒)', Math.max(size(), 0).toFixed(1), (P[T] - hot.t).toFixed(0)) : s?.q ? tx('地震 Mw{0}', s.q.m.toFixed(1)) : s?.none ? tx('50年のあいだ、地震は起きませんでした') : v > 20 * P[VPL] ? tx('ゆっくりすべり') : tx('静かな期間');
  $('st').innerHTML = `<strong class="${hot || s?.q ? 'on' : ''}">${what}</strong>${tx('最大すべり速度 {0} m/s', v > .01 ? v.toFixed(2) : v.toExponential(0).replace('e-', '×10⁻').replace(/\d+$/, d => [...d].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')))}<br>${playing ? n : tx('停止中')}`;
}

// ---------- 操作 ----------
const seg = (box, names, now, go) => { box.replaceChildren(...names.map((n, i) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', i === now); b.onclick = () => { [...box.children].forEach((c, k) => c.setAttribute('aria-pressed', k === i)); go(i); }; return b; })); };
function ticks(box, list) { box.replaceChildren(...list.map(([x, s]) => { const e = document.createElement('span'); e.textContent = s; e.style.left = x * 100 + '%'; return e; })); }
function pick(k) {
  cur = k; const q = Q[k]; $('fT').textContent = tx('{0}の分布', qName[k]); $('qn').textContent = qNote[k];
  Object.assign($('val'), { min: q.min, max: q.max, step: q.step }); $('val').value = q.val; $('valo').textContent = q.show(q.val);
  $('amp').value = q.amp; $('ampo').textContent = Math.round(q.amp * 100) + '%'; $('len').value = q.len; $('leno').textContent = q.len + ' km';
  $('fbar').style.background = css(q.col()); spotUi(); ticks($('ftick'), [0, .5, 1].map(u => [u, q.show(+(q.min + (q.max - q.min) * u).toFixed(3)) + (k !== 'ab' ? '' : u === 0 ? tx(' 固着') : u === 1 ? tx(' 安定すべり') : '')])); stale = true; if (!playing) draw();
}
function keep() { const q = Q[cur]; undo.push([cur, q.over.slice(), q.cover.slice(), q.bg, q.amp, spots.map(s => ({ ...s })), pickd, $('all').value]); if (undo.length > 12) undo.shift(); $('undo').disabled = $('undo2').disabled = false; }
function back() {
  const [k, o, c, bg, amp, l, p, all] = undo.pop(); Object.assign(Q[k], { over: o, cover: c, bg, amp }); spots = l; pickd = p; $('all').value = all; $('undo').disabled = $('undo2').disabled = !undo.length;
  if (k !== cur) [...$('qs').children][Object.keys(Q).indexOf(k)].click(); else pick(k); shape(); apply();
}
function spotUi() {                        // アスペリティのつまみを、いまの値に合わせる
  const on = cur === 'ab', s = on && mode === 'spot' && spots[pickd]; $('kind').hidden = !on; $('spot').hidden = !(on && mode === 'spot'); $('brush').hidden = on && mode === 'spot';
  $('fN').textContent = $('spot').hidden ? tx('なぞると書きかわります。計算は続きます') : tx('押して選び、丸を引くと大きさが変わります');
  $('all').disabled = !spots.length; $('allo').textContent = spots.length ? $('all').value + '%' : '–'; for (const e of ['la', 'lb', 'lv', 'del']) $(e).disabled = !s;
  if (!s) { for (const e of ['lao', 'lbo', 'lvo']) $(e).textContent = '–'; $('tip').textContent = spots.length ? tx('図のアスペリティを押すと選べます。') : tx('アスペリティはありません。「追加」で置けます。'); $('tip').className = ''; return; }
  $('la').value = 2 * s.a; $('lao').textContent = wide(s) + (2 * s.a > NX * KM ? '' : ' km'); $('lb').value = 2 * s.b; $('lbo').textContent = Math.round(2 * s.b) + ' km'; $('lv').value = s.v; $('lvo').textContent = Q.ab.show(+s.v.toFixed(3));
  const m = limit(s), small = round(s) < m; $('tip').className = small ? 'warn' : '';
  $('tip').textContent = m > 80 ? tx('この条件では、広くしても地震になりにくく、ゆっくりすべりか安定すべりになります。') : tx(small ? '地震になる目安(円形で直径{0} km以上)より小さく、ゆっくりすべりか安定すべりになりやすい大きさです。' : '地震になる目安(円形で直径{0} km以上)を超えています。', Math.round(m));
}
function setup() {
  let wait = 0; const later = () => { if (!wait) wait = requestAnimationFrame(() => { wait = 0; apply(); if (!playing) draw(); }); };
  $('bar').style.background = css(VC); vTicks();
  seg($('spd'), SPEED.map(s => s[0]), spd, i => spd = i); seg($('how'), [tx('自動(地震は遅く)'), tx('一定')], 0, i => choose(!!i)); const ks = Object.keys(Q); seg($('qs'), [tx('a−b'), tx('法線応力'), tx('Dc')], 0, i => pick(ks[i]));
  $('pre').replaceChildren(...PRE.map(([n], i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => load(i); return b; }));
  const ro = () => $('rateo').textContent = RATE[rate][1]; $('rate').max = RATE.length - 1; $('rate').value = rate; $('rate').oninput = e => { rate = +e.target.value; dirty = true; ro(); }; ro();
  $('next').onclick = () => { seeking = dirty = true; if (!playing) $('play').click(); status(); };
  $('play').onclick = () => { playing = !playing; $('play').textContent = playing ? tx('一時停止') : tx('再生'); status(); }; $('play').textContent = playing ? tx('一時停止') : tx('再生');
  $('reset').onclick = () => { reset(); status(); };
  seg($('view'), [tx('すべり速度'), tx('せん断応力'), tx('すべり方')], 0, i => { look = i; $('vT').textContent = [tx('すべり速度'), tx('せん断応力(定常すべりとの差)'), tx('すべり方(おもに最近15年)')][i]; $('bar').style.background = i === 2 ? `linear-gradient(90deg,${KIND.map((c, k) => `rgb(${c}) ${k * 25}% ${k * 25 + 25}%`).join()})` : css(i ? TC : VC); vTicks(); draw(); });
  $('val').oninput = e => { Q[cur].val = +e.target.value; $('valo').textContent = Q[cur].show(Q[cur].val); };
  const so = () => $('sizeo').textContent = $('size').value + ' km'; $('size').oninput = so; so();
  $('fill').onclick = () => { keep(); const q = Q[cur]; q.bg = q.val; q.cover.fill(0); if (cur === 'ab') { spots = []; pickd = -1; } if (cur !== 'ab') for (const s of spots) delete s[cur]; shape(); apply(); };
  $('wipe').onclick = () => { keep(); Q[cur].cover.fill(0); compose(cur); apply(); };
  $('undo').onclick = $('undo2').onclick = back;
  // アスペリティ: まとめて拡大縮小、1つずつの大きさ、追加、消す
  seg($('kind'), [tx('大きさと位置'), tx('塗る')], 0, i => { mode = i ? 'paint' : 'spot'; stale = true; spotUi(); if (!playing) draw(); });
  const slide = (id, f) => { let on = false; $(id).addEventListener('input', e => { if (!on) { keep(); on = true; } f(+e.target.value); shape(); later(); }); $(id).addEventListener('change', () => on = false); };
  let whole = 100; $('all').addEventListener('pointerdown', () => whole = +$('all').value); $('all').addEventListener('keydown', () => whole = +$('all').value);
  slide('all', v => { const r = v / whole; whole = v; for (const s of spots) { s.a *= r; s.b *= r; } });
  slide('la', v => spots[pickd].a = v / 2); slide('lb', v => spots[pickd].b = v / 2); slide('lv', v => spots[pickd].v = v);
  $('add').onclick = () => { keep(); let best = -1, p = [64, 32]; for (let y = 10; y <= 54; y += 4) for (let x = 12; x <= 116; x += 4) { let d = Math.min(x, 128 - x, y, 64 - y) + 4; for (const s of spots) { const r = Math.hypot((x - s.x) / s.a, (y - s.y) / s.b); d = Math.min(d, (r - 1) * Math.min(s.a, s.b)); } if (d > best) { best = d; p = [x, y]; } }
    const r = clamp(best - 1, 5, 12); spots.push({ x: p[0], y: p[1], a: r, b: r, v: -.01 }); pickd = spots.length - 1; shape(); apply(); if (!playing) draw(); };
  $('del').onclick = () => { keep(); spots.splice(pickd, 1); pickd = Math.min(pickd, spots.length - 1); shape(); apply(); if (!playing) draw(); };
  $('amp').oninput = e => { const q = Q[cur]; q.amp = +e.target.value; $('ampo').textContent = Math.round(q.amp * 100) + '%'; apply(); };
  $('len').oninput = e => { const q = Q[cur]; q.len = +e.target.value; q.rnd = null; $('leno').textContent = q.len + ' km'; apply(); };
  $('dice').onclick = () => { const q = Q[cur]; q.seed = q.seed * 31 % 9973 + 1; q.rnd = null; if (!q.amp) { q.amp = .4; pick(cur); } apply(); };
  const o = () => { $('vplo').textContent = tx('{0} cm/年', $('vpl').value); $('Ho').textContent = $('H').value + ' km'; $('etao').textContent = (+$('eta').value).toFixed(1); };
  $('vpl').oninput = $('eta').oninput = () => { o(); phys(); }; $('H').oninput = o; $('H').onchange = () => reset(); o();
  // つつく
  $('v').onclick = e => { const r = e.target.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; pokes.push({ x, y, a: 0 });
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const d = ((i + .5 - x * NX) ** 2 + (j + .5 - y * NY) ** 2) * KM * KM; if (d < 400) F[6][j * W + i] += 5 * Math.exp(-d / 50); } dirty = true; };
  // 塗る
  const f = $('f'); let brush = null;
  const dab = (x, y) => { const { from, mask, q } = brush, R = +$('size').value / KM, a = Math.max(0, x - R | 0), b = Math.min(NX, x + R + 1 | 0), c = Math.max(0, y - R | 0), d = Math.min(NY, y + R + 1 | 0);
    for (let j = c; j < d; j++) for (let i = a; i < b; i++) { const r = Math.hypot(i + .5 - x, j + .5 - y) / R; if (r >= 1) continue; const k = j * NX + i, w = r < .55 ? 1 : 1 - ((r - .55) / .45) ** 2 * (3 - 2 * (r - .55) / .45); if (w > mask[k]) { mask[k] = w; const c0 = from.cover[k], c1 = c0 + w - c0 * w; q.cover[k] = c1; q.over[k] = (from.over[k] * c0 * (1 - w) + q.val * w) / c1; q.base[k] = from.base[k] + (q.val - from.base[k]) * w; } } };
  const pos = e => { const r = f.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * NX, (e.clientY - r.top) / r.height * NY]; };
  let drag = null;                           // アスペリティを動かしているとき: 何を(a, b, move)、どこから
  f.onpointerdown = e => {
    f.setPointerCapture(e.pointerId); const p = pos(e), q = Q[cur];
    if (cur === 'ab' && mode === 'spot') {
      const x = p[0] * KM, y = p[1] * KM, near = 22 / f.clientWidth * NX * KM, s = spots[pickd], g = s && grips(s), hit = g && Object.entries(g).map(([k, [u, v]]) => [k, Math.hypot(u - x, v - y)]).sort((m, n) => m[1] - n[1])[0];
      if (hit && hit[1] < near) drag = { what: hit[0], x, y, r: Math.min(s[hit[0]], hit[0] === 'a' ? 64 : 32), way: hit[0] === 'a' ? Math.sign(g.a[0] - s.x) : Math.sign(g.b[1] - s.y) };
      else { const r = spots.map((s, i) => [i, Math.hypot((x - s.x) / Math.max(s.a, near), (y - s.y) / Math.max(s.b, near)), s.a * s.b]).filter(v => v[1] < 1.05).sort((m, n) => m[2] - n[2])[0]; pickd = r ? r[0] : -1; drag = r ? { what: 'move', x, y } : null; }
      stale = true; spotUi(); if (!playing) draw(); return;
    }
    keep(); brush = { from: { base: q.base.slice(), over: q.over.slice(), cover: q.cover.slice() }, mask: new Float32Array(NX * NY), q, p }; dab(...p); later();
  };
  f.onpointermove = e => {
    if (drag) { const [u, v] = pos(e), x = u * KM, y = v * KM, s = spots[drag.what && pickd]; if (!drag.moved) { if (Math.hypot(x - drag.x, y - drag.y) < .8) return; keep(); drag.moved = true; }
      if (drag.what === 'a') s.a = clamp(drag.r + (x - drag.x) * drag.way, 2, 64); else if (drag.what === 'b') s.b = clamp(drag.r + (y - drag.y) * drag.way, 2, 32); else { s.x = clamp(s.x + x - drag.x, 0, NX * KM); s.y = clamp(s.y + y - drag.y, 0, NY * KM); drag.x = x; drag.y = y; }
      shape(); later(); return; }
    if (!brush) return; const [x, y] = pos(e), [a, b] = brush.p, n = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / 3)); for (let i = 1; i <= n; i++) dab(a + (x - a) * i / n, b + (y - b) * i / n); brush.p = [x, y]; later(); };
  f.onpointerup = f.onpointercancel = () => brush = drag = null;
  new IntersectionObserver(s => seen = s.at(-1).isIntersecting).observe($('lab'));
  addEventListener('resize', () => { stale = true; draw(); graphs(); }); dark.addEventListener('change', () => { pick(cur); graphs(); });
}
const vTicks = () => ticks($('tick'), look === 2 ? [[0, tx('地震')], [.375, tx('スロー')], [.625, tx('クリープ')], [1, tx('固着したまま')]] : look ? [[0, '−10 MPa'], [.5, '0'], [1, '+10 MPa']] : [[0, tx('固着')], [VPOS, tx('プレート速度')], [at(-5), '10⁻⁵'], [at(-2.6), '10⁻³'], [1, tx('1 m/s')]]);

(async () => {
  const get = async n => new Uint8Array(await (await fetch(n)).arrayBuffer());
  code = await get('bk.wasm'); if (!WebAssembly.validate(code)) code = await get('bk-nosimd.wasm');      // SIMD のない端末
  X = (await WebAssembly.instantiate(code, {})).instance.exports; const m = X.memory.buffer;
  F = [...Array(10).keys()].map(k => new Float32Array(m, X.field(k), W * NY - 8)); P = new Float64Array(m, X.par(), 24); bits = new Int32Array(m, X.field(1), W * NY - 8); state = new Int32Array(m, X.field(2), W * NY - 8);
  setup(); load(0); status(); requestAnimationFrame(t => { prev = t; tick(t); });
})().catch(e => { $('st').textContent = tx('計算を始められませんでした。ページを読み込み直してください。'); console.error(e); });
