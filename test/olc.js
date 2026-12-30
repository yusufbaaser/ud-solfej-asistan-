// Değerlendirme sisteminin ölçümü: sentetik icralar üret, sistemi çalıştır, cevap anahtarıyla karşılaştır.
//
// Kullanım (repo kökünden):
//   node test/olc.js                     → varsayılan küme (koşul × tip × 30), rapor: test/sonuclar/baseline.md
//   node test/olc.js --n 5               → hızlı deneme
//   node test/olc.js --wav 6             → ilk 6 senaryonun sesini test/cikti/ altına WAV olarak yaz (dinlemek için)
//   node test/olc.js --ad deneme         → rapor adı (test/sonuclar/deneme.md)
//   SYMBTR_DIR=... node test/olc.js      → SymbTr klasörü (varsayılan C:/Users/baser/SymbTr/txt, yoksa ornekler/)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { Worker, isMainThread, parentPort } = require('worker_threads');
const Analiz = require('../analiz.js');
const { rastgele, symbtrOku, symbtrKlasoru, wavYaz, wavOku } = require('./ortak');
const { icraSentezle } = require('./sentez');
const { KOSULLAR, TIPLER, senaryoUret } = require('./senaryo');
const { mevcutYakalama } = require('./yakalama');

const arg = (ad, vars) => { const i = process.argv.indexOf('--' + ad); return i > 0 ? process.argv[i + 1] : vars; };
const N = +arg('n', 30), TOHUM = +arg('tohum', 2026), WAV = +arg('wav', 0), AD = arg('ad', 'baseline'), YONTEM = arg('yontem', 'v2');   // v1: ilk sürüm (kare + sıralı eşleştirme), v2: icraDegerlendir
const SR = 48000;
// --tini kayit: teller sentetik değil, gerçek ud kaydından (önce test/ud_tini/kayit_coz.js çalıştırılır)
if (arg('tini', 'sentetik') === 'kayit') {
  const d = path.join(__dirname, 'cikti', 'ud_kayit');
  const ornekler = fs.readdirSync(d).filter(f => f.endsWith('.wav')).map(f => ({ f: parseFloat(f), ...wavOku(path.join(d, f)) }));
  for (const k of Object.values(KOSULLAR)) k.ornekler = ornekler;
}

// ---------- Veri ----------
const klasor = symbtrKlasoru();
const eserler = fs.readdirSync(klasor).filter(f => f.endsWith('.txt')).sort().map(f => symbtrOku(path.join(klasor, f)));
if (isMainThread) console.log(`${eserler.length} eser (${klasor}), ${Object.keys(KOSULLAR).length} koşul × ${TIPLER.length} tip × ${N} = ${Object.keys(KOSULLAR).length * TIPLER.length * N} senaryo`);

// ---------- Bir senaryonun puanlanması ----------
const TAM_ESIK = 0.5;      // sistemin söylediği sapma gerçeğe bu kadar yakınsa "doğru rapor"
function puanla(sen, sonuc) {
  const n = sen.dogru.notalar, s = sonuc.notalar;
  const satirlar = n.map((g, i) => {
    const r = s[i], uyari = r.durum === 'kotu' || r.durum === 'yok' || r.durum === 'oktav';
    const iyi = g.calindi && g.oktav === 0 && Math.abs(g.sapma) < 1;     // gerçekte doğru çalınmış nota
    let dogruRapor;
    if (!g.calindi) dogruRapor = r.durum === 'yok';
    else if (g.oktav) dogruRapor = uyari;
    else dogruRapor = r.durum !== 'yok' && r.durum !== 'oktav' && Math.abs(r.sapma - g.sapma) <= TAM_ESIK;
    let yakalandi = null;
    if (g.tur === 'perde') yakalandi = r.durum !== 'yok' && r.durum !== 'tam' && Math.abs(r.sapma - g.sapma) <= 1;
    else if (g.tur === 'oktav') yakalandi = uyari;
    else if (g.tur === 'atlandi') yakalandi = r.durum === 'yok';
    const komaHata = g.calindi && !g.oktav && r.durum !== 'yok' ? Math.abs(r.sapma - g.sapma) : null;
    const zamanVar = g.calindi && r.zaman != null;
    const zamanAlarm = zamanVar ? Math.abs(r.zaman) > Analiz.ICRA.ritimEsik : null;
    const zamanHata = zamanVar ? Math.abs(r.zaman - g.zamanSapma) : null;
    return { zamanSapma: g.zamanSapma, zamanAlarm, zamanHata, tur: g.tur, iyi, uyari, yanlisAlarm: iyi && uyari, dogruRapor, yakalandi, komaHata };
  });
  // Atlama/fazla notadan SONRAKİ doğru notalar: kayma etkisi
  let hataIdx = n.findIndex(g => g.tur === 'atlandi');
  const fazlaOlay = sen.olaylar.findIndex(o => o.fazla);
  if (fazlaOlay >= 0) {
    const onceki = sen.olaylar.slice(0, fazlaOlay).filter(o => !o.fazla).length;   // fazla notadan önce çalınan hedef sayısı
    hataIdx = hataIdx < 0 ? onceki : Math.min(hataIdx, onceki);
  }
  const sonrasi = hataIdx >= 0 ? satirlar.slice(hataIdx + 1).filter(x => x.iyi) : [];
  return {
    satirlar, sonrasi,
    kararDogru: sonuc.basarili === sen.dogru.basarili,
    haksizBasarisiz: sen.dogru.basarili && !sonuc.basarili,
    haksizBasarili: !sen.dogru.basarili && sonuc.basarili,
    kusursuz: satirlar.every(x => x.dogruRapor),
    sayiUyarisi: sonuc.segs.length !== n.length,
    segSayisi: sonuc.segs.length,
    fazlaSayisi: sonuc.fazla ? sonuc.fazla.length : null,
  };
}

