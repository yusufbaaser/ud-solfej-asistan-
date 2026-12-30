// Test senaryoları: SymbTr'den bir ölçü seç, "öğrenci" onu çalsın (bazen bilinçli hatalarla),
// doğru cevap anahtarını sakla.
'use strict';
const Analiz = require('../analiz.js');
const { tempoUygula } = require('./ortak');

const BPM_LIST = [40, 50, 60, 70, 80, 90, 100];   // index.html ile aynı

// Akustik koşullar. Değerler bilinçli seçimlerdir; README/rapor bunları açıkça listeler.
const KOSULLAR = {
  // Hiçbir zorluk yok: tek tel, gövde yok, oda yok, gürültü yok, notalar bir sonrakinde kesilir.
  ideal: {
    ciftTel: null, govde: false, mizrap: 0, tasma: 0, susturOran: 1, rt: 0, islak: 0,
    seviye: [0.3, 0.3], metronomDb: null, mikHP: null, snr: null, legatoOran: 0,
  },
  // Sessiz bir odada, harici ya da iyi bir mikrofonla, kulaklıksız (metronom hafif sızıyor).
  gercekci: {
    ciftTel: [1, 5], govde: true, mizrap: 0.15, tasma: 0.6, susturOran: 0.6, rt: 0.4, islak: 0.15,
    seviye: [0.08, 0.4], metronomDb: -35, mikHP: null, snr: 35, legatoOran: 0.1,
  },
  // Dizüstü mikrofonu (alçak frekans kesik), yankılı oda, gürültü, belirgin metronom sızıntısı.
  zor: {
    ciftTel: [2, 8], govde: true, mizrap: 0.25, tasma: 1.0, susturOran: 0.3, rt: 0.8, islak: 0.3,
    seviye: [0.03, 0.15], metronomDb: -20, mikHP: 180, snr: 20, legatoOran: 0.25,
  },
};

// Öğrenci icra tipleri
const TIPLER = ['temiz', 'perde', 'oktav', 'atlama', 'fazla', 'zaman', 'karisik'];

// Eser listesinden uygun bir ölçü seç
function olcuSec(r, eserler, enAzNota) {
  for (let deneme = 0; deneme < 500; deneme++) {
    const e = r.sec(eserler);
    if (!e.notes.length) continue;
    const bpm = r.sec(BPM_LIST);
    const notes = tempoUygula(e.notes, bpm);
    const sinir = Analiz.olcuSinirlari(e.notes, e.usul);
    if (sinir.length < 2) continue;
    const m = r.tam(0, sinir.length - 2);
    const olcu = notes.slice(sinir[m], sinir[m + 1]);
    const hedef = olcu.filter(n => !n.rest);
    if (hedef.length < enAzNota || hedef.length > 16) continue;
    const t0 = olcu[0].t, sure = olcu.at(-1).t + olcu.at(-1).dur - t0;
    if (sure > 10 || sure < 0.4) continue;
    if (hedef.some(n => n.dur < 0.08)) continue;       // aşırı kısa süslemeler: ayrı sorun, bu kümede yok
    return { eser: e, bpm, olcuNo: m, olcu, hedef, t0, sure };
  }
  throw new Error('uygun ölçü bulunamadı');
}

