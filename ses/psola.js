// TD-PSOLA (Time-Domain Pitch-Synchronous Overlap-Add) — ses/solfej_gom.js tarafından kullanılır.
// Konuşma hecesini (Piper TTS çıktısı) hedef perdede, ünlüsü döngülenebilir bir şarkı notasına çevirir.
// Sesi perde periyotlarına (tanecik) bölüp hedef periyot aralığıyla yeniden dizer: perde değişir,
// ağız rezonansları (formantlar) korunur → playbackRate'teki "cıyak/boğuk" ses olmaz.

// YIN perde tespiti (de Cheveigné & Kawahara 2002) — p konumundaki çerçeve için f0 (Hz) ya da null
function yin(x, p, sr, fmin = 60, fmax = 400){
  const W = Math.floor(sr * 0.025), minT = Math.floor(sr / fmax), maxT = Math.ceil(sr / fmin);
  if (p + W + maxT >= x.length) return null;
  const d = new Float32Array(maxT + 2);
  for (let t = 1; t <= maxT; t++){ let s = 0; for (let i = 0; i < W; i++){ const q = x[p + i] - x[p + i + t]; s += q * q; } d[t] = s; }
  let run = 0;
  for (let t = 1; t <= maxT; t++){ run += d[t]; d[t] = d[t] * t / (run || 1); }
  for (let t = minT; t < maxT; t++){
    if (d[t] < 0.12){
      while (t + 1 < maxT && d[t + 1] < d[t]) t++;
      const a = d[t - 1], b = d[t], c = d[t + 1], sh = (a - c) / (2 * (a - 2 * b + c)) || 0;
      return sr / (t + sh);
    }
  }
  return null;
}

// Perde işaretleri: sesli bölgede her periyotta bir tepe (hep aynı kutupta)
function isaretle(x, sr){
  const hop = Math.floor(sr * 0.005), f0 = [];
  for (let p = 0; p < x.length; p += hop){
    let e = 0; for (let i = 0; i < hop && p + i < x.length; i++) e += x[p + i] ** 2;
    f0.push(Math.sqrt(e / hop) > 0.012 ? yin(x, p, sr) : null);
  }
  const fAt = t => {
    const k = Math.min(f0.length - 1, Math.floor(t / hop));
    for (let d = 0; d < 8; d++){ if (f0[k - d]) return f0[k - d]; if (f0[k + d]) return f0[k + d]; }
    return null;
  };
  const sesli = f0.map((f, i) => f ? i : -1).filter(i => i >= 0);
  if (!sesli.length) throw new Error('sesli bölge yok');
  const vs = sesli[0] * hop, ve = sesli.at(-1) * hop;
  let pol = 1, mx = 0;
  for (let i = vs; i < ve; i++) if (Math.abs(x[i]) > mx){ mx = Math.abs(x[i]); pol = Math.sign(x[i]); }
  let m = vs;
  for (let i = vs; i < vs + sr / fAt(vs); i++) if (pol * x[i] > pol * x[m]) m = i;
  const marks = [m];
  for (;;){
    const f = fAt(m); if (!f) break;
    const T = sr / f, a = Math.round(m + 0.8 * T), b = Math.round(m + 1.2 * T);
    if (b >= ve + T) break;
    let bi = a; for (let i = a; i <= b; i++) if (pol * x[i] > pol * x[bi]) bi = i;
    marks.push(bi); m = bi;
  }
  return { marks, vs, ve };
}

