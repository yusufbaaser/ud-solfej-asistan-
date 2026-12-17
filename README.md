# Ud ve Solfej Asistanı

Türk makam müziği öğrenen ud öğrencileri için tarayıcıda çalışan, kurulum gerektirmeyen açık kaynaklı bir öğrenme asistanı. Bir eseri 53 koma hassasiyetinde çalar, solfejini insan sesiyle söyler, hocanın meşk usulünü taklit eden bir "Öğren" modu sunar ve öğrencinin kendi icrasını mikrofonla değerlendirir.

**🔗 Canlı demo:** https://yusufbaaser.github.io/ud-solfej-asistan-/

---

## Özellikler

- **Koma hassasiyetinde çalma** — İstanbul Teknik Üniversitesi SymbTr sembolik nota arşivinden bir eseri, Arel-Ezgi-Uzdilek sistemine göre 53 koma hassasiyetinde çalar (Karplus-Strong fiziksel modelleme sentezi).
- **Türkçe insan sesiyle solfej** — Her notanın solfej hecesini (Do, Re, Mi…) Türkçe telaffuzla, notanın makam perdesinde (koma hassas), udun bir oktav altında ve ud ile eş zamanlı söyler. Heceler nöral TTS (Piper, Türkçe) ile üretilip TD-PSOLA ile şarkı notasına çevrilmiştir; her hece kendi perdesinde hazır olduğundan çalarken kaydırma genelde 1 yarım sesin altında kalır.
- **İyileştirilmiş insan sesi seçeneği** — Solfej sesi menüsündeki **"İnsan sesi (iyileştirilmiş)"** seçeneği, sesi daha şarkı gibi duyurmak için notaya hafif perde kayışıyla girer, vibrato ve doğal perde sürüklenmesi ekler, notayı doğal bir bitişle kapatır ve şarkıcı formantını öne çıkaran bir EQ uygular. Bu seçenek ayrı bir örnek seti kullanır (geniş PSOLA penceresi, rastgele yürüyüşlü döngü, doğal bitiş kuyruğu). Eski "İnsan sesi" karşılaştırma için korunmuştur.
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
- Ses üretimi: Web Audio API, Karplus-Strong sentezi; solfej sesleri gömülü insan sesi örnekleri (OGG Vorbis, base64; döngülü sürdürme). Üretim hattı `ses/`: Piper TTS (ONNX, WebAssembly) → TD-PSOLA (`ses/psola.js`) → kalite seçimi → OGG → gömme (`ses/solfej_gom.js`).
- Perde tespiti: YIN algoritması (de Cheveigné & Kawahara, 2002).
- Veri: SymbTr sembolik nota arşivi (`.txt`; UTF-8, eski dosyalar için cp1254).

## Veri kaynağı

SymbTr veri seti CC BY-NC-SA 4.0 lisansıyla yayımlanmaktadır (uygulamaya gömülü 6 örnek eser bu lisans altındadır, MIT kapsamında değildir; bkz. `ornekler/BENIOKU.txt`):
Karaosmanoğlu, M. K. (2012). *A Turkish makam music symbolic database for music information retrieval: SymbTr.* ISMIR.

## Solfej sesleri

Solfej heceleri [Piper](https://github.com/rhasspy/piper) Türkçe **fettah** sesiyle üretilmiştir ([rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices), eğitim veri seti CC0 — NabuCasa voice-datasets). Ses modeli İngilizce *lessac* sesinden ince ayarla eğitilmiştir; Piper bu temel modeli araştırma kullanımıyla sınırlar — bu proje ticari olmayan bir bitirme tezidir. Üretilen heceler TD-PSOLA ile sabit perdeli, sürdürülebilir şarkı notalarına dönüştürülüp `index.html`’e gömülmüştür; model uygulamaya dahil değildir. İyileştirilmiş örnek seti `node ses/solfej_gom.js --yeni` ile üretilir. `ses/harmonik.js` (harmonik + gürültü yeniden sentezi) deneysel bir modüldür ve uygulamaya bağlı değildir.

## Geliştirme

Kodlamada Anthropic'in Claude Code aracını yardımcı olarak kullandım. Tasarım kararları, algoritma seçimleri, testler ve değerlendirme bana aittir.

## Lisans

Bu projenin kaynak kodu MIT Lisansı altındadır — ayrıntı için [LICENSE](LICENSE) dosyasına bakın.

## Yazar

**Yusuf Başer** — Karabük Üniversitesi, Bilgisayar Mühendisliği
Bitirme Tezi Projesi
