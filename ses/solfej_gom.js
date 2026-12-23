// Türkçe solfej seslerini üretip index.html'e gömer.
//   1) Piper TTS, Türkçe "fettah" sesi (veri seti CC0; NabuCasa voice-datasets) ile 7 hece:
//      Do Re Mi Fa Sol La Si — gerçek Türkçe telaffuz (IPA ile verilir, espeak gerekmez).
//      Model WebAssembly (onnxruntime-web) ile çalışır: yerel derleme/ikili dosya gerekmez.
//   2) TD-PSOLA (ses/psola.js) ile her hece, udda duyulduğu perdede iki oktavda (14 örnek) sürdürülebilir
//      şarkı notasına çevrilir: perde sabit, formantlar korunur, ünlü bölümünde eksiz döngü.
//   3) 22.05 kHz OGG Vorbis → base64 → index.html'deki "  const SOLFEJ_INSAN = " satırı.
//
// Not: Piper Türkçe sesleri İngilizce "lessac" sesinden ince ayarla eğitilmiştir; Piper bu temel
// modeli araştırma kullanımıyla sınırlar. Bu proje ticari olmayan bir bitirme tezidir.
//
// Gereken (herhangi bir klasörde kurup NODE_PATH ile gösterilebilir):
//   npm i onnxruntime-web wasm-media-encoders
// Kullanım (repo kökünden):
//   node ses/solfej_gom.js [önbellek-klasörü]          → SOLFEJ_INSAN  ("insan sesi"; eski PSOLA)
//   node ses/solfej_gom.js --yeni [önbellek-klasörü]   → SOLFEJ_INSAN2 ("insan sesi (iyileştirilmiş)"):
//        geniş pencere max(T, P), tohumlu rastgele yürüyüşlü 0,5 sn döngü, doğal bitiş kuyruğu (te/td)
//   (model ~63 MB ilk seferde indirilir)
const fs = require('fs'), path = require('path');
const ort = require('onnxruntime-web');
const { createOggEncoder } = require('wasm-media-encoders');
const { uret, yin } = require('./psola.js');
ort.env.wasm.numThreads = 1;

const SES = 'fettah';
const MODEL = `https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/tr/tr_TR/${SES}/medium/tr_TR-${SES}-medium`;
const HECE = { Do: 'dˈoː', Re: 'ɾˈeː', Mi: 'mˈiː', Fa: 'fˈaː', Sol: 'sˈoːl', La: 'lˈaː', Si: 'sˈiː' };
// Her hece, udda GERÇEKTE duyulduğu perdede (MIDI). Ud Bolahenk'te yazılıştan bir oktav + bir dörtlü pes
// ses verir; uygulama eserleri udun gerçek perdesinde çalar ve solfeji udla aynı perdede söyletir. Yazılan La
// Mi perdesinde (165 / 330 Hz), Re La'da, Do Sol'de... duyulur: hece örneği de orada üretilir, böylece çalarken
// en çok ~1 yarım ses kaydırılır (fazlası, playbackRate formantları da kaydırdığından sesi bozar).
// Aralık ~110–370 Hz (erkek sesi); eserlerdeki ud notaları ~130–440 Hz. Anahtarlar MIDI, çakışmamalı.
// (2026-12-24 öncesi örnekler yazılış perdesindeydi: Do [48,60] Re [50,62] Mi [52,64] Fa [53,65] Sol [55,67]
// La [45,57] Si [47,59].)
const PLAN = { Do: [55, 67], Re: [45, 57], Mi: [47, 59], Fa: [48, 60], Sol: [50, 62], La: [52, 64], Si: [54, 66] };
{ const t = Object.values(PLAN).flat(); if (new Set(t).size !== t.length) throw new Error('PLAN anahtarları çakışıyor'); }
// Döngü penceresi adayları (işaret dizisinde konum). Her örnek için hepsi denenir, kalite puanı en iyi
// olan seçilir. "Sol"da pencere sondaki L'ye kaymasın diye adaylar daha erkende.
const MERKEZ_ADAY = { Sol: [0.3, 0.35, 0.4, 0.45], Do: [0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75] };   // Do 392 Hz: tizde temiz pencere için daha çok aday
const MERKEZ_VARSAYILAN = [0.45, 0.5, 0.55, 0.6, 0.65, 0.7];
const HEDEF_RMS = 0.15, TEPE_SINIR = 0.6;

const argv = process.argv.slice(2), YENI = argv.includes('--yeni');
const HEDEF = YENI ? 'SOLFEJ_INSAN2' : 'SOLFEJ_INSAN';
const URET_EK = YENI ? { genis: true, yuruyus: 0.5, kuyruk: true } : {};
const onbellek = argv.find(a => !a.startsWith('--')) || path.join(require('os').tmpdir(), 'piper-tr');
const html = path.join(__dirname, '..', 'index.html');

