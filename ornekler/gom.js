// Örnek eserleri index.html'e gömer (gzip + base64) → sayfa file:// ile açılsa da çalışır.
// Kullanım (repo kökünden):  node ornekler/gom.js
// Yeni eser eklemek için: .txt dosyasını ornekler/ klasörüne koy, adını liste.json'a ekle, betiği çalıştır.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const dir = __dirname, html = path.join(dir, '..', 'index.html');
const liste = JSON.parse(fs.readFileSync(path.join(dir, 'liste.json'), 'utf8'));
const obj = {};
for (const ad of liste) obj[ad] = zlib.gzipSync(fs.readFileSync(path.join(dir, ad)), { level: 9 }).toString('base64');
const satir = '  const ORNEK_ESERLER = ' + JSON.stringify(obj) + ';   // ornekler/gom.js üretir — elle düzenleme';
let h = fs.readFileSync(html, 'utf8');
const re = /^  const ORNEK_ESERLER = .*$/m;
if (!re.test(h)) throw new Error('index.html içinde "  const ORNEK_ESERLER = " satırı bulunamadı');
h = h.replace(re, () => satir);
fs.writeFileSync(html, h);
console.log(liste.length + ' eser gömüldü, ' + satir.length + ' bayt');
