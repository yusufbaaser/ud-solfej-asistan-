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
    return { freq: sr / ince, prob };
  }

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
    this.pencere = []; this.sesBas = null; this.tutma = 0; this.tutmaTel = null; this.tel = null; this.oncekiSes = false;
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
      this.pencere = []; this.sesBas = null; this.oncekiSes = false;
      return { ses: false, taban: this.taban };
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

  const Analiz = {
    yinDetect, hzKoma, CERCEVE, cerceveOlc, segmentle, komaFark, ESIK, degerlendir,
    USUL_OLCU, usulOlcuDegeri, pedagojikOlcu, olcuSinirlari,
    BOLAHENK, BAM_SECENEK, akortTelleri, centFark, AKORT, AKORT_SIRA,
    akortYin, akortCerceve, AkortIzleyici,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Analiz;
  else kok.Analiz = Analiz;
})(typeof window !== 'undefined' ? window : globalThis);
