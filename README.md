# Ud ve Solfej Asistanı

Türk makam müziği öğrenen ud öğrencileri için tarayıcıda çalışan, kurulum gerektirmeyen açık kaynaklı bir öğrenme asistanı. Bir eseri 53 koma hassasiyetinde çalar, solfejini insan sesiyle söyler, hocanın meşk usulünü taklit eden bir "Öğren" modu sunar ve öğrencinin kendi icrasını mikrofonla değerlendirir.

**🔗 Canlı demo:** _(GitHub Pages linkini buraya ekle)_

---

## Özellikler

- **Koma hassasiyetinde çalma** — İstanbul Teknik Üniversitesi SymbTr sembolik nota arşivinden bir eseri, Arel-Ezgi-Uzdilek sistemine göre 53 koma hassasiyetinde çalar (Karplus-Strong fiziksel modelleme sentezi).
- **İnsan sesiyle solfej** — Her notanın solfej hecesini (Do, Re, Mi…) şarkı söylenmiş insan sesi örnekleriyle, notanın makam perdesinde (koma hassas) ud ile eş zamanlı seslendirir. Her hece için kendi perdesinde söylenmiş örnekler kullanıldığından kaydırma genelde 1 yarım sesin altında kalır ve ses doğal kalır.
- **Parmak-tel önerisi** — Ud klavyesinde her nota için hangi telin hangi parmakla basılacağını maliyet temelli bir algoritmayla önerir.
- **Öğren modu** — Hocanın meşk usulünü taklit eder: bir ölçüyü üç kez tekrar eder, ardından bir sonraki ölçünün başını önizler.
- **Ölçü bölme** — Eseri usul bilgisine göre anlamlı ölçülere böler; akış şeridinde ölçü sınırlarını gösterir.
- **Kademeli tempo (BPM)** — Parça 40–100 BPM arasında seçilen hızda çalınır; öğrenci yavaştan başlayıp kademe kademe hızlanarak öğrenir.
- **Mikrofonla değerlendirme** — Öğrenci bir ölçüyü çalar; araç perdesini (YIN temel frekans tespiti) ve ritmini analiz eder, koma sapmasını akort ibresinde gösterir ve başarılıysa bir üst tempoya geçmeyi önerir.

## Kullanım

1. Uygulamayı tarayıcıda aç (canlı demo linki ya da `index.html`).
2. Soldaki panelde **Örnek eserler** ile uygulamaya gömülü 6 eseri aç ya da kendi SymbTr `.txt` dosyalarını yükle.
3. Çalma, Öğren modu, solfej sesi ve BPM seçeneklerini dene.
4. Mikrofonla değerlendirme için: Öğren modunda bir ölçü seç, tempoyu belirle, **🔴 Kaydet ve değerlendir** ile çal.

> **Not:** Mikrofon özelliği tarayıcı güvenlik kuralları gereği yalnızca `https://` üzerinden (ya da `localhost`) çalışır. Dosyayı doğrudan `file://` olarak açarsan çalma ve solfej çalışır, ancak kayıt/değerlendirme çalışmayabilir.

## Teknik

- Tek dosyalık (`index.html`), sunucusuz, bağımlılıksız bir web uygulaması (HTML + JavaScript + Web Audio API).
- Ses üretimi: Web Audio API, Karplus-Strong sentezi; solfej sesleri gömülü insan sesi örnekleri (OGG Vorbis, base64; döngülü sürdürme) — yeniden üretmek için `ses/solfej_gom.js`.
- Perde tespiti: YIN algoritması (de Cheveigné & Kawahara, 2002).
- Veri: SymbTr sembolik nota arşivi (cp1254 kodlu `.txt`).

## Veri kaynağı

SymbTr veri seti CC BY-NC-SA 4.0 lisansıyla yayımlanmaktadır (uygulamaya gömülü 6 örnek eser bu lisans altındadır, MIT kapsamında değildir; bkz. `ornekler/BENIOKU.txt`):
Karaosmanoğlu, M. K. (2012). *A Turkish makam music symbolic database for music information retrieval: SymbTr.* ISMIR.

## Solfej sesleri

Solfej heceleri [SolfeSinger](https://github.com/Frieve-A/solfesinger) (SolfeSinger 011) örneklerinden alınmıştır — Copyright (c) 2023 Frieve-A, MIT Lisansı. Örnekler kırpılmış, 24 kHz’e indirilmiş ve OGG Vorbis olarak `index.html`’e gömülmüştür.

## Lisans

Bu projenin kaynak kodu MIT Lisansı altındadır — ayrıntı için [LICENSE](LICENSE) dosyasına bakın.

## Yazar

**Yusuf Başer** — Karabük Üniversitesi, Bilgisayar Mühendisliği
Bitirme Tezi Projesi
