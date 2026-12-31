// Gerçek ud kayıtları (uygulamadan indirilen WAV'lar, test/cikti/gercek/, repoya girmez): bizim ölçüm ile Praat, ayrıca
// aynı kaydın eserin başka ölçüleriyle karşılaştırılması (yanlış ölçüye "iyi" dememeli).
// Kullanım: node test/ispat/gercek.js <Praat.exe>   → test/sonuclar/ispat_gercek.md
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const A = require('../../analiz.js'), { symbtrOku, tempoUygula, wavOku } = require('../ortak');
const KOK = path.join(__dirname, '../..'), D = path.join(KOK, 'test/cikti/gercek'), PRAAT = process.argv[2];
const v = (x, b = 1) => x.toFixed(b).replace('.', ','), eser = symbtrOku(path.join(KOK, 'ornekler', fs.readdirSync(path.join(KOK, 'ornekler')).find(f => /cecen_kizi/.test(f))));
const m = A.olcuSinirlari(eser.notes, eser.usul), satir = [], fark = [], yanlis = [];
for (const f of fs.readdirSync(D).filter(f => f.endsWith('.wav')).sort()) {
  const { x, sr } = wavOku(path.join(D, f)), bpm = +f.match(/_(\d+)bpm/)[1], no = +f.match(/olcu(\d+)/)[1] - 1, n = tempoUygula(eser.notes, bpm);
  const olcu = k => { const o = n.slice(m[k], m[k + 1]); return o.filter(q => !q.rest).map(q => ({ ad: q.ad, koma: q.kAE + A.BOLAHENK, t: q.t - o[0].t, sure: q.dur })); };
  const h = olcu(no), r = A.icraDegerlendir(x, sr, h);
  // Praat: 0,2 sn'den uzun okunan her nota, bizim bulduğumuz aralıkta
  const uzun = r.segs.filter(s => s.t1 - s.t0 >= 0.2), ar = path.join(D, 'aralik.txt');
  fs.writeFileSync(ar, uzun.map(s => { const hz = 440 * 2 ** ((s.koma - 305) / 53); return [s.t0 + 0.04, s.t1, Math.max(60, hz * 0.75), hz * 1.35].map(q => q.toFixed(3)).join(' '); }).join('\n') + '\n');
  const p = execFileSync(PRAAT, ['--run', path.join(__dirname, 'olc.praat'), path.join(D, f), ar]).toString().replace(/[\0\uFEFF]/g, '').trim().split(/\r?\n/).map(parseFloat);
  uzun.forEach((s, i) => fark.push(Math.abs((305 + 53 * Math.log2(p[i] / 440) - s.koma) * 1200 / 53)));
  satir.push(`| ${f} | ${v(x.length / sr)} | ${r.notalar.map((q, i) => h[i].ad + ' ' + (q.sapma == null ? 'yok' : (q.sapma > 0 ? '+' : '') + v(q.sapma))).join(', ')} | ${['orta', 'hassas', 'kusursuz'].map(p => A.icraDegerlendir(x, sr, h, A.HATA_PAYI[p]).yeterli).join(' / ')} | ${v(bpm * r.tempo, 0)} |`);
  if (r.yeterli === h.length) for (let k = 0; k + 1 < m.length; k++) { const g = olcu(k); if (g.length < 3) continue;
    const ayni = g.length === h.length && g.every((q, i) => q.koma === h[i].koma); if (!ayni) yanlis.push({ k: k + 1, oran: A.icraDegerlendir(x, sr, g).oran, tam: g.map(q => q.ad).join(' ') }); }
}
fark.sort((a, b) => a - b);
const gecen = yanlis.filter(q => q.oran === 1), ort = yanlis.reduce((s, q) => s + q.oran, 0) / yanlis.length;
const md = `# Gerçek ud kayıtları (Çeçen Kızı, 1. ölçü)

Üretim: \`node test/ispat/gercek.js <Praat.exe>\`. Kayıtları öğrenci kendi uduyla, uygulamanın kayıt düğmesiyle yaptı (2026-12-31).
Sapmalar koma cinsinden; hedef dizi A4 305, B4♭1 313, C5 318, D5 327, E5 336, E5 336.

| Kayıt | Süre (sn) | Sapma (koma) | 6 notadan yeterli: orta / hassas / kusursuz | Çalınan tempo (BPM) |
|---|---|---|---|---|
${satir.join('\n')}

- Bizim ölçüm ile Praat arasındaki fark (0,2 sn'den uzun ${fark.length} ses): medyan ${v(fark[fark.length >> 1])}, en çok ${v(fark.at(-1))} cent.
- Eksiksiz kayıtlar eserin başka ölçüleriyle karşılaştırıldığında (${yanlis.length} deneme) notaların ortalama %${v(ort * 100, 0)}'i uydu; ${gecen.length} denemede bütün notalar uydu${gecen.length ? ' (' + [...new Set(gecen.map(q => q.k + '. ölçü: ' + q.tam))].join('; ') + ')' : ''}.
- Sınır: tek kişi, tek ölçü, ${satir.length} kayıt. Tempo düzeltmesi ilk beş kayda bakılarak yapıldı. Bilerek hatalı iki kayıt ondan sonra geldi: program ikisinde de doğru notayı ilk denemede işaretledi (Do hassas ayarda), ama Do için 2,1 koma (uzun parçada 1,7), atlanan Re için "çalınmadı" yerine "22 koma pes" dedi. İkisi bu kayıtlara bakılarak düzeltildi; tablo düzeltilmiş hâli gösterir.
- Bilerek hatalı kayıtların temposu dosya adında yoktu, 40 BPM varsayıldı; 50 varsayılınca kararlar değişmiyor.
- Do yerine Do♯ kaydında parmak tam Do♯'e (4 koma) değil, Do'nun yaklaşık 1,7 koma üstüne basmış (Praat da aynı); bu yüzden orta ayarda geçer, hassas ve kusursuzda takılır.
`;
fs.writeFileSync(path.join(KOK, 'test/sonuclar/ispat_gercek.md'), md); console.log(md);
