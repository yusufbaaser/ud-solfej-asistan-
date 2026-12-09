// İnsan sesi solfej örneklerini üretip index.html'e gömer.
// Kaynak: SolfeSinger 011 (Frieve-A, MIT Lisansı) — https://github.com/Frieve-A/solfesinger
//   Sabit-Do heceler (Do Re Mi Fa Sol La Si), her hece kendi doğal perdesinde, C3–F6 (MIDI 48–89).
// Adımlar: manifest + WAV indir → döngü sonuna kadar kırp → 48→24 kHz → döngü ekini ince ayarla
//          → OGG Vorbis → base64 → index.html'deki "  const SOLFEJ_INSAN = " satırına yaz.
//
// Gereken: Node 18+ ve wasm-media-encoders (saf WASM, yerel derleme gerektirmez):
//   npm i wasm-media-encoders          (herhangi bir klasörde; NODE_PATH ile gösterilebilir)
// Kullanım (repo kökünden):
//   node ses/solfej_gom.js [wav-önbellek-klasörü]
const fs = require('fs'), path = require('path');
const { createOggEncoder } = require('wasm-media-encoders');

const REPO = 'https://raw.githubusercontent.com/Frieve-A/solfesinger/main/';
const SES = '011', HECELER = new Set(['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si']);
const onbellek = process.argv[2] || path.join(require('os').tmpdir(), 'solfesinger-wav');
const html = path.join(__dirname, '..', 'index.html');

async function indir(url){
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' → ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}
function wavOku(b){            // 24-bit mono PCM WAV → Float32Array
  let p = 12, fmt, data;
  while (p < b.length){
    const id = b.toString('latin1', p, p + 4), sz = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === 'data') data = b.subarray(p + 8, p + 8 + sz);
    p += 8 + sz + (sz & 1);
  }
  if (!fmt || fmt.sr !== 48000 || fmt.bits !== 24 || fmt.ch !== 1) throw new Error('beklenmeyen WAV biçimi ' + JSON.stringify(fmt));
  const n = data.length / 3, x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = data.readIntLE(i * 3, 3) / 8388608;
  return x;
}
// 48 → 24 kHz: 63 dokunuşlu pencereli sinc alçak geçiren + 2'ye seyreltme
const T = 63, H = [];
for (let k = 0; k < T; k++){
  const m = k - (T - 1) / 2, s = m === 0 ? 0.5 : Math.sin(Math.PI * m * 0.5) / (Math.PI * m);
  H.push(s * (0.54 - 0.46 * Math.cos(2 * Math.PI * k / (T - 1))));
}
const HT = H.reduce((a, b) => a + b); for (let k = 0; k < T; k++) H[k] /= HT;
function yariyaIndir(x){
  const n = Math.floor(x.length / 2), y = new Float32Array(n);
  for (let i = 0; i < n; i++){
    let s = 0;
    for (let k = 0; k < T; k++){ const j = 2 * i + k - (T - 1) / 2; if (j >= 0 && j < x.length) s += H[k] * x[j]; }
    y[i] = s;
  }
  return y;
}
(async () => {
  fs.mkdirSync(onbellek, { recursive: true });
  const man = JSON.parse(await indir(REPO + `samples/${SES}/manifest.json`));
  const sec = man.notes.filter(n => HECELER.has(n.syllable));
  const out = {}; let toplam = 0;
  for (const n of sec){
    const yer = path.join(onbellek, path.basename(n.sample));
    if (!fs.existsSync(yer)) fs.writeFileSync(yer, await indir(REPO + n.sample));
    const x = wavOku(fs.readFileSync(yer));
    const y = yariyaIndir(x.subarray(0, Math.min(x.length, n.loop_end + 2400)));   // döngü sonu + 50 ms
    // Döngü noktaları 24 kHz'te tam sayı; bitiş, başlangıçla en iyi örtüşen yere (±1 periyot) çekilir
    const P = Math.round(24000 / n.target_hz), a = Math.round(n.loop_start / 2), W = 2 * P;
    let bit = Math.round(n.loop_end / 2), enIyi = -2;
    for (let b = bit - P, b1 = bit + P; b <= b1; b++){
      if (b + W >= y.length) continue;
      let xy = 0, xx = 0, yy = 0;
      for (let i = -W; i < W; i++){ const p = y[a + i], q = y[b + i]; xy += p * q; xx += p * p; yy += q * q; }
      const c = xy / Math.sqrt(xx * yy); if (c > enIyi){ enIyi = c; bit = b; }
    }
    const enc = await createOggEncoder();
    enc.configure({ channels: 1, sampleRate: 24000, vbrQuality: 3 });
    const p1 = Buffer.from(enc.encode([y])), p2 = Buffer.from(enc.finalize());   // hemen kopyala: WASM belleği yeniden kullanılır
    const ogg = Buffer.concat([p1, p2]); toplam += ogg.length;
    out[n.key] = { h: n.syllable, f: +n.target_hz.toFixed(3), ls: +(a / 24000).toFixed(6), le: +(bit / 24000).toFixed(6), b: ogg.toString('base64') };
    console.log(n.key, n.syllable.padEnd(3), 'döngü eki', enIyi.toFixed(3), 'ogg', ogg.length, 'B');
  }
  const satir = '  const SOLFEJ_INSAN = ' + JSON.stringify(out) + ';   // ses/solfej_gom.js üretir — elle düzenleme';
  let h = fs.readFileSync(html, 'utf8');
  const re = /^  const SOLFEJ_INSAN = .*$/m;
  if (!re.test(h)) throw new Error('index.html içinde "  const SOLFEJ_INSAN = " satırı bulunamadı');
  fs.writeFileSync(html, h.replace(re, () => satir));
  console.log(sec.length + ' örnek gömüldü; OGG toplam ' + toplam + ' B');
})().catch(e => { console.error(e); process.exit(1); });
