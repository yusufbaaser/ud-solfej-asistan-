// Doğruluk ispatı: uygulamanın sesleri ve ölçümleri, bağımsız bir programla (Praat, Amsterdam Üniversitesi) sınanır.
// Kullanım: node test/ispat/ispat.js <Praat.exe yolu>   → test/sonuclar/ispat.md, ispat.json; sesler test/cikti/ispat/
const fs = require('fs'), path = require('path'), { execFile } = require('child_process');
const A = require('../../analiz.js'), uret = require('./uret');
const { rastgele, symbtrOku, tempoUygula, hzKoma, wavYaz, wavOku } = require('../ortak'), { icraSentezle } = require('../sentez'), { KOSULLAR } = require('../senaryo');
const PRAAT = process.argv[2]; if (!PRAAT || !fs.existsSync(PRAAT)) { console.error('Praat.exe yolunu ver.'); process.exit(1); }
const KOK = path.join(__dirname, '../..'), CIKTI = path.join(KOK, 'test/cikti/ispat'), SR = 48000; fs.mkdirSync(CIKTI, { recursive: true });
const cent = (a, b) => 1200 * Math.log2(a / b), oktavsiz = c => c - 1200 * Math.round(c / 1200);
// Kuramsal frekans burada uygulamadan bağımsız yazılır: La = 440 Hz (koma 305), oktav 53 eşit koma, ud 75 koma pes duyulur.
const kuram = koma => 440 * 2 ** ((koma - 75 - 305) / 53);
const yz = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
function praat(ad, x, araliklar) {
  const t = u => path.join(CIKTI, ad + u); wavYaz(t('.wav'), x, SR);
  fs.writeFileSync(t('.aralik.txt'), araliklar.map(a => a.join(' ')).join('\n') + '\n');
  return new Promise((ok, hata) => execFile(PRAAT, ['--run', path.join(__dirname, 'olc.praat'), t('.wav'), t('.aralik.txt')], { timeout: 120000 }, (e, so, se) =>
    e ? hata(new Error(se || e.message)) : ok(so.replace(/[\0\uFEFF]/g, '').trim().split(/\r?\n/).map(s => parseFloat(s)))));
}
const ozet = h => { const a = h.filter(Number.isFinite).map(Math.abs); return { n: h.length, okunamayan: h.length - a.length, medyan: yz(a, 0.5), y95: yz(a, 0.95), enCok: Math.max(...a) }; };

