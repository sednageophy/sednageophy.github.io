/* 均質で等方な無限媒質の中の点震源がつくる変位(Aki & Richards, 2002 の 4.23式と4.29式)。単位はすべて SI。
   近地項・中間項・遠地項は、どれも「時間の関数 × 方位の係数 × r のべき」に分かれる。震源の時間関数は、
   面積1・長さ T のなめらかなパルス B1 = (8/3T) sin^4(πt/T) と、その積分 B0, B−1, B−2 と微分 B2, B3, B4 で閉じた形に書く */
'use strict';
function pulse(T) {
  const w = 2 * Math.PI / T, late = T * T / 6 - 1.25 / (w * w);
  return (n, t) => {
    if (t <= 0) return 0;
    if (t >= T) return n > 0 ? 0 : n === 0 ? 1 : n === -1 ? t - T / 2 : late + (t * t - T * T) / 2 - T / 2 * (t - T);
    const s1 = Math.sin(w * t), c1 = Math.cos(w * t), s2 = 2 * s1 * c1, c2 = 2 * c1 * c1 - 1;
    switch (n) {
      case 4: return w * w * w * (8 * s2 - 4 * s1) / (3 * T);
      case 3: return w * w * 4 * (c1 - c2) / (3 * T);
      case 2: return w * (4 * s1 - 2 * s2) / (3 * T);
      case 1: return (1 - 4 / 3 * c1 + c2 / 3) / T;
      case 0: return (t + (s2 / 6 - 4 / 3 * s1) / w) / T;
      case -1: return (t * t / 2 + (4 / 3 * (c1 - 1) - (c2 - 1) / 12) / (w * w)) / T;
      default: return (t * t * t / 6 + (4 / 3 * (s1 / w - t) - (s2 / (2 * w) - t) / 12) / (w * w)) / T;
    }
  };
}
/* o: {force: シングルフォースか, both: その力が往復(地すべり)か、片側パルスか, size: M0 (N·m) か力の最大値 (N), T, a: Vp, b: Vs, rho}、d: 0 変位、1 速度、2 加速度。
   返すのは (r, t) => [近地, 中間P, 中間S, 遠地P, 遠地S]。方位の係数は含まない */
function radial(o, d) {
  const B = pulse(o.T), { a, b, rho, size } = o, g = size / (4 * Math.PI * rho);
  // ∫[r/α → r/β] τ f(t−τ) dτ を部分積分したもの。f = B(n)
  const near = (n, t, p, q) => p * B(n - 1, t - p) + B(n - 2, t - p) - q * B(n - 1, t - q) - B(n - 2, t - q);
  if (o.force) {                           // 片側パルスは B1。往復は、土塊の運動量(B1)の時間変化 B2 で、力積の合計は0。どちらも最大値を1にそろえる
    const k = o.both ? g * o.T * o.T / (2 * Math.PI * Math.sqrt(3)) : g * o.T * 3 / 8, n = d + (o.both ? 2 : 1);
    return (r, t) => { const p = r / a, q = r / b; return [k * near(n, t, p, q) / r ** 3, 0, 0, k * B(n, t - p) / (a * a * r), k * B(n, t - q) / (b * b * r)]; };
  }
  return (r, t) => { const p = r / a, q = r / b; return [g * near(d, t, p, q) / r ** 4, g * B(d, t - p) / (a * a * r * r), g * B(d, t - q) / (b * b * r * r), g * B(d + 1, t - p) / (a ** 3 * r), g * B(d + 1, t - q) / (b ** 3 * r)]; };
}
/* 方位の係数。向き g へ向かう成分は s と tr、それに直交する成分は m だけで決まる。
   s = γ·M·γ(力なら γ·f)、tr = 対角の和、m = M·γ(力なら f)の、γ に直交する成分 */
const along = (force, s, tr) => force ? [2 * s, 0, 0, s, 0] : [9 * s - 3 * tr, 4 * s - tr, tr - 3 * s, s, 0];
const across = force => force ? [-1, 0, 0, 0, 1] : [-6, -2, 3, 0, 1];
/* 断層の走向・傾斜・すべり角(度)から、モーメントテンソル(東・北・上、M0 = 1) */
function fault(strike, dip, rake) {
  const D = Math.PI / 180, f = strike * D, d = dip * D, l = rake * D, { sin, cos } = Math;
  const n = [cos(f) * sin(d), -sin(f) * sin(d), cos(d)];      // 上盤を向く法線
  const u = [cos(l) * sin(f) - cos(d) * sin(l) * cos(f), cos(l) * cos(f) + cos(d) * sin(l) * sin(f), sin(l) * sin(d)];
  return [0, 1, 2].map(i => [0, 1, 2].map(j => n[i] * u[j] + n[j] * u[i]));
}
if (typeof module !== 'undefined') module.exports = { pulse, radial, along, across, fault };
