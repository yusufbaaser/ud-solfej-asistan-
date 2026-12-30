// Sentetik ud kaydı üreticisi (Node, bağımlılıksız).
//
// Amaç uygulamanın kendi ud sesini yeniden üretmek DEĞİL: gerçek udun ve gerçek bir çalışma
// odasının perde tespitini zorlaştıran özelliklerini bilinçli olarak eklemek. Yine de sentetik
// sinyal gerçek udun yerini tutmaz; bu düzenek değerlendirme MANTIĞINI sınar, akustik sağlamlığın
// son sınavı gerçek kayıtlardır.
'use strict';
const { komaHz } = require('./ortak');

// ---------- RBJ biquad (Audio EQ Cookbook) ----------
function biquad(tip, f0, sr, { Q = 0.707, dB = 0 } = {}) {
  const w = 2 * Math.PI * f0 / sr, cw = Math.cos(w), sw = Math.sin(w), al = sw / (2 * Q), A = Math.pow(10, dB / 40);
  let b0, b1, b2, a0, a1, a2;
  if (tip === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; }
  else if (tip === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; }
  else if (tip === 'tepe') { b0 = 1 + al * A; b1 = -2 * cw; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cw; a2 = 1 - al / A; }
  else throw new Error('biquad tipi: ' + tip);
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}
function suz(x, k) {                       // yerinde süzer
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = k.b0 * x[i] + k.b1 * x1 + k.b2 * x2 - k.a1 * y1 - k.a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = y; x[i] = y;
  }
  return x;
}

// ---------- Tek tel: Karplus-Strong + kesirli gecikme (allpass) ----------
// Uygulamadaki ksBuffer'dan farkı: perde tam sayı gecikmeye yuvarlanmaz (allpass ile ayarlanır),
// mızrap konumu tarağı harmonik dengesini değiştirir, sönüm perdeye bağlıdır.
// o: { parlaklik 0..1, konum (mızrap konumu, tel boyuna oranı), t60 (sn), genlik }
function tel(freq, uzunluk, sr, r, o = {}) {
  const P = sr / freq;                        // istenen döngü gecikmesi (örnek)
  const N = Math.floor(P - 0.5 - 0.1);        // tam sayı kısım; 0,5 örnek ortalama süzgecinden gelir
  const D = P - 0.5 - N, C = (1 - D) / (1 + D);
  const t60 = o.t60 || 1.6, g = Math.pow(10, -3 / (freq * t60));
  const buf = new Float32Array(N);
  // Uyarım: gürültü → tek kutuplu alçak geçiren (mızrap sertliği) → mızrap konumu tarağı
  const b = 1 - (o.parlaklik == null ? 0.6 : o.parlaklik) * 0.9;
  let y = 0; const e = new Float32Array(N);
  for (let i = 0; i < N; i++) { y = (1 - b) * (r() * 2 - 1) + b * y; e[i] = y; }
  const kd = Math.max(1, Math.round((o.konum || 0.15) * N));
  let tepe = 1e-9;
  for (let i = 0; i < N; i++) { buf[i] = e[i] - (i >= kd ? e[i - kd] : 0); tepe = Math.max(tepe, Math.abs(buf[i])); }
  const gen = (o.genlik == null ? 1 : o.genlik) / tepe;
  for (let i = 0; i < N; i++) buf[i] *= gen;
  const out = new Float32Array(uzunluk);
  let idx = 0, xOnce = 0, lpOnce = 0, apOnce = 0;
  for (let n = 0; n < uzunluk; n++) {
    const x = buf[idx];
    out[n] = x;
    const lp = g * 0.5 * (x + xOnce); xOnce = x;
    const ap = C * lp + lpOnce - C * apOnce; lpOnce = lp; apOnce = ap;
    buf[idx] = ap; idx = (idx + 1) % N;
  }
  return out;
}

