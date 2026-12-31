# Ud ve Solfej Asistanı

Türk makam müziği öğrenen ud öğrencileri için geliştirilmiş, tarayıcıda çalışan ve kurulum gerektirmeyen açık kaynaklı bir öğrenme asistanı.

**🔗 Canlı demo:** https://yusufbaaser.github.io/ud-solfej-asistan-/

> Bitirme tezi projesidir ve geliştirme sürmektedir. Aşağıda hangi özelliklerin çalıştığı, hangilerinin geliştirme aşamasında olduğu ayrı ayrı belirtilmiştir.

---

## Amaç

Makam müziği öğrenimi geleneksel olarak meşk yoluyla, yani hocayı dinleyip tekrar ederek yapılır. Bu proje, öğrencinin hoca yanında olmadığı zamanlarda da bu sürece yakın bir çalışma yapabilmesini hedefler:

- Türk makam müziği eserlerini **53 koma hassasiyetinde** çalmak,
- Öğrencinin nota ile ud klavyesindeki **parmak-tel ilişkisini** öğrenmesine yardım etmek,
- **Meşk yöntemine** uygun, ölçü ölçü tekrara dayalı bir çalışma imkânı sunmak,
- Öğrencinin kendi icrasını mikrofon üzerinden **perde açısından** değerlendirebilmek.

## Çalışan özellikler

| Özellik | Açıklama |
|---|---|
| **Ud ses motoru** | Varsayılan ses, komaya ayarlanan gerçek ud kayıtlarıdır (CC0). İkinci seçenek sentezdir: toplamalı tel modeli. Gerçek ud kayıtlarından ölçülen gövde tepkisi kullanılır (pes seste temel zayıf, 175–350 Hz güçlü). Mızrap noktası modellenir, çift tel vurusu var, harmonikler kendi hızıyla söner. Nota bitince tel tınlamaya devam eder; parmak-tel önerisine göre aynı tel yeniden çalınınca, parmak kalkınca ya da susta susar. Perde tam, tını her seferinde aynı; Web Audio API ile tarayıcıda üretilir. Ölçüm: [`test/ud_tini/`](test/README.md). |
| **53 koma hassasiyetinde çalma** | Notalar SymbTr'deki koma değerlerinden frekansa çevrilir ve **udun gerçek perdesinde** çalınır: Bolahenk'te ud yazılıştan bir oktav + bir dörtlü pes ses verir (Dügâh, yani yazılan La4, 165 Hz). Böylece öğrenci uygulamayla birlikte çalabilir. Arel-Ezgi-Uzdilek, 53 eşit koma ve karşılaştırma için Batı 12 ses akordu seçilebilir. |
| **SymbTr eser yükleme** | SymbTr `.txt` dosyaları tek tek ya da klasör olarak yüklenebilir; makam ve forma göre listelenir. |
| **Gömülü örnek eserler** | Uygulamanın içinde, telif süresi dolmuş ya da anonim 10 örnek eser bulunur (kolaydan zora); internet bağlantısı olmadan, dosya doğrudan açıldığında da çalışır. |
| **Parmak-tel önerisi** | Her nota için ud klavyesinde hangi telin hangi parmakla basılacağını maliyet temelli bir algoritmayla önerir; klavye ve akış şeridinde gösterir. |
| **Öğren (meşk) modu** | Bir ölçüyü üç kez çalar, ardından bir sonraki ölçünün başını önizler; öğrenci ölçü ölçü ilerler. |
| **Metronom ve BPM** | Eser 40–100 BPM arasında seçilen tempoda çalınır; kayıt sırasında metronom otomatik çalar. |
| **Ud akort aleti** | Ud tellerine özel akort: otomatik mod çalınan teli kendisi bulur, elle modda tel seçilir ve akortlanınca sıradaki tele geçilir. Tel kartına dokununca o telin doğru sesi ud sesiyle çalar (kulakla akort). Türk udu, Bolahenk; teller Türk gösterimiyle (1. tel Sol 293,66 Hz = D4, 2. tel Re 220 Hz = A3 …), altında Batı adı ve perde adı; bam teli Mi ya da Fa♯. Eşit (akort cihazları) ya da makam (AEU, saf dörtlüler) ayarı. Cent hassasiyetinde gösterge; ortam gürültüsünü de bildirir. Sentetik testte okuma hatası %95 durumda 2 centin altında ([test/README.md](test/README.md)). |
| **Mikrofonla perde tespiti** | YIN algoritmasıyla (de Cheveigné & Kawahara, 2002) canlı temel frekans tespiti; akort ibresinde en yakın makam perdesi ve koma sapması gösterilir. |
| **Koma sapması değerlendirmesi** | Öğrenci seçili ölçüyü çalıp kaydeder; çalınan perdeler beklenen notalarla karşılaştırılır ve nota nota koma sapması raporlanır. Başarılı icrada bir üst tempo önerilir. |

