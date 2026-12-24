// Eserin başını pluck zinciriyle (kazanç kapısı + 3,2 kHz alçak geçiren) WAV'a çevirir.
const { udBufferAl, yaz } = require('./ud_sentez.js');
const A = require('../../analiz.js'), { symbtrOku } = require('../ortak');
const [kaynak, eser, cikti, sureS = '12', bpm = '50'] = process.argv.slice(2);
const ud = udBufferAl(kaynak), sr = 44100, out = new Float32Array(sr * (+sureS + 3));
let t = 0.2;
for (const n of symbtrOku(eser).notes){
  const dur = n.pay / n.payda * 240 / +bpm; if (t > +sureS) break;
  if (!n.rest && n.kAE > 0){
    const f = 440 * Math.pow(2, (n.kAE + A.BOLAHENK - 305) / 53), d = ud(f).buf.d;
    const end = Math.max(0.06, dur * 0.96), i0 = Math.round(t * sr);
    for (let i = 0; i < d.length && i0 + i < out.length; i++){
      const tt = i / sr; const g = tt < end ? 1 : Math.exp(-(tt - end) / 0.015); if (g < 1e-4) break;
      out[i0 + i] += d[i] * g;
    }
  }
  t += dur;
}
// RBJ alçak geçiren 3200 Hz, Q 0.707
const w = 2 * Math.PI * 3200 / sr, al = Math.sin(w) / (2 * 0.707), c = Math.cos(w), a0 = 1 + al;
const b0 = (1 - c) / 2 / a0, b1 = (1 - c) / a0, b2 = b0, a1 = -2 * c / a0, a2 = (1 - al) / a0;
let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < out.length; i++){ const x = out[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; out[i] = y; }
let m = 0; for (const v of out) m = Math.max(m, Math.abs(v)); for (let i = 0; i < out.length; i++) out[i] *= 0.8 / m;
yaz(cikti, out, sr); console.log(cikti, 'tepe öncesi', m.toFixed(2));