function kalite(d, sr, Ft){
  const a = Math.floor(d.ls), b = Math.floor(d.le), y = d.y, P = sr / Ft;
  let n = 0, oktav = 0; const c = [];
  for (let p = a; p < b; p += Math.floor(sr * 0.005)){
    const f = yin(y, p, sr, 50, 500); if (!f) continue; n++;
    const cent = 1200 * Math.log2(f / Ft); if (Math.abs(cent) > 600) oktav++; else c.push(cent);
  }
  const ac = L => { let xy = 0, xx = 0, yy = 0; const Li = Math.round(L);
    for (let i = a; i < b - Li; i++){ xy += y[i] * y[i + Li]; xx += y[i] * y[i]; yy += y[i + Li] * y[i + Li]; }
    return xy / Math.sqrt(xx * yy); };
  const alt = Math.max(0, ac(2 * P) - ac(P));
  c.sort((p, q) => p - q); const yay = c.length ? c.at(-1) - c[0] : 1200;
  return { oktav, alt, yay, puan: (n ? oktav / n : 1) * 10 + alt * 50 + yay / 100 };
}
async function indir(url, yer){
  if (fs.existsSync(yer)) return fs.readFileSync(yer);
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' → ' + r.status);
  const b = Buffer.from(await r.arrayBuffer()); fs.writeFileSync(yer, b); return b;
}
(async () => {
  fs.mkdirSync(onbellek, { recursive: true });
  const model = await indir(MODEL + '.onnx', path.join(onbellek, SES + '.onnx'));
  const cfg = JSON.parse(await indir(MODEL + '.onnx.json', path.join(onbellek, SES + '.onnx.json')));
  const M = cfg.phoneme_id_map, sr = cfg.audio.sample_rate;
  const sess = await ort.InferenceSession.create(model);
  const out = {}; let toplam = 0;
  for (const [h, ipa] of Object.entries(HECE)){
    // Piper girdisi: ^ _ (ses _)* $
    const id = [...M['^'], ...M['_']];
    for (const ch of ipa){ if (!M[ch]) throw new Error('fonem haritasında yok: ' + ch); id.push(...M[ch], ...M['_']); }
    id.push(...M['$']);
    const r = await sess.run({
      input: new ort.Tensor('int64', BigInt64Array.from(id.map(BigInt)), [1, id.length]),
      input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(id.length)]), [1]),
      scales: new ort.Tensor('float32', Float32Array.from([0, 1.6, 0]), [3])   // gürültü 0 → her çalıştırmada aynı ses; uzunluk 1.6 → ünlü uzasın
    });
    const x = r[sess.outputNames[0]].data;
    for (const key of PLAN[h]){
      const Ft = 440 * Math.pow(2, (key - 69) / 12);
      // Kalite puanı (döngü bölgesinde): YIN oktav hatası olan çerçeve oranı + alt-harmonik (2P gecikmede
      // P'den yüksek benzerlik → ardışık tanecikler farklı, ses "çatlak") + perde yayılımı.
      let s = null, puan = Infinity, secilen = 0;
      for (const m of (MERKEZ_ADAY[h] || MERKEZ_VARSAYILAN)){
        const d = uret(x, sr, Ft, { merkez: m, ...URET_EK, tohum: key * 7919 + 1 }), q = kalite(d, sr, Ft);
        if (q.puan < puan){ puan = q.puan; s = d; secilen = m; s.q = q; }
      }
      // Döngü bölgesi RMS'i eşit, tepe sınırlı (ud ile toplanınca taşmasın)
      let e = 0, pk = 0; const a = Math.floor(s.ls), b = Math.floor(s.le);
      for (let i = a; i < b; i++) e += s.y[i] ** 2;
      for (const v of s.y) pk = Math.max(pk, Math.abs(v));
      const g = Math.min(HEDEF_RMS / Math.sqrt(e / (b - a)), TEPE_SINIR / pk);
      for (let i = 0; i < s.y.length; i++) s.y[i] *= g;
      const enc = await createOggEncoder();
      enc.configure({ channels: 1, sampleRate: sr, vbrQuality: 3 });
      const p1 = Buffer.from(enc.encode([s.y])), p2 = Buffer.from(enc.finalize());   // hemen kopyala: WASM belleği yeniden kullanılır
      const ogg = Buffer.concat([p1, p2]); toplam += ogg.length;
      out[key] = { h, f: +Ft.toFixed(3), u: +(s.u / sr).toFixed(4), ls: +(s.ls / sr).toFixed(6), le: +(s.le / sr).toFixed(6),
        ...(s.te != null ? { te: +(s.te / sr).toFixed(6), td: +(s.td / sr).toFixed(6) } : {}), b: ogg.toString('base64') };
      console.log(key, h.padEnd(3), Ft.toFixed(1) + ' Hz', 'merkez', secilen, 'oktav hatası', s.q.oktav, 'alt-harm.', s.q.alt.toFixed(3), 'yayılım', s.q.yay.toFixed(1) + 'c', 'ünlü', (s.u / sr).toFixed(3) + ' s', 'döngü', ((s.le - s.ls) / sr * 1000).toFixed(0) + ' ms', 'ogg', ogg.length, 'B');
    }
  }
  const satir = '  const ' + HEDEF + ' = ' + JSON.stringify(out) + ';   // ses/solfej_gom.js' + (YENI ? ' --yeni' : '') + ' üretir — elle düzenleme';
  const h = fs.readFileSync(html, 'utf8'), re = new RegExp('^  const ' + HEDEF + ' = .*$', 'm');
  if (!re.test(h)) throw new Error('index.html içinde "  const ' + HEDEF + ' = " satırı bulunamadı');
  fs.writeFileSync(html, h.replace(re, () => satir));
  console.log(Object.keys(out).length + ' örnek gömüldü; OGG toplam ' + toplam + ' B');
})().catch(e => { console.error(e); process.exit(1); });
