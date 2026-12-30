# Değerlendirme ölçümü: v1_ayni_kume

Üretim: `node test/olc.js --yontem v1 --ad v1_ayni_kume` · tohum 2026 · 630 senaryo · 24 sn · 2200 SymbTr eseri

Ölçülen sistem: `degerlendir` (sıralı eşleştirme) + ~60 Hz düzensiz kare yakalama. Sinyaller sentetiktir (test/sentez.js):
bu ölçüm değerlendirme **mantığını** sınar; gerçek ud kayıtlarıyla doğrulanmadıkça akustik sağlamlık iddiası taşımaz.

## Koşullara göre özet

| Ölçüt | ideal | gercekci | zor |
|---|---|---|---|
| Senaryo / nota sayısı | 210 / 1523 | 210 / 1533 | 210 / 1506 |
| **Doğru rapor** (nota başına, ±0,5 koma) | 61% | 59% | 30% |
| **Yanlış alarm** (doğru çalınan notaya kırmızı) | 36% | 39% | 69% |
| Kusursuz çalışta en az bir yanlış alarm | 40% | 57% | 83% |
| Perde hatası yakalama | 57% | 66% | 22% |
| Oktav hatası yakalama | 20% | 23% | 40% |
| Atlanan nota yakalama (doğru notada) | 30% | 27% | 56% |
| Atlama/fazla sonrası doğru notalarda alarm | 81% | 86% | 94% |
| **Uyarı kesinliği** (kırmızıların gerçekten hatalı notada olanı) | 15% | 15% | 11% |
| Ritim hatası (≥ 80 ms) yakalama | ölçülmüyor | ölçülmüyor | ölçülmüyor |
| Zamanında notaya (< 40 ms) ritim uyarısı | — | — | — |
| Zaman ölçüm hatası medyanı | — | — | — |
| Genel karar doğru (başarılı/başarısız) | 62% | 72% | 64% |
| Haksız "başarısız" (gerçekte başarılı) | 40% | 33% | 81% |
| Haksız "başarılı" (gerçekte hatalı) | 37% | 25% | 13% |
| Tamamen doğru rapor (senaryo) | 29% | 25% | 9% |
| Koma hatası medyanı (eşleşen notalar) | 0.00 | 0.03 | 0.24 |

## Kare düzeyinde perde tespiti (YIN, segmentlemeden önce)

Tek bir notanın içine düşen pencerelerde, kaydedilen perdenin çalan perdeye göre durumu.

| Kare sonucu | ideal | gercekci | zor |
|---|---|---|---|
| ±0,5 koma içinde | 58% | 46% | 14% |
| Oktav hatası | 0% | 0% | 0% |
| Ölçüm yok (eşik altı / güvensiz) | 42% | 53% | 85% |
| Başka yanlış perde | 0% | 0% | 0% |

## Tekrarlanan notanın etkisi

Yalnız perdesi doğru çalınan senaryolar (temiz + zaman). "Tekrarlı": ölçüde art arda aynı perde var.

| Koşul | Tekrarlı: senaryo | Tekrarlı: doğru rapor | Tekrarlı: yanlış alarm | Tekrarsız: senaryo | Tekrarsız: doğru rapor | Tekrarsız: yanlış alarm |
|---|---|---|---|---|---|---|
| ideal | 28 | 47% | 53% | 32 | 98% | 2% |
| gercekci | 32 | 57% | 42% | 28 | 89% | 11% |
| zor | 36 | 24% | 75% | 24 | 51% | 49% |

## İcra tipine göre doğru rapor / yanlış alarm

| Tip | ideal: doğru rapor | gercekci: doğru rapor | zor: doğru rapor | ideal: yanlış alarm | gercekci: yanlış alarm | zor: yanlış alarm |
|---|---|---|---|---|---|---|
| temiz | 68% | 68% | 36% | 32% | 31% | 64% |
| perde | 66% | 73% | 26% | 31% | 26% | 72% |
| oktav | 65% | 55% | 35% | 26% | 39% | 65% |
| atlama | 45% | 47% | 34% | 52% | 51% | 67% |
| fazla | 67% | 49% | 28% | 32% | 48% | 70% |
| zaman | 74% | 70% | 30% | 26% | 29% | 69% |
| karisik | 41% | 43% | 24% | 57% | 54% | 78% |

## Tanımlar

- **Doğru rapor:** Beklenen nota için sistemin söylediği, gerçekle uyuşuyor. Çalınan notada bildirilen sapma gerçek sapmaya ±0,5 koma; atlanan notada "çalınmadı"; oktav hatasında kırmızı.
- **Yanlış alarm:** Gerçekte doğru çalınmış notaya (|sapma| < 1 koma, doğru oktav) sistemin kırmızı (kötü/çalınmadı) demesi.
- **Yakalama:** Perde: sistem "tam" demiyor ve sapmayı ±1 koma içinde bildiriyor. Atlama: atlanan notanın kendisine "çalınmadı" diyor. Yakalama tek başına okunmamalı: her şeye kırmızı diyen bir sistem her hatayı "yakalar". Bu yüzden **uyarı kesinliği** ile birlikte okunur. Sistem oktav-bağımsız karşılaştırma yaptığı için oktav hatasını tasarım gereği göremez; oktav "yakalamaları" kayma kaynaklı rastlantıdır.
- **Genel karar:** Gerçekte başarılı = tüm notalar çalınmış, |sapma| < 2,5 koma, oktav doğru, fazla nota yok. Sistemin kararı: notaların ≥ %80'i yeterli.
- **İcra tipleri:** temiz (yalnız doğal ±0,25 koma, ±12 ms oynama), perde (1–2 nota 1,5–4 koma), oktav (1 nota), atlama (1 nota), fazla (1 ek nota), zaman (1–2 nota 60–150 ms), karisik (perde + atlama/fazla + zaman).
- **Koşullar:** `ideal`, `gercekci`, `zor` — parametreler test/senaryo.js `KOSULLAR`.
