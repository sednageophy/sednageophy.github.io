/* 画面。計算は green.js。座標は 東・北・上(km)、図の面の中では (x, y) と震源からの距離 r */
'use strict';
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), D2R = Math.PI / 180, EN = document.documentElement.lang === 'en';
const dark = matchMedia('(prefers-color-scheme:dark)'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const FONT = getComputedStyle(document.body).fontFamily;
const TERM = [tx('合計'), tx('近地項'), tx('中間項'), tx('遠地項')], TAG = TERM.map((t, i) => WORDS['#tag' + i] ?? t), CSSV = ['--all', '--near', '--mid', '--far'];
const LINE = () => dark.matches ? ['#7d8792', '#e76624', '#00a888', '#338ced'] : ['#9aa2ab', '#f47230', '#00b894', '#257de0'];
// 濃淡は、それぞれの項の色で塗る(小さい → 大きい)。成分を見るときは、正負を赤と青で分ける
const RAMP = () => dark.matches
  ? [['#12151a', '#4a525b', '#9aa5b0', '#ffffff'], ['#12151a', '#7a3310', '#e76624', '#ffd9c2'], ['#12151a', '#0b5546', '#00a888', '#c5fff2'], ['#12151a', '#173f75', '#338ced', '#d6e9ff']]
  : [['#ffffff', '#b9bec4', '#6b727a', '#15181c'], ['#ffffff', '#f9b58c', '#ec6420', '#7d2a00'], ['#ffffff', '#86dcc8', '#00a184', '#00463a'], ['#ffffff', '#9dc8f7', '#257de0', '#0e3d7e']];
const SIGN = () => dark.matches ? ['#a9d0ff', '#338ced', '#1b3f6e', '#1d2127', '#6e2a2c', '#eb6263', '#ffc2c0'] : ['#0e3d7e', '#257de0', '#a9cff8', '#f4f4f4', '#f7b3b0', '#ec4647', '#8a1518'];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lut = stops => { const c = stops.map(rgb), o = new Uint32Array(256); for (let i = 0; i < 256; i++) { const x = i / 255 * (c.length - 1), k = Math.min(c.length - 2, x | 0), q = x - k, v = c[k].map((a, j) => Math.round(a + (c[k + 1][j] - a) * q)); o[i] = (255 << 24 | v[2] << 16 | v[1] << 8 | v[0]) >>> 0; } return o; };

// ---------- 設定 ----------
const PLANE = [{ e: [1, 0, 0], u: [0, 1, 0], n: [0, 0, 1] }, { e: [1, 0, 0], u: [0, 0, 1], n: [0, -1, 0] }, { e: [0, 1, 0], u: [0, 0, 1], n: [1, 0, 0] }];
const KIND = [
  { name: tx('横ずれ'), ang: [0, 90, 0], cut: 0 }, { name: tx('逆断層'), ang: [0, 45, 90], cut: 1 }, { name: tx('正断層'), ang: [0, 60, -90], cut: 1 },
  { name: tx('爆発'), cut: 0 }, { name: tx('シングルフォース').replace('ルフ', 'ル<wbr>フ'), force: true, ang: [90, 0], cut: 0 },
];
const st = { kind: 0, both: false, ang: [0, 90, 0], mw: 5.5, lf: 11, T: 10 ** .5, half: 30, a: 6, k: 1.73, rho: 2700, cut: 0, mot: 0, qty: 0, pick: 0, vec: false, big: 0, at: [.19, .46] };      // at: 観測点の位置(図の半幅を1とする)
let src, rad, tEnd = 1, now = 0, playing = !still, seen = true, top10 = 0, dirty = true, chart = true;
const K = () => KIND[st.kind], half = () => st.half * 1000;
function source() {                        // 震源を、向き g に対する s・m・tr に直す関数
  const force = !!K().force, D = D2R;
  if (force) { const [z, p] = st.ang, f = [Math.sin(z * D) * Math.cos(p * D), Math.cos(z * D) * Math.cos(p * D), Math.sin(p * D)]; return { force, tr: 0, v: () => f }; }
  const M = K().ang ? fault(...st.ang) : [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return { force, iso: !K().ang, tr: K().ang ? 0 : 3, v: g => M.map(m => m[0] * g[0] + m[1] * g[1] + m[2] * g[2]) };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function toward(x, y) {                    // 図の面の中の向き (x, y) での s と、面内接線 mt、面外 mn
  const p = PLANE[st.cut], r = Math.hypot(x, y) || 1, c = x / r, q = y / r, g = p.e.map((e, i) => e * c + p.u[i] * q), h = p.e.map((e, i) => -e * q + p.u[i] * c), v = src.v(g);
  return { s: dot(v, g), mt: dot(v, h), mn: dot(v, p.n) };
}
const option = () => ({ force: src.force, both: st.both, size: src.force ? 10 ** st.lf : 10 ** (1.5 * st.mw + 9.1), T: st.T, a: st.a * 1000, b: st.a * 1000 / st.k, rho: st.rho });
/* 5つの時間関数から、項ごとの成分 [合計, 近地, 中間, 遠地] × [動径方向, 接線方向, 面外方向] を作る */
function split(k, q) {
  const A = along(src.force, q.s, src.tr), C = across(src.force), o = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], of = [1, 2, 2, 3, 3];
  for (let i = 0; i < 5; i++) { const v = [k[i] * A[i], k[i] * C[i] * q.mt, k[i] * C[i] * q.mn]; for (let j = 0; j < 3; j++) { o[of[i]][j] += v[j]; o[0][j] += v[j]; } }
  return o;
}

// ---------- 波動場(4枚。1枚を大きく、3枚を小さく描く) ----------
const NR = 420, grid = N => { const f = () => new Float32Array(N * N), c = Object.assign(document.createElement('canvas'), { width: N, height: N }), img = new ImageData(N, N); return { N, r: f(), s: f(), t: f(), n: f(), c, x: c.getContext('2d'), img, pix: new Uint32Array(img.data.buffer) }; };
const wide = grid(320), tiny = grid(96);
function setGeo() {
  spots = {};
  for (const G of [wide, tiny]) for (let j = 0, o = 0; j < G.N; j++) for (let i = 0; i < G.N; i++, o++) { const x = (i + .5) / G.N * 2 - 1, y = 1 - (j + .5) / G.N * 2, q = toward(x, y); G.r[o] = Math.hypot(x, y) / Math.SQRT2 * (NR - 2); G.s[o] = q.s; G.t[o] = q.mt; G.n[o] = q.mn; }
}
/* 対数目盛りの色。大きさの2乗(目盛りの上端が1、下端が1e-6)を32ビットの浮動小数点にして、その上の桁で表を引く。点ごとに対数を計算しなくて済む */
const F1 = new Float32Array(1), B1 = new Int32Array(F1.buffer), digit = v => { F1[0] = v; return B1[0] >> 18; }, LOW = digit(1e-6), STEPS = digit(1) - LOW + 1;
let tones = [], signs = [];
function shades(l, f) { return Uint32Array.from({ length: STEPS }, (_, i) => { B1[0] = LOW + i << 18; return l[f(clamp(1 + Math.log10(F1[0]) / 6, 0, 1)) | 0]; }); }
const Rr = [0, 1, 2, 3].map(() => new Float64Array(NR)), Rt = [0, 1, 2, 3].map(() => new Float64Array(NR)), Rp = [0, 1, 2, 3].map(() => new Float64Array(NR));
function terms() {                         // いまの時刻の、半径ごとの大きさ
  const A1 = along(src.force, 1, 0), A0 = along(src.force, 0, src.tr), C = across(src.force), L = half() * Math.SQRT2 / (NR - 2);
  for (let i = 0; i < NR; i++) {           // 半径ごとに、s・tr・m にかかる量をまとめておく
    const k = rad(Math.max(i, .7) * L, now), f = (a, b, w) => k[a] * w[a] + (b ? k[b] * w[b] : 0);
    [[0, 0], [1, 2], [3, 4]].forEach(([a, b], j) => { Rr[j + 1][i] = f(a, b, A1); Rt[j + 1][i] = f(a, b, A0); Rp[j + 1][i] = f(a, b, C); });
    for (const R of [Rr, Rt, Rp]) R[0][i] = R[1][i] + R[2][i] + R[3][i];
  }
}
function paint(G, p) {                     // 色で塗る。ベクトルのときは、矢印にした成分の大きさを塗る
  const a = Rr[p], b = Rt[p], c = Rp[p], q = st.qty, sign = q && !st.vec, A = +(q < 2), T = +(q === 0 || q === 2), Z = +(q === 3 || q === 0 && !st.vec), k = 100 ** -top10, L = sign ? signs[1] : tones[p], M = sign ? signs[0] : L, out = G.pix;
  for (let o = 0; o < out.length; o++) {
    const x = G.r[o], i = x | 0, e = x - i, al = A * ((a[i] + (a[i + 1] - a[i]) * e) * G.s[o] + b[i] + (b[i + 1] - b[i]) * e), d = c[i] + (c[i + 1] - c[i]) * e, t = T * d * G.t[o], n = Z * d * G.n[o];
    F1[0] = (al * al + t * t + n * n) * k; const h = (B1[0] >> 18) - LOW; out[o] = (al + t + n < 0 ? M : L)[h < 0 ? 0 : h < STEPS ? h : STEPS - 1];
  }
  G.x.putImageData(G.img, 0, 0);
}
/* 矢印。まん中が静止した位置で、長さは対数目盛り(上端から2桁)。面外方向は、手前向きを●、奥向きを○にする */
let spots = {};
const SHAFT = (L, gap) => { const e = Math.min(L * .55, gap * .32); return [e, e * .4]; };      // 矢じりの長さと、幅の半分
function arrows(x, p, w, hole) {
  const large = p === st.big, n = 2 * (large ? clamp(Math.round(w / 59), 5, 9) : 4), gap = w / n, lo = top10 - 2, size = v => clamp((Math.log10(Math.abs(v) + 1e-99) - lo) / 2, 0, 1), key = n + ' ' + large;
  if (!spots[key]) { const l = spots[key] = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = (i + .5) / n * 2 - 1, Y = 1 - (j + .5) / n * 2, r = Math.hypot(X, Y); l.push({ X: (i + .5) / n, Y: (j + .5) / n, c: X / r, q: Y / r, d: r, r: r / Math.SQRT2 * (NR - 2), ...toward(X, Y) }); } }
  const line = new Path2D(), full = new Path2D(), ring = new Path2D(), a = Rr[p], b = Rt[p], d = Rp[p], q = st.qty;
  for (const g of spots[key]) {
    if (g.d * w / 2 < hole + gap * .3) continue;
    const i = g.r | 0, k = g.r - i, at = t => t[i] + (t[i + 1] - t[i]) * k, side = at(d), X = g.X * w, Y = g.Y * w;
    if (q === 3) { const v = side * g.mn, R = size(v) * gap * .3; if (R > .6) { const to = v > 0 ? full : ring; to.moveTo(X + R, Y); to.arc(X, Y, R, 0, 7); } continue; }
    const al = q < 2 ? at(a) * g.s + at(b) : 0, of = q !== 1 ? side * g.mt : 0, v = Math.hypot(al, of), L = size(v) * gap * .96; if (L < 2) continue;
    const dx = (al * g.c - of * g.q) / v, dy = -(al * g.q + of * g.c) / v, [e, f] = SHAFT(L, gap), U = X + dx * L / 2, V = Y + dy * L / 2, P = U - dx * e, Q = V - dy * e;
    line.moveTo(X - dx * L / 2, Y - dy * L / 2); line.lineTo(P, Q); full.moveTo(U, V); full.lineTo(P - dy * f, Q + dx * f); full.lineTo(P + dy * f, Q - dx * f); full.closePath();
  }
  x.strokeStyle = x.fillStyle = INK(); x.lineWidth = large ? 1.8 : 1.1; x.stroke(line); x.fill(full); x.stroke(ring);
}
function fit(c) { const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight, W = Math.round(w * d), H = Math.round(h * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); return [x, w, h]; }
const INK = () => dark.matches ? '#e3e7eb' : '#1a1f26', SUB = () => dark.matches ? '#9aa5b0' : '#59626c', BG = () => dark.matches ? '#12151a' : '#ffffff', GRID = () => dark.matches ? '#303740' : '#d6dbe0';
function halo(x, t, a, b, c = INK()) { x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = BG(); x.globalAlpha = .85; x.strokeText(t, a, b); x.globalAlpha = 1; x.fillStyle = c; x.fillText(t, a, b); }
/* 震源のメカニズムを、震源の位置に描く。断層と爆発は震源球(図の奥の半球を投影したもの)、シングルフォースは力の向き */
const core = Object.assign(document.createElement('canvas'), { width: 120, height: 120 });
function mechanism(x, m, R) {
  x.fillStyle = BG(); x.beginPath(); x.arc(m, m, R + 2, 0, 7); x.fill();
  x.imageSmoothingQuality = 'high'; if (!src.force) return x.drawImage(core, m - R, m - R, 2 * R, 2 * R);
  const f = src.v(), P = PLANE[st.cut], a = dot(f, P.e), b = -dot(f, P.u), h = Math.hypot(a, b); x.strokeStyle = x.fillStyle = INK(); x.lineWidth = Math.max(1, R * .06); x.stroke(); x.lineWidth = Math.max(1.5, R * .16);
  if (h > .2) { const L = R * .78 * h, e = R * .55 * Math.max(h, .6), c = a / h, s = b / h, U = m + c * L, V = m + s * L; x.beginPath(); x.moveTo(m - c * L, m - s * L); x.lineTo(U - c * e * .8, V - s * e * .8); x.stroke(); x.beginPath(); x.moveTo(U, V); x.lineTo(U - c * e - s * e * .5, V - s * e + c * e * .5); x.lineTo(U - c * e + s * e * .5, V - s * e - c * e * .5); x.fill(); }
  else if (dot(f, P.n) > 0) { x.beginPath(); x.arc(m, m, R * .3, 0, 7); x.fill(); }
  else { const d = R * .4; x.beginPath(); x.moveTo(m - d, m - d); x.lineTo(m + d, m + d); x.moveTo(m - d, m + d); x.lineTo(m + d, m - d); x.stroke(); }
}
function panels() {
  terms(); const o = option();
  panel.forEach((c, p) => {
    const large = p === st.big, G = large ? wide : tiny, [x, w] = fit(c), m = w / 2, u = m / half(), R = w * .064; paint(G, p);
    x.fillStyle = BG(); x.fillRect(0, 0, w, w); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'low'; x.globalAlpha = st.vec ? FAINT : 1; x.drawImage(G.c, 0, 0, w, w); x.globalAlpha = 1;
    if (st.vec) arrows(x, p, w, R);
    x.lineWidth = large ? 1.5 : 1; x.strokeStyle = INK(); x.globalAlpha = .6;
    for (const [v, dash] of src.iso ? [[o.a, []]] : [[o.a, []], [o.b, large ? [6, 4] : [3, 2]]]) { x.setLineDash(dash); x.beginPath(); x.arc(m, m, v * now * u, 0, 7); x.stroke(); }
    x.setLineDash([]); x.globalAlpha = 1; mechanism(x, m, R); x.textAlign = 'center';
    if (large) { x.font = `600 14px ${FONT}`; for (const [v, n] of src.iso ? [[o.a, 'P']] : [[o.a, 'P'], [o.b, 'S']]) { const r = v * now * u; if (r > R + 8 && r < m - 10) halo(x, n, m - r * Math.SQRT1_2 - 7, m + r * Math.SQRT1_2 + 14); } }
    const z = large ? 1 : .6, [X, Y] = [m + st.at[0] * m, m - st.at[1] * m]; x.beginPath(); x.moveTo(X - 9 * z, Y - 8 * z); x.lineTo(X + 9 * z, Y - 8 * z); x.lineTo(X, Y + 8 * z); x.closePath(); x.fillStyle = INK(); x.strokeStyle = BG(); x.lineWidth = 2; x.stroke(); x.fill();
    if (p === (src.force ? 2 : src.iso ? 1 : -1)) { const t = tx('この震源では0'), F = s => x.font = `500 ${s}px ${FONT}`; F(14); F(Math.min(large ? 15 : 12, 14 * (w - 12) / x.measureText(t).width)); halo(x, t, m, w * .8, SUB()); }
    if (!large) return;
    const step = nice(st.half * .6), len = step * 1000 * u; x.fillStyle = INK(); x.fillRect(12, w - 14, len, 2); x.textAlign = 'left'; x.font = `500 12px ${FONT}`; halo(x, step + ' km', 12, w - 20);      // 縮尺
    const [r, up] = [[tx('東'), tx('北')], [tx('東'), tx('上')], [tx('北'), tx('上')]][st.cut]; x.font = `500 13px ${FONT}`; x.textAlign = 'right'; halo(x, r, w - 7, m + 5); x.textAlign = 'center'; halo(x, up, m, 17);
  });
}
const FAINT = .5;
const nice = v => { const e = 10 ** Math.floor(Math.log10(v)), f = v / e; return +((f >= 5 ? 5 : f >= 2 ? 2 : 1) * e).toPrecision(1); };

// ---------- 単位 ----------
const UNIT = [[1, 'm'], [1e-2, 'cm'], [1e-3, 'mm'], [1e-6, 'µm'], [1e-9, 'nm'], [1e-12, 'pm']], PER = ['', '/s', '/s²'];
const unit = v => UNIT.find(u => v >= u[0] * .999) || UNIT.at(-1);
const num = v => { const a = Math.abs(v); return (a === 0 ? '0' : a >= 100 ? a.toFixed(0) : a >= 10 ? a.toFixed(1) : a >= .01 ? a.toFixed(2) : a < 5e-4 ? '0' : a.toFixed(3)).replace(/^/, v < 0 && a >= 5e-4 ? '−' : ''); };
const say = v => { const u = unit(Math.abs(v)); return `${num(v / u[0])} ${u[1]}${PER[st.mot]}`; };
const secs = t => t < 9.95 ? t.toFixed(2) : t.toFixed(1), kms = v => v < 9.95 ? v.toFixed(1) : v.toFixed(0);

// ---------- 観測点の波形 ----------
const COMP = [tx('動径方向(震源から外向き)'), tx('接線方向(面内)'), tx('面外方向(図の面に垂直)')], SHORT = [tx('動径方向'), tx('接線方向'), tx('面外方向')];
let wave = null;
function station() {                       // 観測点の波形を計算する
  const [x, y] = st.at, r = Math.max(Math.hypot(x, y), .02) * half(), q = toward(x, y), n = 420, s = [0, 1, 2, 3].map(() => [0, 1, 2].map(() => new Float64Array(n + 1)));
  let peak = 0; for (let i = 0; i <= n; i++) { const o = split(rad(r, i / n * tEnd), q); for (let p = 0; p < 4; p++) for (let c = 0; c < 3; c++) { s[p][c][i] = o[p][c]; peak = Math.max(peak, Math.abs(o[p][c])); } }
  const show = [0, 1, 2].filter(c => [0, 1, 2, 3].some(p => s[p][c].some(v => Math.abs(v) > peak * 1e-6))); if (!show.length) show.push(0);
  wave = { r, q, n, s, peak: peak || 1e-30, show };
}
const PADL = 46, PADT = 22, HEAD = 20, ROW = 146;
function seismogram() {
  const { r, n, s, peak, show } = wave, c = $('g'), H = PADT + show.length * ROW + 20; if (c.style.height !== H + 'px') c.style.height = H + 'px';
  const [x, w] = fit(c), o = option(), X = t => PADL + t / tEnd * (w - PADL - 4), col = LINE(), u = unit(peak), step = nice(peak / u[0]) * u[0]; x.clearRect(0, 0, w, H); x.font = `500 12px ${FONT}`;
  const tp = X(r / o.a), ts = X(r / o.b);
  x.fillStyle = dark.matches ? '#1c2128' : '#f1f3f5'; if (!src.iso) show.forEach((_, i) => x.fillRect(tp, PADT + i * ROW + HEAD, ts - tp, ROW - HEAD));     // P波とS波のあいだ
  show.forEach((k, i) => {
    const top = PADT + i * ROW + HEAD, tall = ROW - HEAD, y0 = top + tall / 2, Y = v => y0 - v / peak * (tall / 2 - 5); x.strokeStyle = GRID(); x.lineWidth = 1;
    for (const v of [-step, 0, step]) { x.globalAlpha = v ? .6 : 1; x.beginPath(); x.moveTo(PADL, Y(v)); x.lineTo(w - 4, Y(v)); x.stroke(); x.globalAlpha = 1; x.textAlign = 'right'; x.fillStyle = SUB(); x.fillText(v ? num(v / u[0]).replace(/\.0+$|(\.\d*?)0+$/, '$1') : '0', PADL - 6, Y(v) + 4); }
    x.save(); x.beginPath(); x.rect(PADL, top, w - PADL - 4, tall); x.clip(); x.lineJoin = 'round';
    for (const p of [0, 3, 2, 1]) { x.beginPath(); for (let j = 0; j <= n; j++) x.lineTo(X(j / n * tEnd), Y(s[p][k][j])); x.lineWidth = p ? 2 : 6; x.strokeStyle = col[p]; x.globalAlpha = p ? 1 : .45; x.stroke(); } x.globalAlpha = 1; x.restore();
    x.textAlign = 'left'; x.fillStyle = INK(); x.fillText(COMP[k], PADL, top - 6);
    x.strokeStyle = SUB(); x.lineWidth = 1; for (const [a, dash] of src.iso ? [[tp, []]] : [[tp, []], [ts, [4, 3]]]) { x.setLineDash(dash); x.beginPath(); x.moveTo(a, top); x.lineTo(a, top + tall); x.stroke(); } x.setLineDash([]);
    x.strokeStyle = INK(); x.lineWidth = 1.5; x.beginPath(); x.moveTo(X(now), top); x.lineTo(X(now), top + tall); x.stroke();      // いまの時刻
  });
  const bottom = PADT + show.length * ROW; x.fillStyle = INK(); x.textAlign = 'center'; for (const [a, t] of src.iso ? [[tp, 'P']] : [[tp, 'P'], [ts, 'S']]) x.fillText(t, clamp(a, PADL + 5, w - 10), 15);
  x.textAlign = 'left'; x.fillStyle = SUB(); x.fillText(u[1] + PER[st.mot], 2, 15);
  const dt = nice(tEnd / 2.4); for (let t = 0; t <= tEnd * .97; t += dt) { x.textAlign = t ? 'center' : 'left'; x.fillText(+t.toPrecision(3) + (t ? '' : tx(' 秒')), X(t), bottom + 16); }
}
function table() {
  const o = split(rad(wave.r, now), wave.q), u = unit(wave.peak), S = wave.show, cell = v => num(v / u[0]);
  $('vh').innerHTML = `<tr><th>${tx('いまの値')} (${u[1]}${PER[st.mot]})</th>${S.map(c => `<th>${SHORT[c]}</th>`).join('')}</tr>`;
  $('vb').innerHTML = [1, 2, 3, 0].map(p => `<tr class="${p ? '' : 'sum'}"><th><i class="k" style="--c:var(${CSSV[p]})"></i>${TERM[p]}</th>${S.map(c => `<td>${cell(o[p][c])}</td>`).join('')}</tr>`).join('');
}

// ---------- 距離減衰 ----------
const ND = 72; let decay = null;
function peaks() {
  const q = wave.q, lo = half() * .04, hi = half() * 5, o = option(), v = [[], [], [], []], pair = []; let cross = null;
  for (let i = 0; i < ND; i++) {
    const r = lo * (hi / lo) ** (i / (ND - 1)), t0 = r / o.a, t1 = r / o.b + o.T, m = [0, 0, 0, 0]; let nm = 0;
    const seen = []; for (let j = 0; j <= 40; j++) seen.push(t0 + j / 40 * o.T, r / o.b + j / 40 * o.T, t0 + j / 40 * (t1 - t0));      // P波、S波のパルスと、そのあいだ
    for (const t of seen) { const z = split(rad(r, t), q); for (let p = 0; p < 4; p++) m[p] = Math.max(m[p], Math.hypot(...z[p])); nm = Math.max(nm, Math.hypot(...z[1].map((a, k) => a + z[2][k]))); }
    m.forEach((a, p) => v[p].push(a)); const d = Math.log(Math.max(nm, 1e-99) / Math.max(m[3], 1e-99)); if (i && pair.at(-1) > 0 && d <= 0) cross = lo * (hi / lo) ** ((i - 1 + pair.at(-1) / (pair.at(-1) - d)) / (ND - 1)); pair.push(d);
  }
  decay = { lo, hi, v, cross, near: pair[0] > 0, max: Math.max(...v.flat()) };
}
const SUP = n => '⁻' + '⁰¹²³⁴⁵⁶'[-n];
function curve() {
  const { lo, hi, v, cross, max } = decay, [x, w, h] = fit($('d')), L = 52, B = h - 26, T = 24, Rr = w - (EN ? 104 : 78), col = LINE(), X = r => L + Math.log(r / lo) / Math.log(hi / lo) * (Rr - L);
  const e1 = Math.ceil(Math.log10(max)), e0 = e1 - 5, Y = a => T + (e1 - Math.log10(Math.max(a, 1e-99))) / (e1 - e0) * (B - T); x.clearRect(0, 0, w, h); x.font = `500 12px ${FONT}`;
  if (cross) { x.fillStyle = dark.matches ? '#1c2128' : '#f1f3f5'; x.fillRect(L, T, X(cross) - L, B - T); }
  x.lineWidth = 1; x.strokeStyle = GRID(); x.fillStyle = SUB(); x.textAlign = 'right';
  for (let e = e0; e <= e1; e++) { x.beginPath(); x.moveTo(L, Y(10 ** e)); x.lineTo(Rr, Y(10 ** e)); x.stroke(); const u = unit(10 ** e); if ((e1 - e) % (h > 200 ? 1 : 2) === 0) x.fillText(+(10 ** e / u[0]).toPrecision(1) + ' ' + u[1], L - 6, Y(10 ** e) + 4); }
  x.textAlign = 'center'; for (let e = Math.floor(Math.log10(lo)); e <= 7; e++) for (const m of [1, 3]) { const r = m * 10 ** e; if (r >= lo * 1.05 && r <= hi) x.fillText(+(r / 1000).toPrecision(1) + (r * (m === 1 ? 3 : 10 / 3) > hi ? ' km' : ''), X(r), B + 17); }
  if (PER[st.mot]) { x.textAlign = 'left'; x.fillText(PER[st.mot], 4, 14); }
  x.save(); x.beginPath(); x.rect(L, T - 2, Rr - L, B - T + 2); x.clip(); x.lineJoin = 'round';
  for (const p of [0, 3, 2, 1]) { if (!(Math.max(...v[p]) > 0)) continue; x.beginPath(); for (let i = 0; i < ND; i++) x.lineTo(X(lo * (hi / lo) ** (i / (ND - 1))), Y(v[p][i])); x.lineWidth = p ? 2 : 6; x.globalAlpha = p ? 1 : .45; x.strokeStyle = col[p]; x.stroke(); } x.restore();
  const tags = [1, 2, 3].filter(p => v[p].at(-1) > max * 1e-14).map(p => ({ p, y: clamp(Y(v[p].at(-1)), T + 6, B - 2), n: Math.round(Math.log(v[p].at(-1) / v[p].at(-5)) / (4 * Math.log(hi / lo) / (ND - 1))) })).sort((a, b) => a.y - b.y);
  for (let i = tags.length - 2; i >= 0; i--) if (tags[i + 1].y - tags[i].y < 17) tags[i].y = tags[i + 1].y - 17;
  x.textAlign = 'left'; for (const g of tags) { x.fillStyle = INK(); x.fillText(`${TAG[g.p]} r${SUP(g.n)}`, Rr + 7, g.y + 4); }
  if (cross) { const a = X(cross); x.fillStyle = SUB(); x.setLineDash([2, 3]); x.strokeStyle = SUB(); x.beginPath(); x.moveTo(a, T); x.lineTo(a, B); x.stroke(); x.setLineDash([]); x.textAlign = 'center'; x.fillText(kms(cross / 1000) + ' km', clamp(a, L + 20, Rr - 20), 15); }
  const a = X(clamp(wave.r, lo, hi)); x.strokeStyle = INK(); x.lineWidth = 1.5; x.beginPath(); x.moveTo(a, T); x.lineTo(a, B); x.stroke(); x.fillStyle = INK(); x.beginPath(); x.moveTo(a - 7, B - 12); x.lineTo(a + 7, B - 12); x.lineTo(a, B); x.fill();
}

// ---------- 震源球。押しが黒、引きが白なのは決まりなので、暗い画面でも入れ替えない ----------
function ball(c, P) {                      // 図の奥の半球を、等積投影で面に写す(水平面なら下半球)
  const n = c.width, x = c.getContext('2d'), d = x.createImageData(n, n), R = n / 2 - 3, push = rgb('#15181c'), pull = rgb('#ffffff');
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o += 4) { const X = (i + .5 - n / 2) / R, Y = (n / 2 - j - .5) / R, q = Math.hypot(X, Y); if (q > 1) continue; const t = 2 * Math.asin(q / Math.SQRT2), h = q || 1, g = P.e.map((v, i) => Math.sin(t) * (v * X + P.u[i] * Y) / h - Math.cos(t) * P.n[i]), k = clamp(.5 + dot(src.v(g), g) * 14, 0, 1); for (let e = 0; e < 3; e++) d.data[o + e] = pull[e] + (push[e] - pull[e]) * k; d.data[o + 3] = 255; }
  x.putImageData(d, 0, 0); x.beginPath(); x.arc(n / 2, n / 2, R, 0, 7); x.lineWidth = 3; x.strokeStyle = INK(); x.stroke();
}

