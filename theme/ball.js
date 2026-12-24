/* 震源球(下半球の等積投影)。つかんで転がすと、P波の押し引きと周りの波形が変わる。
   座標は 北・東・下。震源は、モーメントテンソルの主軸 q = [T, B, P](右手系)と固有値 e で表す。放射は P波の遠地項だけ:
     モーメントテンソル Σ e_i (g·q_i)^2   波形は片側のパルス(モーメント速度)
     地すべり(単一力)  g·f               f = 滑り出しに地面が受ける力。波形は往復のパルス(力の時間変化) */
(() => {
  const root = document.getElementById('ball');
  if (!root) return;
  const cv = root.querySelector('canvas'), grip = root.querySelector('.grip'), c = cv.getContext('2d');
  const nums = document.getElementById('nums');
  const buttons = [...document.querySelectorAll('[data-src]')];
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const D = Math.PI / 180, SOOT = [31, 21, 25];

  // ---- ベクトル ----
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const neg = a => a.map(v => -v);
  const mix = (a, b, q) => a.map((v, i) => v + (b[i] - v) * q);
  const half = (a, b, k) => a.map((v, i) => (v + k * b[i]) / Math.SQRT2);
  const turn = (v, k, w) => {                       // 軸 k のまわりに角 w だけ回す
    const s = Math.sin(w), q = Math.cos(w), x = cross(k, v), p = dot(k, v) * (1 - q);
    return v.map((e, i) => e * q + x[i] * s + k[i] * p);
  };
  const fault = (strike, dip, rake) => {            // 走向・傾斜・すべり角から主軸
    const [f, d, l] = [strike * D, dip * D, rake * D];
    const n = [-Math.sin(d) * Math.sin(f), Math.sin(d) * Math.cos(f), -Math.cos(d)];
    const u = [Math.cos(l) * Math.cos(f) + Math.cos(d) * Math.sin(l) * Math.sin(f),
      Math.cos(l) * Math.sin(f) - Math.cos(d) * Math.sin(l) * Math.cos(f), -Math.sin(d) * Math.sin(l)];
    return [half(n, u, 1), cross(n, u), half(n, u, -1)];
  };
  const angles = (n, d) => {                        // 法線とすべりから 走向・傾斜・すべり角
    if (n[2] > 0) { n = neg(n); d = neg(d); }
    const dip = Math.acos(Math.min(1, -n[2])), f = Math.atan2(-n[0], n[1]);
    const up = cross([Math.cos(f), Math.sin(f), 0], n);
    return [(f / D + 360) % 360, dip / D, Math.atan2(-dot(d, up), dot(d, [Math.cos(f), Math.sin(f), 0])) / D];
  };

  // ---- 震源 ---- e は最大を1にそろえた固有値。割れ目は λ = μ のとき 3:1:1
  const DC = [1, 0, -1], SRC = {
    reverse: { q: fault(200, 25, 90), e: DC }, normal: { q: fault(200, 50, -90), e: DC }, strike: { q: fault(50, 88, 178), e: DC },
    blast: { e: [1, 1, 1] },
    clvd: { slot: 0, axis: [0, 0, 1], e: [1, -0.5, -0.5] },
    crack: { slot: 0, axis: [Math.cos(120 * D), Math.sin(120 * D), 0], e: [1, 1 / 3, 1 / 3] },
    slide: { f: [Math.cos(35 * D) * Math.cos(30 * D), Math.cos(35 * D) * Math.sin(30 * D), Math.sin(35 * D)].map(v => -v) },
    sink: { slot: 2, axis: [0, 0, 1], e: [-1 / 3, -1 / 3, -1] },
  };
  const s = { q: SRC.reverse.q, e: DC, f: SRC.slide.f, m: 0 };   // m: 0 = モーメントテンソル、1 = 単一力
  let now = 'reverse', reveal = still ? 1 : 0;
  const amp = g => (1 - s.m) * s.q.reduce((a, v, i) => a + s.e[i] * dot(g, v) ** 2, 0) + s.m * dot(g, s.f);
  const settle = () => { s.m = now === 'slide' ? 1 : 0; s.e = SRC[now].e || s.e; reveal = 1; };   // 動きの途中でつかまれたら、行き先の震源にする
  const plunge = v => Math.asin(Math.min(1, Math.abs(v[2]))) / D;
  const kind = () => {                              // 断層は、転がした先の T・P・B 軸の傾きで型を分ける
    if (SRC[now].e !== DC) return now;
    const [T, B, P] = s.q.map(plunge);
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
    const { N, x, y, z, a, out } = px, { q: [t, b, p], e, f, m } = s;
    for (let o = 0; o < N * N; o++) {
      const X = x[o], Y = y[o], Z = z[o], u = X * t[0] + Y * t[1] + Z * t[2], v = X * b[0] + Y * b[1] + Z * b[2], w = X * p[0] + Y * p[1] + Z * p[2];
      a[o] = (1 - m) * (e[0] * u * u + e[1] * v * v + e[2] * w * w) + m * (X * f[0] + Y * f[1] + Z * f[2]);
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

  // ---- 数値の表示 ----
  const parts = ([a, b, c]) => {                    // ISO・CLVD・DC の割合(Vavryčuk 2015 の分け方)
    const [x, y, z] = [a, b, c].sort((p, q) => q - p), iso = (x + y + z) / 3, clvd = (x + z - 2 * y) * 2 / 3, dc = (x - z - Math.abs(x + z - 2 * y)) / 2;
    const all = Math.abs(iso) + Math.abs(clvd) + dc; return [iso, clvd, dc].map(v => 100 * v / all);
  };
  const EN = document.documentElement.dataset.lang === 'en', EASY = document.documentElement.dataset.lang === 'plain';
  const L = EN ? { clvd: 'Extension axis', crack: 'Opening direction', sink: 'Closing direction', force: 'Initial force', face: 'Plane ', part: 'Components', plumb: 'Vertical', ball: 'Focal sphere. ', roll: '. Roll it with the arrow keys',
    pull: (a, up, d) => `Azimuth ${a}, ${d} ${up ? 'up' : 'down'}`, plane: (s, d, r) => `Strike ${s} Dip ${d} Rake ${r}`, axis: (a, d) => `Azimuth ${a} Plunge ${d}` }
    : { clvd: EASY ? 'のびる向き' : '伸びる軸', crack: '開く向き', sink: 'つぶれる向き', force: EASY ? '最初に押す力' : 'はじめの力', face: EASY ? '候補' : '節面', part: EASY ? '動きの内訳' : '成分', plumb: EASY ? '真上と真下' : '鉛直', ball: '震源球。', roll: '。矢印キーで転がせます',
      pull: (a, up, d) => `方位 ${a} ${up ? '上' : '下'}向き ${d}`, plane: (s, d, r) => EASY ? `向き ${s} 傾き ${d} すべる向き ${r}` : `走向 ${s} 傾斜 ${d} すべり角 ${r}`, axis: (a, d) => `方位 ${a} 傾き ${d}` };
  const mixOf = (iso, clvd, dc) => EASY ? `ふくらみ ${iso}%\u2002のび ${clvd}%\u2002ずれ ${dc}%` : `ISO ${iso}%\u2002CLVD ${clvd}%\u2002DC ${dc}%`;
  let told = '';
  const put = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  function tell() {
    const k = kind(), int = v => String(Math.round(v) || 0).replace('-', '−'), deg = v => `${int(v)}°`, az = v => deg(Math.round((v / D + 360) % 360) % 360);
    if (k !== told) { told = k; for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.src === k); }
    let rows;
    if (now === 'slide') {
      const h = Math.asin(Math.max(-1, Math.min(1, -s.f[2]))) / D;
      rows = [[L.force, L.pull(az(Math.atan2(s.f[1], s.f[0])), h >= 0, deg(Math.abs(h)))]];
    } else if (SRC[now].e === DC) {
      const n = half(s.q[0], s.q[2], 1), d = half(s.q[0], s.q[2], -1);
      rows = [angles(n, d), angles(d, n)].map((a, i) => [`${L.face}${i + 1}`, L.plane(az(a[0] * D), deg(a[1]), deg(a[2]))]);
    } else {
      const [iso, clvd, dc] = parts(s.e); rows = [[L.part, mixOf(int(iso), int(clvd), int(dc))]];
      if (SRC[now].axis) { let v = s.q[SRC[now].slot]; if (v[2] < -1e-3 || Math.abs(v[2]) <= 1e-3 && v[1] < 0) v = neg(v); rows.push([L[now], plunge(v) > 89.5 ? L.plumb : L.axis(az(Math.atan2(v[1], v[0])), deg(plunge(v)))]); }
    }
    while (nums.children.length > rows.length) nums.lastChild.remove();
    while (nums.children.length < rows.length) { const e = document.createElement('div'); e.append(document.createElement('dt'), document.createElement('dd')); nums.append(e); }
    rows.forEach((q, i) => { put(nums.children[i].children[0], q[0]); put(nums.children[i].children[1], q[1]); });
    grip.setAttribute('aria-label', `${L.ball}${rows.map(q => q.join(' ')).join(EN ? ', ' : '、')}${L.roll}`);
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
  const spin = (q, k, w) => q.map(v => turn(v, k, w));
  const lead = (v, u) => {                          // v を u に重ねる回転(軸と角)
    const k = cross(v, u), l = Math.hypot(...k); return l < 1e-6 ? [[0, 0, 1], 0] : [k.map(x => x / l), Math.atan2(l, dot(v, u))];
  };
  function aim({ q, slot, axis }) {                 // 行き先まで、いちばん少なく転がす回転
    if (axis) return lead(s.q[slot], dot(s.q[slot], axis) < 0 ? axis.map(x => -x) : axis);
    if (!q) return [[0, 0, 1], 0];                  // 爆発はどちらを向いても同じ
    const fit = p => p.reduce((a, v, i) => a + dot(v, s.q[i]), 0);
    const near = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(g => q.map((v, i) => v.map(x => x * g[i]))).sort((a, b) => fit(b) - fit(a))[0];
    const k = near.reduce((a, v, i) => a.map((x, j) => x + cross(s.q[i], v)[j] / 2), [0, 0, 0]), l = Math.hypot(...k);
    return l < 1e-6 ? [[0, 0, 1], 0] : [k.map(x => x / l), Math.atan2(l, (fit(near) - 1) / 2)];
  }
  function choose(name) {
    const was = now === 'slide', to = SRC[name], slide = name === 'slide', m0 = s.m, e0 = s.e, q0 = s.q, f0 = s.f, wave = was !== slide;
    const [k, w] = slide ? was ? lead(f0, to.f) : [[0, 0, 1], 0] : aim(to);
    if (slide && !was) s.f = to.f; now = name;
    run(wave ? 1100 : 700, q => {
      const e = ease(q); s.m = m0 + ((slide ? 1 : 0) - m0) * ease(Math.min(1, q * 1.8));
      if (slide) { if (was) s.f = turn(f0, k, w * e); } else { s.q = spin(q0, k, w * e); s.e = q < 1 ? mix(was && m0 === 1 ? to.e : e0, to.e, e) : to.e; }
      reveal = wave ? q : 1;
    });
  }
  function roll(dx, dy) {                           // 画面の動き(右 dx、上 dy、半径を1とする)だけ球を転がす
    const w = Math.hypot(dx, dy); if (!w) return;
    const k = cross([0, 0, 1], [dy / w, dx / w, 0]), [t, b] = spin(s.q, k, w), T = unit(t), B = unit(b.map((v, i) => v - dot(b, T) * T[i]));
    s.q = [T, B, cross(T, B)]; s.f = unit(turn(s.f, k, w));
  }
  let last = null, wait = 0;
  const later = () => { if (!wait) wait = requestAnimationFrame(() => { wait = 0; draw(); }); };
  grip.addEventListener('pointerdown', e => { cancelAnimationFrame(job); settle(); last = [e.clientX, e.clientY]; grip.setPointerCapture(e.pointerId); });
  grip.addEventListener('pointermove', e => { if (!last) return; roll((e.clientX - last[0]) / R, -(e.clientY - last[1]) / R); last = [e.clientX, e.clientY]; later(); });
  for (const t of ['pointerup', 'pointercancel']) grip.addEventListener(t, () => { last = null; });
  grip.addEventListener('keydown', e => {
    const q = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (q) { e.preventDefault(); cancelAnimationFrame(job); settle(); roll(q[0] * 5 * D, q[1] * 5 * D); draw(); }
  });
  for (const b of buttons) b.addEventListener('click', () => choose(b.dataset.src));
  new ResizeObserver(() => { if (root.clientWidth !== W) { size(); draw(); } }).observe(root);
  size(); draw();
  document.fonts?.ready.then(() => draw());

  // 開いたときに一度だけ、転がって止まる
  if (!still) { const q0 = s.q, k = unit([0.8, -0.6, 0]); run(1300, q => { s.q = spin(q0, k, (1 - ease(q)) * 1.3); reveal = Math.max(0, q * 1.6 - 0.6); }); }
})();
