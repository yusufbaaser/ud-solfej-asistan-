# Değerlendirme ölçümü: v2_tohum777

Üretim: `node test/olc.js --isci 5 --tohum 777 --ad v2_tohum777` · tohum 777 · 630 senaryo · 145 sn · 2200 SymbTr eseri

Ölçülen sistem: `icraDegerlendir` (ham ses, vuruş tespiti, toleranslı hizalama). Sinyaller sentetiktir (test/sentez.js):
bu ölçüm değerlendirme **mantığını** sınar; gerçek ud kayıtlarıyla doğrulanmadıkça akustik sağlamlık iddiası taşımaz.

## Koşullara göre özet

| Ölçüt | ideal | gercekci | zor |
|---|---|---|---|
| Senaryo / nota sayısı | 210 / 1491 | 210 / 1542 | 210 / 1560 |
| **Doğru rapor** (nota başına, ±0,5 koma) | 100% | 99% | 98% |
| **Yanlış alarm** (doğru çalınan notaya kırmızı) | 0% | 1% | 1% |
| Kusursuz çalışta en az bir yanlış alarm | 0% | 0% | 0% |
| Perde hatası yakalama | 100% | 100% | 99% |
| Oktav hatası yakalama | 100% | 100% | 97% |
| Atlanan nota yakalama (doğru notada) | 100% | 96% | 98% |
| Atlama/fazla sonrası doğru notalarda alarm | 1% | 0% | 2% |
| **Uyarı kesinliği** (kırmızıların gerçekten hatalı notada olanı) | 96% | 92% | 85% |
| Fazla nota yakalama (senaryo) | 84% | 78% | 73% |
| Fazla nota yokken "fazla" deme (senaryo) | 0% | 0% | 0% |
| Ritim hatası (≥ 80 ms) yakalama | 86% | 89% | 89% |
| Zamanında notaya (< 40 ms) ritim uyarısı | 0% | 0% | 0% |
| Zaman ölçüm hatası medyanı | 4 ms | 4 ms | 4 ms |
| Genel karar doğru (başarılı/başarısız) | 46% | 48% | 46% |
| Haksız "başarısız" (gerçekte başarılı) | 0% | 3% | 2% |
| Haksız "başarılı" (gerçekte hatalı) | 80% | 77% | 78% |
| Tamamen doğru rapor (senaryo) | 98% | 95% | 90% |
| Koma hatası medyanı (eşleşen notalar) | 0.00 | 0.02 | 0.03 |

## Kare düzeyinde perde tespiti (YIN, segmentlemeden önce)

Tek bir notanın içine düşen pencerelerde, kaydedilen perdenin çalan perdeye göre durumu.

| Kare sonucu | ideal | gercekci | zor |
|---|---|---|---|
| ±0,5 koma içinde | 58% | 44% | 15% |
| Oktav hatası | 0% | 1% | 0% |
| Ölçüm yok (eşik altı / güvensiz) | 41% | 56% | 85% |
| Başka yanlış perde | 0% | 0% | 0% |

## Tekrarlanan notanın etkisi

Yalnız perdesi doğru çalınan senaryolar (temiz + zaman). "Tekrarlı": ölçüde art arda aynı perde var.

| Koşul | Tekrarlı: senaryo | Tekrarlı: doğru rapor | Tekrarlı: yanlış alarm | Tekrarsız: senaryo | Tekrarsız: doğru rapor | Tekrarsız: yanlış alarm |
|---|---|---|---|---|---|---|
| ideal | 29 | 100% | 0% | 31 | 99% | 1% |
| gercekci | 34 | 98% | 2% | 26 | 100% | 0% |
| zor | 32 | 97% | 2% | 28 | 100% | 0% |

## İcra tipine göre doğru rapor / yanlış alarm

| Tip | ideal: doğru rapor | gercekci: doğru rapor | zor: doğru rapor | ideal: yanlış alarm | gercekci: yanlış alarm | zor: yanlış alarm |
|---|---|---|---|---|---|---|
| temiz | 100% | 100% | 100% | 0% | 0% | 0% |
| perde | 100% | 100% | 99% | 0% | 1% | 1% |
| oktav | 100% | 99% | 99% | 0% | 1% | 1% |
| atlama | 100% | 99% | 99% | 1% | 0% | 1% |
| fazla | 100% | 100% | 97% | 0% | 0% | 3% |
| zaman | 99% | 98% | 97% | 1% | 2% | 3% |
| karisik | 100% | 100% | 99% | 1% | 1% | 1% |

## Tanımlar

- **Doğru rapor:** Beklenen nota için sistemin söylediği, gerçekle uyuşuyor. Çalınan notada bildirilen sapma gerçek sapmaya ±0,5 koma; atlanan notada "çalınmadı"; oktav hatasında kırmızı.
- **Yanlış alarm:** Gerçekte doğru çalınmış notaya (|sapma| < 1 koma, doğru oktav) sistemin kırmızı (kötü/çalınmadı) demesi.
- **Yakalama:** Perde: sistem "tam" demiyor ve sapmayı ±1 koma içinde bildiriyor. Atlama: atlanan notanın kendisine "çalınmadı" diyor. Yakalama tek başına okunmamalı: her şeye kırmızı diyen bir sistem her hatayı "yakalar". Bu yüzden **uyarı kesinliği** ile birlikte okunur. Sistem oktav-bağımsız karşılaştırma yaptığı için oktav hatasını tasarım gereği göremez; oktav "yakalamaları" kayma kaynaklı rastlantıdır.
- **Genel karar:** Gerçekte başarılı = tüm notalar çalınmış, |sapma| < 2,5 koma, oktav doğru, fazla nota yok. Sistemin kararı: notaların ≥ %80'i yeterli.
- **İcra tipleri:** temiz (yalnız doğal ±0,25 koma, ±12 ms oynama), perde (1–2 nota 1,5–4 koma), oktav (1 nota), atlama (1 nota), fazla (1 ek nota), zaman (1–2 nota 60–150 ms), karisik (perde + atlama/fazla + zaman).
- **Koşullar:** `ideal`, `gercekci`, `zor` — parametreler test/senaryo.js `KOSULLAR`.
