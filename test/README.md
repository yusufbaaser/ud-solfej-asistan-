# Değerlendirme test düzeneği

Uygulamanın "kaydet ve değerlendir" özelliğini **ölçmek** için kullanılan düzenek. Doğru cevabı bilinen
sentetik ud icraları üretir, uygulamanın değerlendirme kodunu (`analiz.js`) bunlar üzerinde çalıştırır ve
sistemin söylediklerini cevap anahtarıyla karşılaştırır. Her algoritma değişikliği aynı test kümesinde
ölçülür; böylece bir değişikliğin gerçekten iyileştirme olup olmadığı sayıyla görülür.

```
node test/olc.js              # tam küme (3 koşul × 7 icra tipi × 30 = 630 senaryo, ~1,5 dk)
node test/olc.js --n 5        # hızlı deneme
node test/olc.js --wav 9      # ilk 9 senaryonun sesini test/cikti/ altına WAV olarak yazar (dinlemek için)
node test/olc.js --ad yeni    # raporu test/sonuclar/yeni.md olarak yazar
```

Bağımlılık yoktur (yalnız Node). Eserler `C:/Users/baser/SymbTr/txt` klasöründen (2200 eser) okunur;
yoksa `SYMBTR_DIR` ortam değişkeniyle belirtilir, o da yoksa `ornekler/` kullanılır. Sabit tohum
(`--tohum`, varsayılan 2026) sayesinde her çalıştırma aynı test kümesini üretir.

## Bileşenler

| Dosya | Görev |
|---|---|
| `ortak.js` | Tohumlu rastgelelik, SymbTr okuma (uygulamadaki kurallarla aynı), BPM → süre, WAV yazma |
| `sentez.js` | Sentetik ud sesi: Karplus-Strong + kesirli gecikme, çift tel, mızrap konumu ve darbesi, çekme (legato), tını taşması, gövde rezonansı, oda yankısı, gürültü, mikrofon karakteri, hoparlörden sızan metronom |
| `senaryo.js` | SymbTr'den ölçü seçimi, öğrenci icrası ve bilinçli hatalar, cevap anahtarı; akustik koşullar (`KOSULLAR`) |
| `yakalama.js` | Uygulamanın bugünkü kayıt yönteminin benzetimi (~60 Hz düzensiz kare, 2048 örnek pencere) |
| `olc.js` | Çalıştırma, puanlama, rapor (`sonuclar/*.md`, `sonuclar/*.json`) |
| `akort.js` | Akort aletinin ölçümü (aşağıda) |

## Akort aleti ölçümü (`node test/akort.js`, `sonuclar/akort.md`)

Her senaryoda bir ud teli bilinen bir sapmayla (−250…+120 cent) akordu kaymış olarak sentezlenir ve iki kez
çalınır; tarayıcıdaki gibi ~30 Hz'te 4096 örneklik pencerelerle `Analiz.AkortIzleyici`'ye verilir. Elle mod
(tel seçili) ve otomatik mod (tel bilinmiyor) ayrı ölçülür. 3 koşul × 196 senaryo, ~1 dk.

| Ölçüt (2026-12-24) | ideal | gerçekçi | zor |
|---|---|---|---|
| Okuma hatası %95 (cent) | 0,04 | 1,2 | 1,7 |
| Otomatik modda doğru tel / oktav hatası | %100 / %0 | %100 / %0 | %100 / %0 |
| Yanlış ✓ (sapma ≥ 8 cent) | %0 | %0 | %0 |
| Kaçan ✓ (sapma ≤ 2 cent, iki vuruşta) | %0 | %0 | %26 |
| Okunabilir süre, tek vuruş (medyan) | 1,5 sn | 1,0 sn | 0,6 sn |

Geliştirme sırasında bu ölçüm iki hatayı yakaladı: ince ayardaki parabolik ara değerin işareti ters
olduğu için ara değer hiç uygulanmıyordu (tiz tellerde 4 cent sistematik hata), ve tel tek vuruşta
sönümlendiği için 0,8 sn kesintisiz akort şartı neredeyse hiç sağlanamıyordu (✓ artık vuruşlar arasında
birikir, akort dışı kararlı bir okuma sayacı sıfırlar). Zor koşuldaki kaçan ✓'ler üçüncü vuruşta gelir.
Hedefler udun gerçek sesidir (Bolahenk: yazılış − 1 oktav − 1 dörtlü = −75 koma; 1. tel Sol = D4 293,66 Hz,
2. tel Re = A3 220 Hz; ölçüm varsayılan "eşit" ayarla). İlk sürümde dörtlü unutulmuştu (yalnız −53); kullanıcı gerçek udla ve Ud Tuner ile
denerken yakaladı (2026-12-24). Aynı hata kayıt değerlendirmesinde de vardı ve düzeltildi.
Sınır: sentetik tellerin sönümü (t60 ≈ 1,3–2 sn) gerçek udunkinden kısa olabilir; gerçek kayıtla doğrulanacak.

