# Değerlendirme ölçümü: v2_gercek_tini

Üretim: `node test/olc.js --isci 5 --tini kayit --ad v2_gercek_tini` · tohum 2026 · 630 senaryo · 164 sn · 2200 SymbTr eseri

Ölçülen sistem: `icraDegerlendir` (ham ses, vuruş tespiti, toleranslı hizalama). Sinyaller sentetiktir (test/sentez.js):
bu ölçüm değerlendirme **mantığını** sınar; gerçek ud kayıtlarıyla doğrulanmadıkça akustik sağlamlık iddiası taşımaz.

## Koşullara göre özet

| Ölçüt | ideal | gercekci | zor |
|---|---|---|---|
| Senaryo / nota sayısı | 210 / 1634 | 210 / 1531 | 210 / 1540 |
| **Doğru rapor** (nota başına, ±0,5 koma) | 99% | 92% | 87% |
| **Yanlış alarm** (doğru çalınan notaya kırmızı) | 0% | 2% | 5% |
| Kusursuz çalışta en az bir yanlış alarm | 0% | 20% | 30% |
| Perde hatası yakalama | 100% | 99% | 96% |
| Oktav hatası yakalama | 100% | 83% | 90% |
| Atlanan nota yakalama (doğru notada) | 100% | 91% | 87% |
| Atlama/fazla sonrası doğru notalarda alarm | 0% | 1% | 7% |
| **Uyarı kesinliği** (kırmızıların gerçekten hatalı notada olanı) | 95% | 80% | 61% |
| Fazla nota yakalama (senaryo) | 80% | 79% | 61% |
| Fazla nota yokken "fazla" deme (senaryo) | 0% | 3% | 0% |
| Ritim hatası (≥ 80 ms) yakalama | 79% | 80% | 74% |
| Zamanında notaya (< 40 ms) ritim uyarısı | 0% | 1% | 2% |
| Zaman ölçüm hatası medyanı | 4 ms | 4 ms | 5 ms |
| Genel karar doğru (başarılı/başarısız) | 44% | 49% | 54% |
| Haksız "başarısız" (gerçekte başarılı) | 0% | 1% | 4% |
| Haksız "başarılı" (gerçekte hatalı) | 84% | 75% | 66% |
| Tamamen doğru rapor (senaryo) | 94% | 63% | 55% |
| Koma hatası medyanı (eşleşen notalar) | 0.01 | 0.03 | 0.08 |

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
| ideal | 27 | 99% | 1% | 33 | 98% | 1% |
| gercekci | 32 | 85% | 4% | 28 | 96% | 1% |
| zor | 34 | 86% | 4% | 26 | 85% | 5% |

## İcra tipine göre doğru rapor / yanlış alarm

| Tip | ideal: doğru rapor | gercekci: doğru rapor | zor: doğru rapor | ideal: yanlış alarm | gercekci: yanlış alarm | zor: yanlış alarm |
|---|---|---|---|---|---|---|
| temiz | 100% | 89% | 84% | 0% | 4% | 5% |
| perde | 99% | 92% | 88% | 0% | 4% | 7% |
| oktav | 99% | 95% | 92% | 0% | 0% | 4% |
| atlama | 100% | 93% | 84% | 0% | 1% | 8% |
| fazla | 98% | 90% | 86% | 0% | 3% | 5% |
| zaman | 97% | 90% | 88% | 2% | 2% | 3% |
| karisik | 98% | 94% | 88% | 0% | 1% | 6% |

## Tanımlar

- **Doğru rapor:** Beklenen nota için sistemin söylediği, gerçekle uyuşuyor. Çalınan notada bildirilen sapma gerçek sapmaya ±0,5 koma; atlanan notada "çalınmadı"; oktav hatasında kırmızı.
- **Yanlış alarm:** Gerçekte doğru çalınmış notaya (|sapma| < 1 koma, doğru oktav) sistemin kırmızı (kötü/çalınmadı) demesi.
- **Yakalama:** Perde: sistem "tam" demiyor ve sapmayı ±1 koma içinde bildiriyor. Atlama: atlanan notanın kendisine "çalınmadı" diyor. Yakalama tek başına okunmamalı: her şeye kırmızı diyen bir sistem her hatayı "yakalar". Bu yüzden **uyarı kesinliği** ile birlikte okunur. Sistem oktav-bağımsız karşılaştırma yaptığı için oktav hatasını tasarım gereği göremez; oktav "yakalamaları" kayma kaynaklı rastlantıdır.
- **Genel karar:** Gerçekte başarılı = tüm notalar çalınmış, |sapma| < 2,5 koma, oktav doğru, fazla nota yok. Sistemin kararı: notaların ≥ %80'i yeterli.
- **İcra tipleri:** temiz (yalnız doğal ±0,25 koma, ±12 ms oynama), perde (1–2 nota 1,5–4 koma), oktav (1 nota), atlama (1 nota), fazla (1 ek nota), zaman (1–2 nota 60–150 ms), karisik (perde + atlama/fazla + zaman).
- **Koşullar:** `ideal`, `gercekci`, `zor` — parametreler test/senaryo.js `KOSULLAR`.