// Bir senaryo üret. Dönüş: { kosul, tip, bpm, eser, olaylar, toplamSure, dogru: {...} }
function senaryoUret(r, eserler, kosulAdi, tip) {
  const k = KOSULLAR[kosulAdi];
  const enAz = tip === 'atlama' || tip === 'karisik' ? 3 : 2;
  const s = olcuSec(r, eserler, enAz);
  const baslangic = r.aralik(0.4, 1.2);                 // öğrenci kayda bastıktan sonra girer (şu an referans yok)

  // Doğal icra: küçük zamanlama ve perde oynaması (hata sayılmaz)
  let olaylar = [];
  s.olcu.forEach(n => {
    if (n.rest) return;
    const hi = s.hedef.indexOf(n);
    const sapma = r.normal(0, 0.25);
    olaylar.push({
      hedefIdx: hi, tBeklenen: baslangic + (n.t - s.t0), t: baslangic + (n.t - s.t0) + r.normal(0, 0.012),
      sure: n.dur, sapma, oktav: 0, koma: n.kAE + Analiz.BOLAHENK + sapma,   // udun gerçek sesi: yazılıştan bir oktav + bir dörtlü pes
      legato: false, sustur: false, fazla: false,
    });
  });
  const hataTip = {};   // hedefIdx → hata türü
  const secOlay = kosul => { const a = olaylar.filter(o => !o.fazla && hataTip[o.hedefIdx] == null && (!kosul || kosul(o))); return a.length ? r.sec(a) : null; };

  const perdeHatasi = () => { const o = secOlay(); if (!o) return; const d = r.isaret() * r.aralik(1.5, 4); o.sapma += d; o.koma += d; hataTip[o.hedefIdx] = 'perde'; };
  const oktavHatasi = () => { const o = secOlay(); if (!o) return; const d = r.isaret() * 53; o.oktav = d; o.koma += d; hataTip[o.hedefIdx] = 'oktav'; };
  const atlama = () => { const o = secOlay(); if (!o) return; hataTip[o.hedefIdx] = 'atlandi'; olaylar = olaylar.filter(x => x !== o); };
  const fazla = () => {
    const ad = olaylar.filter(o => !o.fazla);
    const o = r.sec(ad.slice(0, Math.max(1, ad.length - 1)));
    const yari = o.sure / 2; o.sure = yari;
    const ek = { hedefIdx: -1, tBeklenen: null, t: o.t + yari, sure: yari, sapma: 0, oktav: 0,
      koma: o.koma + r.isaret() * r.tam(4, 9), legato: false, sustur: false, fazla: true };
    olaylar.splice(olaylar.indexOf(o) + 1, 0, ek);
  };
  const zamanHatasi = () => {
    const o = secOlay(); if (!o) return;
    const i = olaylar.indexOf(o), onceki = olaylar[i - 1], sonraki = olaylar[i + 1];
    let d = r.isaret() * r.aralik(0.06, 0.15);
    const lo = onceki ? onceki.t + 0.05 : 0.1, hi = sonraki ? sonraki.t - 0.05 : o.t + 1;
    o.t = Math.max(lo, Math.min(hi, o.t + d));
    hataTip[o.hedefIdx] = 'zaman';
  };
  if (tip === 'perde') { perdeHatasi(); if (r() < 0.5) perdeHatasi(); }
  else if (tip === 'oktav') oktavHatasi();
  else if (tip === 'atlama') atlama();
  else if (tip === 'fazla') fazla();
  else if (tip === 'zaman') { zamanHatasi(); if (r() < 0.5) zamanHatasi(); }
  else if (tip === 'karisik') { perdeHatasi(); (r() < 0.5 ? atlama : fazla)(); zamanHatasi(); }

  // Teknik: çekme (legato) ve susturma
  olaylar.forEach((o, i) => {
    o.sustur = r() < k.susturOran;
    if (i > 0 && r() < k.legatoOran && Math.abs(o.koma - olaylar[i - 1].koma) > 1) { o.legato = true; olaylar[i - 1].sustur = true; }
  });
  const son = olaylar.at(-1);
  const toplamSure = son.t + son.sure + 1.0;

  // Cevap anahtarı: beklenen her nota için ne oldu
  const notalar = s.hedef.map((h, i) => {
    const o = olaylar.find(x => x.hedefIdx === i);
    return {
      hedefKoma: h.kAE, ad: h.ad, sure: h.dur, tur: hataTip[i] || 'dogru',
      calindi: !!o, sapma: o ? o.sapma : null, oktav: o ? o.oktav : 0,
      t: o ? o.t : null, tBeklenen: baslangic + (h.t - s.t0), zamanSapma: o ? o.t - (baslangic + (h.t - s.t0)) : null,
    };
  });
  const tekrarli = s.hedef.some((h, i) => i > 0 && h.kAE === s.hedef[i - 1].kAE);
  const fazlaSayisi = olaylar.filter(o => o.fazla).length;
  // "Gerçekte başarılı mı": tüm notalar çalınmış, yeterli perdede (|sapma| < 2,5), doğru oktavda, fazla nota yok
  const basarili = fazlaSayisi === 0 && notalar.every(n => n.calindi && n.oktav === 0 && Math.abs(n.sapma) < Analiz.ESIK.yeter);
  return {
    kosul: kosulAdi, tip, bpm: s.bpm, eser: s.eser.dosya, usul: s.eser.usul, olcuNo: s.olcuNo,
    olaylar, toplamSure, baslangic,
    dogru: { notalar, tekrarli, fazlaSayisi, basarili },
  };
}

module.exports = { KOSULLAR, TIPLER, BPM_LIST, senaryoUret };
