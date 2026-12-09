# Ud ve Solfej Asistanı

Türk makam müziği öğrenen ud öğrencileri için tarayıcıda çalışan, kurulum gerektirmeyen açık kaynaklı bir öğrenme asistanı. Bir eseri 53 koma hassasiyetinde çalar, solfejini insan sesiyle söyler, hocanın meşk usulünü taklit eden bir "Öğren" modu sunar ve öğrencinin kendi icrasını mikrofonla değerlendirir.

**🔗 Canlı demo:** _(GitHub Pages linkini buraya ekle)_

---

## Özellikler

- **Koma hassasiyetinde çalma** — İstanbul Teknik Üniversitesi SymbTr sembolik nota arşivinden bir eseri, Arel-Ezgi-Uzdilek sistemine göre 53 koma hassasiyetinde çalar (Karplus-Strong fiziksel modelleme sentezi).
- **İnsan sesiyle solfej** — Her notanın solfej hecesini (Do, Re, Mi…) gerçek telaffuzla, notanın perdesine uyumlu olarak seslendirir.
- **Parmak-tel önerisi** — Ud klavyesinde her nota için hangi telin hangi parmakla basılacağını maliyet temelli bir algoritmayla önerir.
- **Öğren modu** — Hocanın meşk usulünü taklit eder: bir ölçüyü üç kez tekrar eder, ardından bir sonraki ölçünün başını önizler.
- **Ölçü bölme** — Eseri usul bilgisine göre anlamlı ölçülere böler; akış şeridinde ölçü sınırlarını gösterir.
- **Kademeli tempo (BPM)** — Parça 40–100 BPM arasında seçilen hızda çalınır; öğrenci yavaştan başlayıp kademe kademe hızlanarak öğrenir.
- **Mikrofonla değerlendirme** — Öğrenci bir ölçüyü çalar; araç perdesini (YIN temel frekans tespiti) ve ritmini analiz eder, koma sapmasını akort ibresinde gösterir ve başarılıysa bir üst tempoya geçmeyi önerir.

## Kullanım

1. Uygulamayı tarayıcıda aç (canlı demo linki ya da `index.html`).
2. Soldaki panelden bir SymbTr `.txt` eser dosyası yükle (`ornekler/` klasöründeki örnekleri kullanabilirsin).
3. Çalma, Öğren modu, solfej sesi ve BPM seçeneklerini dene.
4. Mikrofonla değerlendirme için: Öğren modunda bir ölçü seç, tempoyu belirle, **🔴 Kaydet ve değerlendir** ile çal.

> **Not:** Mikrofon özelliği tarayıcı güvenlik kuralları gereği yalnızca `https://` üzerinden (ya da `localhost`) çalışır. Dosyayı doğrudan `file://` olarak açarsan çalma ve solfej çalışır, ancak kayıt/değerlendirme çalışmayabilir.

## Teknik

- Tek dosyalık (`index.html`), sunucusuz, bağımlılıksız bir web uygulaması (HTML + JavaScript + Web Audio API).
- Ses üretimi: Web Audio API, Karplus-Strong sentezi; solfej sesleri gömülü (base64 OGG).
- Perde tespiti: YIN algoritması (de Cheveigné & Kawahara, 2002).
- Veri: SymbTr sembolik nota arşivi (cp1254 kodlu `.txt`).

## Veri kaynağı

SymbTr veri seti CC BY-NC-SA 4.0 lisansıyla yayımlanmaktadır:
Karaosmanoğlu, M. K. (2012). *A Turkish makam music symbolic database for music information retrieval: SymbTr.* ISMIR.

## Lisans

Bu projenin kaynak kodu MIT Lisansı altındadır — ayrıntı için [LICENSE](LICENSE) dosyasına bakın.

## Yazar

**Yusuf Başer** — Karabük Üniversitesi, Bilgisayar Mühendisliği
Bitirme Tezi Projesi
