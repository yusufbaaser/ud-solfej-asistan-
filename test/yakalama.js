// Uygulamanın BUGÜNKÜ kayıt yönteminin benzetimi (index.html micDongu):
// requestAnimationFrame ile ~60 Hz, düzensiz; her karede AnalyserNode'dan son 2048 örnek alınır,
// Analiz.cerceveOlc ile perde bulunur, geçerliyse { t, koma } kaydedilir.
'use strict';
const Analiz = require('../analiz.js');

// x: mikrofon sinyali (kayıt başından itibaren), sr: örnekleme hızı.
// Dönüş: { recData, kareler } — kareler tanı için: her karede pencere sonu (örnek) ve sonuç.
function mevcutYakalama(x, sr, r) {
  const PENCERE = 2048, KUANTUM = 128;
  const gecikme = r.aralik(0.01, 0.04);          // ses girişi gecikmesi: analizör sesi biraz geç görür
  const recData = [], kareler = [];
  let t = r.aralik(0, 1 / 60);
  while (t < x.length / sr) {
    const tSes = Math.floor((t * sr) / KUANTUM) * KUANTUM / sr;     // ctx.currentTime 128 örneklik adımlarla ilerler
    const son = Math.floor((tSes - gecikme) * sr);
    if (son >= PENCERE) {
      const c = Analiz.cerceveOlc(x.subarray(son - PENCERE, son), sr);
      kareler.push({ son, c });
      if (c) recData.push({ t: tSes, koma: c.koma });
    }
    t += 1 / 60 + r.normal(0, 0.0015) + (r() < 0.02 ? 1 / 60 : 0);  // titreşim + ara sıra düşen kare
  }
  return { recData, kareler, gecikme };
}

module.exports = { mevcutYakalama };
