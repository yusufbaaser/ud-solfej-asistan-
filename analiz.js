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

  // =====================================================================================
  // ---------- Akort: ud tellerine özel akort aleti ----------
  // =====================================================================================
  // AHENK. Türk müziği notası Bolahenk'te bir dörtlü tiz yazılır (Rast "Sol" yazılır, "Re" duyulur);
  // ud ayrıca bir oktav pes sesler. Udun gerçek sesi = yazılış − 1 oktav − 1 dörtlü = −53 − 22 = −75 koma.
  // Örnek: Gerdâniye (Sol5 yazılır) 293,3 Hz = Re4; Nevâ (Re5) 220 Hz = La3; Dügâh (La4) 165 Hz = Mi3.
  // Doğrulama (2026-12-24): Ud Tuner "Türk Klasik" C#-F#-B-E-A-D ve kullanıcının ölçümü (1. tel ~294 Hz,
  // 2. tel 220 Hz). Akort hedefleri, mikrofon perde adı ve kayıt değerlendirmesi bu sabiti kullanır.
  const BOLAHENK = -75;
  // Açık teller, yazılış perdeleri (53 koma; La4 = 305). Numaralar udçuların saydığı gibi:
  // 1 = en ince (Gerdâniye), 6 = bam. Teller art arda saf dörtlü (22 koma ≈ 498,1 cent; saf dörtlü
  // 498,04): Fa#-Si-Mi-La-Re-Sol yazılır. Bam Fa# bu yüzden Kaba Bûselik'in bir dörtlü altı (239);
  // bam Mi ise bir beşli altı (230).
  const BAM_SECENEK = {
    mi: { yazilis: 'Mi', ad: 'Bam (Kaba Hüseynîaşîrân)', k: 230 },
    fa: { yazilis: 'Fa#', ad: 'Bam (Kaba Geveşt)', k: 239 },
  };
  const BATI_ADI = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  // sistem: 'esit' = 12 eşit ses (akort cihazları; Ud Tuner ve zeyneldemirtas.com akort tablosu bu değerleri
  // verir: 293,66 / 220 / 164,81 / 123,47 / 92,50 / 69,30 Hz); 'makam' = 53 koma, AEU kuramsal aralıklar
  // (teller arası saf dörtlü). Fark alt tellerde birkaç cent.
  // Adlar: nota = Türk gösterimi (udçular telleri böyle sayar: 1. tel Sol, 2. tel Re…), bati = Batı adı ve oktavı
  // (akort cihazlarının gösterdiği: D4, A3…), ad = perde adı (Gerdâniye, Nevâ…).
  function akortTelleri(bam = 'mi', ahenk = BOLAHENK, sistem = 'esit') {
    const b = BAM_SECENEK[bam] || BAM_SECENEK.mi;
    return [
      { no: 1, ad: 'Gerdâniye', yazilis: 'Sol', k: 349 },
      { no: 2, ad: 'Nevâ', yazilis: 'Re', k: 327 },
      { no: 3, ad: 'Dügâh', yazilis: 'La', k: 305 },
      { no: 4, ad: 'Hüseynîaşîrân', yazilis: 'Mi', k: 283 },
      { no: 5, ad: 'Kaba Bûselik', yazilis: 'Si', k: 261 },
      { no: 6, ad: b.ad, yazilis: b.yazilis, k: b.k },
    ].map(t => {
      let hz = 440 * Math.pow(2, (t.k + ahenk - 305) / 53);
      const midi = Math.round(69 + 12 * Math.log2(hz / 440));
      if (sistem === 'esit') hz = 440 * Math.pow(2, (midi - 69) / 12);
      return { ...t, nota: t.yazilis, bati: BATI_ADI[midi % 12] + (Math.floor(midi / 12) - 1), hz };
    });
  }
  const centFark = (f, hedef) => 1200 * Math.log2(f / hedef);

  // Akort eşikleri. tol: ✓ için en çok sapma (cent); bekle: o aralıkta kalma süresi (sn).
  const AKORT = {
    rmsMin: 0.0002,     // mutlak alt sınır (~ -74 dBFS); asıl kapı gürültü tabanına göre
    tabanKat: 3,        // ses kapısı = max(rmsMin, gürültü tabanı × tabanKat)
    probMin: 0.8,       // YIN güveni
    atakAtla: 0.06,     // mızrap darbesinden sonraki kararsız ilk 60 ms atlanır
    pencere: 0.25,      // medyan penceresi (sn)
    yayilimMax: 8,      // pencere içi yayılım bunun altındaysa ölçüm kararlı (cent)
    tol: 3, bekle: 0.5,   // bekle: akortta toplam kalma süresi; vuruşlar arası sessizlik sayacı sıfırlamaz
    bosTel: 70,         // sürekli açık cihaz: boş tele bundan uzak ses (cent) perdeye basılı notadır; ilk perde ~90 cent
    oktavFark: 0.08,    // periyodun yarısı ile kendisi arasındaki uyum farkı bundan büyükse asıl perde pes olandır
    belirsiz: 230,      // otomatik modda en yakın tele bundan uzaksa "hangi tel, emin değilim"
  };
  const AKORT_SIRA = [2, 1, 0, 3, 4, 5];       // önce Dügâh (La, referans tel), sonra diğerleri

  // Akort için perde tespiti: aranan frekans aralığı bilinir (fMin–fMax), bu sayede oktav
  // hatası aralık dışına düşer. İki aşama: (1) ~16 kHz'e indirilmiş seste YIN ile kaba periyot,
  // (2) tam örnekleme hızında yalnız o periyodun çevresinde fark fonksiyonu + parabolik ara değer.
  // Böylece hesap yükü ~10 kat azalır, hassasiyet tam hızdaki gibi kalır.
  function akortYin(buf, sr, fMin, fMax, esik = 0.15) {
    const D = Math.max(1, Math.round(sr / 16000)), srd = sr / D;
    const m = Math.floor(buf.length / D), x = new Float32Array(m);
    for (let i = 0; i < m; i++) { let s = 0; for (let j = 0; j < D; j++) s += buf[i * D + j]; x[i] = s / D; }
    const tMin = Math.max(2, Math.floor(srd / fMax)), tMax = Math.min(Math.ceil(srd / fMin) + 1, m >> 1);
    if (tMin >= tMax) return { freq: 0, prob: 0 };
    const W = m - tMax, c = new Float32Array(tMax + 1); c[0] = 1;
    let run = 0;
    for (let tau = 1; tau <= tMax; tau++) {
      let s = 0; for (let i = 0; i < W; i++) { const q = x[i] - x[i + tau]; s += q * q; }
      run += s; c[tau] = run > 0 ? s * tau / run : 1;
    }
    let tau = -1;
    for (let t = tMin; t < tMax; t++) {
      if (c[t] < esik) { while (t + 1 < tMax && c[t + 1] < c[t]) t++; tau = t; break; }
    }
    if (tau < 0) {
      let mn = 1; for (let t = tMin; t < tMax; t++) if (c[t] < mn) { mn = c[t]; tau = t; }
      if (tau < 0 || mn > 0.4) return { freq: 0, prob: 0 };
    }
    // Pes tellerde temel ses zayıf, 2. harmonik baskındır: yarı periyot da eşiği geçer ve ses bir oktav tiz okunur
    // (gerçek kayıtta c ≈ 0,12; tam periyotta ≈ 0,005). İki kat periyot belirgin biçimde daha iyiyse asıl perde odur.
    while (true) {
      const o = 2 * tau; let en = -1;
      for (let t = o - 3; t <= Math.min(tMax - 1, o + 3); t++) if (en < 0 || c[t] < c[en]) en = t;
      if (en < 0 || c[tau] - c[en] < AKORT.oktavFark || c[en] > c[tau] / 2) break;
      tau = en;
    }
    // Periyodun 1/2, 1/3, 1/4'ü ne kadar iyi uyuyor (küçük = iyi). Önceki tel hâlâ tınlarken YIN iki sesin ortak
    // katına (alt oktava) düşebilir; icra değerlendirmesi belirsizliği bu değerlerle çözer.
    const alt = [2, 3, 4].map(b => {
      const o = Math.round(tau / b); if (o - 2 < 2) return 1;
      let en = 1; for (let t = o - 2; t <= o + 2; t++) if (c[t] < en && c[t] <= c[t - 1] && c[t] <= c[t + 1]) en = c[t];
      return en;
    });
    const prob = 1 - c[tau];
    // İnce aşama (tam hız)
    const n = buf.length, TM = Math.min(Math.ceil(sr / fMin) + D + 2, n >> 1), Wf = n - TM;
    const a = Math.max(2, tau * D - D - 1), b = Math.min(TM - 1, tau * D + D + 1);
    const df = new Float64Array(b - a + 3);
    let best = a, bv = Infinity;
    for (let t = a - 1; t <= b + 1; t++) {
      let s = 0; for (let i = 0; i < Wf; i++) { const q = buf[i] - buf[i + t]; s += q * q; }
      df[t - a + 1] = s;
      if (t >= a && t <= b && s < bv) { bv = s; best = t; }
    }
    const s0 = df[best - a], s1 = df[best - a + 1], s2 = df[best - a + 2], pay = 2 * (s0 + s2 - 2 * s1);
    const ince = pay > 0 ? best + (s0 - s2) / pay : best;   // parabol tepesi (minimumda pay > 0)
    return { freq: sr / ince, prob, alt };
  }

  // Sürekli açık cihaz için: okunan ses boş bir telin sesi mi? Tiz perdeler arama aralığının dışında kalıp bir oktav
  // alttan okunur (440 Hz → 220 = boş Re teli): o zaman periyodun yarısı da kendisi kadar iyi uyar.
  const bosTelMi = (cent, c) => Math.abs(cent) <= AKORT.bosTel && !(c.alt && Math.min(...c.alt) - (1 - c.prob) < AKORT.oktavFark);

  // Tek akort çerçevesi: { rms, freq (0 = yok), prob }. Sessizlikte YIN hiç çalıştırılmaz.
  function akortCerceve(buf, sr, fMin, fMax) {
    let rms = 0; for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / buf.length);
    if (rms <= AKORT.rmsMin) return { rms, freq: 0, prob: 0 };
    return { rms, ...akortYin(buf, sr, fMin, fMax) };
  }

  // Akort izleyici: art arda gelen çerçeveleri (zaman, rms, freq, prob) alır; gürültü tabanını
  // izler, ölçümü medyanla kararlı hâle getirir, hangi telin çalındığını bulur (otomatik mod)
  // ya da seçili tele göre ölçer (elle mod), bir tel tol içinde bekle süresi kalınca ✓ verir.
  function AkortIzleyici(o = {}) {
    this.teller = o.teller || akortTelleri();
    this.mod = o.mod || 'oto';
    this.secili = o.secili == null ? AKORT_SIRA[0] : o.secili;
    this.tol = o.tol || AKORT.tol;
    this.bekle = o.bekle || AKORT.bekle;
    this.tamam = this.teller.map(() => false);
    this.taban = null; this.sonT = null;
    this.sifirla();
  }
  AkortIzleyici.prototype.sifirla = function () {
    this.pencere = []; this.sesBas = null; this.tutma = 0; this.tutmaTel = null; this.tel = null; this.oncekiSes = false; this.sonF = 0;
  };
  AkortIzleyici.prototype.telSec = function (i) { this.mod = 'elle'; this.secili = i; this.sifirla(); };
  AkortIzleyici.prototype.modSec = function (m) { this.mod = m; this.sifirla(); };
  AkortIzleyici.prototype.telleriAyarla = function (teller) {
    this.teller = teller; this.tamam = teller.map(() => false); this.sifirla();
  };
  // Perde aramasının aralığı: elle modda seçili telin ±7 yarım sesi, otomatikte tüm teller ±3 yarım ses.
  AkortIzleyici.prototype.aralik = function () {
    if (this.mod === 'elle') {
      const h = this.teller[this.secili].hz;
      return [h * Math.pow(2, -7 / 12), h * Math.pow(2, 7 / 12)];
    }
    const hz = this.teller.map(t => t.hz);
    return [Math.min(...hz) * Math.pow(2, -3 / 12), Math.max(...hz) * Math.pow(2, 3 / 12)];
  };
  // Sıradaki akort edilmemiş tel (AKORT_SIRA düzeninde); hepsi tamamsa -1.
  AkortIzleyici.prototype.siradaki = function () {
    for (const i of AKORT_SIRA) if (!this.tamam[i]) return i;
    return -1;
  };
  AkortIzleyici.prototype.olcum = function (t, rms, freq, prob) {
    const dt = this.sonT == null ? 0 : Math.max(0, Math.min(0.1, t - this.sonT));
    this.sonT = t;
    // Gürültü tabanı: sessizliğe hızla iner, ses varken yavaşça (~%6/sn) yükselir.
    if (this.taban == null) this.taban = rms;
    else if (rms < this.taban) this.taban += (rms - this.taban) * 0.2;
    else this.taban *= 1 + 0.06 * dt;
    const kapi = Math.max(AKORT.rmsMin, this.taban * AKORT.tabanKat);
    // Sessizlik ölçüm penceresini temizler ama akortta geçen süreyi (tutma) sıfırlamaz:
    // tel hızlı sönümlenir, öğrenci teli tekrar çalar; ✓ birden çok vuruşta birikebilir.
    if (!(rms > kapi && freq > 0 && prob > AKORT.probMin)) {
      this.pencere = []; this.sesBas = null; this.oncekiSes = false; this.sonF = 0;
      return { ses: false, taban: this.taban };
    }
    // Pes tel sönerken okuma bir oktav tize atlayabilir (bam Mi → öbür Mi). Yeni vuruş yoksa (ses yükselmediyse) aynı teldir.
    if (!this.sonF || rms > this.dip * 1.4) { this.sonF = 0; this.dip = rms; }
    else {
      if (Math.abs(centFark(freq, this.sonF) - 1200) < 60) freq /= 2;
      this.dip = Math.min(this.dip, rms);
    }
    if (this.sesBas == null) this.sesBas = t;
    if (t - this.sesBas < AKORT.atakAtla) return { ses: false, taban: this.taban };
    const sayDt = this.oncekiSes ? dt : 0;      // sessizlikten dönüşte aradaki süre sayılmaz
    this.oncekiSes = true;
    this.pencere.push({ t, freq });
    while (t - this.pencere[0].t > AKORT.pencere) this.pencere.shift();
    const fs = this.pencere.map(p => p.freq).sort((a, b) => a - b);
    const f = fs[fs.length >> 1];
    let ti;
    if (this.mod === 'elle') ti = this.secili;
    else {
      let bd = Infinity;
      this.teller.forEach((tl, i) => { const c = Math.abs(centFark(f, tl.hz)); if (c < bd) { bd = c; ti = i; } });
      // Gecikmeli geçiş: önceki tel hâlâ makul yakınsa (60 cent'ten az fark) ona bağlı kal.
      if (this.tel != null && this.tel !== ti) {
        const cc = Math.abs(centFark(f, this.teller[this.tel].hz));
        if (cc < bd + 60 && cc < 300) ti = this.tel;
      }
      this.tel = ti;
    }
    if (this.tutmaTel !== ti) { this.tutma = 0; this.tutmaTel = ti; }   // süre her tel için ayrı birikir
    const cent = centFark(f, this.teller[ti].hz), ac = Math.abs(cent);
    const belirsiz = this.mod === 'oto' && ac > AKORT.belirsiz;
    const kararli = fs.length >= 3 && centFark(fs[fs.length - 1], fs[0]) < AKORT.yayilimMax;
    if (kararli) this.sonF = f;                  // vuruş anının dalgalı okuması referans olmaz
    let yeniTamam = false;
    if (!belirsiz && kararli && ac <= this.tol) {
      this.tutma += sayDt;
      if (this.tutma >= this.bekle && !this.tamam[ti]) { this.tamam[ti] = true; yeniTamam = true; }
    } else if (kararli || belirsiz) {
      this.tutma = 0;                            // akort dışı kararlı okuma: sayaç baştan
      if (!belirsiz && kararli && ac > this.tol + 7) this.tamam[ti] = false;   // tel kaydı / yeniden akort
    }
    return {
      ses: true, freq: f, tel: ti, cent, belirsiz, kararli,
      renk: ac <= this.tol ? 'tam' : ac <= 15 ? 'yakin' : 'uzak',
      tutma: Math.min(1, this.tutma / this.bekle), yeniTamam, taban: this.taban,
    };
  };

  // =====================================================================================
  // ---------- İcra değerlendirmesi, 2. sürüm: ham ses → vuruş + perde → hizalama ----------
  // =====================================================================================
  // Öğrencinin seçebildiği hata payı (koma). Kusursuz: 53 koma sisteminin en küçük adımı; altına inilmez, çünkü
  // gürültülü odada ölçümün kendisi 0,5 komaya kadar oynayabilir.
  const HATA_PAYI = { orta: { tam: ESIK.tam, yeter: ESIK.yeter }, hassas: { tam: 0.7, yeter: 1.5 }, kusursuz: { tam: 0.5, yeter: 1 } };
  const ICRA = {
    perdeAdim: 0.010, perdePencere: 0.064, fMin: 60, fMax: 1000, probMin: 0.7,
    altEsik: 0.4,               // periyodun 1/2, 1/3, 1/4'ü bundan iyi uyuyorsa o perde de adaydır
    vurusAdim: 0.005, vurusN: 1024, vurusEsik: 0.16, vurusAra: 0.05,
    perdeDegisim: 1.3,          // vuruşsuz (çekme) nota sınırı için en az perde farkı (koma)
    fazlaGuc: 0.25,             // "fazla nota" demek için en az vuruş gücü
    atla: 1.3, fazla: 1.1,      // hizalama: çalınmayan nota / fazladan nota bedeli
    bolunme: 0.3,               // aynı perdede ikinci vuruş (yanlış vuruş tespiti olabilir)
    zamanOlcek: 0.2, zamanTavan: 1.5, perdeOlcek: 5,
    olcekler: [1, 0.92, 1.08, 0.85, 1.17, 0.74, 1.3, 1.5, 1.75, 2],   // öğrencinin temposu / metronom (süre oranı); acemi çok yavaşlayabilir
    olcekBedel: 2.5, olcekKazanc: 0.5, tikSure: 0.2,
    tinlamaUzak: 4,             // koma
    ritimEsik: 0.06,            // bundan büyük zaman sapması "erken/geç" sayılır (sn)
  };
  // Yerinde karmaşık FFT (radix-2)
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b;
      if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let L = 2; L <= n; L <<= 1) {
      const h = L >> 1, a = -2 * Math.PI / L;
      for (let k = 0; k < h; k++) {
        const c = Math.cos(a * k), s = Math.sin(a * k);
        for (let i = k; i < n; i += L) {
          const q = i + h, xr = re[q] * c - im[q] * s, xi = re[q] * s + im[q] * c;
          re[q] = re[i] - xr; im[q] = im[i] - xi; re[i] += xr; im[i] += xi;
        }
      }
    }
  }
  const ortanca = a => { if (!a.length) return NaN; const s = Array.from(a).sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  // Vuruşlar: log-spektrumdaki ani artış (spectral flux). Dönüş: [{ t, guc }]
  function vurusBul(x, sr) {
    const N = ICRA.vurusN, H = Math.round(ICRA.vurusAdim * sr), K = Math.floor((x.length - N) / H) + 1;
    if (K < 5) return [];
    const b0 = Math.max(1, Math.round(100 * N / sr)), b1 = Math.min(N / 2 - 1, Math.round(6000 * N / sr)), B = b1 - b0 + 1;
    const w = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    const S = new Float32Array(K * B), re = new Float64Array(N), im = new Float64Array(N); let tepe = 1e-9;
    for (let k = 0; k < K; k++) {
      for (let i = 0; i < N; i++) { re[i] = x[k * H + i] * w[i]; im[i] = 0; }
      fft(re, im);
      for (let b = 0; b < B; b++) { const m = Math.hypot(re[b0 + b], im[b0 + b]); S[k * B + b] = m; if (m > tepe) tepe = m; }
    }
    const g = 1000 / tepe;                       // kayda göre ölçekleme: mikrofon kazancından bağımsız
    for (let i = 0; i < S.length; i++) S[i] = Math.log10(1 + g * S[i]);
    const F = new Float32Array(K), D = 3;
    for (let k = D; k < K; k++) { let s = 0; for (let b = 0; b < B; b++) { const d = S[k * B + b] - S[(k - D) * B + b]; if (d > 0) s += d; } F[k] = s / B; }
    const out = [];
    for (let k = 1; k < K - 1; k++) {
      if (F[k] < F[k - 1] || F[k] <= F[k + 1]) continue;
      const cev = ortanca(F.subarray(Math.max(0, k - 30), Math.min(K, k + 30)));
      const guc = F[k] - cev; if (guc < ICRA.vurusEsik) continue;
      const t = (k * H + N * 0.75 - D * H / 2) / sr, son = out[out.length - 1];
      if (son && t - son.t < ICRA.vurusAra) { if (guc > son.guc) { son.t = t; son.guc = guc; } continue; }
      out.push({ t, guc });
    }
    return out;
  }

  // Sabit adımlı perde izi: [{ t (pencere ortası), rms, koma | null }], uyarlanır ses kapısı.
  function perdeIzi(x, sr) {
    const W = Math.round(ICRA.perdePencere * sr), H = Math.round(ICRA.perdeAdim * sr), iz = [];
    for (let i = 0; i + W <= x.length; i += H) { let s = 0; for (let j = i; j < i + W; j++) s += x[j] * x[j]; iz.push({ i, t: (i + W / 2) / sr, rms: Math.sqrt(s / W), koma: null }); }
    if (!iz.length) return iz;
    const r = iz.map(k => k.rms).sort((a, b) => a - b), taban = r[Math.floor(r.length * 0.05)], tepe = r[r.length - 1];
    const kapi = Math.max(1e-4, tepe * 0.01, Math.min(taban * 2, tepe * 0.1));
    for (const k of iz) {
      if (k.rms < kapi) continue;
      const { freq, prob, alt } = akortYin(x.subarray(k.i, k.i + W), sr, ICRA.fMin, ICRA.fMax);
      if (freq > 0 && prob >= ICRA.probMin) { k.koma = hzKoma(freq); k.alt = alt; }
    }
    return iz;
  }

  const KATLAR = [2, 3, 4].map(b => 53 * Math.log2(b));
  // Vuruşlar + vuruşsuz perde değişimleri → notalar: [{ t0, t1, koma, adaylar, guc }]; adaylar: koma + olası katları
  function notalaraBol(x, sr) {
    const iz = perdeIzi(x, sr), vurus = vurusBul(x, sr), yari = ICRA.perdePencere / 2;
    const sinir = vurus.map(v => ({ ...v }));
    // Kararlı perde koşuları
    const kosu = []; let c = null;
    for (const k of iz) {
      if (k.koma == null) { c = null; continue; }
      if (c && Math.abs(k.koma - ortanca(c.v.slice(-7))) < ICRA.perdeDegisim) { c.v.push(k.koma); c.t1 = k.t; }
      else { c = { t0: k.t, t1: k.t, v: [k.koma] }; kosu.push(c); }
    }
    const saglam = kosu.filter(k => k.v.length >= 5);
    saglam.forEach((k, i) => {
      const o = saglam[i - 1];
      if (o) {        // aynı perde ya da yalnız oktav/katı belirsizliği: yeni nota değil
        const d = Math.abs(ortanca(k.v) - ortanca(o.v));
        if ([0, ...KATLAR].some(q => Math.abs(d - q) < ICRA.perdeDegisim)) return;
      }
      if (!sinir.some(s => s.t > k.t0 - 0.09 && s.t < k.t0 + 0.05)) sinir.push({ t: Math.max(0, k.t0 - (o ? 0.015 : yari)), guc: 0 });
    });
    sinir.sort((a, b) => a.t - b.t);
    const out = [];
    sinir.forEach((s, i) => {
      const son = i + 1 < sinir.length ? sinir[i + 1].t : x.length / sr;
      const ic = iz.filter(k => k.koma != null && k.t - yari >= s.t - 0.005 && k.t + yari <= son + 0.01);
      const kul = ic.length >= 2 ? ic : iz.filter(k => k.koma != null && k.t >= s.t + 0.015 && k.t <= son - 0.01);
      if (kul.length < 2) return;
      const ilk = kul.slice(0, 40), koma = ortanca(ilk.map(k => k.koma));
      const uygun = ilk.filter(k => Math.abs(k.koma - koma) < 1).length;
      if (uygun < 2 || uygun < ilk.length * 0.3) return;
      const yakin = ilk.filter(k => Math.abs(k.koma - koma) < 1);
      const adaylar = [koma, ...KATLAR.filter((_, b) => ortanca(yakin.map(k => k.alt[b])) < ICRA.altEsik).map(q => koma + q)];
      out.push({ t0: s.t, t1: kul[kul.length - 1].t, koma, adaylar, guc: s.guc });
    });
    return out;
  }

  // Bir notanın beklenen perdeye göre farkı: adaylar içinde beklenene en yakın olanı.
  function perdeFarki(nota, beklenen) { return nota.adaylar.map(k => k - beklenen).reduce((a, b) => Math.abs(b) < Math.abs(a) ? b : a); }

  // Çalınan notalar ↔ beklenen notalar: atlama, fazla nota ve bölünmeye toleranslı en ucuz eşleştirme.
  // kay/olcek: beklenen zaman T → kay + olcek·T. Dönüş: { bedel, es: hedef → nota indeksi (-1 yok), fazla: [indeks] }
  function hizala(cal, hedef, kay, olcek, oktavKay) {
    const m = cal.length, n = hedef.length, G = n + 1, C = new Float64Array((m + 1) * G).fill(Infinity), Y = new Int8Array((m + 1) * G);
    C[0] = 0;
    for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) {
      const q = i * G + j; if (!i && !j) continue;
      let b = Infinity, y = 0;
      if (i && j) {
        const d = perdeFarki(cal[i - 1], hedef[j - 1].koma + oktavKay), a = Math.abs(d), ok = Math.abs(komaFark(d, 0));
        const p = Math.min(a / ICRA.perdeOlcek, a > 26.5 ? 0.6 + ok / ICRA.perdeOlcek : Infinity, 2.2);
        const z = Math.min(ICRA.zamanTavan, Math.abs(cal[i - 1].t0 - kay - olcek * hedef[j - 1].t) / ICRA.zamanOlcek);
        const v = C[q - G - 1] + p + z; if (v < b) { b = v; y = 1; }
      }
      if (j) { const v = C[q - 1] + ICRA.atla; if (v < b) { b = v; y = 2; } }
      if (i) {
        const ayni = i > 1 && Math.abs(cal[i - 1].koma - cal[i - 2].koma) < 1;
        const v = C[q - G] + (ayni ? ICRA.bolunme + Math.min(0.4, cal[i - 1].guc) : ICRA.fazla); if (v < b) { b = v; y = 3; }
      }
      C[q] = b; Y[q] = y;
    }
    const es = new Array(n).fill(-1), fazla = [];
    for (let i = m, j = n; i || j;) {
      const y = Y[i * G + j];
      if (y === 1) { es[--j] = --i; } else if (y === 2) j--; else { i--; if (!(i > 0 && Math.abs(cal[i].koma - cal[i - 1].koma) < 1)) fazla.push(i); }
    }
    return { bedel: C[m * G + n], es, fazla: fazla.reverse() };
  }

  // Metronom tıkı (index.html metTik: 1100 ve 1760 Hz) hoparlörden mikrofona girer; bir iki oktav alttan kısa nota gibi okunur.
  const TIK_KOMA = [1100, 1760].flatMap(f => [0, 53, 106].map(o => hzKoma(f) - o));
  const tikMi = (c, hedef) => c.t1 - c.t0 < ICRA.tikSure && TIK_KOMA.some(k => Math.abs(c.koma - k) < 2) && !hedef.some(h => Math.abs(h.koma - c.koma) < 3);

  // x: ham kayıt (Float32Array), hedef: [{ koma (duyulan perde), t (ölçü başından, sn), sure }].
  // Dönüş degerlendir() ile aynı alanlar + nota başına zaman (sn, + geç), durum 'oktav', fazla, tempo, oktavKay.
  function icraDegerlendir(x, sr, hedef, pay = HATA_PAYI.orta) {
    const cal = notalaraBol(x, sr).filter(c => !tikMi(c, hedef)), n = hedef.length;
    let en = null;
    if (cal.length && n) {
      // Öğrenci ölçüye ne zaman girdi, hangi hızda çaldı: eşleşme adaylarının hepsini dene
      const fark = ortanca(cal.map(c => c.koma)) - ortanca(hedef.map(h => h.koma)), ok0 = 53 * Math.round(fark / 53);
      for (const oktavKay of new Set([0, ok0])) for (const olcek of ICRA.olcekler) {
        const kova = new Set();
        for (const c of cal) for (const h of hedef) {
          const kay = c.t0 - olcek * h.t, kb = Math.round(kay / 0.03); if (kova.has(kb)) continue; kova.add(kb);
          const s = hizala(cal, hedef, kay, olcek, oktavKay);
          s.bedel += Math.abs(Math.log(olcek)) * ICRA.olcekBedel + (oktavKay ? 0.8 : 0);
          if (!en || s.bedel < en.bedel) en = { ...s, kay, olcek, oktavKay };
        }
      }
      // Tempoyu eşleşen notalardan incelt (ikili eğimlerin ortancası); yalnız hizalama belirgin iyileşirse alınır (yoksa tek geç nota tempoya sayılır)
      const cift = en.es.map((i, j) => i < 0 ? null : { t: hedef[j].t, c: cal[i].t0 }).filter(Boolean), egim = [];
      cift.forEach((a, i) => cift.slice(i + 1).forEach(b => { if (b.t - a.t > 0.2) egim.push((b.c - a.c) / (b.t - a.t)); }));
      if (cift.length >= 4) {
        const olcek = Math.max(0.7, Math.min(2.2, ortanca(egim))), kay = ortanca(cift.map(q => q.c - olcek * q.t));
        const s = hizala(cal, hedef, kay, olcek, en.oktavKay);
        s.bedel += Math.abs(Math.log(olcek)) * ICRA.olcekBedel + (en.oktavKay ? 0.8 : 0);
        if (s.bedel < en.bedel - ICRA.olcekKazanc) en = { ...s, kay, olcek, oktavKay: en.oktavKay };
      }
      // Giriş anını eşleşen notaların ortancasıyla incelt, yeniden hizala
      const f = en.es.map((i, j) => i < 0 ? null : cal[i].t0 - en.olcek * hedef[j].t).filter(v => v != null && Math.abs(v - en.kay) < 0.2);
      if (f.length) { en.kay = ortanca(f); Object.assign(en, hizala(cal, hedef, en.kay, en.olcek, en.oktavKay)); }
    }
    let yeterli = 0;
    const notalar = hedef.map((h, j) => {
      const i = en ? en.es[j] : -1; if (i < 0) return { durum: 'yok', sapma: null, zaman: null };
      // Nota aynı perdede parçalara bölünmüşse perdesi en uzun parçadan okunur (vuruş anındaki kısa parça dalgalıdır)
      let ses = cal[i]; const sonraki = en.es.slice(j + 1).find(q => q >= 0) ?? cal.length;
      for (let q = i + 1; q < sonraki && Math.abs(cal[q].koma - cal[i].koma) < 1; q++) if (cal[q].t1 - cal[q].t0 > ses.t1 - ses.t0) ses = cal[q];
      const ham = perdeFarki(ses, h.koma + en.oktavKay), sapma = komaFark(ham, 0), a = Math.abs(sapma);
      const oktav = Math.round((ham - sapma) / 53);
      // Yeni vuruş yok, perde hedeften uzak ve daha önce çalınan bir sesle aynı: nota atlanmış, eski tel hâlâ tınlıyor
      if (a > ICRA.tinlamaUzak && cal[i].guc === 0 && cal.slice(0, i).some(c => Math.abs(c.koma - cal[i].koma) < 1)) return { durum: 'yok', sapma: null, zaman: null };
      const durum = a >= pay.yeter ? 'kotu' : oktav ? 'oktav' : a < pay.tam ? 'tam' : 'yakin';
      if (durum === 'tam' || durum === 'yakin') yeterli++;
      // Kayıt başladığında zaten çalan notanın girişi duyulmamıştır: zamanı bilinmez
      return { durum, sapma, oktav, zaman: cal[i].t0 < 0.05 ? null : cal[i].t0 - en.kay - en.olcek * h.t };
    });
    const oran = n ? yeterli / n : 0, bitis = n ? hedef[n - 1].t + (hedef[n - 1].sure || 0.5) : 0;
    // Ölçü dışındaki sesler (son notanın tınısı, sayım) ve belirsiz kısa parçalar fazla nota sayılmaz
    const fazla = en ? en.fazla.map(i => cal[i]).filter(c => {
      const T = (c.t0 - en.kay) / en.olcek;
      return c.guc >= ICRA.fazlaGuc && c.t1 - c.t0 >= 0.08 && T > -0.1 && T < bitis - 0.05;
    }) : [];
    return { segs: cal, notalar, yeterli, oran, basarili: oran >= ESIK.basari, fazla, tempo: en ? 1 / en.olcek : null, oktavKay: en ? en.oktavKay : 0, giris: en ? en.kay : null };
  }

  const Analiz = {
    yinDetect, hzKoma, CERCEVE, cerceveOlc, segmentle, komaFark, ESIK, degerlendir,
    USUL_OLCU, usulOlcuDegeri, pedagojikOlcu, olcuSinirlari,
    BOLAHENK, BAM_SECENEK, akortTelleri, centFark, AKORT, AKORT_SIRA,
    akortYin, akortCerceve, bosTelMi, AkortIzleyici,
    HATA_PAYI, ICRA, vurusBul, perdeIzi, notalaraBol, hizala, icraDegerlendir,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Analiz;
  else kok.Analiz = Analiz;
})(typeof window !== 'undefined' ? window : globalThis);
