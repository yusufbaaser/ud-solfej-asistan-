// Her nota için tek satır özet. Kullanım: node tini_ozet.js etiket=dosya.wav ...
const fs = require('fs'), A = require('../../analiz.js');
function wavOku(p){ const b = fs.readFileSync(p); let o = 12, sr = 0, ch = 1, data = null;
  while (o < b.length){ const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4);
    if (id === 'fmt '){ ch = b.readUInt16LE(o + 10); sr = b.readUInt32LE(o + 12); } if (id === 'data') data = b.subarray(o + 8, o + 8 + n); o += 8 + n + (n & 1); }
  const N = data.length / 2 / ch, x = new Float32Array(N); for (let i = 0; i < N; i++) x[i] = data.readInt16LE(i * 2 * ch) / 32768; return { x, sr }; }
function genlik(x, sr, i0, L, f){ let re = 0, im = 0; const w = 2 * Math.PI * f / sr;
  for (let i = 0; i < L; i++){ const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (L - 1)), v = (x[i0 + i] || 0) * h; re += v * Math.cos(w * i); im -= v * Math.sin(w * i); } return 4 * Math.hypot(re, im) / L; }
const db = v => 20 * Math.log10(Math.max(v, 1e-9));
const tum = [];
for (const arg of process.argv.slice(2)){
  const [et, p] = arg.split('=');
  const { x, sr } = wavOku(p), hop = Math.round(sr * 0.01), W = Math.round(sr * 0.02), env = [];
  for (let i = 0; i + W < x.length; i += hop){ let s = 0; for (let j = 0; j < W; j++) s += x[i + j] ** 2; env.push(Math.sqrt(s / W)); }
  const tepe = Math.max(...env), on = []; { let k0 = 0; while (k0 < env.length && env[k0] < tepe * 0.06) k0++; if (k0 < 4) on.push(Math.max(0, k0)); }
  for (let k = 3; k < env.length; k++) if (env[k] > tepe * 0.06 && env[k] > 1.8 * Math.min(env[k - 3], env[k - 2]) && (!on.length || k - on.at(-1) > 12)) on.push(k);
  on.forEach((k, ni) => {
    const s0 = k * hop, son = ni + 1 < on.length ? on[ni + 1] * hop : x.length, dur = (son - s0) / sr; if (dur < 0.12) return;
    const fr = A.akortCerceve(x.subarray(s0 + Math.round(0.04 * sr), s0 + Math.round(0.04 * sr) + 2048), sr, 60, 700).freq; if (!fr) return;
    const L = Math.max(Math.round(sr * 0.04), Math.round(4 * sr / fr));
    const prof = t => Array.from({ length: 10 }, (_, n) => genlik(x, sr, s0 + Math.round(t * sr), L, fr * (n + 1)));
    const p0 = prof(0.03), mx = Math.max(...p0), rel = p0.map(v => db(v) - db(mx));
    const mer = p => { let a = 0, b = 0; p.forEach((v, n) => { a += v * v * (n + 1); b += v * v; }); return a / b; };
    const t2 = Math.min(0.3, dur - L / sr - 0.01), p1 = t2 > 0.1 ? prof(t2) : null;
    const top = p => db(Math.sqrt(p.reduce((s, v) => s + v * v, 0)));
    const r = { et, f: fr, dur, rel, m0: mer(p0), m1: p1 ? mer(p1) : null, sonum: p1 ? (top(p1) - top(p0)) / (t2 - 0.03) : null };
    tum.push(r);
    console.log(`${et.padEnd(8)} ${fr.toFixed(0).padStart(4)} Hz ${dur.toFixed(2)}s | h1..h10 dB ${rel.map(v => v.toFixed(0).padStart(4)).join('')} | merkez ${r.m0.toFixed(1)}→${r.m1 ? r.m1.toFixed(1) : ' - '} | sönüm ${r.sonum != null ? r.sonum.toFixed(0) : '-'} dB/s`);
  });
}
const ort = a => a.reduce((s, v) => s + v, 0) / a.length;
const grp = {}; for (const r of tum) (grp[r.et.replace(/\d+$/, '')] = grp[r.et.replace(/\d+$/, '')] || []).push(r);
console.log('\nÖZET (grup: nota sayısı, ort. h1..h6 dB rel. en güçlü, merkez başta → 0.3 sn, sönüm)');
for (const [g, l] of Object.entries(grp)){
  const h = Array.from({ length: 6 }, (_, n) => ort(l.map(r => r.rel[n])));
  const m1 = l.filter(r => r.m1), so = l.filter(r => r.sonum != null);
  console.log(`${g.padEnd(8)} n=${l.length} | ${h.map(v => v.toFixed(1).padStart(6)).join('')} | merkez ${ort(l.map(r => r.m0)).toFixed(2)} → ${m1.length ? ort(m1.map(r => r.m1)).toFixed(2) : '-'} | sönüm ${so.length ? ort(so.map(r => r.sonum)).toFixed(0) : '-'} dB/s`);
}
