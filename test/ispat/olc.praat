# Bir WAV dosyasındaki aralıkların temel frekansını ölçer (ortanca, Hz).
# Aralık dosyası: her satır "başlangıç bitiş taban tavan" (sn, sn, Hz, Hz).
form Olcum
  sentence wav
  sentence aralik
endform
ses = Read from file: wav$
tablo = Read Strings from raw text file: aralik$
n = Get number of strings
writeInfo: ""
for i to n
  selectObject: tablo
  s$ = Get string: i
  t0 = number (extractWord$ (s$, ""))
  r$ = mid$ (s$, index (s$, " ") + 1, 200)
  t1 = number (extractWord$ (r$, ""))
  r$ = mid$ (r$, index (r$, " ") + 1, 200)
  taban = number (extractWord$ (r$, ""))
  r$ = mid$ (r$, index (r$, " ") + 1, 200)
  tavan = number (r$)
  selectObject: ses
  p = Extract part: t0, t1, "rectangular", 1, "no"
  h = To Pitch (raw autocorrelation): 0, taban, tavan, 15, "no", 0.03, 0.45, 0.01, 0.35, 0.14
  f = Get quantile: 0, 0, 0.5, "Hertz"
  appendInfoLine: f
  removeObject: p, h
endfor
