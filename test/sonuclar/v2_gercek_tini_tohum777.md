# Değerlendirme ölçümü: v2_gercek_tini_tohum777

Üretim: `node test/olc.js --isci 5 --tohum 777 --tini kayit --ad v2_gercek_tini_tohum777` · tohum 777 · 630 senaryo · 163 sn · 2200 SymbTr eseri

Ölçülen sistem: `icraDegerlendir` (ham ses, vuruş tespiti, toleranslı hizalama). Sinyaller sentetiktir (test/sentez.js):
bu ölçüm değerlendirme **mantığını** sınar; gerçek ud kayıtlarıyla doğrulanmadıkça akustik sağlamlık iddiası taşımaz.

## Koşullara göre özet

| Ölçüt | ideal | gercekci | zor |
|---|---|---|---|
| Senaryo / nota sayısı | 210 / 1540 | 210 / 1539 | 210 / 1528 |
| **Doğru rapor** (nota başına, ±0,5 koma) | 98% | 93% | 86% |
| **Yanlış alarm** (doğru çalınan notaya kırmızı) | 1% | 2% | 7% |
| Kusursuz çalışta en az bir yanlış alarm | 3% | 10% | 17% |
| Perde hatası yakalama | 96% | 99% | 88% |
| Oktav hatası yakalama | 100% | 90% | 83% |
| Atlanan nota yakalama (doğru notada) | 100% | 92% | 98% |
| Atlama/fazla sonrası doğru notalarda alarm | 0% | 2% | 8% |
| **Uyarı kesinliği** (kırmızıların gerçekten hatalı notada olanı) | 90% | 79% | 54% |
| Fazla nota yakalama (senaryo) | 77% | 67% | 63% |
| Fazla nota yokken "fazla" deme (senaryo) | 0% | 2% | 0% |
| Ritim hatası (≥ 80 ms) yakalama | 85% | 95% | 81% |
| Zamanında notaya (< 40 ms) ritim uyarısı | 0% | 1% | 2% |
| Zaman ölçüm hatası medyanı | 4 ms | 4 ms | 5 ms |
| Genel karar doğru (başarılı/başarısız) | 52% | 49% | 54% |
| Haksız "başarısız" (gerçekte başarılı) | 0% | 0% | 3% |
| Haksız "başarılı" (gerçekte hatalı) | 71% | 77% | 69% |
| Tamamen doğru rapor (senaryo) | 92% | 69% | 56% |
| Koma hatası medyanı (eşleşen notalar) | 0.01 | 0.03 | 0.08 |

## Kare düzeyinde perde tespiti (YIN, segmentlemeden önce)

Tek bir notanın içine düşen pencerelerde, kaydedilen perdenin çalan perdeye göre durumu.

| Kare sonucu | ideal | gercekci | zor |
|---|---|---|---|
| ±0,5 koma içinde | 84% | 68% | 29% |
| Oktav hatası | 1% | 2% | 2% |
| Ölçüm yok (eşik altı / güvensiz) | 14% | 24% | 63% |
| Başka yanlış perde | 2% | 5% | 5% |

## Tekrarlanan notanın etkisi

Yalnız perdesi doğru çalınan senaryolar (temiz + zaman). "Tekrarlı": ölçüde art arda aynı perde var.

| Koşul | Tekrarlı: senaryo | Tekrarlı: doğru rapor | Tekrarlı: yanlış alarm | Tekrarsız: senaryo | Tekrarsız: doğru rapor | Tekrarsız: yanlış alarm |
|---|---|---|---|---|---|---|
| ideal | 35 | 97% | 2% | 25 | 99% | 1% |
| gercekci | 26 | 92% | 5% | 34 | 95% | 1% |
| zor | 28 | 89% | 3% | 32 | 89% | 4% |

## İcra tipine göre doğru rapor / yanlış alarm

| Tip | ideal: doğru rapor | gercekci: doğru rapor | zor: doğru rapor | ideal: yanlış alarm | gercekci: yanlış alarm | zor: yanlış alarm |
|---|---|---|---|---|---|---|
| temiz | 99% | 96% | 90% | 0% | 2% | 3% |
| perde | 99% | 93% | 83% | 0% | 2% | 11% |
| oktav | 100% | 93% | 84% | 1% | 2% | 5% |
| atlama | 100% | 96% | 89% | 0% | 0% | 6% |
| fazla | 98% | 91% | 82% | 0% | 3% | 10% |
| zaman | 95% | 91% | 88% | 3% | 4% | 4% |
| karisik | 98% | 93% | 87% | 2% | 2% | 7% |

## Tanımlar

- **Doğru rapor:** Beklenen nota için sistemin söylediği, gerçekle uyuşuyor. Çalınan notada bildirilen sapma gerçek sapmaya ±0,5 koma; atlanan notada "çalınmadı"; oktav hatasında kırmızı.
- **Yanlış alarm:** Gerçekte doğru çalınmış notaya (|sapma| < 1 koma, doğru oktav) sistemin kırmızı (kötü/çalınmadı) demesi.
- **Yakalama:** Perde: sistem "tam" demiyor ve sapmayı ±1 koma içinde bildiriyor. Atlama: atlanan notanın kendisine "çalınmadı" diyor. Yakalama tek başına okunmamalı: her şeye kırmızı diyen bir sistem her hatayı "yakalar". Bu yüzden **uyarı kesinliği** ile birlikte okunur. Sistem oktav-bağımsız karşılaştırma yaptığı için oktav hatasını tasarım gereği göremez; oktav "yakalamaları" kayma kaynaklı rastlantıdır.
- **Genel karar:** Gerçekte başarılı = tüm notalar çalınmış, |sapma| < 2,5 koma, oktav doğru, fazla nota yok. Sistemin kararı: notaların ≥ %80'i yeterli.
- **İcra tipleri:** temiz (yalnız doğal ±0,25 koma, ±12 ms oynama), perde (1–2 nota 1,5–4 koma), oktav (1 nota), atlama (1 nota), fazla (1 ek nota), zaman (1–2 nota 60–150 ms), karisik (perde + atlama/fazla + zaman).
- **Koşullar:** `ideal`, `gercekci`, `zor` — parametreler test/senaryo.js `KOSULLAR`.
