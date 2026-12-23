# Akort aleti ölçümü: akort

Tohum 2026, her durum 2 tekrar, ideal 196, gercekci 196, zor 196 senaryo, 73 sn.
Sapmalar (cent): -250, -120, -40, -15, -8, -4, -2, 0, 2, 4, 8, 15, 40, 120. Kare: 4096 örnek @ 48000 Hz, ~30 Hz. ✓ eşiği ±3 cent, 0.5 sn.

| Ölçüt | ideal | gercekci | zor |
|---|---|---|---|
| Okuma hatası medyan (cent, elle) | 0.01 | 0.49 | 0.68 |
| Okuma hatası %95 (cent, elle) | 0.04 | 1.20 | 1.75 |
| — ince teller %95 | 0.04 | 1.20 | 1.69 |
| — bam teli %95 | 0.04 | 1.20 | 1.88 |
| Okuma hatası %95 (cent, otomatik) | 0.04 | 1.20 | 1.78 |
| İlk okuma (sn, vuruştan sonra, medyan) | 0.15 | 0.15 | 0.15 |
| Okunabilir süre (sn, medyan) | 1.5 | 1.0 | 0.6 |
| Okunabilir süre (sn, en kısa %10) | 1.1 | 0.8 | 0.5 |
| Otomatik: doğru tel | 100% | 100% | 100% |
| Otomatik: "emin değilim" | 0% | 0% | 0% |
| Otomatik: oktav hatası | 0% | 0% | 0% |
| Otomatik: başka yanlış tel | 0% | 0% | 0% |
| Yanlış ✓ (sapma ≥ 8 cent) | 0% | 0% | 0% |
| Kaçan ✓ (sapma ≤ 2 cent) | 0% | 0% | 19% |

Okuma hatası: izleyicinin gösterdiği sapma ile gerçek sapma arasındaki fark, ses varken her kare.
Okunabilir süre: ilk vuruştan sonra göstergenin ölçüm göstermeye devam ettiği süre (tel sönümlenene kadar).
Her senaryoda tel iki kez çalınır (0,3 ve 1,9 sn); ✓ iki vuruşta biriken akort süresine göre verilir.
Otomatik mod oranları ±120 cent içindeki senaryoların ses olan karelerine göredir.
