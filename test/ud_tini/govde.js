// Gerçek ud notalarından gövde tepkisi kestirimi: rel_dB(n, f0) = K(n) + B(n·f0) + nota sabiti.
// Basit en küçük kareler (yinelemeli): B mutlak frekans kutularında (1/3 oktav), K harmonik numarasına göre.
const fs = require('fs'), A = require('../../analiz.js');
function wavOku(p){ const b = fs.readFileSync(p); let o = 12, sr = 0, ch = 1, data = null;
  while (o < b.length){ const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4);
    if (id === 'fmt '){ ch = b.readUInt16LE(o + 10); sr = b.readUInt32LE(o + 12); } if (id === 'data') data = b.subarray(o + 8, o + 8 + n); o += 8 + n + (n & 1); }
  const N = data.length / 2 / ch, x = new Float32Array(N); for (let i = 0; i < N; i++) x[i] = data.readInt16LE(i * 2 * ch) / 32768; return { x, sr }; }
function genlik(x, sr, i0, L, f){ let re = 0, im = 0; const w = 2 * Math.PI * f / sr;
  for (let i = 0; i < L; i++){ const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (L - 1)), v = (x[i0 + i] || 0) * h; re += v * Math.cos(w * i); im -= v * Math.sin(w * i); } return 4 * Math.hypot(re, im) / L; }
const db = v => 20 * Math.log10(Math.max(v, 1e-7)), H = 12;
const notalar = [];
for (const p of process.argv.slice(2)){
  const { x, sr } = wavOku(p), hop = Math.round(sr * 0.01), W = Math.round(sr * 0.02), env = [];
  for (let i = 0; i + W < x.length; i += hop){ let s = 0; for (let j = 0; j < W; j++) s += x[i + j] ** 2; env.push(Math.sqrt(s / W)); }
  const tepe = Math.max(...env), on = []; { let k0 = 0; while (env[k0] < tepe * 0.06) k0++; if (k0 < 4) on.push(k0); }
  for (let k = 3; k < env.length; k++) if (env[k] > tepe * 0.06 && env[k] > 1.8 * Math.min(env[k - 3], env[k - 2]) && (!on.length || k - on.at(-1) > 12)) on.push(k);
  on.forEach((k, ni) => { const s0 = k * hop, son = ni + 1 < on.length ? on[ni + 1] * hop : x.length; if ((son - s0) / sr < 0.15) return;
    const fr = A.akortCerceve(x.subarray(s0 + Math.round(0.04 * sr), s0 + Math.round(0.04 * sr) + 2048), sr, 60, 700).freq; if (!fr) return;
    const L = Math.max(Math.round(sr * 0.05), Math.round(5 * sr / fr));
    const v = []; for (let n = 1; n <= H && n * fr < Math.min(5000, sr * 0.45); n++) v.push(db(genlik(x, sr, s0 + Math.round(0.04 * sr), L, fr * n)));
    const m = Math.max(...v); notalar.push({ f: fr, v: v.map(a => Math.max(a - m, -45)) }); });
}
const kutu = F => Math.round(3 * Math.log2(F / 55)); // 1/3 oktav, 55 Hz = 0
let B = {}, K = new Array(H).fill(0), C = notalar.map(() => 0);
for (let it = 0; it < 30; it++){
  const sB = {}, nB = {}; notalar.forEach((no, i) => no.v.forEach((a, n) => { const k = kutu(no.f * (n + 1)); sB[k] = (sB[k] || 0) + a - K[n] - C[i]; nB[k] = (nB[k] || 0) + 1; }));
  for (const k in sB) B[k] = sB[k] / nB[k];
  const sK = new Array(H).fill(0), nK = new Array(H).fill(0); notalar.forEach((no, i) => no.v.forEach((a, n) => { sK[n] += a - B[kutu(no.f * (n + 1))] - C[i]; nK[n]++; }));
  K = sK.map((s, n) => nK[n] ? s / nK[n] : 0); const k0 = K[0]; K = K.map(v => v - k0);
  C = notalar.map(no => { let s = 0; no.v.forEach((a, n) => s += a - K[n] - B[kutu(no.f * (n + 1))]); return s / no.v.length; });
}
console.log('nota sayısı', notalar.length);
const bm = Math.max(...Object.values(B));
console.log('Gövde B(F) dB (1/3 oktav):'); Object.keys(B).map(Number).sort((a, b) => a - b).forEach(k => { const n = notalar.reduce((s, no) => s + no.v.filter((_, j) => kutu(no.f * (j + 1)) === k).length, 0); console.log('  ' + (55 * 2 ** (k / 3)).toFixed(0).padStart(5) + ' Hz ' + (B[k] - bm).toFixed(1).padStart(6) + '  (n=' + n + ')'); });
console.log('Tel/mızrap K(n) dB:', K.map(v => v.toFixed(1)).join(' '));
