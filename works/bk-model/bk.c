/* ビルド: clang --target=wasm32 -O3 -msimd128 -fno-math-errno -nostdlib -Wl,--no-entry -Wl,--export-dynamic -Wl,--strip-all -o bk.wasm bk.c
   (bk-nosimd.wasm は -msimd128 を外したもの。-ffast-math をつけると fexp の丸めが壊れるので、つけない)

   2次元 Burridge-Knopoff モデル + 速度・状態依存摩擦則(aging則)
   m dV/dt = kc(隣4つのずれの差) - kp s + tau0 - [ aσ ln(V/Vpl) + bσ ln(θ Vpl/Dc) ] ,  s = u - Vpl t ,  dθ/dt = 1 - Vθ/Dc
   隣とのばねには、格子の細かい揺れを消すための弱い減衰 kc β (Vの差) も入れる(s のかわりに s + βV の差を使う)
   摩擦と慣性は陰的に、隣とのばねは陽的に解く。1ブロックの式 A V + aσ ln V = R は閉じた形(Wright の ω 関数)で解ける。
   単位は MPa, m, s。clang のベクトル拡張で書いてあり、wasm でも PC でも、SIMD がなくても同じ式で動く */
typedef float f4 __attribute__((vector_size(16)));
typedef int   i4 __attribute__((vector_size(16)));
#define EXPORT __attribute__((visibility("default")))
#define INL static inline __attribute__((always_inline))
#ifndef NX
#define NX 256
#define NY 128
#endif
#define W  (NX + 8)                       /* 左右に4つずつ、上下に1行ずつの余白 */
#define N  (W * (NY + 2))
static float F[10][N] __attribute__((aligned(16)));   /* 0:s 1:V 2:θ 3:aσ 4:bσ 5:1/Dc 6:τ0 7:ln(aσ) 8:1/(aσ) 9:s+βV */
enum { S, V, T, AS, BS, ID, T0, LA, IA, G };
static double P[24];                       /* 入出力。番号は下 */
enum { kc, kp, m, eta, vpl, dt, t, vmax, sumv, ratio, zmax, acc, xi, eps, vlim, cfl, dtmax, steps, mom, beta, edge };

INL f4 sp(float x) { return (f4){x, x, x, x}; }
INL f4 sel(i4 c, f4 a, f4 b) { return (f4)((c & (i4)a) | (~c & (i4)b)); }
INL f4 mx(f4 a, f4 b) { return sel(a > b, a, b); }
INL f4 mn(f4 a, f4 b) { return sel(a < b, a, b); }
#if defined(__wasm_simd128__)
#include <wasm_simd128.h>
INL int any(i4 c) { return wasm_v128_any_true((v128_t)c); }
#elif defined(__SSE2__)
#include <emmintrin.h>
INL int any(i4 c) { return _mm_movemask_ps((__m128)c); }
#else
INL int any(i4 c) { return c[0] | c[1] | c[2] | c[3]; }
#endif
INL f4 fexp(f4 x) {                        /* 相対誤差 2e-7 程度。x は -80〜80 に切る */
  x = mn(mx(x, sp(-80)), sp(80));
  f4 y = x * 1.44269504f + 12582912.f; i4 n = (i4)y - (i4)sp(12582912.f); y -= 12582912.f;
  f4 r = x - y * 0.693359375f + y * 2.12194440e-4f;
  f4 p = ((((1.9875691500e-4f * r + 1.3981999507e-3f) * r + 8.3334519073e-3f) * r + 4.1665795894e-2f) * r + 1.6666665459e-1f) * r + 5.0000001201e-1f;
  return (p * r * r + r + 1.f) * (f4)((n + 127) << 23);
}
INL f4 flog(f4 x) {
  i4 i = (i4)x, e = ((i - 0x3f3504f3) >> 23); f4 f = (f4)(i - (e << 23)) - 1.f, z = f * f, q = __builtin_convertvector(e, f4);
  f4 p = (((((((7.0376836292e-2f * f - 1.1514610310e-1f) * f + 1.1676998740e-1f) * f - 1.2420140846e-1f) * f + 1.4249322787e-1f) * f - 1.6668057665e-1f) * f + 2.0000714765e-1f) * f - 2.4999993993e-1f) * f + 3.3333331174e-1f;
  return q * 0.693359375f + (f + (p * f * z - 0.5f * z - q * 2.12194440e-4f));
}
INL f4 omega(f4 x) {                       /* ω + ln ω = x。初めの見積もりのあと、4次収束の反復を1回 */
  f4 e = fexp(mn(mx(x, sp(-60)), sp(1))), w = e * (1.f - e * (1.f - 1.5f * e));
  if (!any(x > -6.f)) return w;            /* 動きの小さいブロックばかりなら、ここで終わり */
  f4 c = mx(x, sp(1)), l = flog(c);
  f4 y = sel(x > 1.f, c - l + l / c, e * (1.f + 1.3333333f * e) / (1.f + e * (2.3333333f + 0.8333333f * e)));
  f4 r = x - y - flog(y), u = 1.f + y, q = 2.f * u * (u + 0.6666667f * r);
  return sel(x > -6.f, y * (1.f + r * (q - r) / (u * (q - 2.f * r))), w);
}
EXPORT float *field(int k) { return F[k] + W + 4; }
EXPORT double *par(void) { return P; }