## Solfej sisteminin durumu

Uygulama, ud ezgiyi çalarken notaların solfej hecelerini (Do, Re, Mi…) insan sesiyle söyleyebilir (menüde **insan sesi (beta)**). Heceler [Piper](https://github.com/rhasspy/piper) Türkçe nöral TTS ile üretilmiş, TD-PSOLA yöntemiyle sabit perdeli şarkı notalarına dönüştürülmüş ve uygulamaya gömülmüştür. Çalma sırasında her hece notanın koma hassas perdesine getirilir; perde kayışı, vibrato, doğal bitiş ve EQ eklenir.

**Durum:** Heceler doğru perdede üretilmektedir, ancak ses doğallığı henüz hedeflenen seviyede değildir. Konuşma sentezinden türetilen sesin şarkı söyleme kalitesinde bir sınırı olduğu görülmüştür. Bu nedenle klasik solfej icrasına uygun, gerçek bir erkek sesine dayanan yeni bir yaklaşım araştırılmaktadır. Solfej özelliği bu haliyle **geliştirme aşamasında** kabul edilmelidir.

## Mimari

```mermaid
flowchart TD
    TXT["SymbTr TXT eseri<br/>(dosya, klasör ya da gömülü örnek)"] --> PARSE["Veri ayrıştırma"]
    PARSE --> NOTA["Nota verisi<br/>perde (koma) · süre · söz"]
    NOTA --> UD["Ud ses motoru<br/>toplamalı tel modeli"]
    NOTA --> SOLFEJ["Solfej sistemi<br/>Piper TTS + TD-PSOLA örnekleri"]
    NOTA --> PARMAK["Parmak-tel önerisi"]
    NOTA --> OGREN["Öğren modu / ölçü bölme"]

    MIC["Mikrofon"] --> YIN["YIN perde tespiti"]
    YIN --> DEG["Koma sapması değerlendirmesi"]
    NOTA -. "beklenen notalar" .-> DEG
```

Uygulamanın tamamı tek bir `index.html` dosyasındadır (HTML + CSS + JavaScript). Sunucu, framework ya da çalışma zamanı bağımlılığı yoktur; ses Web Audio API ile tarayıcıda üretilir.

## Kullanım

1. Uygulamayı tarayıcıda açın (canlı demo bağlantısı ya da `index.html`).
2. Açılışta bir örnek eser hazır gelir; listeden başka bir eser seçin ya da **Kendi eserlerini yükle** ile SymbTr `.txt` dosyalarınızı açın.
3. Udunuzu sayfadaki **🎻 Akort cihazı** ile akort edin (mikrofon izni gerekir).
4. **▶ Çal** (ya da boşluk tuşu) ile dinleyin, tempo ve solfeji ayarlayın; **📚 Öğren** ile ölçü ölçü çalışın.
5. **Şimdi sen çal** bölümünde ölçüyü seçip dinleyin, sonra **🔴 Kaydet ve değerlendir** ile çalın.

> **Not:** Mikrofon, tarayıcı güvenlik kuralları gereği yalnızca `https://` üzerinden (ya da `localhost`) çalışır. `index.html` doğrudan dosya olarak açıldığında çalma ve solfej çalışır, mikrofon özellikleri çalışmaz.

## Veri kaynağı ve lisanslar

**Kaynak kod** MIT Lisansı altındadır ([LICENSE](LICENSE)). Aşağıdaki veri ve ses kaynakları kendi lisanslarına tabidir ve MIT kapsamında **değildir**.

### SymbTr örnek eserleri

Uygulamaya gömülü 10 örnek eser **SymbTr v2.4.3** veri setinden alınmıştır ([MTG/SymbTr](https://github.com/MTG/SymbTr)). İki ayrı hak katmanı vardır:

1. **Eserin kendisi (beste ve güfte):** Türkiye'de koruma, eser sahibinin ölümünü izleyen yıldan itibaren 70 yıl sürer (5846 sayılı FSEK, md. 27). Örnekler, bestecisi ve güftekârı 1955 ya da öncesinde ölmüş (koruma süresi dolmuş) eserlerden ya da anonim halk eserlerinden seçilmiştir. Ölüm yılları genel kaynaklardan alınmıştır; hukuki görüş değildir.
2. **SymbTr'deki notaya alınmış hâli (veri):** **[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)**. Ticari olmayan kullanım, kaynak gösterme ve aynı lisansla paylaşma şartıyla kullanılabilir. Dosyalar değiştirilmeden sıkıştırılarak uygulamaya gömülmüştür.

| # | Eser | Makam · usul | Besteci | Güfte |
|---|---|---|---|---|
| 1 | Dere Geliyor Dere | Hüseynî · Evfer | Anonim (türkü) | Anonim |
| 2 | Sigaramın Dumanı | Uşşak · Sofyan | Anonim (türkü) | Anonim |
| 3 | Pencereden Kuş Uçtu | Hicaz · Nîmsofyan | Anonim (türkü) | Anonim |
| 4 | Âşık Oldur Kim Kılar | Rast · Curcuna | Hacı Ârif Bey (ö. 1885) | Fuzûlî (ö. 1556) |
| 5 | Saçlarına Bağlanalı Ey Peri | Nihâvent · Curcuna | Rahmi Bey (ö. 1924) | Rahmi Bey |
| 6 | Niçin Nâlendesin Öyle | Hüzzam · Düyek | Nikoğos Ağa (ö. 1885) | Ziya Paşa (ö. 1880) |
| 7 | Kimseler Gelmez | Uşşak · Ağır aksak | Şevki Bey (ö. 1891) | Ahmet Rasim (ö. 1932) |
| 8 | Olmaz İlaç Sîne-i Sad-pâreme | Segâh · Curcuna | Hacı Ârif Bey (ö. 1885) | Namık Kemal (ö. 1888) |
| 9 | Muntazır Teşrîfine Hâzır Kayık | Kürdîlihicazkâr · Aksak | Hacı Ârif Bey (ö. 1885) | Nedîm (ö. 1730) |
| 10 | Çeçen Kızı | Hüseynî · Nîmsofyan | Tanburî Cemil Bey (ö. 1916) | (saz eseri) |

Ayrıntı için [`ornekler/BENIOKU.txt`](ornekler/BENIOKU.txt) dosyasına bakın.

> Karaosmanoğlu, M. K. (2012). A Turkish makam music symbolic database for music information retrieval: SymbTr. *Proceedings of the 13th International Society for Music Information Retrieval Conference (ISMIR)*, 223–228.

**SymbTr v3.0 hakkında:** Veri setinin güncel sürümü SymbTr v3.0 ([Zenodo, DOI: 10.5281/zenodo.15470412](https://doi.org/10.5281/zenodo.15470412)) indirilmiş ve yerel olarak doğrulanmıştır, ancak **henüz uygulamaya entegre edilmemiştir**. Uygulamadaki örnek eserler v2.4.3'e aittir.

### Solfej sesleri

Ud sesinin varsayılanı gerçek ud kaydıdır: Freesound'dan **[Oud.wav](https://freesound.org/s/160461/)** (CC0; yükleyen kişi kısa ud örneklerini sampler'da uzatmış ve sönümünü yapay vermiştir). `ses/ud_kayit_gom.js` kayıttan 17 notayı keser, sönümü biraz yavaşlatır ve `index.html`'e gömer; uygulama her perde için en yakın notayı çalma hızını değiştirerek komasına ayarlar. Ayarlardan sentez ud sesine geçilebilir.

Solfej heceleri Piper Türkçe **fettah** sesiyle üretilmiştir ([rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices); eğitim veri seti CC0, NabuCasa voice-datasets). Ses modeli İngilizce *lessac* sesinden ince ayarla eğitilmiştir ve Piper bu temel modeli araştırma kullanımıyla sınırlar; bu proje ticari olmayan bir bitirme tezidir. Uygulamaya yalnızca üretilmiş hece örnekleri gömülmüştür, model dahil değildir.

## Bilinen sınırlamalar

- **Solfej sesi:** Ses doğallığı üzerinde çalışılmaktadır (bkz. [Solfej sisteminin durumu](#solfej-sisteminin-durumu)).
- **Kayıt değerlendirmesi:** Sentetik test kümesinde ölçüldü ([test/README.md](test/README.md)). Perde ölçümü doğru, ama tekrarlanan ya da atlanan notalarda notaların eşleştirmesi kayıyor ve doğru çalınan notalar hatalı gösterilebiliyor. Ritim (zamanlama) henüz değerlendirilmiyor. Yeniden tasarım sürüyor.
- **Ölçü bölme ve SymbTr v3.0 uyumu:** Ölçü bölme usul tablosuna ve nota sürelerine dayanır; bazı usullerde ve SymbTr v3.0 dosyalarında iyileştirme gerekmektedir.
- **Süsleme notaları:** Trill, mordan, çarpma gibi süslemelerin müzikal icrası henüz uygulanmamıştır.

## Yol haritası

1. SymbTr v3.0 entegrasyonu
2. Süsleme notalarının doğru işlenmesi
3. Ölçü bölmenin, eserin kendi usul bilgisi kullanılarak iyileştirilmesi
4. Ritim (zamanlama) değerlendirmesi
5. Solfej sesinin geliştirilmesi

## Proje yapısı

| Yol | İçerik |
|---|---|
| `index.html` | Uygulama: arayüz, ses motoru, çalma, öğren modu |
| `analiz.js` | Değerlendirmenin ve akort aletinin hesap çekirdeği: YIN perde tespiti, segmentleme, karşılaştırma, ölçü bölme, ud telleri ve akort izleyicisi. Tarayıcıda ve Node test düzeneğinde aynı dosya kullanılır |
| `test/` | Değerlendirme ve akort test düzeneği: sentetik ud icraları ve ölçüm raporları ([test/README.md](test/README.md)) |
| `ornekler/` | Gömülü örnek eserlerin kaynak dosyaları, eser listesi ve gömme betiği (`gom.js`) |
| `ses/` | Solfej hece örneklerini üreten araçlar (`solfej_gom.js`, `psola.js`) ve ud kaydını kesip gömen `ud_kayit_gom.js`; `harmonik.js` deneysel bir modüldür ve uygulamaya bağlı değildir |

## Geliştirme

Kodlamada Anthropic'in Claude Code aracını yardımcı olarak kullandım. Tasarım kararları, algoritma seçimleri, testler ve değerlendirme bana aittir.

## Lisans

Bu projenin kaynak kodu MIT Lisansı altındadır; ayrıntı için [LICENSE](LICENSE) dosyasına bakın. Veri ve ses kaynaklarının lisansları için [Veri kaynağı ve lisanslar](#veri-kaynağı-ve-lisanslar) bölümüne bakın.

## Yazar

**Yusuf Başer**, Karabük Üniversitesi, Bilgisayar Mühendisliği
Bitirme Tezi Projesi
