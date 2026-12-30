// Test düzeneği için ortak yardımcılar: tohumlu rastgelelik, SymbTr okuma, WAV yazma.
'use strict';
const fs = require('fs'), path = require('path');

// ---------- Tohumlu rastgelelik (mulberry32) ----------
// Aynı tohum → aynı test kümesi; sonuçlar çalıştırmalar arasında karşılaştırılabilir kalır.
function rastgele(tohum) {
  let a = tohum >>> 0;
  const r = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.aralik = (lo, hi) => lo + (hi - lo) * r();
  r.tam = (lo, hi) => Math.floor(lo + (hi - lo + 1) * r());       // [lo, hi] tam sayı
  r.sec = dizi => dizi[Math.floor(r() * dizi.length)];
  r.normal = (ort = 0, ss = 1) => {                                  // Box-Muller
    const u = Math.max(1e-12, r()), v = r();
    return ort + ss * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  r.isaret = () => (r() < 0.5 ? -1 : 1);
  return r;
}

// ---------- SymbTr ----------
// index.html'deki decodeSymbTr + loadPiece ile aynı kurallar: önce UTF-8, geçersizse cp1254;
// yalnız Kod=9 satırları, Ms=0 olanlar atlanır, Koma53 ≤ 0 sus.
const utf8 = new TextDecoder('utf-8', { fatal: true }), cp1254 = new TextDecoder('windows-1254');
function symbtrOku(dosya) {
  const buf = fs.readFileSync(dosya);
  let text; try { text = utf8.decode(buf).replace(/^\uFEFF/, ''); } catch (e) { text = cp1254.decode(buf); }
  const lines = text.split(/\r?\n/).filter(Boolean);
  const head = lines[0].split('\t'), col = n => head.indexOf(n);
  const C = { kod: col('Kod'), n53: col('Nota53'), nAE: col('NotaAE'), k53: col('Koma53'), kAE: col('KomaAE'), pay: col('Pay'), payda: col('Payda'), ms: col('Ms') };
  const notes = [];
  for (const line of lines.slice(1)) {
    const c = line.split('\t');
    if (c[C.kod] !== '9') continue;
    const ms = +c[C.ms]; if (!ms) continue;
    const k53 = +c[C.k53], kAE = +c[C.kAE];
    notes.push({ rest: !(k53 > 0), k53, kAE, pay: +c[C.pay] || 0, payda: +c[C.payda] || 1, durMs: ms / 1000, ad: c[C.nAE] || c[C.n53] || '' });
  }
  const parca = path.basename(dosya, '.txt').split('--');   // makam--form--usul--eser--besteci
  return { dosya: path.basename(dosya), makam: parca[0] || '', form: parca[1] || '', usul: parca[2] || '', notes };
}
// SymbTr klasörü: SYMBTR_DIR ortam değişkeni, yoksa C:\Users\baser\SymbTr\txt, yoksa repo içi ornekler/.
function symbtrKlasoru() {
  const adaylar = [process.env.SYMBTR_DIR, 'C:/Users/baser/SymbTr/txt', path.join(__dirname, '..', 'ornekler')].filter(Boolean);
  for (const k of adaylar) if (fs.existsSync(k) && fs.readdirSync(k).some(f => f.endsWith('.txt'))) return k;
  throw new Error('SymbTr klasörü bulunamadı (SYMBTR_DIR ile belirt).');
}
// index.html'deki uygulaTempo: süre = pay/payda × 240/BPM (Pay/Payda yoksa Ms).
function tempoUygula(notes, bpm) {
  let t = 0;
  return notes.map(n => {
    const dur = (n.pay > 0 && n.payda > 0) ? (n.pay / n.payda) * 240 / bpm : (n.durMs || 0.3);
    const o = { ...n, t, dur }; t += dur; return o;
  });
}

// ---------- Ses yardımcıları ----------
const hzKoma = f => 305 + 53 * Math.log2(f / 440);
const komaHz = k => 440 * Math.pow(2, (k - 305) / 53);
function wavYaz(dosya, ornekler, sr) {
  const n = ornekler.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(ornekler[i] * 32767))), 44 + i * 2);
  fs.mkdirSync(path.dirname(dosya), { recursive: true });
  fs.writeFileSync(dosya, b);
}
// 16 bit tek kanal WAV (wavYaz çıktısı)
function wavOku(dosya) {
  const b = fs.readFileSync(dosya), x = new Float32Array((b.length - 44) / 2);
  for (let i = 0; i < x.length; i++) x[i] = b.readInt16LE(44 + i * 2) / 32768;
  return { x, sr: b.readUInt32LE(24) };
}

module.exports = { rastgele, symbtrOku, symbtrKlasoru, tempoUygula, hzKoma, komaHz, wavYaz, wavOku };