/* 端: 外側へ進む波が ∂s/∂t + c ∂s/∂n = 0 をみたすように余白の値を決め、波を領域の外へ逃がす。edge = Δx/c。
   kc Δx/c = ρcH なので、端のブロックにインピーダンスぶんの抵抗がつくのと同じ。edge = 0 なら自由端 */
EXPORT void ghosts(void) {
  float *s = F[G], *v = F[V], z = P[edge], p = P[vpl];
  for (int j = 1; j <= NY; j++) { float *q = s + j * W, *w = v + j * W; q[3] = q[4] - z * (w[4] - p); q[NX + 4] = q[NX + 3] - z * (w[NX + 3] - p); }
  for (int i = 0; i < W; i++) { s[i] = s[W + i] - z * (v[W + i] - p); s[(NY + 1) * W + i] = s[NY * W + i] - z * (v[NY * W + i] - p); }
}
INL float hmax(f4 a) { float r = a[0]; for (int i = 1; i < 4; i++) if (a[i] > r) r = a[i]; return r; }
INL double root(double x) { return __builtin_sqrt(x); }

#define L(p) (*(f4 *)(p))
INL void next(float *g, float *s, float *v, float D, float VP, float BE) {      /* 1行ぶんのずれを進める */
  for (int i = 0; i < NX; i += 4) { f4 u = L(s + i) + D * (L(v + i) - VP); L(s + i) = u; L(g + i) = u + BE * L(v + i); }
}
static void one(void) {
  double K = 8 * P[kc] + P[kp], r = P[ratio];
  /* 安定に進める刻み: 慣性(CFL)と摩擦の粘りの両方で決まる */
  double ds = P[cfl] * (1 / r + root(1 / (r * r) + 4 * P[m] * K)) / K;
  /* 静かなときは、動きに効かない程度の見かけの質量を足して、刻みを広げる */
  double dq = P[xi] / P[zmax], da = root(4 * P[eps] / (K * P[acc] + 1e-300)), d = dq < da ? dq : da;
  if (d > 1.5 * P[dt]) d = 1.5 * P[dt];
  if (d < ds) d = ds;
  if (d > P[dtmax]) d = P[dtmax];
  double me = d * d * K / (4 * P[cfl] * P[cfl]) - d / (2 * P[cfl] * r); if (me < P[m]) me = P[m];
  P[dt] = d; P[t] += d;
  double A = me / d + P[eta];
  float mdt = me / d, iA = 1 / A, lnA = flog(sp(A))[0], D = d, KC = P[kc], KP = P[kp], VP = P[vpl], BE = P[beta], c0 = flog(sp(P[vpl]))[0] + lnA;
  f4 M1 = sp(0), M2 = sp(0), M3 = sp(0), M4 = sp(0); double sum = 0;
  ghosts();
  for (int j = 1; j <= NY; j++) {
    float *q = F[G] + j * W + 4, *us = F[S] + j * W + 4, *v = F[V] + j * W + 4, *h = F[T] + j * W + 4, *as = F[AS] + j * W + 4, *bs = F[BS] + j * W + 4, *dc = F[ID] + j * W + 4, *ia = F[IA] + j * W + 4, *t0 = F[T0] + j * W + 4, *la = F[LA] + j * W + 4;
    f4 row = sp(0);
#define U(p) (*(const struct { f4 x; } __attribute__((packed, aligned(4))) *)(p)).x
    for (int i = 0; i < NX; i += 4) {
      f4 s = L(q + i), ai = L(ia + i), id = L(dc + i), v0 = L(v + i), th = L(h + i);
      f4 fe = KC * (((U(q + i - 1) - s) + (U(q + i + 1) - s)) + ((L(q + i - W) - s) + (L(q + i + W) - s))) - KP * s + L(t0 + i);
      f4 x = (fe + mdt * v0 - L(bs + i) * flog(th * VP * id)) * ai + c0 - L(la + i);
      f4 v1 = omega(x) * L(as + i) * iA, z = v1 * id, y = z * D;
      /* θ は、この刻みのあいだ V が一定として厳密に進める */
      f4 e = 1.f - y * (1.f - y * (0.5f - y * 0.16666667f)), g = D * (1.f - y * (0.5f - y * (0.16666667f - y * 0.041666667f)));
      i4 big = y > 0.03f;
      if (any(big)) { f4 E = fexp(-y); e = sel(big, E, e); g = sel(big, (1.f - E) / mx(z, sp(1e-30f)), g); }
      L(h + i) = th * e + g; L(v + i) = v1;
      M1 = mx(M1, v1); M2 = mx(M2, v1 * ai); M3 = mx(M3, z); M4 = mx(M4, mx(v1 - v0, v0 - v1) * ai); row += v1;
    }
    sum += (double)(row[0] + row[1] + row[2] + row[3]);
    if (j > 1) next(q - W, us - W, v - W, D, VP, BE);
    if (j == NY) next(q, us, v, D, VP, BE);
  }
  P[vmax] = hmax(M1); P[ratio] = hmax(M2); P[zmax] = hmax(M3); P[acc] = hmax(M4) / d; P[sumv] = sum; P[mom] += sum * d; P[steps]++;
}
/* 最大 n 回進める。Vmax が vlim をまたいだら止まって知らせる */
EXPORT int run(int n) {
  int hot = P[vmax] > P[vlim], i = 0;
  for (; i < n;) { one(); i++; if ((P[vmax] > P[vlim]) != hot) break; }
  return i;
}
