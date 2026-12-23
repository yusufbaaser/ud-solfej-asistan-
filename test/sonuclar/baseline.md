# Değerlendirme ölçümü: baseline

Üretim: `node test/olc.js --wav 9` · tohum 2026 · 630 senaryo · 89 sn · 2200 SymbTr eseri

Ölçülen sistem: `analiz.js` içindeki `degerlendir` (sıralı eşleştirme) ve uygulamanın bugünkü kayıt yöntemi
(~60 Hz düzensiz kare, 2048 örnek pencere, `cerceveOlc` eşikleri). Sinyaller sentetiktir (test/sentez.js):
bu ölçüm değerlendirme **mantığını** sınar; gerçek ud kayıtlarıyla doğrulanmadıkça akustik sağlamlık iddiası taşımaz.

## Koşullara göre özet

| Ölçüt | ideal | gercekci | zor |
|---|---|---|---|
| Senaryo / nota sayısı | 210 / 1476 | 210 / 1546 | 210 / 1541 |
| **Doğru rapor** (nota başına, ±0,5 koma) | 61% | 56% | 34% |
| **Yanlış alarm** (doğru çalınan notaya kırmızı) | 37% | 41% | 66% |
| Kusursuz çalışta en az bir yanlış alarm | 57% | 60% | 93% |
| Perde hatası yakalama | 68% | 62% | 31% |
| Oktav hatası yakalama | 20% | 30% | 60% |
| Atlanan nota yakalama (doğru notada) | 21% | 17% | 62% |
| Atlama/fazla sonrası doğru notalarda alarm | 79% | 78% | 84% |
| **Uyarı kesinliği** (kırmızıların gerçekten hatalı notada olanı) | 17% | 16% | 11% |
| Ritim (zamanlama) hatası yakalama | ölçülmüyor | ölçülmüyor | ölçülmüyor |
| Genel karar doğru (başarılı/başarısız) | 66% | 63% | 66% |
| Haksız "başarısız" (gerçekte başarılı) | 46% | 59% | 87% |
| Haksız "başarılı" (gerçekte hatalı) | 29% | 27% | 10% |
| Tamamen doğru rapor (senaryo) | 26% | 18% | 6% |
| Koma hatası medyanı (eşleşen notalar) | 0.00 | 0.04 | 0.31 |

## Kare düzeyinde perde tespiti (YIN, segmentlemeden önce)

Tek bir notanın içine düşen pencerelerde, kaydedilen perdenin çalan perdeye göre durumu.

| Kare sonucu | ideal | gercekci | zor |
|---|---|---|---|
| ±0,5 koma içinde | 55% | 39% | 14% |
| Oktav hatası | 0% | 0% | 0% |
| Ölçüm yok (eşik altı / güvensiz) | 44% | 60% | 86% |
| Başka yanlış perde | 0% | 0% | 0% |

## Tekrarlanan notanın etkisi

Yalnız perdesi doğru çalınan senaryolar (temiz + zaman). "Tekrarlı": ölçüde art arda aynı perde var.

| Koşul | Tekrarlı: senaryo | Tekrarlı: doğru rapor | Tekrarlı: yanlış alarm | Tekrarsız: senaryo | Tekrarsız: doğru rapor | Tekrarsız: yanlış alarm |
|---|---|---|---|---|---|---|
| ideal | 32 | 50% | 49% | 28 | 89% | 10% |
| gercekci | 35 | 44% | 54% | 25 | 87% | 13% |
| zor | 29 | 34% | 66% | 31 | 35% | 64% |

## İcra tipine göre doğru rapor / yanlış alarm

| Tip | ideal: doğru rapor | gercekci: doğru rapor | zor: doğru rapor | ideal: yanlış alarm | gercekci: yanlış alarm | zor: yanlış alarm |
|---|---|---|---|---|---|---|
| temiz | 64% | 63% | 31% | 36% | 36% | 68% |
| perde | 75% | 69% | 29% | 25% | 27% | 70% |
| oktav | 64% | 57% | 38% | 28% | 38% | 65% |
| atlama | 39% | 37% | 26% | 58% | 59% | 80% |
| fazla | 64% | 61% | 38% | 35% | 37% | 61% |
| zaman | 71% | 58% | 38% | 28% | 42% | 62% |
| karisik | 45% | 48% | 37% | 51% | 48% | 61% |

## Tanımlar

- **Doğru rapor:** Beklenen nota için sistemin söylediği, gerçekle uyuşuyor. Çalınan notada bildirilen sapma gerçek sapmaya ±0,5 koma; atlanan notada "çalınmadı"; oktav hatasında kırmızı.
- **Yanlış alarm:** Gerçekte doğru çalınmış notaya (|sapma| < 1 koma, doğru oktav) sistemin kırmızı (kötü/çalınmadı) demesi.
- **Yakalama:** Perde: sistem "tam" demiyor ve sapmayı ±1 koma içinde bildiriyor. Atlama: atlanan notanın kendisine "çalınmadı" diyor. Yakalama tek başına okunmamalı: her şeye kırmızı diyen bir sistem her hatayı "yakalar". Bu yüzden **uyarı kesinliği** ile birlikte okunur. Sistem oktav-bağımsız karşılaştırma yaptığı için oktav hatasını tasarım gereği göremez; oktav "yakalamaları" kayma kaynaklı rastlantıdır.
- **Genel karar:** Gerçekte başarılı = tüm notalar çalınmış, |sapma| < 2,5 koma, oktav doğru, fazla nota yok. Sistemin kararı: notaların ≥ %80'i yeterli.
- **İcra tipleri:** temiz (yalnız doğal ±0,25 koma, ±12 ms oynama), perde (1–2 nota 1,5–4 koma), oktav (1 nota), atlama (1 nota), fazla (1 ek nota), zaman (1–2 nota 60–150 ms), karisik (perde + atlama/fazla + zaman).
- **Koşullar:** `ideal`, `gercekci`, `zor` — parametreler test/senaryo.js `KOSULLAR`.
