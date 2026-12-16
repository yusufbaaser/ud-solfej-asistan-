// Harmonik + gürültü yeniden sentezi (C adımı, DENEME) — saf JS, bağımlılık yok.
// Konuşma hecesinden (Piper TTS çıktısı) şarkı notası örneği üretir; çıktı biçimi psola.js uret()'in
// --yeni hâliyle aynıdır ({ y, u, ls, le, te, td }), yani insanSolfej2'nin çalma zinciriyle çalınabilir.
//
// Fark: ünlü, konuşma taneciklerinin yeniden dizilmesiyle (PSOLA) değil, SIFIRDAN üretilir:
//   1) Ayrıştırma: her perde işaretinde 3 periyotluk pencere → FFT → log genlik → kepstrum yumuşatma +
//      "true envelope" yinelemesi (zarf harmonik tepelerine oturur) → kare başına spektral zarf.
//      Zarfı ortalamaya yakın, enerjisi yüksek ardışık kareler = kararlı ünlü bölgesi [vS, vE].
//   2) Ünsüz başlangıcı (baştan vS'ye) ve hece sonu (vE'den sona) PSOLA ile hedef perdeye taşınır
//      (geniş pencere max(T, P), analiz zamanıyla 1:1).
//   3) Ünlü: kaynak-süzgeç vocoder'ı. Hedef periyotla dizilen anlara (epoch), o anın zarfından
//      hesaplanan minimum-fazlı darbe yanıtı eklenir → harmonikler tam hedef frekansta.
//      Kesirli konum spektrumda faz kaydırmayla. Jitter (~%0,4) ve shimmer (~0,3 dB) gömülü;
//      zarf, kararlı kareler arasında yavaş (0,3–1 Hz) gezinir; ~3 kHz üstünde harmonik kısmın bir
//      bölümü, periyoda senkron (nabız gibi) zarfla şekillendirilmiş nefes gürültüsüyle değiştirilir.
//      Darbe yumuşatma (yalnız faz; genlik = zarf, ses rengi aynı): gırtlak açık evresi (enerji kapanma
//      öncesine yayılır) + 300 Hz–4 kHz frekansla artan grup gecikmesi (formant çınlaması periyoda yayılır).
//      Minimum-fazlı darbe alçak notada enerjiyi periyodun başına yığıyordu → "darbe/vızıltı".
//   4) Ünsüz → ünlü 30 ms çapraz geçiş (darbe dizisi ünsüz sonuna ilintiyle hizalanır); döngü sonu
//      başıyla eş-güçlü çapraz geçişle birleştirilir (eksiz); ardından sessizlik + kuyruk.
const { isaretle } = require('./psola.js');

const N = 1024;   // FFT boyu (22,05 kHz'te 46 ms)

