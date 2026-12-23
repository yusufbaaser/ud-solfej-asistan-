// test/akort.js — Akort aletinin ölçümü.
//
// Her senaryoda bir ud teli, bilinen bir sapmayla (cent) akordu kaymış olarak sentezlenir
// (çift tel, mızrap, gövde, oda, gürültü: test/senaryo.js'teki koşullar) ve tarayıcıdaki gibi
// ~30 Hz'te 4096 örneklik pencerelerle Analiz.AkortIzleyici'ye verilir. Hem otomatik mod
// (hangi tel çalındığını sistem bulur) hem elle mod (tel seçili) ölçülür.
//
// Kullanım: node test/akort.js [--tekrar 2] [--tohum 2026] [--ad akort]
// Çıktı:    test/sonuclar/<ad>.md ve <ad>.json

const fs = require('fs'), path = require('path');
const Analiz = require('../analiz.js');
const { rastgele, hzKoma } = require('./ortak');
const { icraSentezle } = require('./sentez');
const { KOSULLAR } = require('./senaryo');

const arg = (ad, vars) => { const i = process.argv.indexOf('--' + ad); return i > 0 ? process.argv[i + 1] : vars; };
const TEKRAR = +arg('tekrar', 2), TOHUM = +arg('tohum', 2026), AD = arg('ad', 'akort');

const SR = 48000, PENCERE = 4096, KARE = 1 / 30, VURUS = 0.3, VURUS2 = 1.9, SURE = 3.5;   // tel iki kez çalınır
const SAPMALAR = [-250, -120, -40, -15, -8, -4, -2, 0, 2, 4, 8, 15, 40, 120];

function yuzde(a, b) { return b ? Math.round(100 * a / b) + '%' : '—'; }
function yuzdelik(a, p) { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }

function senaryo(r, kosulAdi, bam, telI, sapma) {
  const k = { ...KOSULLAR[kosulAdi], metronomDb: null };       // akortta metronom çalmaz
  const teller = Analiz.akortTelleri(bam);
  const hedef = teller[telI].hz, gercek = hedef * Math.pow(2, sapma / 1200);
  const koma = hzKoma(gercek);
  const olaylar = [
    { koma, t: VURUS, sure: VURUS2 - VURUS - 0.05, sustur: false, legato: false },
    { koma, t: VURUS2, sure: SURE - VURUS2, sustur: false, legato: false },
  ];
  const x = icraSentezle(olaylar, SURE, SR, k, 60, r);
  return { x, teller, hedef, gercek };
}

// Bir kaydı izleyiciden geçir; kare kare sonuçları döndür.
function izle(x, teller, mod, secili) {
  const iz = new Analiz.AkortIzleyici({ teller, mod, secili });
  const kareler = [];
  for (let t = PENCERE / SR; t <= x.length / SR; t += KARE) {
    const son = Math.round(t * SR), buf = x.subarray(son - PENCERE, son);
    const [fMin, fMax] = iz.aralik();
    const c = Analiz.akortCerceve(buf, SR, fMin, fMax);
    kareler.push({ t, ...iz.olcum(t, c.rms, c.freq, c.prob) });
  }
  return { kareler, tamam: iz.tamam };
}

