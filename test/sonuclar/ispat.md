# Doğruluk ispatı: bağımsız ölçüm (Praat)

Üretim: `node test/ispat/ispat.js <Praat.exe>`. Ölçen program: Praat (Boersma ve Weenink, Amsterdam Üniversitesi), özilinti yöntemi.
Uygulama perdeyi YIN ile ölçer; Praat bağımsız yazılmış ayrı bir programdır (iki yöntem de sesin kendini tekrar etme süresine bakar). 1 koma = 22,64 cent, 100 cent = yarım ses.

| Karşılaştırma | Sayı | Fark medyanı (cent) | %95'i bundan küçük | En büyük fark |
|---|---|---|---|---|
| Ud sesi: çalınan perde ile kuramsal perde | 29 | 0,05 | 0,11 | 0,12 |
| Solfej sesi: söylenen perde ile kuramsal perde (5 söyleyiş; oktav farkı sayılmaz) | 145 | 1,61 | 5,27 | 9,19 |
| Akort cihazının tel sesleri: çalınan ile hedef frekans | 7 | 0,13 | 0,25 | 0,25 |
| Akort aleti: bizim okuma ile Praat | 48 | 0,04 | 0,69 | 1,13 |
| Kayıt değerlendirme: bizim koma sapması ile Praat | 179 | 0,08 | 3,78 | 5,87 |

- Akort aletinin teli doğru tanıması: 48 / 48.
- Değerlendirmenin doğru/yanlış kararı (2,5 koma sınırı) Praat'ınkiyle aynı: 178 / 179 nota (Praat'a göre 41 tanesi sınırın dışında).
- Sağlama: ud sesi bilerek 1 koma tiz çalındığında Praat 22,54 ile 22,71 cent arası sapma ölçtü (beklenen 22,64). Yani ölçüm, hata varsa görüyor.

## Koşullar ve sınırlar

- Kuram: La = 440 Hz (koma 305), oktav 53 eşit koma, ud yazılıştan 75 koma pes duyulur. Perdeler 10 örnek eserde geçenlerin tümü.
- Ud ve solfej sesleri uygulamanın kendi koduyla üretildi (Edge, çevrimdışı ses bağlamı).
- Akort ve değerlendirme sesleri gerçek ud kaydı tınısıyla, oda yankısı ve gürültü eklenerek bilgisayarda kuruldu; canlı udi kaydı değildir.
- Değerlendirmede 0,25 saniyeden kısa notalar ve önceki telin tınlaması bu karşılaştırmaya girmedi.
- Bu ölçüm perdenin doğruluğunu gösterir; solfej sesinin güzelliğini ya da doğallığını göstermez.

## Ud ve solfej: perde perde

| Koma | Nota | Kuramsal (Hz) | Ud, Praat (Hz) | Fark (cent) | Solfej farkı (cent, 5 söyleyişin ortancası) |
|---|---|---|---|---|---|
| 287 | F4 | 130,39 | 130,38 | -0,09 | 1,98 |
| 291 | F4#4 | 137,39 | 137,38 | -0,11 | 1,22 |
| 296 | G4 | 146,67 | 146,68 | 0,12 | 3,03 |
| 300 | A4b5 | 154,55 | 154,56 | 0,07 | 1,50 |
| 301 | A4b4 | 156,58 | 156,58 | -0,01 | 1,64 |
| 304 | A4b1 | 162,85 | 162,85 | -0,05 | 3,72 |
| 305 | A4 | 164,99 | 164,99 | -0,02 | 1,71 |
| 309 | B4b5 | 173,85 | 173,85 | -0,03 | -1,87 |
| 310 | B4b4 | 176,14 | 176,14 | -0,06 | -0,90 |
| 313 | B4b1 | 183,19 | 183,19 | -0,01 | -2,01 |
| 318 | C5 | 195,57 | 195,57 | 0,02 | 0,01 |
| 322 | C5#4 | 206,07 | 206,08 | 0,01 | 1,19 |
| 327 | D5 | 220,00 | 220,00 | 0,01 | 2,04 |
| 331 | E5b5 | 231,82 | 231,81 | -0,05 | 0,99 |
| 332 | E5b4 | 234,87 | 234,86 | -0,05 | -0,28 |
| 335 | E5b1 | 244,26 | 244,27 | 0,06 | -1,11 |
| 336 | E5 | 247,48 | 247,49 | 0,06 | 1,11 |
| 340 | F5 | 260,77 | 260,77 | -0,00 | 2,62 |
| 344 | F5#4 | 274,78 | 274,78 | 0,00 | 0,88 |
| 349 | G5 | 293,34 | 293,34 | -0,06 | 1,50 |
| 353 | A5b5 | 309,10 | 309,09 | -0,06 | 1,19 |
| 354 | A5b4 | 313,17 | 313,16 | -0,03 | 2,13 |
| 357 | A5b1 | 325,70 | 325,70 | -0,01 | 2,43 |
| 358 | A5 | 329,99 | 329,98 | -0,02 | 1,79 |
| 362 | B5b5 | 347,71 | 347,69 | -0,08 | -0,15 |
| 363 | B5b4 | 352,29 | 352,27 | -0,09 | -1,00 |
| 366 | B5b1 | 366,38 | 366,36 | -0,09 | -1,60 |
| 371 | C6 | 391,14 | 391,12 | -0,09 | -6,10 |
| 380 | D6 | 440,00 | 439,98 | -0,07 | 1,38 |