## Ud sesi tını ölçümü (`test/ud_tini/`)

Uygulamanın ud sesi (`udBuffer`, index.html) gerçek ud kayıtlarıyla karşılaştırılarak ayarlandı (2026-12-24).
Referans kayıtlar açık lisanslı, yalnız ölçüm için indirilir, repoya girmez:

- Freesound "Oud Motif" 1–10 (tarane468, CC0)
- Wikimedia Commons "OUD" (Houssem bettaibi, CC BY-SA)
- Wikimedia Commons "Oud open Strings" (CC BY-SA)

İndirme betiği `indir.sh`, kayıtlar `cikti/ud_ref/` klasörüne iner. `npm i @wasm-audio-decoders/ogg-vorbis mpg123-decoder` kurulduktan sonra çevirme ve ölçüm:

```
node test/ud_tini/mp32wav.js test/cikti/ud_ref/fs_*.mp3
node test/ud_tini/ogg2wav.js test/cikti/ud_ref/commons_OUD.ogg test/cikti/ud_ref/commons_OUD.wav
node test/ud_tini/ud_sentez.js index.html sentez.wav 74 93 112 152 189 222 377 456   # sentezden notalar
node test/ud_tini/tini_ozet.js gercek=test/cikti/ud_ref/commons_OUD.wav sentez=sentez.wav
node test/ud_tini/govde.js test/cikti/ud_ref/*.wav                                   # gövde tepkisi
node test/ud_tini/melodi.js index.html ornekler/<eser>.txt cikti.wav 14              # dinleme için eser başı
```

Ortalama harmonik seviyeleri (en güçlü harmoniğe göre dB) ve spektral merkez (harmonik no, nota başı → 0,3 sn).
Gerçek değerler 3 kaynaktan, 114 nota üzerinden:

| | h1 | h2 | h3 | h4 | h5 | h6 | merkez | ilk sönüm |
|---|---|---|---|---|---|---|---|---|
| Gerçek ud | −9,7 | −5,7 | −9,5 | −15,0 | −16,6 | −17,6 | 3,3 → 2,7 | −31…−48 dB/sn |
| Eski sentez | 0 | −2,9 | −5,6 | −8,8 | −12,8 | −18,3 | 1,9 → 1,6 | −23 dB/sn |
| Yeni sentez | −9,0 | −4,1 | −5,8 | −8,0 | −11,7 | −16,4 | 2,4 → 2,0 | −36 dB/sn |

Eski sentezde temel ses her zaman en güçlüydü ve spektrum düzgünce azalıyordu; kulağa piyano gibi geliyordu.
Gerçek udda gövde pes sesi zayıf yayar. Kestirilen gövde tepkisi: 140 Hz altı ~−20 dB, en güçlü bölge
175–350 Hz, daha tizde oktavda ~−6 dB, 2,5 kHz üstü hızla düşüyor. Bu tepki `UD_GOVDE` tablosuna girdi.

Çift tel vurusu: temel ses zarfı gerçek kayıtlarda ±1,9 / 3,2 / 5,2 dB dalgalanıyor (p25 / medyan / p75).
Yeni sentezde ±2,3–2,6 dB (çift tel ±2 cent, tel payları 0,7 / 0,3). Bam tek tel; akort referansı da tek tel.

Perde doğruluğu: çift telde en çok 0,2 cent sapma, tek telde 0.

Sınırlar:
- Kayıtların mikrofon ve oda rengi ölçüme karışıyor.
- Spektral merkez hâlâ gerçeğin altında (7.–10. harmonikler). Kayıtlarda bu bölge çok düzensiz, bilerek kovalanmadı.
- "Ud gibi mi" sorusunun son hakemi dinlemek: karşılaştırma WAV'ları `cikti/referans/` klasöründe (eski / yeni / gerçek).

## Neyi ölçer, neyi ölçmez

Sentezleyici perdeyi 0,01 koma içinde üretir (YIN ile doğrulandı) ve gerçek udun perde tespitini
zorlaştıran özelliklerini bilinçli olarak içerir. Yine de **sentetik sinyal gerçek udun yerini tutmaz.**
Bu düzenek değerlendirme **mantığını** (segmentleme, hizalama, karar) güvenilir biçimde sınar. Akustik
sağlamlık için gerçek ud kayıtlarıyla doğrulama gerekir. Örneğin sentetik sesin temel frekansı güçlüdür,
bu yüzden oktav hatası üretmez; gerçek udda bu farklı olabilir.