// ---------- まとめ ----------
function rebuild(all) {                    // 設定が変わったとき。all でなければ、観測点が動いただけ
  if (all) {
    src = source(); const o = option(); rad = radial(o, st.mot); const old = tEnd; tEnd = (half() * Math.SQRT2 / o.b + o.T) * 1.04; now = clamp(now / old, 0, 1) * tEnd; setGeo(); ball($('b'), PLANE[0]); if (!src.force) ball(core, PLANE[st.cut]);
    let m = 0; for (let i = 0; i <= 60; i++) { const r = half() * .22, k = rad(r, r / o.a + i / 60 * (r / o.b - r / o.a + o.T)), z = split(k, { s: .7, mt: .7, mn: 0 }); m = Math.max(m, Math.hypot(...z[0])); } top10 = Math.log10(m);
    choices();
  }
  station(); peaks(); chart = dirty = true; texts();
}
const PART = () => [st.vec ? tx(st.cut ? '面内成分' : '水平成分') : tx('大きさ'), tx('動径方向'), tx('接線方向'), tx('面外方向')];
function choices() {                       // 選べる成分。選んだもの(pick)が0になる面では、0でないものを見せる
  const any = a => +a.some(v => Math.abs(v) > 1e-6), r = +(!!src.tr || any(wide.s)), t = any(wide.t), n = any(wide.n), has = st.vec ? [+(r || t), r, t, n] : [1, 1, t, n], name = PART();
  st.qty = has[st.pick] ? st.pick : has.indexOf(1); [...$('qty').children].forEach((b, i) => { b.disabled = !has[i]; b.textContent = name[i]; }); press($('qty'), st.qty); legend(); dirty = true;
}
const ticks = list => $('kt').innerHTML = list.map(([x, y]) => { const v = +y.toPrecision(1), u = unit(Math.abs(v) || 1); return `<span style="left:${x * 100}%">${v ? (v < 0 ? '−' : '') + +(Math.abs(v) / u[0]).toPrecision(1) + ' ' + u[1] + PER[st.mot] : '0'}</span>`; }).join('');
function legend() {
  const S = SIGN(), l = lut(S), p = 10 ** top10, sign = st.qty && !st.vec, dot3 = st.qty === 3, n = 7, gap = 24; tones = RAMP().map(s => shades(lut(s), h => 255 * h)); signs = [shades(l, h => 127.5 - 127.5 * h), shades(l, h => 127.5 + 127.5 * h)];
  $('kn').textContent = PART()[st.qty]; $('ramps').innerHTML = (sign ? [S] : RAMP()).map(s => `<span style="background:linear-gradient(90deg,${s.join()})${st.vec ? ';opacity:' + FAINT : ''}"></span>`).join('')
    + (st.vec ? `<div class="sizes" aria-hidden="true">${[...Array(n).keys()].map(i => { const h = (i + 1) / n, L = h * gap * .96, [e, f] = SHAFT(L, gap), y = 12 - L / 2; return `<svg style="left:${(1 + 2 * h) / 3 * 100}%" width="16" height="24">${dot3 ? `<circle cx="8" cy="12" r="${h * gap * .3}"/>` : `<path d="M8 ${12 + L / 2}V${y + e}"/><path class="h" d="M8 ${y}l${f} ${e}h${-2 * f}z"/>`}</svg>`; }).join('')}</div>` : '');
  ticks(sign ? [[0, -p], [1 / 6, -p / 10], [.5, 0], [5 / 6, p / 10], [1, p]] : [[0, p / 1000], [1 / 3, p / 100], [2 / 3, p / 10], [1, p]]);
  const note = [tx('小さい図を押すと、大きい図と入れ替わります。'), tx(src.force ? '中央の印は、力の向きです。' : st.cut ? '中央は震源球で、図の奥の半球を投影しています。黒が押し、白が引きです。' : '中央は震源球(下半球投影)で、黒が押し、白が引きです。')];
  if (st.vec) note.push(tx(dot3 ? '●は手前向き、○は奥向き、円の大きさが成分の大きさ(対数)です。' : '矢印の向きがベクトルの向き、長さが大きさ(対数)です。')); $('cn').textContent = note.join(EN ? ' ' : '');
}
const usual = () => 2 * 1.2e-8 * (10 ** (1.5 * st.mw + 16.1)) ** (1 / 3);      // Duputel et al. (2013) の1式: 半分の長さ = 1.2e-8 M0^(1/3)(M0はdyne·cm)
function texts() {
  const o = option(), r = wave.r / 1000, lam = (src.iso ? o.a : o.b) * o.T / 1000, [x, y] = st.at.map(v => v * st.half), pl = [[tx('東'), tx('西'), tx('北'), tx('南')], [tx('東'), tx('西'), tx('上'), tx('下')], [tx('北'), tx('南'), tx('上'), tx('下')]][st.cut];
  $('wh').textContent = tx('震源から{0} km({1} {2}、{3} {4} km)', kms(r), x < 0 ? pl[1] : pl[0], kms(Math.abs(x)), y < 0 ? pl[3] : pl[2], kms(Math.abs(y)));
  const end = split(rad(wave.r, wave.r / o.b + o.T * 1.001), wave.q)[0], left = Math.hypot(...end);
  $('wn').textContent = st.mot === 0 ? src.force ? tx('力が働かなくなるので、揺れが終わると変位は0に戻ります。') : tx('揺れが終わったあとも、{0}の変位が残ります。近地項と中間項の和です。', say(left)) : tx('灰色の帯は、P波とS波の到着のあいだです。');
  const c = decay.cross; $('dn').textContent = tx(src.iso ? '観測点の距離は、P波の波長(α×T = {0} km)の{1}倍です。' : '観測点の距離は、S波の波長(β×T = {0} km)の{1}倍です。', kms(lam), (r / lam).toFixed(r / lam < 1 ? 2 : 1)) + (c ? tx('この方向では、{0} kmより近いと、近地項と中間項の和が遠地項より大きくなります。', kms(c / 1000)) : decay.near ? tx('この方向では、図の範囲のどこでも、近地項と中間項の和が遠地項より大きくなります。') : tx('この方向では、図の範囲のどこでも、遠地項のほうが大きくなります。'));
  $('Ro').textContent = tx('±{0} km', kms(st.half)); $('To').textContent = tx('{0} 秒', st.T < 10 ? st.T.toFixed(1) : st.T.toFixed(0)); $('ao').textContent = st.a.toFixed(1) + ' km/s'; $('ko').textContent = st.k.toFixed(2); $('rhoo').textContent = st.rho + ' kg/m³';
  const f = src.force; $('mN').textContent = f ? tx('力の最大値') : tx('Mw'); $('mo').textContent = f ? (10 ** (st.lf % 1)).toFixed(1) + '×10' + [...String(Math.floor(st.lf + 1e-9))].map(d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).join('') + ' N' : st.mw.toFixed(1);
  const hd = usual(); $('Tf').hidden = f; $('shape').hidden = !f; $('Tn').textContent = f ? tx(st.both ? '地すべりでは、加速から減速に移るときに力の向きが逆になり、力積の合計は0になります。向きの設定は前半のもので、すべる向きの反対です。' : '衝突や重りの落下のように、外から一方向に加わる力です。') : tx('Mw{0}の地震の平均的な長さは{1}秒程度です。', st.mw.toFixed(1), hd < 10 ? hd.toFixed(1) : hd.toFixed(0));
}
let frame = 0;
function draw() { panels(); seismogram(); if (frame++ % 4 === 0 || !playing) table(); if (chart) { curve(); chart = false; } $('to').textContent = secs(now) + tx(' 秒'); $('t').value = now / tEnd; dirty = false; }
let prev = 0, rest = 0;
function tick(t) {
  requestAnimationFrame(tick); const dt = Math.min(t - prev, 60); prev = t; if (!seen) return;
  if (playing) { if (now >= tEnd) { rest += dt; if (rest > 900) { now = 0; rest = 0; } else if (!dirty) return; } else now = Math.min(tEnd, now + dt / 9000 * tEnd); dirty = true; }
  if (dirty) draw();
}

