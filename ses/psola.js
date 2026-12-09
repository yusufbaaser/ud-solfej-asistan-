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
// Dönüş: { y, ls, le, u } — ls/le döngü başı/sonu, u ünlü (ilk perde işareti) başlangıcı; örnek cinsinden.
function uret(x, sr, Ft, { merkez = 0.6, surdurme = 0.9 } = {}){
  const { marks } = isaretle(x, sr);
  const P = sr / Ft, n = marks.length;
  const Ta = i => i + 1 < n ? marks[i + 1] - marks[i] : marks[i] - marks[i - 1];
  // Kararlı ünlü penceresi (±35 ms); sürdürmede tanecikler bu pencerede ileri-geri (ping-pong) gezilir
  const iA = Math.round(n * merkez), w = Math.max(3, Math.round(0.035 * sr / Ta(iA)));
  const a0 = Math.max(1, iA - w), a1 = Math.min(n - 2, iA + w), W = a1 - a0, dongu = 2 * W;
  const cyc = Math.max(2, Math.ceil(surdurme / (dongu * P / sr)));
  // Çıktı işaretleri: önce analiz zamanıyla 1:1 (ünsüz + geçiş), a0'a varınca ping-pong
  const out = []; let t = marks[0];
  for (;;){
    let k = 0; for (let i = 0; i < n; i++) if (Math.abs(marks[i] - t) < Math.abs(marks[k] - t)) k = i;
    if (k >= a0) break;
    out.push([t, k]); t += P;
  }
  const loopBasK = out.length + dongu * (cyc - 1);       // son tam döngü (tanecik dizisi tam tekrar eder → eksiz)
  for (let j = 0; j < dongu * cyc + dongu; j++){
    const ph = j % dongu; out.push([t, ph <= W ? a0 + ph : a1 - (ph - W)]); t += P;
  }
  const L = Math.ceil(t + 2 * P), y = new Float64Array(L);
  // İlk perde işaretinden önceki bölüm (sessiz ünsüz: s, f) olduğu gibi kopyalanır
  const ilk = marks[0], T1 = Ta(0);
  for (let i = 0; i < ilk; i++) y[i] += x[i] * (i > ilk - T1 ? (ilk - i) / T1 : 1);
  // Tanecikler: analiz işaretinde ortalanmış 2 periyotluk Hann penceresi, çıktı işaretine eklenir
  for (const [to, k] of out){
    const T = Ta(k), c = marks[k], H = Math.round(T);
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
  return { y: Float32Array.from(y), ls: out[loopBasK][0], le: out[loopBasK + dongu][0], u: marks[0] };
}

module.exports = { yin, isaretle, uret };