Koşul parametreleri (`KOSULLAR`) bir tahmindir: `ideal` zorluksuz, `gercekci` sessiz bir oda ve iyi bir
mikrofon, `zor` dizüstü mikrofonu, yankılı oda, gürültü ve belirgin metronom sızıntısıdır.

## Değerlendirme v2 (2026-12-30, `icraDegerlendir`)

Ham ses → vuruş tespiti (log-spektrum artışı, 5 ms adım) + perde izi (10 ms adım, kayda göre uyarlanan ses kapısı)
→ notalar → atlama, fazla nota ve bölünmeye toleranslı hizalama (giriş anı ve tempo birlikte aranır) → perde ve zaman
sapması. Önceki tel hâlâ tınlarken görülen alt oktav belirsizliği nota düzeyinde, beklenen perdeyle çözülür.
Aynı ses kümesinde eski (v1) ve yeni yöntem:

| Küme | gerçekçi: yanlış alarm | doğru rapor | uyarı kesinliği | zor: yanlış alarm | doğru rapor | uyarı kesinliği |
|---|---|---|---|---|---|---|
| v1, sentetik tel | 39% | 59% | 15% | 69% | 30% | 11% |
| **v2, sentetik tel** | 1% | 99% | 93% | 1% | 99% | 89% |
| v2, sentetik tel, tohum 777 | 1% | 99% | 91% | 2% | 98% | 85% |
| v1, gerçek ud kaydı | 42% | 54% | 15% | 61% | 35% | 12% |
| **v2, gerçek ud kaydı** | 2% | 92% | 80% | 5% | 87% | 62% |
| v2, gerçek ud kaydı, tohum 777 | 2% | 93% | 78% | 7% | 86% | 53% |

"Gerçek ud kaydı": notalar index.html'deki CC0 ud kayıtlarından (`ud_tini/kayit_coz.js`, sonra `olc.js --tini kayit`);
icra, oda ve gürültü yine benzetimdir. İlk gerçek kayıtlar (tek öğrenci, tek ölçü, 7 kayıt; ikisi bilerek hatalı) `sonuclar/ispat_gercek.md` içinde.
Eşikler tohum 2026 ile ayarlandı; 777 yalnız kontrol içindir (oktav düzeltmesi yapılırken 777'ye bakılmadı).

2026-12-31: gerçek kayda iki pes nota daha eklendi (77,8 ve 103,8 Hz) ve v2 kümeleri yeniden ölçüldü. Bu notalar akort aletinde
bir hatayı gösterdi: temel sesi zayıf pes tel bir oktav tiz okunuyordu. `akortYin` iki kat periyodu, `AkortIzleyici` sönen teldeki
oktav atlamasını denetliyor artık. Bir oktav pes çalma hatasını yakalama gerçek tınıda %60–83'e indi (pes notada oktav belirsiz).

Bilinen sınırlar: fazla notaların bir kısmı bilerek kaçırılır (olmayan fazla nota uyarısı daha zararlı);
"başarılı" kararı hâlâ notaların %80'i kuralıdır, tek hatalı ölçü de geçebilir.

Düzenek artık koşul × tip kümelerini paralel ölçer (`--isci`), `--yontem v1|v2` seçilir. Küme üretimi değiştiği için
`baseline.md` ile birebir karşılaştırılmaz; karşılaştırma için `v1_*` raporları kullanılır.

## Baseline bulguları (`sonuclar/baseline.md`)

Ölçülen sistem: sıralı eşleştirmeli ilk sürüm. İlk ölçüm 2026-12-23; 2026-12-24'te yeniden ölçüldü, çünkü
sentetik öğrenci udu yanlış perdede çalıyordu (yazılıştan yalnız bir oktav pes; doğrusu bir oktav + bir
dörtlü, −75 koma). Sentez rastgele sayıları frekansa bağlı tükettiği için senaryo kümesi de biraz değişti;
iki ölçüm birebir karşılaştırılamaz ama bulgular aynı. Aşağıdaki sayılar yeni ölçümdendir.

1. **Doğru çalan öğrenci haksız yere uyarılıyor.** Kusursuz çalınmış ölçülerin %37'sinde (ideal koşul; gerçekçi %53, zor %83)
   en az bir notaya kırmızı uyarı veriliyor. Sistemin kırmızı uyarılarının yalnızca %11–17'si gerçekten
   hatalı bir notaya düşüyor.
2. **Ana neden tekrarlanan notalar.** Art arda aynı perde, sessizlikle ayrılmadığı için tek segment
   sayılıyor; sıralı eşleştirme o noktadan sonra kayıyor. Tekrarsız ölçülerde notaların %95'i doğru
   raporlanırken, tekrarlı ölçülerde bu oran %56'ya düşüyor (ideal koşul). Ölçülerin yaklaşık yarısında
   tekrarlı nota var.
3. **Atlanan ya da fazla nota bütün raporu bozuyor.** Böyle bir hatadan sonra gelen doğru notaların
   %82–86'sına kırmızı uyarı veriliyor. Atlanan notanın kendisi ancak %17–31 oranında (ideal ve
   gerçekçi koşul) doğru yerde "çalınmadı" olarak gösteriliyor.