// Kare düzeyinde perde tanısı (segmentlemeden bağımsız: YIN'in kendisi ne kadar doğru?)
function kareTanisi(sen, kareler, gecikme) {
  const on = sen.olaylar.map(o => Math.round(o.t * SR));
  const say = { toplam: 0, bos: 0, dogru: 0, oktav: 0, yanlis: 0 };
  for (const k of kareler) {
    const bas = k.son - 2048;
    let j = -1; for (let i = 0; i < on.length; i++) if (on[i] + 0.02 * SR <= bas) j = i;
    if (j < 0 || (j + 1 < on.length && on[j + 1] < k.son)) continue;    // pencere tek bir notanın içinde değil
    if (k.son > on[j] + sen.olaylar[j].sure * SR) continue;             // nota süresi bitti (sus ya da kayıt sonu)
    say.toplam++;
    if (!k.c) { say.bos++; continue; }
    const d = k.c.koma - sen.olaylar[j].koma;
    if (Math.abs(d) < 0.5) say.dogru++;
    else if (Math.abs(Math.abs(d) - 53) < 1.5 || Math.abs(Math.abs(d) - 106) < 1.5) say.oktav++;
    else say.yanlis++;
  }
  return say;
}

// ---------- Çalıştır ----------
// Her koşul × tip kümesi kendi tohumuyla ayrı bir iş parçacığında üretilir ve ölçülür: sonuç, kaç çekirdek
// kullanıldığından ve sıradan bağımsızdır.
function kumeOlc({ kosul, tip, no }) {
  const r = rastgele(TOHUM * 1000 + no), out = [];
  for (let i = 0; i < N; i++) {
    const sen = senaryoUret(r, eserler, kosul, tip);
    const x = icraSentezle(sen.olaylar, sen.toplamSure, SR, KOSULLAR[kosul], sen.bpm, r);
    const { recData, kareler, gecikme } = mevcutYakalama(x, SR, r);
    const sonuc = YONTEM === 'v1' ? Analiz.degerlendir(recData, sen.dogru.notalar.map(g => g.hedefKoma + Analiz.BOLAHENK))
      : Analiz.icraDegerlendir(x, SR, sen.dogru.notalar.map(g => ({ koma: g.hedefKoma + Analiz.BOLAHENK, t: g.tBeklenen - sen.baslangic, sure: g.sure })));
    out.push({ sen, p: puanla(sen, sonuc), kt: kareTanisi(sen, kareler, gecikme) });
    const w = no * N + i + 1;
    if (w <= WAV) wavYaz(path.join(__dirname, 'cikti', `${String(w).padStart(2, '0')}_${kosul}_${tip}_${sen.eser.replace(/\.txt$/, '').slice(0, 40)}.wav`), x, SR);
  }
  return out;
}
if (!isMainThread) { parentPort.on('message', is => parentPort.postMessage({ no: is.no, out: kumeOlc(is) })); return; }
const isler = Object.keys(KOSULLAR).flatMap(kosul => TIPLER.map(tip => ({ kosul, tip }))).map((x, no) => ({ ...x, no }));
const t0 = Date.now();
const parcalar = [], ISCI = Math.max(1, Math.min(isler.length, +arg('isci', Math.max(1, os.cpus().length - 2))));
let sirada = 0;
Promise.all(Array.from({ length: ISCI }, () => new Promise((tamam, hata) => {
  const w = new Worker(__filename, { argv: process.argv.slice(2) });
  const ver = () => { if (sirada < isler.length) w.postMessage(isler[sirada++]); else w.terminate().then(tamam); };
  w.on('message', m => { parcalar[m.no] = m.out; ver(); }); w.on('error', hata); ver();
}))).then(() => raporla(parcalar.flat()));

