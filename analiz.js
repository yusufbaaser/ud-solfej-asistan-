// analiz.js — Ud ve Solfej Asistanı: icra değerlendirmesinin saf hesap çekirdeği.
//
// Bu dosyadaki fonksiyonlar ekrana, mikrofona ya da Web Audio'ya dokunmaz: sayı alır,
// sayı döndürür. Böylece aynı kod hem tarayıcıda (index.html, <script src="analiz.js">)
// hem de Node'da (test/ düzeneği, require('../analiz.js')) çalışır.
//
// Koma ölçeği: SymbTr; La4 = 305 koma = 440 Hz, bir oktav = 53 koma.
(function (kok) {
  'use strict';

  // ---------- Perde tespiti: YIN (de Cheveigné & Kawahara, 2002) ----------
  // buf: zaman alanı örnekleri, sr: örnekleme hızı. Dönüş: { freq (Hz, 0 = bulunamadı), prob }.
  function yinDetect(buf, sr, thresh = 0.12) {
    const n = buf.length, tauMax = Math.floor(n / 2);
    const d = new Float32Array(tauMax);
    for (let tau = 1; tau < tauMax; tau++) {
      let sum = 0;
      for (let i = 0; i < tauMax; i++) { const diff = buf[i] - buf[i + tau]; sum += diff * diff; }
      d[tau] = sum;
    }
    const cmnd = new Float32Array(tauMax); cmnd[0] = 1; let run = 0;
    for (let tau = 1; tau < tauMax; tau++) { run += d[tau]; cmnd[tau] = run > 0 ? d[tau] * tau / run : 1; }
    let tau = -1;
    for (let t = 2; t < tauMax; t++) {
      if (cmnd[t] < thresh) { while (t + 1 < tauMax && cmnd[t + 1] < cmnd[t]) t++; tau = t; break; }
    }
    if (tau === -1) {
      let min = 1, mt = -1; for (let t = 2; t < tauMax; t++) if (cmnd[t] < min) { min = cmnd[t]; mt = t; }
      if (min > 0.5 || mt < 0) return { freq: 0, prob: 0 }; tau = mt;
    }
    let better = tau;
    if (tau > 1 && tau < tauMax - 1) {
      const s0 = cmnd[tau - 1], s1 = cmnd[tau], s2 = cmnd[tau + 1];
      const adj = (s2 - s0) / (2 * (2 * s1 - s2 - s0)); if (isFinite(adj)) better = tau + adj;
    }
    return { freq: sr / better, prob: 1 - cmnd[tau] };
  }

  const hzKoma = f => 305 + 53 * Math.log2(f / 440);

  // ---------- Kayıt sırasında tek bir analiz çerçevesi ----------
  // Mikrofondan alınan son pencere için: sessizse ya da perde güvenilmezse null,
  // değilse { freq, koma }. Eşikler canlı akort ibresi ve kayıt için ortaktır.
  const CERCEVE = { rmsMin: 0.008, fMin: 60, fMax: 1500, probMin: 0.5 };
  function cerceveOlc(buf, sr) {
    let rms = 0; for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / buf.length);
    if (rms <= CERCEVE.rmsMin) return null;
    const { freq, prob } = yinDetect(buf, sr);
    if (!(freq > CERCEVE.fMin && freq < CERCEVE.fMax && prob > CERCEVE.probMin)) return null;
    return { freq, koma: hzKoma(freq) };
  }

  // ---------- Perde dizisini nota segmentlerine bölme ----------
  // data: [{ t, koma }]. Ardışık, birbirine 1,8 komadan yakın ölçümler bir nota sayılır;
  // 4 ölçümden kısa segmentler atılır.
  function segmentle(data) {
    const segs = []; let cur = null;
    for (const p of data) {
      if (!cur || Math.abs(p.koma - cur.ort) > 1.8) {
        if (cur && cur.n >= 4) segs.push(cur);
        cur = { sum: p.koma, n: 1, ort: p.koma, t0: p.t, t1: p.t };
      } else { cur.sum += p.koma; cur.n++; cur.ort = cur.sum / cur.n; cur.t1 = p.t; }
    }
    if (cur && cur.n >= 4) segs.push(cur);
    return segs;
  }

  // İki koma değeri arasındaki oktav-bağımsız fark, [-26.5, 26.5] aralığında.
  function komaFark(a, b) { let d = a - b; d = ((d % 53) + 53 + 26.5) % 53 - 26.5; return d; }

  // ---------- İcra değerlendirmesi ----------
  // Sınıflar: |sapma| < TAM → 'tam'; < YETER → 'yakin' (yeterli sayılır); üstü → 'kotu'.
  const ESIK = { tam: 1, yeter: 2.5, basari: 0.8 };
  // recData: [{ t, koma }] kayıt ölçümleri; hedefKoma: beklenen notaların koma değerleri (susları içermez).
  // Dönüş: { segs, notalar: [{ durum: 'yok'|'tam'|'yakin'|'kotu', sapma }], yeterli, oran, basarili }.
  // Yöntem (ilk sürüm): sıralı eşleştirme — i. segment i. beklenen notayla karşılaştırılır.
  function degerlendir(recData, hedefKoma) {
    const segs = segmentle(recData);
    const notalar = []; let yeterli = 0;
    for (let i = 0; i < hedefKoma.length; i++) {
      const s = segs[i];
      if (!s) { notalar.push({ durum: 'yok', sapma: null }); continue; }
      const sapma = komaFark(s.ort, hedefKoma[i]), a = Math.abs(sapma);
      const durum = a < ESIK.tam ? 'tam' : a < ESIK.yeter ? 'yakin' : 'kotu';
      if (a < ESIK.yeter) yeterli++;
      notalar.push({ durum, sapma });
    }
    const oran = hedefKoma.length ? yeterli / hedefKoma.length : 0;
    return { segs, notalar, yeterli, oran, basarili: oran >= ESIK.basari };
  }

  // ---------- Ölçü bölme (usul tablosu + Pay/Payda) ----------
  // Her usulün bir ölçüsünün Pay/Payda toplamı (örn. Aksak = 9/8).
  const USUL_OLCU = {
    // Küçük usuller
    'nimsofyan': 2/4,
    'sofyan': 4/4,
    'turkaksagi': 5/8,
    'semai': 3/4,
    'yuruksemai': 6/8,
    'devrihindi': 7/8,
    'devrituran': 7/8,
    'duyek': 8/8,
    'ciftduyek': 16/8,
    'aksak': 9/8,
    'aksaksemai': 10/8,
    'curcuna': 10/16,
    'oynak': 9/16,
    'raksaksagi': 9/4,
    'nimdevir': 7/4,
    // Büyük usuller — pedagojik olarak bölünür
    'muhammes': 32/4,
    'hafif': 32/4,
    'berefsan': 32/4,
    'nimhafif': 16/4,
    'fahte': 20/4,
    'nimfahte': 10/4,
    'cenber': 24/4,
    'cember': 24/4,
    'devrikebir': 28/4,
    'devrirevan': 14/4,
    'evsat': 26/4,
    'nimevsat': 13/4,
    'fer': 16/4,
    'frenkcin': 14/4,
    'lenkfahte': 20/4,
    'nimsakil': 24/4,
    'sakil': 48/4,
    'zencir': 120/4,
    'darbifetih': 88/4,
    'darbfeth': 88/4,
    'nimdarbifetih': 44/4,
    'remel': 28/4,
  };
  // Usul adından ölçü değeri; alt çizgi, boşluk ve tire yok sayılır. Bilinmiyorsa null.
  function usulOlcuDegeri(usul) {
    if (!usul) return null;
    const k = usul.toLowerCase().trim().replace(/[_\s\-]/g, '');
    return USUL_OLCU[k] !== undefined ? USUL_OLCU[k] : null;
  }
  // Pedagojik ölçü hedefi: büyük usuller bölünür (bir ölçü çok uzun olmasın).
  function pedagojikOlcu(usul) {
    const olcu = usulOlcuDegeri(usul);
    if (olcu === null) return 1.0;    // bilinmeyen usul → 4/4 varsayımı
    if (olcu >= 8) return olcu / 4;   // çok büyük (Muhammes, Sakil, Darb-ı Fetih…) → çeyreği
    if (olcu >= 4) return olcu / 2;   // büyük (Fahte, Çenber, Devrikebir…) → yarısı
    return olcu;                      // küçük (Aksak, Semai, Düyek…) → tam ölçü
  }
  // notes: [{ pay, payda }]. Dönüş: ölçü başı nota indeksleri, son eleman notes.length.
  function olcuSinirlari(notes, usul) {
    let measures = [];
    if (!notes.length) return measures;
    const TARGET = pedagojikOlcu(usul);
    let acc = 0, anyRhythm = false;
    measures.push(0);
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const v = (n.pay && n.payda) ? n.pay / n.payda : 0;
      if (v > 0) anyRhythm = true;
      acc += v;
      if (acc >= TARGET - 0.005) {
        acc -= TARGET;
        if (i + 1 < notes.length) measures.push(i + 1);
      }
    }
    measures.push(notes.length);
    // Pay/Payda yoksa 8 notalık bloklar
    if (!anyRhythm || measures.length < 3) {
      measures = [];
      for (let i = 0; i < notes.length; i += 8) measures.push(i);
      measures.push(notes.length);
    }
    return measures;
  }

  const Analiz = {
    yinDetect, hzKoma, CERCEVE, cerceveOlc, segmentle, komaFark, ESIK, degerlendir,
    USUL_OLCU, usulOlcuDegeri, pedagojikOlcu, olcuSinirlari,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Analiz;
  else kok.Analiz = Analiz;
})(typeof window !== 'undefined' ? window : globalThis);
