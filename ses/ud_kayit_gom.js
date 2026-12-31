// Gerçek ud kaydından nota örnekleri keser ve index.html'e gömer (UD_KAYIT).
// Kaynak: Freesound 160461 "Oud.wav" (CC0): https://freesound.org/s/160461/
//   Yükleyenin notu: kısa ud örnekleri sampler'da döngüye alınmış, sönümü yapay verilmiş.
// Kullanım (paketler repo dışında kurulabilir, NODE_PATH ile gösterilir):
//   npm i mpg123-decoder wasm-media-encoders
//   curl -o oud.mp3 https://cdn.freesound.org/previews/160/160461_1-hq.mp3
//   node ses/ud_kayit_gom.js oud.mp3 [index.html]      (index.html verilmezse yalnız rapor yazar)
const fs = require('fs'), path = require('path');
const { MPEGDecoder } = require('mpg123-decoder');
const { createOggEncoder } = require('wasm-media-encoders');
const { yinDetect, akortYin } = require(path.join(__dirname, '..', 'analiz.js'));

const SURE = 1.8;          // örnek uzunluğu (sn); sonrası zaten duyulmaz
const YAVASLAT = 8;        // dB/sn: kaynaktaki yapay sönüm hızlı (~28 dB/sn), gerçek uda yaklaştırılır
const RMS = 0.14;          // ilk 0,3 sn (sentez ud sesiyle aynı seviye)

(async () => {
  const d = new MPEGDecoder(); await d.ready;
  const { channelData: ch, sampleRate: sr } = d.decode(new Uint8Array(fs.readFileSync(process.argv[2])));
  const x = ch[0].map((v, i) => ch.reduce((s, c) => s + c[i], 0) / ch.length), N = x.length;

  // Nota başları: 10 ms enerjide ≥6 dB sıçrama, notalar arası en az 1 sn
  const H = Math.round(sr * 0.01), e = [];
  for (let i = 0; i + H < N; i += H){ let s = 0; for (let j = 0; j < H; j++) s += x[i + j] ** 2; e.push(10 * Math.log10(s / H + 1e-14)); }
  const bas = [];
  for (let i = 3; i < e.length - 2; i++)
    if (Math.max(e[i], e[i + 1]) - (e[i - 1] + e[i - 2] + e[i - 3]) / 3 > 6 && e[i + 1] > -45 && (!bas.length || i - bas.at(-1) > 100)) bas.push(i);

  const enc = await createOggEncoder(), out = [];
  for (const b of bas){
    // Vuruşun başı: tepenin %5'inin ilk aşıldığı yer, 2 ms öncesi
    const a = Math.max(0, (b - 2) * H); let tepe = 0, s = a;
    for (let i = a; i < a + 0.1 * sr; i++) tepe = Math.max(tepe, Math.abs(x[i]));
    while (Math.abs(x[s]) < tepe * 0.05) s++;
    s = Math.max(0, s - Math.round(0.002 * sr));
    const y = x.slice(s, s + Math.round(SURE * sr)), n = y.length;
    // Perde: 0,08–0,8 sn arası ölçümlerin medyanı; kararsızsa (oktav belirsizliği) örnek alınmaz
    const fr = [];
    for (let t = 0.08; t < 0.8; t += 0.04){ const i = Math.round(t * sr), r = yinDetect(y.subarray(i, i + 4096), sr); if (r.freq > 50) fr.push(r.freq); }
    fr.sort((p, q) => p - q);
    let f = fr[fr.length >> 1];
    const oran = a => a.filter(q => Math.abs(1200 * Math.log2(q / f)) < 15).length / a.length;
    let yakin = oran(fr);
    if (yakin < 0.8){
      // Pes notada temel ses zayıf, 2. harmonik baskındır; YIN iki oktav arasında gidip gelir. 3. ve 5. harmonikler
      // (spektrumda bakıldı) alt oktavı doğruluyor: aramayı pes tellerin aralığıyla sınırla.
      const pes = [];
      for (let t = 0.08; t < 0.8; t += 0.04){ const i = Math.round(t * sr), r = akortYin(y.subarray(i, i + 8192), sr, 60, 125); if (r.freq) pes.push(r.freq); }
      pes.sort((p, q) => p - q); f = pes[pes.length >> 1]; yakin = pes.length ? oran(pes) : 0;
    }
    if (!f || yakin < 0.8){ console.log('atlandı', (s / sr).toFixed(1) + ' sn', f && f.toFixed(1), 'kararlılık', yakin.toFixed(2)); continue; }
    for (let i = 0; i < n; i++) y[i] *= Math.pow(10, YAVASLAT * i / sr / 20);
    let q = 0; const m = Math.round(0.3 * sr); for (let i = 0; i < m; i++) q += y[i] ** 2;
    let g = RMS / Math.sqrt(q / m), t = 0; for (let i = 0; i < n; i++) t = Math.max(t, Math.abs(y[i] * g));
    if (t > 0.9) g *= 0.9 / t;
    const son = Math.round(0.15 * sr), ilk = Math.round(0.001 * sr);
    for (let i = 0; i < n; i++) y[i] *= g * Math.min(1, i / ilk, (n - i) / son);
    enc.configure({ channels: 1, sampleRate: sr, vbrQuality: 2 });
    const p1 = Buffer.from(enc.encode([y])), p2 = Buffer.from(enc.finalize());
    const ogg = Buffer.concat([p1, p2]);
    out.push({ f: +f.toFixed(2), b: ogg.toString('base64') });
    console.log(f.toFixed(2) + ' Hz', (s / sr).toFixed(2) + ' sn', 'tepe', Math.min(0.9, t).toFixed(2), (ogg.length / 1024).toFixed(1) + ' KB');
  }
  const json = JSON.stringify(out); console.log(out.length, 'örnek,', (json.length / 1024).toFixed(0), 'KB');
  const html = process.argv[3]; if (!html) return;
  const src = fs.readFileSync(html, 'utf8'), re = /const UD_KAYIT = .*;/;
  if (!re.test(src)) throw new Error('index.html içinde UD_KAYIT satırı yok');
  fs.writeFileSync(html, src.replace(re, () => 'const UD_KAYIT = ' + json + ';'));
})();