// ---------- Gerçek ud kaydından nota (k.ornekler: [{ f, sr, x }]) ----------
// En yakın perdeli kayıt, hızı değiştirilerek istenen frekansa getirilir (doğrusal ara değer).
function kayittan(ornekler, freq, uzunluk, sr, genlik) {
  const uzak = o => Math.abs(Math.log2(freq / o.f)), o = ornekler.reduce((a, b) => uzak(b) < uzak(a) ? b : a);
  const adim = freq / o.f * o.sr / sr, out = new Float32Array(uzunluk);
  for (let i = 0; i < uzunluk; i++) { const p = i * adim, j = p | 0; if (j + 1 >= o.x.length) break; out[i] = genlik * (o.x[j] + (p - j) * (o.x[j + 1] - o.x[j])); }
  return out;
}

// ---------- Oda yankısı: Schroeder (4 tarak + 2 tüm geçiren) ----------
function yanki(x, sr, rt, islak) {
  if (!(rt > 0) || !(islak > 0)) return x;
  const wet = new Float32Array(x.length);
  for (const ms of [29.7, 37.1, 41.1, 43.7]) {
    const d = Math.round(ms * sr / 1000), g = Math.pow(10, -3 * (ms / 1000) / rt), z = new Float32Array(d);
    for (let i = 0, j = 0; i < x.length; i++, j = (j + 1) % d) { const o = z[j]; z[j] = x[i] + g * o; wet[i] += o * 0.25; }
  }
  for (const ms of [5.0, 1.7]) {
    const d = Math.round(ms * sr / 1000), g = 0.7, z = new Float32Array(d);
    for (let i = 0, j = 0; i < wet.length; i++, j = (j + 1) % d) { const o = z[j], v = wet[i] + g * o; z[j] = v; wet[i] = o - g * v; }
  }
  for (let i = 0; i < x.length; i++) x[i] += islak * wet[i];
  return x;
}

// ---------- Metronom sızıntısı ----------
// index.html metTik ile aynı zarf: 1100 Hz (vurgu 1760 Hz) kare dalga, 4 ms'de tepe, 50 ms'de sönüm.
// metStart: ilk tık kayıt başından 0,12 sn sonra, vurgu her 4 vuruşta bir.
function metronomEkle(x, sr, bpm, seviye, gecikme = 0) {
  if (!(seviye > 0)) return x;
  const aralik = 60 / bpm;
  for (let k = 0, t = 0.12 + gecikme; t < x.length / sr; k++, t += aralik) {
    const vurgu = k % 4 === 0, f = vurgu ? 1760 : 1100, A = (vurgu ? 0.35 : 0.22) * seviye;
    const i0 = Math.round(t * sr), n = Math.round(0.06 * sr);
    for (let i = 0; i < n && i0 + i < x.length; i++) {
      const tt = i / sr;
      const zarf = tt < 0.004 ? tt / 0.004 : Math.max(0.0001 / 1, Math.pow(0.0001, (tt - 0.004) / 0.046));
      let s = 0; for (let h = 1; h * f < sr / 2 && h < 40; h += 2) s += Math.sin(2 * Math.PI * h * f * tt) / h;  // bant sınırlı kare
      x[i0 + i] += A * zarf * s * (4 / Math.PI);
    }
  }
  return x;
}