// ---------- 操作 ----------
const seg = (el, names, on, f) => { el.innerHTML = names.map((n, i) => `<button aria-pressed="${i === on}">${n}</button>`).join(''); [...el.children].forEach((b, i) => b.onclick = () => { press(el, i); f(i); }); };
const press = (el, i) => [...el.children].forEach((b, j) => b.setAttribute('aria-pressed', i === j));
function angles() {
  const L = K().force ? [[tx('方位'), 0, 360, 5], [tx('上向きの傾き'), -90, 90, 5]] : [[tx('走向'), 0, 360, 5], [tx('傾斜'), 0, 90, 5], [tx('すべり角'), -180, 180, 5]], on = !!K().ang; $('aim').hidden = !on; if (!on) return;
  $('ang').innerHTML = L.map(([n, a, b, s], i) => `<label class="sl" style="grid-template-columns:${EN ? 5.6 : 6.4}em 1fr 3em"><span>${n}</span><input type="range" min="${a}" max="${b}" step="${s}" value="${st.ang[i]}"><output>${String(st.ang[i]).replace('-', '−')}°</output></label>`).join('');
  [...$('ang').querySelectorAll('input')].forEach((e, i) => e.oninput = () => { st.ang[i] = +e.value; e.nextElementSibling.textContent = e.value.replace('-', '−') + '°'; later(true); });
}
let wait = 0, whole = false; const later = all => { whole ||= all; if (!wait) wait = requestAnimationFrame(() => { wait = 0; rebuild(whole); whole = false; }); };
function kind(i) { st.kind = i; if (K().ang) st.ang = [...K().ang]; st.cut = K().cut; press($('cut'), st.cut); const f = K().force, m = $('m'); m.min = f ? 8 : 3; m.max = f ? 13 : 8.5; m.step = .1; m.value = f ? st.lf : st.mw; angles(); rebuild(true); }
const panel = [0, 1, 2, 3].map(p => { const f = document.createElement('figure'); f.innerHTML = `<figcaption><i class="k" style="--c:var(${CSSV[p]})"></i>${TERM[p]}</figcaption><canvas></canvas>`; $('four').append(f); return f.lastChild; });
function enlarge(p) { st.big = p; panel.forEach((c, i) => { const on = i === p; c.parentNode.className = on ? 'big' : ''; c.setAttribute('role', on ? 'img' : 'button'); c.tabIndex = on ? -1 : 0; c.setAttribute('aria-label', tx(on ? '{0}の分布。押した場所に観測点が動く' : '{0}を大きく見る', TERM[i])); }); dirty = true; }
panel.forEach((c, me) => {                 // 大きい図は、観測点を引くか、押した場所へ動かす。▼の近くから始めたときだけ、画面のスクロールを止める。小さい図は、押すと大きくする
  const large = () => me === st.big; let drag = false, held = false; const pos = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2]; }, near = e => { const p = pos(e); return Math.hypot(p[0] - st.at[0], p[1] - st.at[1]) * c.clientWidth / 2 < 30; };
  const put = e => { const [x, y] = pos(e).map(v => clamp(v, -.97, .97)), r = Math.hypot(x, y); st.at = r < .04 ? [.04, 0] : [x, y]; later(false); };
  c.addEventListener('touchstart', e => { if (large() && near(e.touches[0])) e.preventDefault(); }, { passive: false });
  c.onpointerdown = e => { held = large(); if (held && (near(e) || e.pointerType === 'mouse')) { drag = true; c.setPointerCapture(e.pointerId); put(e); } }; c.onpointermove = e => { if (drag) put(e); }; c.onpointerup = c.onpointercancel = () => drag = false;
  c.onclick = e => { if (held) put(e); e.stopPropagation(); if (!large()) enlarge(me); }; c.parentNode.onclick = () => { if (!large()) enlarge(me); };
  c.onkeydown = e => { if (!large() && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); enlarge(me); $('four').focus(); } };
});
enlarge(0);
$('four').tabIndex = 0; $('four').setAttribute('role', 'group'); $('four').setAttribute('aria-label', tx('矢印キーで観測点を動かせます'));
$('four').onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return; e.preventDefault(); st.at = st.at.map((v, i) => clamp(v + d[i] * .03, -.97, .97)); if (Math.hypot(...st.at) < .04) st.at = [.04, 0]; later(false); };
const slideX = (c, f) => { let on = false; const go = e => { const b = c.getBoundingClientRect(); f(e.clientX - b.left, b.width); }; c.onpointerdown = e => { on = true; c.setPointerCapture(e.pointerId); go(e); }; c.onpointermove = e => { if (on) go(e); }; c.onpointerup = c.onpointercancel = () => on = false; };
const pause = () => { if (playing) $('play').click(); };
slideX($('g'), (x, w) => { pause(); now = clamp((x - PADL) / (w - PADL - 4), 0, 1) * tEnd; dirty = true; });
slideX($('d'), (x, w) => { const R = w - (EN ? 104 : 78), r = decay.lo * (decay.hi / decay.lo) ** clamp((x - 52) / (R - 52), 0, 1) / half(), h = Math.hypot(...st.at), dir = st.at.map(v => v / h), lim = .97 / Math.max(...dir.map(Math.abs)); st.at = dir.map(v => v * clamp(r, .04, lim)); later(false); });
$('play').onclick = () => { playing = !playing; if (playing && now >= tEnd) now = 0; label(); dirty = true; }; const label = () => $('play').textContent = playing ? tx('一時停止') : tx('再生');
$('t').oninput = e => { pause(); now = e.target.value * tEnd; dirty = true; };
seg($('type'), KIND.map(k => k.name), 0, kind); seg($('cut'), [tx('水平面'), tx('東西の断面'), tx('南北の断面')], 0, i => { st.cut = i; rebuild(true); });
seg($('shape'), [tx('片側パルス'), tx('往復(地すべり)')], 0, i => { st.both = !!i; rebuild(true); });
seg($('show'), [tx('色'), tx('ベクトル')], 0, i => { st.vec = !!i; choices(); });
seg($('mot'), [tx('変位'), tx('速度'), tx('加速度')], 0, i => { st.mot = i; rebuild(true); }); seg($('qty'), PART(), 0, i => { st.qty = st.pick = i; legend(); dirty = true; });
const bind = (id, get, set) => { $(id).value = get(); $(id).oninput = e => { set(+e.target.value); later(true); }; };
bind('T', () => Math.log10(st.T), v => st.T = 10 ** v); bind('R', () => Math.log10(st.half), v => st.half = 10 ** v); bind('a', () => st.a, v => st.a = v); bind('k', () => st.k, v => st.k = v); bind('rho', () => st.rho, v => st.rho = v);
$('Tf').onclick = () => { st.T = usual(); $('T').value = Math.log10(st.T); rebuild(true); };
$('m').oninput = e => { if (K().force) st.lf = +e.target.value; else st.mw = +e.target.value; later(true); };
new IntersectionObserver(s => seen = s.at(-1).isIntersecting).observe($('lab')); addEventListener('resize', () => { dirty = chart = true; }); dark.addEventListener('change', () => rebuild(true));
kind(0); label(); if (still) { now = tEnd * .55; dirty = true; } requestAnimationFrame(t => { prev = t; tick(t); });
