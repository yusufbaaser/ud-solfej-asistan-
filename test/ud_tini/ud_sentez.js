// index.html'deki udBuffer'ı (ya da --dosya ile verilen bir sürümü) Node'da çalıştırıp WAV üretir.
const fs = require('fs');
function udBufferAl(kaynak){
  const h = fs.readFileSync(kaynak, 'utf8');
  const a = h.indexOf('  const UD_GOVDE') >= 0 ? h.indexOf('  const UD_GOVDE') : h.indexOf('  const udCache = new Map();'), b = h.indexOf('  // Toplu zamanlamadan önce çağrılır');
  const kod = h.slice(a, b);
  const ctx = { sampleRate: 44100, createBuffer: (c, n, sr) => { const d = new Float32Array(n); return { getChannelData: () => d, length: n, d }; } };
  return new Function('ctx', kod + '\nreturn udBuffer;')(ctx);
}
function yaz(p, x, sr){ const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2); fs.writeFileSync(p, b); }
module.exports = { udBufferAl, yaz };
if (require.main === module){
  const [kaynak, cikti, ...fr] = process.argv.slice(2);
  const ud = udBufferAl(kaynak), sr = 44100, out = new Float32Array(sr * 2.5 * fr.length);
  fr.forEach((f, i) => { const { buf } = ud(+f), d = buf.d; for (let j = 0; j < Math.min(d.length, sr * 2.3); j++) out[i * sr * 2.5 + j] += d[j]; });
  yaz(cikti, out, sr);
}
