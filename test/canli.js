// test/canli.js — Sürekli açık akort cihazının ölçümü: boş teli tanıyor mu, perdeye basılı notayı "tel" sanıyor mu?
// Kullanım: node test/canli.js   (gerçek ud tınısı için önce node test/ud_tini/kayit_coz.js)
const fs = require('fs'), path = require('path');
const A = require('../analiz.js');
const { rastgele, hzKoma, wavOku } = require('./ortak'), { icraSentezle } = require('./sentez'), { KOSULLAR } = require('./senaryo');
const SR = 48000, N = 4096, KAYIT = path.join(__dirname, 'cikti/ud_kayit');
const ornekler = fs.existsSync(KAYIT) ? fs.readdirSync(KAYIT).map(f => ({ f: parseFloat(f), ...wavOku(path.join(KAYIT, f)) })) : null;
const teller = A.akortTelleri('mi', A.BOLAHENK, 'esit'), r = rastgele(2026);
// Bir notayı çalar; cihazın kararlı saydığı okumaları döndürür (index.html caOlc ile aynı sıra, 20 Hz).
function cal(hz, kosul, tini) {
  const x = icraSentezle([{ koma: hzKoma(hz), t: 0.3, sure: 1.6, sustur: false, legato: false }], 2, SR,
    { ...KOSULLAR[kosul], metronomDb: null, ...(tini ? { ornekler: tini } : {}) }, 60, r);
  const iz = new A.AkortIzleyici({ teller, mod: 'oto' }), [lo, hi] = iz.aralik(), cikti = [];
  for (let i = 0; i + N <= x.length; i += SR / 20) {
    const c = A.akortCerceve(x.subarray(i, i + N), SR, lo, hi), o = iz.olcum(i / SR, c.rms, c.freq, c.prob);
    if (o.ses) cikti.push({ bos: A.bosTelMi(o.cent, c.alt), kararli: o.kararli, tel: o.tel, cent: o.cent });
  }
  return cikti;
}
for (const [ad, tini] of [['sentetik ud', null], ...(ornekler ? [['gerçek ud tınısı', ornekler]] : [])]) for (const kosul of Object.keys(KOSULLAR)) {
  let bosN = 0, bosOk = 0, hata = [], perdeN = 0, perdeSanilan = [];
  teller.forEach((t, i) => { for (const s of [-40, -15, -5, 0, 5, 15, 40]) {
    const k = cal(t.hz * 2 ** (s / 1200), kosul, tini).filter(o => o.bos && o.kararli); bosN++;
    if (k.length && k.every(o => o.tel === i)) { bosOk++; hata.push(Math.abs(k.at(-1).cent - s)); }
  } });
  for (let y = 1; y <= 33; y++) {                       // Mi teli (123 Hz komşusu) üstünden tize, yarım ses yarım ses
    const hz = teller[4].hz * 2 ** (y / 12);
    if (teller.some(t => Math.abs(1200 * Math.log2(hz / t.hz)) < 90)) continue;   // boş telle aynı ses: ayırt edilemez, edilmesi gerekmez
    perdeN++; if (cal(hz, kosul, tini).some(o => o.bos && o.kararli)) perdeSanilan.push(Math.round(hz));
  }
  hata.sort((a, b) => a - b);
  console.log(`${ad} · ${kosul}: boş tel tanındı ${bosOk}/${bosN}, son okuma hatası medyan ${hata[hata.length >> 1]?.toFixed(1)} / en çok ${hata.at(-1)?.toFixed(1)} cent · basılı nota boş tel sanıldı ${perdeSanilan.length}/${perdeN} ${perdeSanilan.join(' ')}`);
}