// x: hece (Float32Array, sr Hz), Ft: hedef perde (Hz).
// merkez: döngülenecek kararlı ünlü penceresinin işaret dizisindeki konumu (0–1).
// Seçenekler (hepsi kapalıyken eski davranış birebir korunur — SOLFEJ_INSAN bununla üretildi):
//   genis:   tanecik penceresinin yarı genişliği max(T, P). Aşağı kaydırmada (P > T) pencere 2T kalınca
//            tanecikler arasında boşluk kalıyor, her periyotta genlik çukuru → vızıltı. 2P genişlikteki
//            Hann pencereleri P aralıkla toplanınca toplam sabit (= 1) olur.
//   yuruyus: döngü süresi (sn). İleri-geri (ping-pong) yerine, pencere içinde tohumlu rastgele yürüyüş
//            (±1–2 tanecik): döngünün dönemsel "vav"ı kaybolur. Yürüyüş başladığı taneciğe döner → eksiz.
//   tohum:   yürüyüşün rastgele tohumu (aynı tohum → aynı örnek).
//   kuyruk:  döngüden sonra (araya sessizlik koyarak) hecenin doğal sonu: pencerenin bitişinden son perde
//            işaretine kadar tanecikler analiz hızında (Sol'un "l"si, ünlünün sönüşü). Hedef perde aynı.
// Dönüş: { y, ls, le, u[, te, td] } — ls/le döngü başı/sonu, u ünlü (ilk perde işareti) başlangıcı;
// te kuyruğun başladığı yer, td kuyruğun süresi; hepsi örnek cinsinden.
function rastgele(s){ return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function uret(x, sr, Ft, { merkez = 0.6, surdurme = 0.9, genis = false, yuruyus = 0, tohum = 1, kuyruk = false } = {}){
  const { marks } = isaretle(x, sr);
  const P = sr / Ft, n = marks.length;
  const Ta = i => i + 1 < n ? marks[i + 1] - marks[i] : marks[i] - marks[i - 1];
  const Hk = k => Math.round(genis ? Math.max(Ta(k), P) : Ta(k));   // taneciğin pencere yarı genişliği
  // Kararlı ünlü penceresi (±35 ms); sürdürmede tanecikler bu pencerede gezilir
  const iA = Math.round(n * merkez), w = Math.max(3, Math.round(0.035 * sr / Ta(iA)));
  const a0 = Math.max(1, iA - w), a1 = Math.min(n - 2, iA + w), W = a1 - a0, dongu = 2 * W;
  // Çıktı işaretleri: önce analiz zamanıyla 1:1 (ünsüz + geçiş), a0'a varınca sürdürme
  const out = []; let t = marks[0];
  for (;;){
    let k = 0; for (let i = 0; i < n; i++) if (Math.abs(marks[i] - t) < Math.abs(marks[k] - t)) k = i;
    if (k >= a0) break;
    out.push([t, k]); t += P;
  }
  let loopBasK, loopSonK, kuyrukK = -1, Hmax = 0;
  for (let i = 0; i < n; i++) Hmax = Math.max(Hmax, Hk(i));
  if (!yuruyus){
    const cyc = Math.max(2, Math.ceil(surdurme / (dongu * P / sr)));
    loopBasK = out.length + dongu * (cyc - 1);       // son tam döngü (tanecik dizisi tam tekrar eder → eksiz)
    loopSonK = loopBasK + dongu;
    for (let j = 0; j < dongu * cyc + dongu; j++){
      const ph = j % dongu; out.push([t, ph <= W ? a0 + ph : a1 - (ph - W)]); t += P;
    }
  } else {
    // Rastgele yürüyüş: adım -2/-1/+1/+2 (ağırlık 1/3/3/1), pencere kenarından yansır; sonda a0'a döner
    const rnd = rastgele(tohum), M = Math.max(8, Math.round(yuruyus * sr / P)), seq = [];
    const adim = () => { const r = rnd() * 8; return r < 1 ? -2 : r < 4 ? -1 : r < 7 ? 1 : 2; };
    let k = a0;
    for (let j = 0; j < M; j++){
      seq.push(k);
      let nk = k + adim();
      if (nk < a0) nk = a0 + (a0 - nk);
      if (nk > a1) nk = a1 - (nk - a1);
      k = Math.max(a0, Math.min(a1, nk));
    }
    while (k !== a0){ seq.push(k); k -= Math.min(2, k - a0); }
    // Dizi iki kez + başından birkaç tanecik: döngü ikinci kopyada; ls ve le çevresindeki örtüşen
    // tanecikler aynı olduğundan döngü noktasında dalga biçimi birebir sürer.
    const bag = Math.ceil(Hmax / P) + 2;
    for (const k of seq){ out.push([t, k]); t += P; }
    loopBasK = out.length; loopSonK = loopBasK + seq.length;
    for (const k of seq){ out.push([t, k]); t += P; }
    for (const k of seq.slice(0, bag)){ out.push([t, k]); t += P; }
    if (kuyruk){
      // Sessizlik: önceki tanecikler kuyruğa taşmasın
      t += 2 * Hmax + P;
      kuyrukK = out.length;
      const tau0 = marks[a1], t0k = t;
      for (;;){
        const tau = tau0 + (t - t0k);
        if (tau > marks[n - 1] + Ta(n - 1) / 2) break;
        let kk = a1; for (let i = a1; i < n; i++) if (Math.abs(marks[i] - tau) < Math.abs(marks[kk] - tau)) kk = i;
        out.push([t, kk]); t += P;
      }
      if (out.length === kuyrukK) kuyrukK = -1;
    }
  }
  const L = Math.ceil(t + 2 * (genis || yuruyus ? Math.max(P, Hmax) : P)), y = new Float64Array(L);
  // İlk perde işaretinden önceki bölüm (sessiz ünsüz: s, f) olduğu gibi kopyalanır
  const ilk = marks[0], T1 = Ta(0);
  for (let i = 0; i < ilk; i++) y[i] += x[i] * (i > ilk - T1 ? (ilk - i) / T1 : 1);
  // Tanecikler: analiz işaretinde ortalanmış 2 periyotluk Hann penceresi, çıktı işaretine eklenir
  for (const [to, k] of out){
    const T = Ta(k), c = marks[k], H = Hk(k);
    const kaz = P < T ? P / T : 1;                         // perde yükselince örtüşme artar → genliği dengele
    for (let d = -H; d <= H; d++){
      const src = c + d; if (src < 0 || src >= x.length) continue;
      if (c === marks[0] && d < 0) continue;              // ilk taneciğin sol yarısı yukarıda kopyalandı
      const v = x[src] * 0.5 * (1 + Math.cos(Math.PI * d / H)) * kaz;
      const p = to + d, i0 = Math.floor(p), fr = p - i0;
      if (i0 < 0 || i0 + 1 >= L) continue;
      y[i0] += v * (1 - fr); y[i0 + 1] += v * fr;
    }
  }
  const r = { y: Float32Array.from(y), ls: out[loopBasK][0], le: out[loopSonK][0], u: marks[0] };
  if (kuyrukK >= 0){
    const [tk, kk] = out[kuyrukK], [ts, ks] = out[out.length - 1];
    r.te = Math.max(0, tk - Hk(kk)); r.td = Math.min(L, ts + Hk(ks)) - r.te;
  }
  return r;
}

module.exports = { yin, isaretle, uret };
