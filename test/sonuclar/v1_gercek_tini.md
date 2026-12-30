# Değerlendirme ölçümü: v1_gercek_tini

Üretim: `node test/olc.js --isci 5 --tini kayit --yontem v1 --ad v1_gercek_tini` · tohum 2026 · 630 senaryo · 109 sn · 2200 SymbTr eseri

Ölçülen sistem: `degerlendir` (sıralı eşleştirme) + ~60 Hz düzensiz kare yakalama. Sinyaller sentetiktir (test/sentez.js):
bu ölçüm değerlendirme **mantığını** sınar; gerçek ud kayıtlarıyla doğrulanmadıkça akustik sağlamlık iddiası taşımaz.

## Koşullara göre özet

| Ölçüt | ideal | gercekci | zor |
|---|---|---|---|
| Senaryo / nota sayısı | 210 / 1634 | 210 / 1531 | 210 / 1540 |
| **Doğru rapor** (nota başına, ±0,5 koma) | 64% | 54% | 35% |
| **Yanlış alarm** (doğru çalınan notaya kırmızı) | 32% | 42% | 61% |
| Kusursuz çalışta en az bir yanlış alarm | 23% | 53% | 93% |
| Perde hatası yakalama | 68% | 68% | 44% |
| Oktav hatası yakalama | 7% | 33% | 43% |
| Atlanan nota yakalama (doğru notada) | 15% | 30% | 28% |
| Atlama/fazla sonrası doğru notalarda alarm | 79% | 72% | 80% |
| **Uyarı kesinliği** (kırmızıların gerçekten hatalı notada olanı) | 15% | 15% | 12% |
| Ritim hatası (≥ 80 ms) yakalama | ölçülmüyor | ölçülmüyor | ölçülmüyor |
| Zamanında notaya (< 40 ms) ritim uyarısı | — | — | — |
| Zaman ölçüm hatası medyanı | — | — | — |
| Genel karar doğru (başarılı/başarısız) | 64% | 67% | 66% |
| Haksız "başarısız" (gerçekte başarılı) | 31% | 59% | 76% |
| Haksız "başarılı" (gerçekte hatalı) | 38% | 20% | 14% |
| Tamamen doğru rapor (senaryo) | 30% | 18% | 9% |
| Koma hatası medyanı (eşleşen notalar) | 0.17 | 0.23 | 0.58 |

## Kare düzeyinde perde tespiti (YIN, segmentlemeden önce)

Tek bir notanın içine düşen pencerelerde, kaydedilen perdenin çalan perdeye göre durumu.

| Kare sonucu | ideal | gercekci | zor |
|---|---|---|---|
| ±0,5 koma içinde | 86% | 69% | 31% |
| Oktav hatası | 1% | 2% | 2% |
| Ölçüm yok (eşik altı / güvensiz) | 11% | 24% | 62% |
| Başka yanlış perde | 2% | 6% | 5% |

## Tekrarlanan notanın etkisi

Yalnız perdesi doğru çalınan senaryolar (temiz + zaman). "Tekrarlı": ölçüde art arda aynı perde var.

| Koşul | Tekrarlı: senaryo | Tekrarlı: doğru rapor | Tekrarlı: yanlış alarm | Tekrarsız: senaryo | Tekrarsız: doğru rapor | Tekrarsız: yanlış alarm |
|---|---|---|---|---|---|---|
| ideal | 27 | 64% | 35% | 33 | 92% | 7% |
| gercekci | 32 | 39% | 59% | 28 | 70% | 27% |
| zor | 34 | 33% | 63% | 26 | 34% | 63% |

## İcra tipine göre doğru rapor / yanlış alarm

| Tip | ideal: doğru rapor | gercekci: doğru rapor | zor: doğru rapor | ideal: yanlış alarm | gercekci: yanlış alarm | zor: yanlış alarm |
|---|---|---|---|---|---|---|
| temiz | 87% | 58% | 29% | 13% | 40% | 67% |
| perde | 77% | 64% | 38% | 21% | 32% | 59% |
| oktav | 68% | 64% | 40% | 23% | 28% | 59% |
| atlama | 45% | 38% | 29% | 51% | 59% | 69% |
| fazla | 52% | 56% | 36% | 45% | 40% | 59% |
| zaman | 69% | 47% | 38% | 29% | 50% | 58% |
| karisik | 46% | 52% | 34% | 49% | 41% | 58% |

## Tanımlar

- **Doğru rapor:** Beklenen nota için sistemin söylediği, gerçekle uyuşuyor. Çalınan notada bildirilen sapma gerçek sapmaya ±0,5 koma; atlanan notada "çalınmadı"; oktav hatasında kırmızı.
- **Yanlış alarm:** Gerçekte doğru çalınmış notaya (|sapma| < 1 koma, doğru oktav) sistemin kırmızı (kötü/çalınmadı) demesi.
- **Yakalama:** Perde: sistem "tam" demiyor ve sapmayı ±1 koma içinde bildiriyor. Atlama: atlanan notanın kendisine "çalınmadı" diyor. Yakalama tek başına okunmamalı: her şeye kırmızı diyen bir sistem her hatayı "yakalar". Bu yüzden **uyarı kesinliği** ile birlikte okunur. Sistem oktav-bağımsız karşılaştırma yaptığı için oktav hatasını tasarım gereği göremez; oktav "yakalamaları" kayma kaynaklı rastlantıdır.
- **Genel karar:** Gerçekte başarılı = tüm notalar çalınmış, |sapma| < 2,5 koma, oktav doğru, fazla nota yok. Sistemin kararı: notaların ≥ %80'i yeterli.
- **İcra tipleri:** temiz (yalnız doğal ±0,25 koma, ±12 ms oynama), perde (1–2 nota 1,5–4 koma), oktav (1 nota), atlama (1 nota), fazla (1 ek nota), zaman (1–2 nota 60–150 ms), karisik (perde + atlama/fazla + zaman).
- **Koşullar:** `ideal`, `gercekci`, `zor` — parametreler test/senaryo.js `KOSULLAR`.