4. **Perde tespiti sağlam, ölçümleri kaybettiren ses eşiği.** YIN, notanın içindeki karelerde ya doğru
   perdeyi (±0,5 koma) buluyor ya da ölçüm üretmiyor; yanlış perde ya da oktav hatası görülmedi. Ölçüm
   kaybının kaynağı sabit RMS eşiği (0,008): ud notası sönümlenirken yaklaşık 0,5 saniyede bu eşiğin altına
   iniyor. Kareler ideal koşulda %41, zor koşulda %84 oranında boş. Eşik mutlak olduğu için sonuç mikrofon
   kazancına bağlı. Zor koşulda kısa segmentler atıldığı için notalar tamamen kayboluyor.
5. **Eşleşen notalarda koma ölçümü çok doğru.** Hizalama doğru olduğunda bildirilen sapmanın hatası
   medyan 0,00–0,03 komadır (zor koşulda 0,19). Sorun ölçümde değil, hangi ölçümün hangi notaya ait
   olduğunun belirlenmesinde.
6. **Ritim ölçülmüyor.** Zamanlama hataları raporlanamıyor; ayrıca kaydın bir zaman referansı yok.
   Öğrencinin ölçüye ne zaman girdiği tanımsız.

## Adımlar (1–4 v2 ile yapıldı; 5 sırada)

1. Ham ses kaydı ve sabit adımlı özellik çıkarma (perde, güvenilirlik, enerji); mutlak eşik yerine
   kayda göre uyarlanan eşik.
2. Onset (nota başlangıcı) tespiti: tekrarlanan notaları ayırmak için.
3. Hizalama: beklenen ve çalınan diziler arasında atlama ve eklemeye toleranslı eşleştirme.
4. Zaman referansı (sayım) ve ritim değerlendirmesi.
5. Gerçek ud kayıtlarıyla doğrulama.

## Doğruluk ispatı (`test/ispat/`)

Uygulamanın sesleri ve ölçümleri bağımsız bir programla, Praat ile sınanır: `node test/ispat/ispat.js <Praat.exe>`
(Praat: https://www.praat.org; Edge ve `test/ud_tini/kayit_coz.js` çıktısı gerekir). Sonuç: `sonuclar/ispat.md`.
Sürekli açık akort cihazının tel tanıması: `node test/canli.js`.
Gerçek ud kayıtları: `node test/ispat/gercek.js <Praat.exe>` (WAV'lar `test/cikti/gercek/`, repoya girmez) → `sonuclar/ispat_gercek.md`.
Bu kayıtlar iki hatayı gösterdi: öğrenci metronomun yarı hızında çalınca notalar yanlış eşleşiyordu (tempo araması 2 kat yavaşa
genişletildi) ve metronom tıkı nota sanılıyordu (`tikMi`). Bedeli: ritim hatası yakalama sentetik kümede 2–7 puan düştü.

## Makam dizisi etüdü (`node test/dizi.js`)

8 makam × çıkıcı / inici / çıkıcı-inici, 50 ve 80 BPM, gerçekçi ve zor koşul, 576 yapay icra (~70 sn). Diziler `index.html`'den okunur.

- Doğru dizi hatasız geçti 192/192; 4 koma kaydırılan nota 192/192, atlanan nota 192/192 doğru yerde bulundu; yanlış kırmızı 0/5568.
- Ters sınama: hedefin yerine kararı aynı başka makamın dizisi çalındı (14 çift): hiçbiri hatasız geçmedi, ayrılan 30 perdenin 30'u yakalandı.
- Neden eserden kolay: notalar eşit süreli, tekrarsız ve sıralı. Gerçek kayıt: 1 (Hüseynî çıkıcı, 80 BPM, 2026-12-31): 8 notanın 7si yeterli, Segâh 2,0 koma pes, Eviç "çalınmadı" (o anda yalnız ~0,1 sn, komşularından ~10 dB zayıf bir ses var).