function fft(re, im, ters){
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++){
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j){ let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1){
    const a = 2 * Math.PI / len * (ters ? 1 : -1), wr = Math.cos(a), wi = Math.sin(a), h = len >> 1;
    for (let i = 0; i < n; i += len){
      let cr = 1, ci = 0;
      for (let k = 0; k < h; k++){
        const p = i + k, q = p + h, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr;
        re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  if (ters) for (let i = 0; i < n; i++){ re[i] /= n; im[i] /= n; }
}
function rastgele(s){ return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(rnd){ return Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd()); }

// Log genlik dizisinin (N, simetrik) kepstrumunu q'da kes → yumuşatılmış log genlik; kepstrumu da döndür
function lifter(A, q){
  const re = Float64Array.from(A), im = new Float64Array(N);
  fft(re, im, true);
  for (let i = q + 1; i < N - q; i++) re[i] = 0;
  const c = Float64Array.from(re);
  im.fill(0); fft(re, im, false);
  return { V: re, c };
}
// c merkezli 3 periyotluk pencerenin spektral zarfı (true envelope) → { c: kepstrum, V: log zarf, e: enerji }
function zarfCikar(x, c, T){
  const L = Math.round(1.5 * T), re = new Float64Array(N), im = new Float64Array(N);
  let e = 0, ws = 0;
  for (let d = -L; d <= L; d++){
    const i = c + d; if (i < 0 || i >= x.length) continue;
    const w = 0.5 * (1 + Math.cos(Math.PI * d / L)), v = x[i] * w;
    re[(d + N) % N] = v; e += v * v; ws += w * w;
  }
  fft(re, im, false);
  const L0 = new Float64Array(N);
  for (let i = 0; i < N; i++) L0[i] = Math.log(Math.hypot(re[i], im[i]) + 1e-9);
  const q = Math.max(8, Math.floor(0.5 * T));
  let A = Float64Array.from(L0), r;
  for (let it = 0; it < 6; it++){ r = lifter(A, q); for (let i = 0; i < N; i++) A[i] = Math.max(L0[i], r.V[i]); }
  return { c: r.c, V: r.V, e: Math.sqrt(e / (ws || 1)) };
}

// PSOLA parçası (analiz zamanıyla 1:1): tanecik listesi [çıktı zamanı, işaret] → y'ye eklenir
function taneEkle(y, x, marks, Ta, P, liste, ilkKopya){
  const Hk = k => Math.round(Math.max(Ta(k), P));
  if (ilkKopya){   // ilk perde işaretinden önceki sessiz ünsüz (s, f) olduğu gibi
    const ilk = marks[0], T1 = Ta(0);
    for (let i = 0; i < ilk && i < y.length; i++) y[i] += x[i] * (i > ilk - T1 ? (ilk - i) / T1 : 1);
  }
  for (const [to, k] of liste){
    const T = Ta(k), c = marks[k], H = Hk(k), kaz = P < T ? P / T : 1;
    for (let d = -H; d <= H; d++){
      const src = c + d; if (src < 0 || src >= x.length) continue;
      if (ilkKopya && c === marks[0] && d < 0) continue;
      const v = x[src] * 0.5 * (1 + Math.cos(Math.PI * d / H)) * kaz;
      const p = to + d, i0 = Math.floor(p), fr = p - i0;
      if (i0 < 0 || i0 + 1 >= y.length) continue;
      y[i0] += v * (1 - fr); y[i0 + 1] += v * fr;
    }
  }
}

// Gırtlak açık evresi fazı (darbe yumuşatma). Minimum-fazlı darbe tüm enerjiyi kapanma anına yığar;
// alçak perdede periyodun geri kalanı neredeyse boş kalır → "darbe/vızıltı". Doğal seste gırtlak açık
// evresinde (periyodun oq kadarı) akış yavaşça artar, kapanmada keskin uyarım olur. Açık evre, nedensel
// olmayan (anticausal) bir "gırtlak formantı" ile modellenir (Doval & d'Alessandro, CALM modeli): kapanmadan
// ÖNCE büyüyen bir salınım. Burada yalnızca onun FAZI eklenir (genlik = ünlü zarfı aynen kalır, ses rengi
// değişmez); enerji kapanma öncesine, açık evre boyunca yayılır. Süre periyoda oranlı → alçak notada geniş.
// Dönüş: imleme göre (k = 0..N-1) eklenecek faz (radyan).
function acikEvreFazi(P, sr, oq){
  const To = oq * P / sr;                  // açık evre süresi (sn)
  const Fg = 0.8 / To, Bg = 3 / (Math.PI * To);   // gırtlak formantı; açık evre boyunca ~%5'e söner
  const th = 2 * Math.PI * Fg / sr, r = Math.exp(-Math.PI * Bg / sr), a1 = -2 * r * Math.cos(th), a2 = r * r;
  const ph = new Float64Array(N);
  for (let k = 0; k < N; k++){
    const w = 2 * Math.PI * (k <= N / 2 ? k : k - N) / N;
    // nedensel çözücü 1/(1 + a1 z^-1 + a2 z^-2) fazı = −arg(payda); nedensel olmayan = +arg(payda)
    ph[k] = Math.atan2(-a1 * Math.sin(w) - a2 * Math.sin(2 * w), 1 + a1 * Math.cos(w) + a2 * Math.cos(2 * w));
  }
  return { ph, To: To * sr };
}
// Üst bant dağıtımı: fa–fb (varsayılan 800 Hz–4 kHz) arasında frekansla doğrusal artan grup gecikmesi (en çok yay·P örnek).
// Formant çınlaması kapanma anına yığılmasın, periyodun kapanma sonrası bölümüne yayılsın (alçak notada
// periyot uzun, çınlama kısa → aksi hâlde periyodun çoğu boş kalıyor). Her periyotta aynı faz →
// harmonik yapı korunur (rastgele faz gibi hırıltı yapmaz); genlik değişmez.
function dagitimFazi(P, sr, yay, fa = 800, fb = 4000){
  const ph = new Float64Array(N), tmax = yay * P / sr;
  let birikim = 0;
  const yarim = new Float64Array(N / 2 + 1);
  for (let k = 1; k <= N / 2; k++){
    const f = k * sr / N, r = Math.max(0, Math.min(1, (f - fa) / (fb - fa)));
    birikim += 2 * Math.PI * (sr / N) * tmax * r;   // φ(f) = −2π ∫ τ df
    yarim[k] = -birikim;
  }
  for (let k = 0; k < N; k++) ph[k] = k <= N / 2 ? yarim[k] : -yarim[N - k];
  return ph;
}

// x: hece (Float32Array, sr Hz), Ft: hedef perde (Hz).
// Seçenekler: dongu (sn, sürdürme döngüsü), nefes (4,5 kHz üstünde harmonik genlik oranı; kalanı gürültü),
// jitter (periyot sapması, oran), shimmer (dB), oq (gırtlak açık evre oranı), yay (üst bant dağıtımı,
// periyodun oranı), yayBas (dağıtımın başladığı frekans, Hz), nefesBas (harmonikten nefese geçişin ortası,
// Hz; ±500 Hz yumuşak geçiş), tohum. oq = 0 ve yay = 0 → saf minimum faz (ilk deneme).
function uret(x, sr, Ft, { dongu = 1.5, nefes = 0.6, jitter = 0.004, shimmer = 0.3, oq = 0.6, yay = 0.8, yayBas = 300, nefesBas = 3000, tohum = 1 } = {}){
  const { marks } = isaretle(x, sr);
  const P = sr / Ft, n = marks.length;
  const Ta = i => i + 1 < n ? marks[i + 1] - marks[i] : marks[i] - marks[i - 1];
  const rnd = rastgele(tohum);
  // ---- 1) Ayrıştırma ----
  const Z = [];
  for (let k = 0; k < n; k++) Z.push(zarfCikar(x, marks[k], Ta(k)));
  const emax = Math.max(...Z.map(z => z.e)), aday = [];
  for (let k = 1; k < n - 1; k++) if (Z[k].e >= 0.4 * emax) aday.push(k);
  const b5 = Math.round(5000 / sr * N), dB = 20 / Math.LN10;
  const M = new Float64Array(b5);
  for (const k of aday) for (let i = 0; i < b5; i++) M[i] += Z[k].V[i] / aday.length;
  const uzak = k => { let s = 0; for (let i = 1; i < b5; i++) s += ((Z[k].V[i] - M[i]) * dB) ** 2; return Math.sqrt(s / (b5 - 1)); };
  let kmin = aday[0]; for (const k of aday) if (uzak(k) < uzak(kmin)) kmin = k;
  let vS = kmin, vE = kmin;
  for (const esik of [4, 6, 9]){
    vS = kmin; vE = kmin;
    while (vS - 1 >= 1 && aday.includes(vS - 1) && uzak(vS - 1) < esik) vS--;
    while (vE + 1 <= n - 2 && aday.includes(vE + 1) && uzak(vE + 1) < esik) vE++;
    if (vE - vS >= 5) break;
  }
  // Kararlı karelerin kepstrumları, 3 karelik hareketli ortalama (kare gürültüsü azalsın)
  const S = [];
  for (let k = vS; k <= vE; k++){
    const c = new Float64Array(N); let say = 0;
    for (let j = Math.max(vS, k - 1); j <= Math.min(vE, k + 1); j++){ for (let i = 0; i < N; i++) c[i] += Z[j].c[i]; say++; }
    for (let i = 0; i < N; i++) c[i] /= say;
    S.push(c);
  }
  // ---- 2) Ünsüz başlangıcı (PSOLA, 1:1) ----
  const XF = Math.round(0.03 * sr);
  const bas = [];
  let t = marks[0], tj = -1;
  for (;;){
    let k = 0; for (let i = 0; i < n; i++) if (Math.abs(marks[i] - t) < Math.abs(marks[k] - t)) k = i;
    if (tj < 0 && k >= vS) tj = t;
    if (tj >= 0 && t > tj + XF + 2 * P) break;
    bas.push([t, k]); t += P;
  }
  tj = Math.round(tj);
  const ls = tj + XF + Math.round(0.1 * sr), le = ls + Math.round(dongu * sr), XL = Math.round(0.1 * sr);
  // ---- 3) Ünlü: minimum-fazlı darbe dizisi + nefes gürültüsü ----
  const mh = new Float64Array(N), mn = new Float64Array(N);   // harmonik / gürültü maskeleri (simetrik)
  for (let k = 0; k < N; k++){
    const f = Math.min(k, N - k) * sr / N;
    const r = f < nefesBas - 500 ? 0 : f > nefesBas + 500 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * (f - nefesBas + 500) / 1000);
    mh[k] = 1 - r * (1 - nefes); mn[k] = Math.sqrt(Math.max(0, 1 - mh[k] * mh[k]));
  }
  const Vlen = le + 2 * N + Math.ceil(P), V = new Float64Array(Vlen);
  const f1 = 0.3 + 0.3 * rnd(), f2 = 0.6 + 0.4 * rnd(), p1 = 2 * Math.PI * rnd(), p2 = 2 * Math.PI * rnd();
  const ns = S.length;
  const konum = tt => {      // kararlı kareler arasında yavaş gezinti; ilk 50 ms vS'den (ünsüz sonu) geçiş
    const s = (tt - tj) / sr, g = 0.5 + 0.35 * Math.sin(2 * Math.PI * f1 * s + p1) + 0.15 * Math.sin(2 * Math.PI * f2 * s + p2);
    const r = Math.max(0, Math.min(1, s / 0.05));
    return Math.max(0, Math.min(ns - 1, (ns - 1) * g * r));
  };
  const re = new Float64Array(N), im = new Float64Array(N), cc = new Float64Array(N), mag = new Float64Array(N);
  const AE = oq > 0 ? acikEvreFazi(P, sr, oq) : { ph: new Float64Array(N), To: 0 };
  if (yay > 0){ const D = dagitimFazi(P, sr, yay, yayBas); for (let k = 0; k < N; k++) AE.ph[k] += D[k]; }
  const yumusak = oq > 0 || yay > 0;
  // IFFT çıktısı: i < N/2 darbe anından sonra, i ≥ N/2 önce (açık evre). Uçlar yumuşakça kısılır.
  const zamanI = i => i < N / 2 ? i : i - N;
  const sivri = s => { const a = Math.abs(s); return a < 0.3 * N ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * (a - 0.3 * N) / (0.2 * N)); };
  let e = tj - P, jit = 0, shm = 0;
  while (e < Vlen - N){
    // zarfın kepstrumu (doğrusal ara değer) → minimum faz katlaması
    const p = konum(e), a = Math.floor(p), b = Math.min(ns - 1, a + 1), w = p - a;
    for (let i = 0; i < N; i++) cc[i] = S[a][i] * (1 - w) + S[b][i] * w;
    re.fill(0); im.fill(0);
    re[0] = cc[0]; for (let i = 1; i < N / 2; i++) re[i] = 2 * cc[i]; re[N / 2] = cc[N / 2];
    fft(re, im, false);
    const i0 = Math.floor(e), dl = e - i0, amp = Math.pow(10, shm / 20);
    let Er = 0;
    for (let k = 0; k < N; k++){
      const m = Math.exp(re[k]); mag[k] = m; Er += m * m * (1 - mh[k] * mh[k]);
      const kk = k <= N / 2 ? k : k - N, ph = im[k] + AE.ph[k] - 2 * Math.PI * kk * dl / N, mm = m * mh[k] * amp;
      re[k] = mm * Math.cos(ph); im[k] = mm * Math.sin(ph);
    }
    fft(re, im, true);
    if (yumusak){
      for (let i = 0; i < N; i++){ const s = zamanI(i), j = i0 + s; if (j >= 0 && j < Vlen) V[j] += re[i] * sivri(s); }
    } else {
      for (let i = 0; i < N; i++){ const tap = i < 0.75 * N ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * (i - 0.75 * N) / (0.25 * N)); if (i0 + i >= 0 && i0 + i < Vlen) V[i0 + i] += re[i] * tap; }
    }
    // Nefes: periyot boyu, Hann pencereli gürültü, zarf × gürültü maskesi, enerji eşlemeli. Doğal seste
    // nefes gırtlak açıkken olur → açık evre varsa gürültü kapanmadan önceye (açık evrenin ortasına) kayar.
    const Pm = Math.round(P);
    re.fill(0); im.fill(0);
    for (let i = 0; i < Pm; i++) re[N / 2 - (Pm >> 1) + i] = gauss(rnd) * 0.5 * (1 - Math.cos(2 * Math.PI * i / Pm));
    fft(re, im, false);
    let En = 0;
    for (let k = 0; k < N; k++){ const g = mag[k] * mn[k]; re[k] *= g; im[k] *= g; En += re[k] * re[k] + im[k] * im[k]; }
    const gs = En > 0 ? Math.sqrt(Er / En) * amp : 0;
    fft(re, im, true);
    const nk = oq > 0 ? -Math.round(AE.To / 2) : (Pm >> 2);
    for (let i = 0; i < N; i++){ const j = i0 - N / 2 + i + nk; if (j >= 0 && j < Vlen) V[j] += re[i] * gs; }
    // sonraki an: jitter (ilintili), shimmer
    jit = 0.8 * jit + 0.6 * jitter * gauss(rnd);
    shm = 0.8 * shm + 0.6 * shimmer * gauss(rnd);
    e += P * (1 + jit);
  }
  // ---- 4) Birleştirme ----
  const Lsum = Math.max(le + 1, bas.length ? Math.ceil(bas[bas.length - 1][0] + 2 * P * 3) : 0);
  const O = new Float64Array(Lsum);
  taneEkle(O, x, marks, Ta, P, bas, true);
  // Darbe dizisini ünsüz sonuna hizala (0..P örnek kaydırma, en yüksek ilinti)
  let enS = 0, enR = -Infinity;
  for (let s = 0; s < Math.round(P); s++){
    let xy = 0, yy = 0;
    for (let i = tj; i < tj + XF; i++){ const v = V[i - s] || 0; xy += O[i] * v; yy += v * v; }
    const r = xy / Math.sqrt(yy + 1e-12); if (r > enR){ enR = r; enS = s; }
  }
  // Ünlü seviyesi: kaynaktaki kararlı ünlünün RMS'i
  let ex = 0; const xa = marks[vS], xb = marks[vE];
  for (let i = xa; i < xb; i++) ex += x[i] * x[i];
  let ev = 0; for (let i = ls; i < le; i++) ev += V[i - enS] ** 2;
  const gv = Math.sqrt(ex / Math.max(1, xb - xa)) / Math.sqrt(ev / (le - ls) + 1e-12);
  // Kuyruk (PSOLA, 1:1, vE'den sona)
  const Hmax = Math.max(...marks.map((_, k) => Math.round(Math.max(Ta(k), P))));
  const kuy = [], tk0 = le + 2 * Hmax + Math.ceil(P);
  for (let tt = tk0;; tt += P){
    const tau = marks[vE] + (tt - tk0);
    if (tau > marks[n - 1] + Ta(n - 1) / 2) break;
    let kk = vE; for (let i = vE; i < n; i++) if (Math.abs(marks[i] - tau) < Math.abs(marks[kk] - tau)) kk = i;
    kuy.push([tt, kk]);
  }
  const son = kuy.length ? kuy[kuy.length - 1] : [tk0, vE];
  const L = Math.ceil(son[0] + 2 * Hmax) + 2, y = new Float64Array(L);
  for (let i = 0; i < Math.min(L, O.length); i++){
    const r = i < tj ? 0 : i >= tj + XF ? 1 : Math.sin(0.5 * Math.PI * (i - tj) / XF) ** 2;
    y[i] = O[i] * (1 - r);
  }
  for (let i = tj; i < le; i++){
    const r = i >= tj + XF ? 1 : Math.sin(0.5 * Math.PI * (i - tj) / XF) ** 2;
    y[i] += gv * (V[i - enS] || 0) * r;
  }
  // Döngü: [le−XL, le] eş-güçlü çapraz geçişle [ls−XL, ls]'ye bağlanır → le'den ls'ye atlama eksiz
  for (let i = 0; i < XL; i++){
    const th = 0.5 * Math.PI * i / XL;
    y[le - XL + i] = y[le - XL + i] * Math.cos(th) + y[ls - XL + i] * Math.sin(th);
  }
  taneEkle(y, x, marks, Ta, P, kuy, false);
  const r = { y: Float32Array.from(y), u: marks[0], ls, le,
    bilgi: { vS, vE, n, kararli_ms: Math.round((marks[vE] - marks[vS]) / sr * 1000), kayma: enS, ilinti: +enR.toFixed(3) } };
  if (kuy.length){
    r.te = Math.max(0, kuy[0][0] - Math.round(Math.max(Ta(kuy[0][1]), P)));
    r.td = Math.min(L, son[0] + Math.round(Math.max(Ta(son[1]), P))) - r.te;
  }
  return r;
}

module.exports = { uret, fft, zarfCikar };
