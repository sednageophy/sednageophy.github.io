/* 震源球(下半球の等積投影)。つかんで転がすと、P波の押し引きと周りの波形が変わる。
   座標は 北・東・下。放射は P波の遠地項だけ:
     断層     2 (g·n)(g·d)   n = 節面の法線、d = すべりの向き。波形は片側のパルス(モーメント速度)
     地すべり g·f            f = 滑り出しに地面が受ける力。波形は往復のパルス(力の時間変化) */
(() => {
  const root = document.getElementById('ball');
  if (!root) return;
  const cv = root.querySelector('canvas'), grip = root.querySelector('.grip'), c = cv.getContext('2d');
  const say = document.getElementById('say'), nums = document.getElementById('nums');
  const buttons = [...document.querySelectorAll('[data-src]')];
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const D = Math.PI / 180, SOOT = [31, 21, 25];

  // ---- ベクトル ----
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const neg = a => a.map(v => -v);
  const mix = (a, b, q) => a.map((v, i) => v + (b[i] - v) * q);
  const turn = (v, k, w) => {                       // 軸 k のまわりに角 w だけ回す
    const s = Math.sin(w), q = Math.cos(w), x = cross(k, v), p = dot(k, v) * (1 - q);
    return v.map((e, i) => e * q + x[i] * s + k[i] * p);
  };
  const fault = (strike, dip, rake) => {
    const [f, d, l] = [strike * D, dip * D, rake * D];
    return {
      n: [-Math.sin(d) * Math.sin(f), Math.sin(d) * Math.cos(f), -Math.cos(d)],
      d: [Math.cos(l) * Math.cos(f) + Math.cos(d) * Math.sin(l) * Math.sin(f),
        Math.cos(l) * Math.sin(f) - Math.cos(d) * Math.sin(l) * Math.cos(f), -Math.sin(d) * Math.sin(l)],
    };
  };
  const angles = (n, d) => {                        // 法線とすべりから 走向・傾斜・すべり角
    if (n[2] > 0) { n = neg(n); d = neg(d); }
    const dip = Math.acos(Math.min(1, -n[2])), f = Math.atan2(-n[0], n[1]);
    const up = cross([Math.cos(f), Math.sin(f), 0], n);
    return [(f / D + 360) % 360, dip / D, Math.atan2(-dot(d, up), dot(d, [Math.cos(f), Math.sin(f), 0])) / D];
  };

  // ---- 震源 ----
  const SRC = {
    reverse: { ...fault(200, 25, 90) }, normal: { ...fault(200, 50, -90) }, strike: { ...fault(50, 88, 178) },
    slide: { f: neg([Math.cos(35 * D) * Math.cos(30 * D), Math.cos(35 * D) * Math.sin(30 * D), Math.sin(35 * D)]) },
  };
  const s = { n: SRC.reverse.n, d: SRC.reverse.d, f: SRC.slide.f, m: 0 };   // m: 0 = 断層、1 = 地すべり
  let slide = false, reveal = still ? 1 : 0;
  const amp = g => (1 - s.m) * 2 * dot(g, s.n) * dot(g, s.d) + s.m * dot(g, s.f);
  const kind = () => {                              // P・T・B 軸の傾きで型を分ける
    if (slide) return 'slide';
    const down = v => Math.asin(Math.min(1, Math.abs(unit(v)[2]))) / D;
    const T = down(s.n.map((v, i) => v + s.d[i])), P = down(s.n.map((v, i) => v - s.d[i])), B = down(cross(s.n, s.d));
    return T > 50 ? 'reverse' : P > 50 ? 'normal' : B > 60 ? 'strike' : '';
  };

  // ---- 描画 ----
  let W = 0, r = 1, R = 0, px = null, img, off;
  function size() {
    W = root.clientWidth; r = Math.min(2, devicePixelRatio || 1); R = W * 0.31;
    cv.width = cv.height = Math.round(W * r);
    const N = Math.ceil(R * r) * 2 + 2; img = new ImageData(N, N);
    off = document.createElement('canvas'); off.width = off.height = N;
    px = { N, x: new Float32Array(N * N), y: new Float32Array(N * N), z: new Float32Array(N * N), a: new Float32Array(N * N), out: new Uint32Array(img.data.buffer) };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = (i + 0.5 - N / 2) / (R * r), v = (N / 2 - j - 0.5) / (R * r), q = Math.min(1.02, Math.hypot(u, v)) / Math.SQRT2;
      const t = 2 * Math.asin(q), h = Math.hypot(u, v) || 1, o = j * N + i;      // t = 真下から測った射出角
      px.x[o] = Math.sin(t) * v / h; px.y[o] = Math.sin(t) * u / h; px.z[o] = Math.cos(t);
    }
  }
  function paint() {
    const { N, x, y, z, a, out } = px, [n, d, f, m] = [s.n, s.d, s.f, s.m];
    for (let o = 0; o < N * N; o++) {
      a[o] = 2 * (1 - m) * (x[o] * n[0] + y[o] * n[1] + z[o] * n[2]) * (x[o] * d[0] + y[o] * d[1] + z[o] * d[2]) + m * (x[o] * f[0] + y[o] * f[1] + z[o] * f[2]);
    }
    for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) {      // 節線は振幅の傾きを使ってなめらかに塗り分ける
      const o = j * N + i, g = Math.abs(a[o] - a[o - 1]) + Math.abs(a[o] - a[o - N]) + 1e-5;
      const q = Math.max(0, Math.min(1, 0.5 + a[o] / g)), k = e => Math.round(255 + (SOOT[e] - 255) * q);
      out[o] = (255 << 24 | k(2) << 16 | k(1) << 8 | k(0)) >>> 0;
    }
    off.getContext('2d').putImageData(img, 0, 0);
  }
  const bump = t => t < 0 || t > 1 ? 0 : Math.sin(Math.PI * t) ** 2;
  const swing = t => t < 0 || t > 1 ? 0 : Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t) * 1.3;
  function draw() {
    if (!px) return;
    const o = W / 2, fine = Math.max(1.5, W / 260);
    paint();
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W, W);
    c.save(); c.beginPath(); c.arc(o, o, R, 0, 7); c.clip(); c.drawImage(off, o - px.N / 2 / r, o - px.N / 2 / r, px.N / r, px.N / r); c.restore();
    // 方位の目盛り(15度ごと)
    const r0 = R + W * 0.012, r1 = r0 + W * 0.014;
    c.lineCap = 'butt';
    for (let k = 0; k < 24; k += 2) { c.beginPath(); c.arc(o, o, (r0 + r1) / 2, k * 15 * D - Math.PI / 2, (k + 1) * 15 * D - Math.PI / 2); c.lineWidth = r1 - r0; c.strokeStyle = '#fff'; c.stroke(); }
    c.lineWidth = 1; for (const q of [r0, r1]) { c.beginPath(); c.arc(o, o, q, 0, 7); c.stroke(); }
    // まわりの12点での波形。上向きが押し
    const w = W * 0.125, h = W * 0.05, rr = R + W * 0.115;
    c.lineWidth = fine; c.lineJoin = c.lineCap = 'round';
    for (let k = 0; k < 12; k++) {
      const z = (15 + 30 * k) * D, A = amp([Math.cos(z), Math.sin(z), 0]), X = o + rr * Math.sin(z) - w / 2, Y = o - rr * Math.cos(z);
      c.beginPath();
      for (let i = 0; i <= 48 * reveal; i++) { const t = i / 48; c.lineTo(X + t * w, Y - A * h * ((1 - s.m) * bump((t - 0.3) / 0.4) + s.m * swing((t - 0.2) / 0.65))); }
      c.stroke();
    }
    c.fillStyle = '#fff'; c.font = `600 ${Math.max(13, W * 0.032)}px "IBM Plex Sans JP","Hiragino Sans",sans-serif`; c.textAlign = 'center'; c.fillText('N', o, o - r1 - W * 0.014);
    tell();
  }

  // ---- 文字の表示 ----
  const SAY = {
    reverse: '押し縮める力でずれる断層です。球の真ん中、つまり真下へ向かうP波が「押し」(黒)になります。',
    normal: '引っぱる力でずれる断層です。真下へ向かうP波は「引き」(白)になり、逆断層の球を白黒反転した形になります。',
    strike: '水平にずれる断層です。押しと引きが、上から見て4つに分かれます。',
    '': '縦と横の両方にずれる断層です。押し引きの境目は、いつも直交する2枚の面になります。',
    slide: '山が崩れると、地面は滑る向きと反対に押されます。押し引きは2つに分かれ、止まるときに力が逆を向くので、波形は往復します。',
  };
  let told = '';
  const put = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  function tell() {
    const k = kind(), deg = v => `${Math.round(v)}°`.replace('-', '−'), az = v => deg(Math.round(v) % 360);
    if (k !== told) { told = k; for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.src === k); say.textContent = SAY[k]; }
    let rows;
    if (slide) {
      const h = Math.asin(Math.max(-1, Math.min(1, -s.f[2]))) / D;
      rows = [['はじめの力', `方位 ${az((Math.atan2(s.f[1], s.f[0]) / D + 360) % 360)} ${h >= 0 ? '上' : '下'}向き ${deg(Math.abs(h))}`]];
    } else {
      rows = [angles(s.n, s.d), angles(s.d, s.n)].map((a, i) => [`節面${i + 1}`, `走向 ${az(a[0])} 傾斜 ${deg(a[1])} すべり角 ${deg(a[2])}`]);
    }
    while (nums.children.length > rows.length) nums.lastChild.remove();
    while (nums.children.length < rows.length) { const e = document.createElement('div'); e.append(document.createElement('dt'), document.createElement('dd')); nums.append(e); }
    rows.forEach((q, i) => { put(nums.children[i].children[0], q[0]); put(nums.children[i].children[1], q[1]); });
    grip.setAttribute('aria-label', `震源球。${rows.map(q => q.join(' ')).join('、')}。矢印キーで転がせます`);
  }

  // ---- 動き ----
  let job = 0;
  function run(ms, step) {
    cancelAnimationFrame(job);
    if (still) { step(1); draw(); return; }
    const t0 = performance.now();
    const tick = now => { const q = Math.min(1, Math.max(0, (now - t0) / ms)); step(q); draw(); if (q < 1) job = requestAnimationFrame(tick); };
    job = requestAnimationFrame(tick);
  }
  const ease = q => 1 - (1 - q) ** 3;
  function square(n, d) { n = unit(n); const p = dot(n, d); return [n, unit(d.map((v, i) => v - p * n[i]))]; }
  function choose(name) {
    const was = slide, m0 = s.m, a = { n: s.n, d: s.d, f: s.f }; slide = name === 'slide';
    let b = SRC[name];
    if (!slide) {                                   // 同じ震源球になる4通りのうち、いちばん近い向きへ転がす
      const near = [[b.n, b.d], [neg(b.n), neg(b.d)], [b.d, b.n], [neg(b.d), neg(b.n)]].sort((p, q) => dot(q[0], a.n) + dot(q[1], a.d) - dot(p[0], a.n) - dot(p[1], a.d))[0];
      b = { n: near[0], d: near[1] };
    }
    const wave = was !== slide;
    run(wave ? 1100 : 700, q => {
      const e = ease(q); s.m = m0 + ((slide ? 1 : 0) - m0) * ease(Math.min(1, q * 1.8));
      if (slide) s.f = unit(mix(a.f, b.f, e)); else [s.n, s.d] = square(mix(a.n, b.n, e), mix(a.d, b.d, e));
      reveal = wave ? q : 1;
    });
  }
  function roll(dx, dy) {                           // 画面の動き(右 dx、上 dy、半径を1とする)だけ球を転がす
    const w = Math.hypot(dx, dy); if (!w) return;
    const k = cross([0, 0, 1], [dy / w, dx / w, 0]);
    [s.n, s.d] = square(turn(s.n, k, w), turn(s.d, k, w)); s.f = unit(turn(s.f, k, w));
  }
  let last = null, wait = 0;
  const later = () => { if (!wait) wait = requestAnimationFrame(() => { wait = 0; draw(); }); };
  grip.addEventListener('pointerdown', e => { cancelAnimationFrame(job); reveal = 1; s.m = slide ? 1 : 0; last = [e.clientX, e.clientY]; grip.setPointerCapture(e.pointerId); });
  grip.addEventListener('pointermove', e => { if (!last) return; roll((e.clientX - last[0]) / R, -(e.clientY - last[1]) / R); last = [e.clientX, e.clientY]; later(); });
  for (const t of ['pointerup', 'pointercancel']) grip.addEventListener(t, () => { last = null; });
  grip.addEventListener('keydown', e => {
    const q = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (q) { e.preventDefault(); cancelAnimationFrame(job); reveal = 1; s.m = slide ? 1 : 0; roll(q[0] * 5 * D, q[1] * 5 * D); draw(); }
  });
  for (const b of buttons) b.addEventListener('click', () => choose(b.dataset.src));
  new ResizeObserver(() => { if (root.clientWidth !== W) { size(); draw(); } }).observe(root);
  size(); draw();
  document.fonts?.ready.then(() => draw());

  // 開いたときに一度だけ、転がって止まる
  if (!still) { const n = s.n, d = s.d, k = unit([0.8, -0.6, 0]); run(1300, q => { const w = (1 - ease(q)) * 1.3; s.n = turn(n, k, w); s.d = turn(d, k, w); reveal = Math.max(0, q * 1.6 - 0.6); }); }
})();
