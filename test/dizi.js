// Makam dizisi etüdünün değerlendirmesi: 8 makam × 3 adım, doğru / bir notası 4 koma kaymış / bir notası atlanmış icra.
// Diziler index.html'den okunur. Kullanım: node test/dizi.js   (gerçek ud tınısı: test/cikti/ud_kayit varsa)
const fs = require('fs'), path = require('path'), os = require('os');
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const A = require('../analiz.js'), { rastgele, wavOku } = require('./ortak'), { icraSentezle } = require('./sentez'), { KOSULLAR } = require('./senaryo');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const blok = html.slice(html.indexOf('  const P = {'), html.indexOf("  $('dizSel').insertAdjacentHTML"));
const { P, MAKAMLAR } = new Function(blok + '; return { P, MAKAMLAR };')();
const adim = [m => m.up, m => m.down, m => [...m.up, ...m.down.slice(1)]];
if (isMainThread){
  const isler = [];
  for (const mk of Object.keys(MAKAMLAR)) for (let a = 0; a < 3; a++) for (const kosul of ['gercekci', 'zor']) for (const bpm of [50, 80]) for (const tip of ['dogru', 'perde', 'atla']) for (let t = 0; t < 2; t++) isler.push({ mk, a, kosul, bpm, tip, t });
  const N = Math.min(6, os.cpus().length - 2), son = []; let bitti = 0;
  for (let w = 0; w < N; w++) new Worker(__filename, { workerData: isler.filter((_, i) => i % N === w) }).on('message', m => { son.push(...m); if (++bitti === N) yaz(son); });
} else parentPort.postMessage(workerData.map(is => {
  const no = Object.keys(MAKAMLAR).indexOf(is.mk) * 1000 + is.a * 100 + is.t * 10 + is.bpm + (is.kosul === 'zor' ? 5 : 0), r = rastgele(no);
  const v = 60 / is.bpm, h = adim[is.a](MAKAMLAR[is.mk]).map((k, i) => ({ koma: P[k][0] + A.BOLAHENK, t: i * v, sure: v }));
  const icra = h.map(n => ({ ...n, t: n.t + 0.8 + (r() - 0.5) * 0.04, koma: n.koma + (r() - 0.5) * 0.6, sustur: false, legato: false }));
  const hata = 1 + Math.floor(r() * (h.length - 2)), yon = r() < 0.5 ? -1 : 1;
  if (is.tip === 'perde') icra[hata].koma += 4 * yon;
  if (is.tip === 'atla') icra.splice(hata, 1);
  const d = path.join(__dirname, 'cikti/ud_kayit'), orn = fs.existsSync(d) ? fs.readdirSync(d).map(q => ({ f: parseFloat(q), ...wavOku(path.join(d, q)) })) : undefined;
  const x = icraSentezle(icra, h.at(-1).t + v + 2, 48000, { ...KOSULLAR[is.kosul], ornekler: orn }, is.bpm, r);
  const s = A.icraDegerlendir(x, 48000, h);
  return { ...is, hata, n: h.length, kirmizi: s.notalar.flatMap((q, i) => ['kotu', 'yok', 'oktav'].includes(q.durum) ? [i] : []), durum: s.notalar[hata].durum };
}));
function yaz(son){
  for (const kosul of ['gercekci', 'zor']){
    const s = son.filter(q => q.kosul === kosul), say = (l, f) => `${l.filter(f).length}/${l.length}`;
    const d = s.filter(q => q.tip === 'dogru'), p = s.filter(q => q.tip === 'perde'), a = s.filter(q => q.tip === 'atla');
    const y = s.reduce((t, q) => t + q.kirmizi.filter(i => q.tip === 'dogru' || i !== q.hata).length, 0), top = s.reduce((t, q) => t + q.n - (q.tip === 'dogru' ? 0 : 1), 0);
    console.log(`${kosul}: doğru dizi hatasız geçti ${say(d, q => !q.kirmizi.length)} · yanlış perde yakalandı ${say(p, q => q.kirmizi.includes(q.hata))} · atlanan yakalandı ${say(a, q => q.kirmizi.includes(q.hata))} · yanlış kırmızı ${y}/${top} nota`);
  }
  baska();
  for (const q of son) if (q.tip === 'dogru' ? q.kirmizi.length : q.kirmizi.join() !== String(q.hata)) console.log('  ', q.kosul, q.mk, q.a, q.bpm, q.tip, 'hata', q.tip === 'dogru' ? '-' : q.hata, 'kırmızı', q.kirmizi.join());
}
// Ters sınama: hedef makamın yerine başka makamın çıkıcı dizisi çalınırsa, ayrılan perdeler (>2,5 koma) kırmızı olmalı
function baska(){
  let ayri = 0, bulunan = 0, ayni = 0, yanlis = 0, gecti = 0, cift = 0;
  const M = Object.entries(MAKAMLAR);
  M.forEach(([a, ma], i) => M.forEach(([b, mb], j) => {
    if (i === j || ma.karar !== mb.karar) return;
    const v = 1.2, d = m => m.up.map((k, q) => ({ koma: P[k][0] + A.BOLAHENK, t: q * v, sure: v })), h = d(ma), r = rastgele(i * 10 + j);
    if (h.every((n, q) => Math.abs(n.koma - d(mb)[q].koma) <= 2.5)) return;
    const x = icraSentezle(d(mb).map(n => ({ ...n, t: n.t + 0.8, sustur: false, legato: false })), 12, 48000, KOSULLAR.gercekci, 50, r), s = A.icraDegerlendir(x, 48000, h);
    cift++; if (s.yeterli === h.length) gecti++;
    s.notalar.forEach((q, k) => { const kir = ['kotu', 'yok', 'oktav'].includes(q.durum); if (Math.abs(h[k].koma - d(mb)[k].koma) > 2.5){ ayri++; if (kir) bulunan++; } else { ayni++; if (kir) yanlis++; } });
  }));
  console.log(`başka makam çalındı (${cift} çift): hatasız geçen ${gecti} · ayrılan perde yakalandı ${bulunan}/${ayri} · ortak perdede yanlış kırmızı ${yanlis}/${ayni}`);
}
