/* 再生の速さを一定にするときの、先まわりの計算。
   計算の刻みは地震のとき0.06秒、静かなとき数日と大きく変わるので、画面とは別に bk.wasm を動かし、
   時間が等間隔に並ぶコマを先にためておいて、app.js に渡す */
'use strict';
const NX = 256, NY = 128, W = 264, L = W * NY - 8, YR = 3.15576e7, CAP = 150;      // CAP: ためておくコマの数
const T = 6, VMAX = 7, VLIM = 14, MOM = 18, BETA = 19;                             // P の番号は bk.c と同じ
let X, F, P, bits, ready, id = -1, on = false, step = 0, goal = 0, sent = 0, seen = 0, hot = false, seek = 0, from = 0, told = 0, wide = false, ev = [], peak = null, top = 0;
const spare = [];

const beat = new MessageChannel(); let busy = false;       // 合間に、設定の変更などの知らせを受け取れるようにする
beat.port1.onmessage = () => { busy = false; work(); };
const again = () => { if (!busy) { busy = true; beat.port2.postMessage(0); } };

onmessage = async ({ data: d }) => {
  if (d.code) { ready = WebAssembly.instantiate(d.code, {}).then(w => { X = w.instance.exports; const m = X.memory.buffer; F = [...Array(10).keys()].map(k => new Float32Array(m, X.field(k), L)); P = new Float64Array(m, X.par(), 24); bits = new Int32Array(m, X.field(1), L); }); return; }
  await ready;
  if (d.back) spare.push(d.back);
  if (d.stop) on = false;
  if (d.id === id && d.seen) seen = d.seen;
  if (d.start) {
    const a = new Float32Array(d.start); for (let k = 0; k < 9; k++) F[k].set(a.subarray(k * L, (k + 1) * L)); P.set(d.P); const b = Math.fround(P[BETA]); for (let k = 0; k < L; k++) F[9][k] = F[0][k] + Math.fround(b * F[1][k]);
    id = d.id; step = d.step; goal = P[T] + step; hot = d.hot; seek = d.seek ? P[VMAX] < 1e-5 ? 2 : 1 : 0; from = P[T]; wide = step > 10; sent = seen = top = told = 0; ev = []; peak = null; on = true;
  }
  if (on) again();
};

function work() {
  if (!on || (!seek && sent - seen >= CAP)) return;
  const until = performance.now() + 8;
  do {
    X.run(1); const v = P[VMAX]; if (!(v >= 0)) { on = false; postMessage({ id, bad: true }); return; }
    if (v > P[VLIM] !== hot) cross();
    if (seek) {                            // 次の地震が始まるところまで飛ぶ。50年待っても来なければ、そこで止める
      if (seek === 1 && v < 1e-5) seek = 2; else if ((seek === 2 && v > 1e-3) || P[T] - from > 50 * YR) { const none = v <= 1e-3; seek = 0; goal = P[T]; post({ jump: true, none }); }
      else if (performance.now() - told > 120) { told = performance.now(); postMessage({ id, at: P[T] }); }
    } else {
      if (v > top) top = v;
      if (wide && v > 1e-5) { peak ??= new Int32Array(L); for (let k = 0; k < L; k++) if (bits[k] > peak[k]) peak[k] = bits[k]; }
      if (P[T] >= goal) { post(); if (sent - seen >= CAP) return; }
    }
  } while (performance.now() < until);
  again();
}
function post(more) {
  const buf = spare.pop() || new ArrayBuffer(12 * L), a = new Float32Array(buf); for (let k = 0; k < 3; k++) a.set(F[k], k * L);
  postMessage({ id, buf, P: P.slice(), ev, peak, top, ...more }, peak ? [buf, peak.buffer] : [buf]);
  sent++; ev = []; peak = null; top = 0; goal = Math.max(goal + step, P[T]);
}
function cross() {                         // 地震の始まりと終わり。app.js の crossed と同じ決まり
  if (!hot) { let m = 0, at = 0; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const v = F[1][j * W + i]; if (v > m) { m = v; at = j * NX + i; } } ev.push({ t: P[T], x: at % NX, y: at / NX | 0 }); P[MOM] = 0; P[VLIM] = 1e-3; }
  else { ev.push({ t: P[T], mom: P[MOM] }); P[VLIM] = 1e-2; }
  hot = !hot;
}