async function sesler() {
  const gor = new Map();                                    // 10 örnek eserde geçen bütün perdeler
  for (const f of fs.readdirSync(path.join(KOK, 'ornekler')).filter(f => /--.*\.txt$/.test(f)))
    for (const n of symbtrOku(path.join(KOK, 'ornekler', f)).notes) if (!n.rest && !gor.has(n.kAE)) gor.set(n.kAE, n.ad);
  const HECE = { A: 'La', B: 'Si', C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol' };
  const notalar = [...gor].sort((a, b) => a[0] - b[0]).map(([koma, ad]) => ({ koma, ad: HECE[ad[0]] || ad, sembol: ad }));
  const bozuk = notalar.map(n => ({ ...n, koma: n.koma + 1 }));   // sağlama: bilerek 1 koma tiz çalınır, Praat görmeli
  // Solfejde vibrato her çalışta rastgele değişir: beş kez söyletilir
  const teller = [...A.akortTelleri('mi', A.BOLAHENK, 'esit'), A.akortTelleri('fa', A.BOLAHENK, 'esit')[5]];   // akort cihazında tele dokununca çalan ses
  const [ref, ud, kontrol, ...solfej] = await uret([{ tur: 'akort', notalar: teller.map(t => ({ hz: t.hz })), aralik: 2.4, sure: 2 }, { tur: 'ud', notalar, aralik: 1.5, sure: 1.2 }, { tur: 'ud', notalar: bozuk, aralik: 1.5, sure: 1.2 }, ...Array(5).fill({ tur: 'solfej', notalar, aralik: 1.8, sure: 1.6 })]);
  const olc = async (ad, x, aralik, a, b, oktav) => {
    const f = await praat(ad, x, notalar.map((n, i) => [0.2 + i * aralik + a, 0.2 + i * aralik + b, 60, 700]));
    return notalar.map((n, i) => ({ ...n, kuram: kuram(n.koma), praat: f[i], fark: oktav ? oktavsiz(cent(f[i], kuram(n.koma))) : cent(f[i], kuram(n.koma)) }));
  };
  const fr = await praat('akort_referans', ref, teller.map((t, i) => [0.3 + i * 2.4, 1.3 + i * 2.4, t.hz * 0.8, t.hz * 1.25]));
  const [u, b, ...s] = await Promise.all([olc('uygulama_ud', ud, 1.5, 0.1, 1.0, false), olc('kontrol_1koma_bozuk', kontrol, 1.5, 0.1, 1.0, false), ...solfej.map((x, i) => olc('uygulama_solfej_' + (i + 1), x, 1.8, 0.3, 1.2, true))]);
  return { ud: u, solfej: s, bozuk: b, referans: teller.map((t, i) => ({ tel: `${t.no}. ${t.nota}`, hz: t.hz, praat: fr[i], fark: cent(fr[i], t.hz) })) };
}
const klasor = path.join(KOK, 'test/cikti/ud_kayit');
const ornekler = () => fs.readdirSync(klasor).map(f => ({ f: parseFloat(f), ...wavOku(path.join(klasor, f)) }));

async function akort(orn) {
  const r = rastgele(31), teller = A.akortTelleri('mi', A.BOLAHENK, 'esit'), olay = [];
  for (let tekrar = 0; tekrar < 8; tekrar++) teller.forEach((t, i) => { const s = r.aralik(-45, 45); olay.push({ tel: i, ayar: s, hz: t.hz * 2 ** (s / 1200) }); });
  const parca = olay.map(o => icraSentezle([{ koma: hzKoma(o.hz), t: 0.2, sure: 1.6, sustur: false, legato: false }], 2, SR, { ...KOSULLAR.gercekci, metronomDb: null, ornekler: orn }, 60, r));
  const x = new Float32Array(parca.length * 2 * SR); parca.forEach((p, i) => x.set(p.subarray(0, 2 * SR), i * 2 * SR));
  const f = await praat('akort_aleti', x, olay.map((o, i) => [i * 2 + 0.35, i * 2 + 1.3, teller[o.tel].hz * 0.8, teller[o.tel].hz * 1.25]));
  return olay.map((o, i) => {
    const iz = new A.AkortIzleyici({ teller, mod: 'oto' }), [lo, hi] = iz.aralik(), c = [];
    for (let t = 0.1; t < 1.3; t += 1 / 30) { const s = Math.round(t * SR), k = A.akortCerceve(parca[i].subarray(s, s + 4096), SR, lo, hi), q = iz.olcum(t, k.rms, k.freq, k.prob); if (q.ses && q.kararli) c.push(q); }
    const biz = yz(c.map(q => q.cent), 0.5), p = cent(f[i], teller[o.tel].hz);
    return { tel: `${teller[o.tel].no}. ${teller[o.tel].nota}`, dogruTel: c.length > 0 && c.every(q => q.tel === o.tel), biz, praat: p, fark: biz - p };
  });
}

async function degerlendirme(orn) {
  const r = rastgele(57), is = [];
  for (const f of fs.readdirSync(path.join(KOK, 'ornekler')).filter(f => /--.*\.txt$/.test(f))) {
    const e = symbtrOku(path.join(KOK, 'ornekler', f)), n = tempoUygula(e.notes, 50), m = A.olcuSinirlari(e.notes, e.usul);
    for (const o of [1, 3, 5]) {
      if (o + 1 >= m.length) continue; const olcu = n.slice(m[o], m[o + 1]), h = olcu.filter(q => !q.rest); if (h.length < 3) continue;
      const hedef = h.map(q => ({ koma: q.kAE - 75, t: q.t - olcu[0].t, sure: q.dur, sap: r() < 0.5 ? 0 : r.aralik(-4, 4) }));
      const son = hedef.at(-1).t + hedef.at(-1).sure + 0.8;
      const x = icraSentezle(hedef.map(q => ({ koma: q.koma + q.sap, t: 0.4 + q.t, sure: q.sure, sustur: true, legato: false })), son, SR, { ...KOSULLAR.gercekci, metronomDb: null, ornekler: orn }, 50, r);
      is.push({ hedef, x, biz: A.icraDegerlendir(x, SR, hedef).notalar });
    }
  }
  let u = 0; for (const i of is) { i.bas = u; u += i.x.length; }
  const hep = new Float32Array(u); is.forEach(i => hep.set(i.x, i.bas));
  const ist = [], ref = [];
  is.forEach(i => i.hedef.forEach((h, j) => { if (h.sure < 0.25) return;      // çok kısa notada Praat için yeterli süre yok
    const t = i.bas / SR + 0.4 + h.t, f = 440 * 2 ** ((h.koma - 305) / 53);
    ist.push([t + 0.06, t + Math.min(0.6, h.sure - 0.02), Math.max(60, f * 0.7), f * 1.4]); ref.push({ f, biz: i.biz[j], koma: h.koma }); }));
  const f = await praat('degerlendirme', hep, ist);
  return ref.map((q, i) => ({ praat: 53 * Math.log2(f[i] / q.f), biz: q.biz.sapma, durum: q.biz.durum }));
}

(async () => {
  const t0 = Date.now(), orn = ornekler();
  const [s, a, d] = await Promise.all([sesler(), akort(orn), degerlendirme(orn)]);
  const K = 1200 / 53, o = { ud: ozet(s.ud.map(q => q.fark)), solfej: ozet(s.solfej.flat().map(q => q.fark)), referans: ozet(s.referans.map(q => q.fark)), akort: ozet(a.map(q => q.fark)), degerlendirme: ozet(d.map(q => q.biz == null ? NaN : (q.biz - q.praat) * K)) };
  const ayni = d.filter(q => q.biz != null && (Math.abs(q.biz) < 2.5) === (Math.abs(q.praat) < 2.5)).length;
  fs.writeFileSync(path.join(KOK, 'test/sonuclar/ispat.json'), JSON.stringify({ o, ayni, s, a, d }, null, 1));
  const sat = (ad, q) => `| ${ad} | ${q.n} | ${v2(q.medyan)} | ${v2(q.y95)} | ${v2(q.enCok)} |`, v2 = x => x.toFixed(2).replace('.', ',');
  const bz = s.bozuk.map(q => q.fark), sapan = d.filter(q => Math.abs(q.praat) >= 2.5).length;
  const md = `# Doğruluk ispatı: bağımsız ölçüm (Praat)

Üretim: \`node test/ispat/ispat.js <Praat.exe>\`. Ölçen program: Praat (Boersma ve Weenink, Amsterdam Üniversitesi), özilinti yöntemi.
Uygulama perdeyi YIN ile ölçer; Praat bağımsız yazılmış ayrı bir programdır (iki yöntem de sesin kendini tekrar etme süresine bakar). 1 koma = 22,64 cent, 100 cent = yarım ses.

| Karşılaştırma | Sayı | Fark medyanı (cent) | %95'i bundan küçük | En büyük fark |
|---|---|---|---|---|
${sat('Ud sesi: çalınan perde ile kuramsal perde', o.ud)}
${sat('Solfej sesi: söylenen perde ile kuramsal perde (5 söyleyiş; oktav farkı sayılmaz)', o.solfej)}
${sat('Akort cihazının tel sesleri: çalınan ile hedef frekans', o.referans)}
${sat('Akort aleti: bizim okuma ile Praat', o.akort)}
${sat('Kayıt değerlendirme: bizim koma sapması ile Praat', o.degerlendirme)}

- Akort aletinin teli doğru tanıması: ${a.filter(q => q.dogruTel).length} / ${a.length}.
- Değerlendirmenin doğru/yanlış kararı (2,5 koma sınırı) Praat'ınkiyle aynı: ${ayni} / ${d.length} nota (Praat'a göre ${sapan} tanesi sınırın dışında).
- Sağlama: ud sesi bilerek 1 koma tiz çalındığında Praat ${v2(Math.min(...bz))} ile ${v2(Math.max(...bz))} cent arası sapma ölçtü (beklenen 22,64). Yani ölçüm, hata varsa görüyor.

## Koşullar ve sınırlar

- Kuram: La = 440 Hz (koma 305), oktav 53 eşit koma, ud yazılıştan 75 koma pes duyulur. Perdeler 10 örnek eserde geçenlerin tümü.
- Ud ve solfej sesleri uygulamanın kendi koduyla üretildi (Edge, çevrimdışı ses bağlamı).
- Akort ve değerlendirme sesleri gerçek ud kaydı tınısıyla, oda yankısı ve gürültü eklenerek bilgisayarda kuruldu; canlı udi kaydı değildir.
- Değerlendirmede 0,25 saniyeden kısa notalar ve önceki telin tınlaması bu karşılaştırmaya girmedi.
- Bu ölçüm perdenin doğruluğunu gösterir; solfej sesinin güzelliğini ya da doğallığını göstermez.

## Ud ve solfej: perde perde

| Koma | Nota | Kuramsal (Hz) | Ud, Praat (Hz) | Fark (cent) | Solfej farkı (cent, 5 söyleyişin ortancası) |
|---|---|---|---|---|---|
${s.ud.map((q, i) => `| ${q.koma} | ${q.sembol} | ${v2(q.kuram)} | ${v2(q.praat)} | ${v2(q.fark)} | ${v2(yz(s.solfej.map(t => t[i].fark), 0.5))} |`).join('\n')}
`;
  fs.writeFileSync(path.join(KOK, 'test/sonuclar/ispat.md'), md); console.log(md, ((Date.now() - t0) / 1000).toFixed(0) + ' sn');
})().catch(e => { console.error(e); process.exit(1); });
