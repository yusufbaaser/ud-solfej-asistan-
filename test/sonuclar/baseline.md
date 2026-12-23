# Değerlendirme ölçümü: baseline

Üretim: `node test/olc.js --ad baseline` · tohum 2026 · 630 senaryo · 113 sn · 2200 SymbTr eseri

Ölçülen sistem: `analiz.js` içindeki `degerlendir` (sıralı eşleştirme) ve uygulamanın bugünkü kayıt yöntemi
(~60 Hz düzensiz kare, 2048 örnek pencere, `cerceveOlc` eşikleri). Sinyaller sentetiktir (test/sentez.js):
bu ölçüm değerlendirme **mantığını** sınar; gerçek ud kayıtlarıyla doğrulanmadıkça akustik sağlamlık iddiası taşımaz.

## Koşullara göre özet

| Ölçüt | ideal | gercekci | zor |
|---|---|---|---|
| Senaryo / nota sayısı | 210 / 1510 | 210 / 1491 | 210 / 1560 |
| **Doğru rapor** (nota başına, ±0,5 koma) | 61% | 57% | 33% |
| **Yanlış alarm** (doğru çalınan notaya kırmızı) | 35% | 41% | 67% |
| Kusursuz çalışta en az bir yanlış alarm | 37% | 53% | 83% |
| Perde hatası yakalama | 60% | 61% | 28% |
| Oktav hatası yakalama | 10% | 20% | 60% |
| Atlanan nota yakalama (doğru notada) | 17% | 31% | 44% |
| Atlama/fazla sonrası doğru notalarda alarm | 82% | 83% | 86% |
| **Uyarı kesinliği** (kırmızıların gerçekten hatalı notada olanı) | 17% | 15% | 11% |
| Ritim (zamanlama) hatası yakalama | ölçülmüyor | ölçülmüyor | ölçülmüyor |
| Genel karar doğru (başarılı/başarısız) | 68% | 63% | 69% |
| Haksız "başarısız" (gerçekte başarılı) | 35% | 56% | 78% |
| Haksız "başarılı" (gerçekte hatalı) | 30% | 27% | 8% |
| Tamamen doğru rapor (senaryo) | 30% | 22% | 10% |
| Koma hatası medyanı (eşleşen notalar) | 0.00 | 0.03 | 0.19 |

## Kare düzeyinde perde tespiti (YIN, segmentlemeden önce)

Tek bir notanın içine düşen pencerelerde, kaydedilen perdenin çalan perdeye göre durumu.

| Kare sonucu | ideal | gercekci | zor |
|---|---|---|---|
| ±0,5 koma içinde | 59% | 47% | 15% |
| Oktav hatası | 0% | 0% | 0% |
| Ölçüm yok (eşik altı / güvensiz) | 41% | 52% | 84% |
| Başka yanlış perde | 0% | 0% | 0% |

## Tekrarlanan notanın etkisi

Yalnız perdesi doğru çalınan senaryolar (temiz + zaman). "Tekrarlı": ölçüde art arda aynı perde var.

| Koşul | Tekrarlı: senaryo | Tekrarlı: doğru rapor | Tekrarlı: yanlış alarm | Tekrarsız: senaryo | Tekrarsız: doğru rapor | Tekrarsız: yanlış alarm |
|---|---|---|---|---|---|---|
| ideal | 29 | 56% | 43% | 31 | 95% | 5% |
| gercekci | 35 | 51% | 48% | 25 | 90% | 10% |
| zor | 27 | 38% | 62% | 33 | 34% | 65% |

## İcra tipine göre doğru rapor / yanlış alarm

| Tip | ideal: doğru rapor | gercekci: doğru rapor | zor: doğru rapor | ideal: yanlış alarm | gercekci: yanlış alarm | zor: yanlış alarm |
|---|---|---|---|---|---|---|
| temiz | 83% | 67% | 35% | 17% | 32% | 65% |
| perde | 66% | 67% | 26% | 31% | 31% | 72% |
| oktav | 73% | 60% | 28% | 16% | 33% | 75% |
| atlama | 37% | 43% | 32% | 60% | 55% | 69% |
| fazla | 56% | 53% | 31% | 44% | 46% | 68% |
| zaman | 68% | 61% | 37% | 31% | 39% | 62% |
| karisik | 47% | 47% | 40% | 49% | 49% | 60% |

## Tanımlar

- **Doğru rapor:** Beklenen nota için sistemin söylediği, gerçekle uyuşuyor. Çalınan notada bildirilen sapma gerçek sapmaya ±0,5 koma; atlanan notada "çalınmadı"; oktav hatasında kırmızı.
- **Yanlış alarm:** Gerçekte doğru çalınmış notaya (|sapma| < 1 koma, doğru oktav) sistemin kırmızı (kötü/çalınmadı) demesi.
- **Yakalama:** Perde: sistem "tam" demiyor ve sapmayı ±1 koma içinde bildiriyor. Atlama: atlanan notanın kendisine "çalınmadı" diyor. Yakalama tek başına okunmamalı: her şeye kırmızı diyen bir sistem her hatayı "yakalar". Bu yüzden **uyarı kesinliği** ile birlikte okunur. Sistem oktav-bağımsız karşılaştırma yaptığı için oktav hatasını tasarım gereği göremez; oktav "yakalamaları" kayma kaynaklı rastlantıdır.
- **Genel karar:** Gerçekte başarılı = tüm notalar çalınmış, |sapma| < 2,5 koma, oktav doğru, fazla nota yok. Sistemin kararı: notaların ≥ %80'i yeterli.
- **İcra tipleri:** temiz (yalnız doğal ±0,25 koma, ±12 ms oynama), perde (1–2 nota 1,5–4 koma), oktav (1 nota), atlama (1 nota), fazla (1 ek nota), zaman (1–2 nota 60–150 ms), karisik (perde + atlama/fazla + zaman).
- **Koşullar:** `ideal`, `gercekci`, `zor` — parametreler test/senaryo.js `KOSULLAR`.