function raporla(kayitlar) {
// ---------- Toplama ----------
const yuzde = (a, b) => b ? (100 * a / b).toFixed(0) + '%' : '—';
const medyan = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
function ozet(kume) {
  const sat = kume.flatMap(k => k.p.satirlar);
  const iyi = sat.filter(x => x.iyi), tur = t => sat.filter(x => x.tur === t);
  const temiz = kume.filter(k => k.sen.tip === 'temiz');
  const sonrasi = kume.flatMap(k => k.p.sonrasi);
  const kh = sat.map(x => x.komaHata).filter(v => v != null);
  const kt = kume.reduce((a, k) => { for (const key in k.kt) a[key] = (a[key] || 0) + k.kt[key]; return a; }, {});
  return {
    senaryo: kume.length, nota: sat.length,
    dogruRapor: yuzde(sat.filter(x => x.dogruRapor).length, sat.length),
    yanlisAlarm: yuzde(iyi.filter(x => x.yanlisAlarm).length, iyi.length),
    temizdeAlarmliSenaryo: yuzde(temiz.filter(k => k.p.satirlar.some(x => x.yanlisAlarm)).length, temiz.length),
    perdeYakalama: yuzde(tur('perde').filter(x => x.yakalandi).length, tur('perde').length),
    oktavYakalama: yuzde(tur('oktav').filter(x => x.yakalandi).length, tur('oktav').length),
    atlamaYakalama: yuzde(tur('atlandi').filter(x => x.yakalandi).length, tur('atlandi').length),
    kaymaSonrasiAlarm: yuzde(sonrasi.filter(x => x.yanlisAlarm).length, sonrasi.length),
    uyariKesinligi: yuzde(sat.filter(x => x.uyari && !x.iyi).length, sat.filter(x => x.uyari).length),
    kararDogru: yuzde(kume.filter(k => k.p.kararDogru).length, kume.length),
    haksizBasarisiz: yuzde(kume.filter(k => k.p.haksizBasarisiz).length, kume.filter(k => k.sen.dogru.basarili).length),
    haksizBasarili: yuzde(kume.filter(k => k.p.haksizBasarili).length, kume.filter(k => !k.sen.dogru.basarili).length),
    kusursuzRapor: yuzde(kume.filter(k => k.p.kusursuz).length, kume.length),
    komaHataMedyan: kh.length ? medyan(kh).toFixed(2) : '—',
    komaHata05: yuzde(kh.filter(v => v <= 0.5).length, kh.length),
    ritimYakalama: (a => yuzde(a.filter(x => x.zamanAlarm).length, a.length))(sat.filter(x => x.zamanSapma != null && Math.abs(x.zamanSapma) >= 0.08)),
    ritimAlarm: (a => yuzde(a.filter(x => x.zamanAlarm).length, a.length))(sat.filter(x => x.zamanSapma != null && Math.abs(x.zamanSapma) < 0.04)),
    zamanHataMedyan: (a => a.length ? (1000 * medyan(a)).toFixed(0) + ' ms' : '—')(sat.map(x => x.zamanHata).filter(v => v != null)),
    fazlaYakalama: (a => yuzde(a.filter(k => k.p.fazlaSayisi > 0).length, a.length))(kume.filter(k => k.sen.dogru.fazlaSayisi > 0)),
    hayaletFazla: (a => yuzde(a.filter(k => k.p.fazlaSayisi > 0).length, a.length))(kume.filter(k => !k.sen.dogru.fazlaSayisi)),
    kareDogru: yuzde(kt.dogru, kt.toplam), kareOktav: yuzde(kt.oktav, kt.toplam),
    kareBos: yuzde(kt.bos, kt.toplam), kareYanlis: yuzde(kt.yanlis, kt.toplam),
  };
}
const kosullar = Object.keys(KOSULLAR);
const genel = Object.fromEntries(kosullar.map(k => [k, ozet(kayitlar.filter(x => x.sen.kosul === k))]));
const tipBazli = Object.fromEntries(kosullar.map(k => [k, Object.fromEntries(TIPLER.map(t => [t, ozet(kayitlar.filter(x => x.sen.kosul === k && x.sen.tip === t))]))]));
// Tekrarlanan nota etkisi: yalnız perdesi doğru çalınan tiplerde (temiz, zaman)
const tekrar = Object.fromEntries(kosullar.map(k => {
  const kume = kayitlar.filter(x => x.sen.kosul === k && (x.sen.tip === 'temiz' || x.sen.tip === 'zaman'));
  return [k, { tekrarli: ozet(kume.filter(x => x.sen.dogru.tekrarli)), tekrarsiz: ozet(kume.filter(x => !x.sen.dogru.tekrarli)) }];
}));

// ---------- Rapor ----------
const sure = ((Date.now() - t0) / 1000).toFixed(0);
const tablo = (basliklar, satirlar) => '| ' + basliklar.join(' | ') + ' |\n|' + basliklar.map(() => '---').join('|') + '|\n' + satirlar.map(s => '| ' + s.join(' | ') + ' |').join('\n') + '\n';
const kosulSatir = (ad, f) => [ad, ...kosullar.map(k => f(genel[k]))];
let md = `# Değerlendirme ölçümü: ${AD}

Üretim: \`node test/olc.js${process.argv.slice(2).length ? ' ' + process.argv.slice(2).join(' ') : ''}\` · tohum ${TOHUM} · ${kayitlar.length} senaryo · ${sure} sn · ${eserler.length} SymbTr eseri

Ölçülen sistem: ${YONTEM === 'v1' ? '\`degerlendir\` (sıralı eşleştirme) + ~60 Hz düzensiz kare yakalama' : '\`icraDegerlendir\` (ham ses, vuruş tespiti, toleranslı hizalama)'}. Sinyaller sentetiktir (test/sentez.js):
bu ölçüm değerlendirme **mantığını** sınar; gerçek ud kayıtlarıyla doğrulanmadıkça akustik sağlamlık iddiası taşımaz.

## Koşullara göre özet

${tablo(['Ölçüt', ...kosullar], [
  kosulSatir('Senaryo / nota sayısı', g => `${g.senaryo} / ${g.nota}`),
  kosulSatir('**Doğru rapor** (nota başına, ±0,5 koma)', g => g.dogruRapor),
  kosulSatir('**Yanlış alarm** (doğru çalınan notaya kırmızı)', g => g.yanlisAlarm),
  kosulSatir('Kusursuz çalışta en az bir yanlış alarm', g => g.temizdeAlarmliSenaryo),
  kosulSatir('Perde hatası yakalama', g => g.perdeYakalama),
  kosulSatir('Oktav hatası yakalama', g => g.oktavYakalama),
  kosulSatir('Atlanan nota yakalama (doğru notada)', g => g.atlamaYakalama),
  kosulSatir('Atlama/fazla sonrası doğru notalarda alarm', g => g.kaymaSonrasiAlarm),
  kosulSatir('**Uyarı kesinliği** (kırmızıların gerçekten hatalı notada olanı)', g => g.uyariKesinligi),
  kosulSatir('Fazla nota yakalama (senaryo)', g => YONTEM === 'v1' ? 'ölçülmüyor' : g.fazlaYakalama),
  kosulSatir('Fazla nota yokken "fazla" deme (senaryo)', g => YONTEM === 'v1' ? '—' : g.hayaletFazla),
  kosulSatir('Ritim hatası (≥ 80 ms) yakalama', g => YONTEM === 'v1' ? 'ölçülmüyor' : g.ritimYakalama),
  kosulSatir('Zamanında notaya (< 40 ms) ritim uyarısı', g => YONTEM === 'v1' ? '—' : g.ritimAlarm),
  kosulSatir('Zaman ölçüm hatası medyanı', g => g.zamanHataMedyan),
  kosulSatir('Genel karar doğru (başarılı/başarısız)', g => g.kararDogru),
  kosulSatir('Haksız "başarısız" (gerçekte başarılı)', g => g.haksizBasarisiz),
  kosulSatir('Haksız "başarılı" (gerçekte hatalı)', g => g.haksizBasarili),
  kosulSatir('Tamamen doğru rapor (senaryo)', g => g.kusursuzRapor),
  kosulSatir('Koma hatası medyanı (eşleşen notalar)', g => g.komaHataMedyan),
])}
## Kare düzeyinde perde tespiti (YIN, segmentlemeden önce)

Tek bir notanın içine düşen pencerelerde, kaydedilen perdenin çalan perdeye göre durumu.

${tablo(['Kare sonucu', ...kosullar], [
  kosulSatir('±0,5 koma içinde', g => g.kareDogru),
  kosulSatir('Oktav hatası', g => g.kareOktav),
  kosulSatir('Ölçüm yok (eşik altı / güvensiz)', g => g.kareBos),
  kosulSatir('Başka yanlış perde', g => g.kareYanlis),
])}
## Tekrarlanan notanın etkisi

Yalnız perdesi doğru çalınan senaryolar (temiz + zaman). "Tekrarlı": ölçüde art arda aynı perde var.

${tablo(['Koşul', 'Tekrarlı: senaryo', 'Tekrarlı: doğru rapor', 'Tekrarlı: yanlış alarm', 'Tekrarsız: senaryo', 'Tekrarsız: doğru rapor', 'Tekrarsız: yanlış alarm'],
  kosullar.map(k => [k, tekrar[k].tekrarli.senaryo, tekrar[k].tekrarli.dogruRapor, tekrar[k].tekrarli.yanlisAlarm, tekrar[k].tekrarsiz.senaryo, tekrar[k].tekrarsiz.dogruRapor, tekrar[k].tekrarsiz.yanlisAlarm]))}
## İcra tipine göre doğru rapor / yanlış alarm

${tablo(['Tip', ...kosullar.map(k => k + ': doğru rapor'), ...kosullar.map(k => k + ': yanlış alarm')],
  TIPLER.map(t => [t, ...kosullar.map(k => tipBazli[k][t].dogruRapor), ...kosullar.map(k => tipBazli[k][t].yanlisAlarm)]))}
## Tanımlar

- **Doğru rapor:** Beklenen nota için sistemin söylediği, gerçekle uyuşuyor. Çalınan notada bildirilen sapma gerçek sapmaya ±0,5 koma; atlanan notada "çalınmadı"; oktav hatasında kırmızı.
- **Yanlış alarm:** Gerçekte doğru çalınmış notaya (|sapma| < 1 koma, doğru oktav) sistemin kırmızı (kötü/çalınmadı) demesi.
- **Yakalama:** Perde: sistem "tam" demiyor ve sapmayı ±1 koma içinde bildiriyor. Atlama: atlanan notanın kendisine "çalınmadı" diyor. Yakalama tek başına okunmamalı: her şeye kırmızı diyen bir sistem her hatayı "yakalar". Bu yüzden **uyarı kesinliği** ile birlikte okunur. Sistem oktav-bağımsız karşılaştırma yaptığı için oktav hatasını tasarım gereği göremez; oktav "yakalamaları" kayma kaynaklı rastlantıdır.
- **Genel karar:** Gerçekte başarılı = tüm notalar çalınmış, |sapma| < 2,5 koma, oktav doğru, fazla nota yok. Sistemin kararı: notaların ≥ %80'i yeterli.
- **İcra tipleri:** temiz (yalnız doğal ±0,25 koma, ±12 ms oynama), perde (1–2 nota 1,5–4 koma), oktav (1 nota), atlama (1 nota), fazla (1 ek nota), zaman (1–2 nota 60–150 ms), karisik (perde + atlama/fazla + zaman).
- **Koşullar:** ${kosullar.map(k => `\`${k}\``).join(', ')} — parametreler test/senaryo.js \`KOSULLAR\`.
`;
fs.mkdirSync(path.join(__dirname, 'sonuclar'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'sonuclar', AD + '.md'), md);
fs.writeFileSync(path.join(__dirname, 'sonuclar', AD + '.json'), JSON.stringify({ tohum: TOHUM, n: N, genel, tipBazli, tekrar }, null, 1));
console.log(`\nRapor: test/sonuclar/${AD}.md (${sure} sn)`);
console.log(md.split('## Kare')[0]);
}