// ---------- Bir icranın tamamı ----------
// olaylar: [{ t, sure, koma (ÇALAN perde), legato, sustur }]
//   t: başlangıç (sn), sure: bir sonraki notaya kadar geçen süre, legato: mızrapsız (çekme/hammer-on),
//   sustur: nota bir sonraki notanın başında kesilir (aynı tel / sol el kaldırıldı); değilse tınlamaya devam eder.
// k: akustik koşul (senaryo.js KOSULLAR), bpm: metronom için.
function icraSentezle(olaylar, toplamSure, sr, k, bpm, r) {
  const n = Math.ceil(toplamSure * sr), x = new Float32Array(n);
  for (const o of olaylar) {
    const f = komaHz(o.koma), i0 = Math.round(o.t * sr);
    const tinla = o.sustur ? o.sure + 0.02 : Math.min(o.sure + k.tasma, 3);
    const L = Math.min(n - i0, Math.round(tinla * sr) + Math.round(0.03 * sr));
    if (L <= 0) continue;
    const ortak = { parlaklik: o.legato ? 0.15 : r.aralik(0.45, 0.8), konum: r.aralik(0.1, 0.2), t60: 1.6 * Math.pow(220 / f, 0.3) };
    const genlik = o.legato ? 0.35 : r.aralik(0.75, 1);
    const teller = [];
    if (k.ornekler) teller.push(kayittan(k.ornekler, f, L, sr, genlik));   // çift tel zaten kayıtta
    else if (k.ciftTel) {
      const c = r.aralik(k.ciftTel[0], k.ciftTel[1]) / 2;   // iki tel arası toplam sapma (cent)
      teller.push(tel(f * Math.pow(2, c / 1200), L, sr, r, { ...ortak, genlik }));
      teller.push(tel(f * Math.pow(2, -c / 1200), L, sr, r, { ...ortak, genlik: genlik * 0.8, t60: ortak.t60 * 0.9 }));
    } else teller.push(tel(f, L, sr, r, { ...ortak, genlik }));
    const kesI = Math.round(tinla * sr);
    for (let i = 0; i < L; i++) {
      let s = 0; for (const tl of teller) s += tl[i];
      if (o.legato && i < 0.01 * sr) s *= i / (0.01 * sr);               // çekmede mızrap darbesi yok
      if (i > kesI) s *= Math.exp(-(i - kesI) / (0.012 * sr));           // susturma / sönümlenme
      x[i0 + i] += s * 0.5;
    }
    // Mızrap darbesi gürültüsü: 5 ms, yüksek geçiren
    if (!o.legato && k.mizrap > 0) {
      const m = Math.round(0.005 * sr), z = new Float32Array(m);
      for (let i = 0; i < m; i++) z[i] = (r() * 2 - 1) * (1 - i / m);
      suz(z, biquad('hp', 2000, sr));
      for (let i = 0; i < m && i0 + i < n; i++) x[i0 + i] += z[i] * k.mizrap;
    }
  }
  // Gövde rezonansı (ud kapağı ve hava boşluğu)
  if (k.govde) {
    suz(x, biquad('hp', 70, sr));
    suz(x, biquad('tepe', 110, sr, { Q: 2, dB: 6 }));
    suz(x, biquad('tepe', 280, sr, { Q: 1.5, dB: 4 }));
    suz(x, biquad('tepe', 2800, sr, { Q: 1, dB: 3 }));
  }
  yanki(x, sr, k.rt, k.islak);
  // Seviyeyi ayarla: ud tepe değeri = k.seviye (mikrofon kazancı)
  let tepe = 1e-9; for (let i = 0; i < n; i++) tepe = Math.max(tepe, Math.abs(x[i]));
  const seviye = r.aralik(k.seviye[0], k.seviye[1]);
  for (let i = 0; i < n; i++) x[i] *= seviye / tepe;
  // Hoparlörden mikrofona sızan metronom (ud tepe değerine göre dB)
  if (k.metronomDb != null) metronomEkle(x, sr, bpm, seviye * Math.pow(10, k.metronomDb / 20), r.aralik(0.01, 0.05));
  // Mikrofon karakteri: dizüstü/telefon mikrofonu alçak frekansları keser
  if (k.mikHP) suz(x, biquad('hp', k.mikHP, sr, { Q: 0.707 }));
  // Arka plan gürültüsü (SNR, çalınan kısmın RMS'ine göre)
  if (k.snr != null) {
    let s = 0, c = 0; for (let i = 0; i < n; i++) if (Math.abs(x[i]) > seviye * 0.01) { s += x[i] * x[i]; c++; }
    const rms = Math.sqrt(s / Math.max(1, c)), nr = rms * Math.pow(10, -k.snr / 20);
    let p = 0;
    for (let i = 0; i < n; i++) { p = 0.7 * p + 0.3 * (r() * 2 - 1); x[i] += p * nr * 2.2; }   // pembeye yakın
  }
  for (let i = 0; i < n; i++) x[i] = Math.max(-1, Math.min(1, x[i]));
  return x;
}

module.exports = { biquad, suz, tel, yanki, metronomEkle, icraSentezle };