function main() {
  const r = rastgele(TOHUM);
  const t0 = Date.now();
  const sonuc = {};
  for (const kosul of Object.keys(KOSULLAR)) {
    const S = sonuc[kosul] = {
      hataElle: [], hataOto: [], hataBam: [], hataInce: [], sureElle: [], ilkOkuma: [],
      otoKare: 0, otoDogru: 0, otoOktav: 0, otoBelirsiz: 0, otoYanlis: 0,
      yanlisTamam: 0, yanlisTamamN: 0, kacanTamam: 0, kacanTamamN: 0, senaryo: 0,
    };
    for (const bam of ['mi', 'fa'])
      for (let telI = 0; telI < 6; telI++)
        for (const sapma of SAPMALAR)
          for (let k = 0; k < TEKRAR; k++) {
            if (bam === 'fa' && telI !== 5) continue;            // Fa# yalnız 6. teli değiştirir
            const { x, teller } = senaryo(r, kosul, bam, telI, sapma);
            S.senaryo++;
            // Elle mod: tel seçili
            const e = izle(x, teller, 'elle', telI);
            const okunan = e.kareler.filter(q => q.ses);
            const ilkVurus = okunan.filter(q => q.t < VURUS2);
            for (const q of okunan) {
              const h = Math.abs(q.cent - sapma);
              S.hataElle.push(h);
              (telI === 5 ? S.hataBam : S.hataInce).push(h);
            }
            if (ilkVurus.length) {
              S.sureElle.push(ilkVurus[ilkVurus.length - 1].t - VURUS);
              S.ilkOkuma.push(ilkVurus[0].t - VURUS);
            } else S.sureElle.push(0);
            if (Math.abs(sapma) >= 8) { S.yanlisTamamN++; if (e.tamam[telI]) S.yanlisTamam++; }
            if (Math.abs(sapma) <= 2) { S.kacanTamamN++; if (!e.tamam[telI]) S.kacanTamam++; }
            // Otomatik mod: yalnız makul sapmalarda (±120 cent) tel tanıma
            if (Math.abs(sapma) <= 120) {
              const o = izle(x, teller, 'oto');
              for (const q of o.kareler) {
                if (!q.ses) continue;
                S.otoKare++;
                if (q.belirsiz) { S.otoBelirsiz++; continue; }
                if (q.tel === telI) { S.otoDogru++; S.hataOto.push(Math.abs(q.cent - sapma)); continue; }
                const oran = Math.abs(Math.log2(q.freq / (teller[telI].hz * Math.pow(2, sapma / 1200))));
                if (Math.abs(oran - Math.round(oran)) < 0.05 && Math.round(oran) >= 1) S.otoOktav++;
                else S.otoYanlis++;
              }
            }
          }
  }
  const sure = ((Date.now() - t0) / 1000).toFixed(0);

  // Rapor
  const kos = Object.keys(sonuc), f2 = v => isNaN(v) ? '—' : v.toFixed(2), f1 = v => isNaN(v) ? '—' : v.toFixed(1);
  const satir = (ad, fn) => `| ${ad} | ${kos.map(k => fn(sonuc[k])).join(' | ')} |`;
  const md = [
    `# Akort aleti ölçümü: ${AD}`, '',
    `Tohum ${TOHUM}, her durum ${TEKRAR} tekrar, ${kos.map(k => `${k} ${sonuc[k].senaryo}`).join(', ')} senaryo, ${sure} sn.`,
    `Sapmalar (cent): ${SAPMALAR.join(', ')}. Kare: ${PENCERE} örnek @ ${SR} Hz, ~30 Hz. ✓ eşiği ±${Analiz.AKORT.tol} cent, ${Analiz.AKORT.bekle} sn.`, '',
    `| Ölçüt | ${kos.join(' | ')} |`, `|---|${kos.map(() => '---').join('|')}|`,
    satir('Okuma hatası medyan (cent, elle)', s => f2(yuzdelik(s.hataElle, 0.5))),
    satir('Okuma hatası %95 (cent, elle)', s => f2(yuzdelik(s.hataElle, 0.95))),
    satir('— ince teller %95', s => f2(yuzdelik(s.hataInce, 0.95))),
    satir('— bam teli %95', s => f2(yuzdelik(s.hataBam, 0.95))),
    satir('Okuma hatası %95 (cent, otomatik)', s => f2(yuzdelik(s.hataOto, 0.95))),
    satir('İlk okuma (sn, vuruştan sonra, medyan)', s => f2(yuzdelik(s.ilkOkuma, 0.5))),
    satir('Okunabilir süre (sn, medyan)', s => f1(yuzdelik(s.sureElle, 0.5))),
    satir('Okunabilir süre (sn, en kısa %10)', s => f1(yuzdelik(s.sureElle, 0.1))),
    satir('Otomatik: doğru tel', s => yuzde(s.otoDogru, s.otoKare)),
    satir('Otomatik: "emin değilim"', s => yuzde(s.otoBelirsiz, s.otoKare)),
    satir('Otomatik: oktav hatası', s => yuzde(s.otoOktav, s.otoKare)),
    satir('Otomatik: başka yanlış tel', s => yuzde(s.otoYanlis, s.otoKare)),
    satir('Yanlış ✓ (sapma ≥ 8 cent)', s => yuzde(s.yanlisTamam, s.yanlisTamamN)),
    satir('Kaçan ✓ (sapma ≤ 2 cent)', s => yuzde(s.kacanTamam, s.kacanTamamN)),
    '',
    'Okuma hatası: izleyicinin gösterdiği sapma ile gerçek sapma arasındaki fark, ses varken her kare.',
    'Okunabilir süre: ilk vuruştan sonra göstergenin ölçüm göstermeye devam ettiği süre (tel sönümlenene kadar).',
    'Her senaryoda tel iki kez çalınır (0,3 ve 1,9 sn); ✓ iki vuruşta biriken akort süresine göre verilir.',
    'Otomatik mod oranları ±120 cent içindeki senaryoların ses olan karelerine göredir.',
  ].join('\n');
  const dir = path.join(__dirname, 'sonuclar');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, AD + '.md'), md + '\n');
  const ozet = {};
  for (const k of kos) {
    const s = sonuc[k];
    ozet[k] = {
      senaryo: s.senaryo, hataMedyan: yuzdelik(s.hataElle, 0.5), hata95: yuzdelik(s.hataElle, 0.95),
      hataBam95: yuzdelik(s.hataBam, 0.95), hataOto95: yuzdelik(s.hataOto, 0.95),
      ilkOkuma: yuzdelik(s.ilkOkuma, 0.5), okunabilir: yuzdelik(s.sureElle, 0.5), okunabilir10: yuzdelik(s.sureElle, 0.1),
      otoDogru: s.otoDogru / s.otoKare, otoBelirsiz: s.otoBelirsiz / s.otoKare, otoOktav: s.otoOktav / s.otoKare, otoYanlis: s.otoYanlis / s.otoKare,
      yanlisTamam: s.yanlisTamam / s.yanlisTamamN, kacanTamam: s.kacanTamam / s.kacanTamamN,
    };
  }
  fs.writeFileSync(path.join(dir, AD + '.json'), JSON.stringify({ tohum: TOHUM, tekrar: TEKRAR, ozet }, null, 2) + '\n');
  console.log(md);
}

main();
