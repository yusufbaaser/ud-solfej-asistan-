// Uygulamanın kendi kodu (index.html) ile ud ve solfej seslerini üretir: Edge'de çevrimdışı ses bağlamında çalar.
// index.html'e yalnız bir kapı eklenir (iç işlevleri dışarı verir); ses üreten kod aynen kalır.
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const KOK = path.join(__dirname, '../..');
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'];
// istek: [{ tur: 'ud' | 'solfej' | 'akort', notalar: [{ koma, ad }] (akort: [{ hz }]), aralik, sure }] → Float32Array listesi (48 kHz)
module.exports = async function uret(istekler) {
  const kapi = `window.__ispat = async q => {
    const SR = 48000; ctx = new OfflineAudioContext(1, Math.ceil((q.notalar.length * q.aralik + 0.5) * SR), SR);
    await loadSolfejSamples(); while (kayitBuf.length < UD_KAYIT.length) await new Promise(r => setTimeout(r, 50));
    q.notalar.forEach((n, i) => { const o = { k53: n.koma, kAE: n.koma, name: n.ad, rest: false }, t = 0.2 + i * q.aralik;
      if (q.tur === 'akort') pluck(n.hz, t, q.sure, ctx.destination, false); else if (q.tur === 'ud') tone(freqOf(o), t, q.sure, ctx.destination); else singSolfej(o, t, q.sure, ctx.destination, true); });
    const d = (await ctx.startRendering()).getChannelData(0), v = new Int16Array(d.length);
    for (let i = 0; i < d.length; i++) v[i] = Math.max(-1, Math.min(1, d[i])) * 32767;
    const b = new Uint8Array(v.buffer); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
    return btoa(s); };\n`;
  const sayfa = fs.readFileSync(path.join(KOK, 'index.html'), 'utf8'), son = sayfa.lastIndexOf('})();');
  const html = sayfa.slice(0, son) + kapi + sayfa.slice(son);
  const srv = http.createServer((q, s) => {
    if (q.url === '/') { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return s.end(html); }
    if (q.url === '/analiz.js') { s.writeHead(200, { 'content-type': 'text/javascript' }); return s.end(fs.readFileSync(path.join(KOK, 'analiz.js'))); }
    s.writeHead(404); s.end();
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'ispat-'));
  const p = spawn(EDGE.find(fs.existsSync), ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
  try {
    const bekle = ms => new Promise(r => setTimeout(r, ms)), dosya = path.join(profil, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !fs.existsSync(dosya); i++) await bekle(100);
    await bekle(300);
    const port = fs.readFileSync(dosya, 'utf8').split('\n')[0];
    const hedef = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page');
    const ws = new WebSocket(hedef.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
    let id = 0; const bek = {}; ws.onmessage = m => { m = JSON.parse(m.data); if (m.id) bek[m.id](m); };
    const komut = (method, params) => new Promise(r => { bek[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
    await komut('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/` }); await bekle(2000);
    const cikti = [];
    for (const q of istekler) {
      const { result: { result, exceptionDetails: h } } = await komut('Runtime.evaluate', { expression: `window.__ispat(${JSON.stringify(q)})`, awaitPromise: true, returnByValue: true });
      if (h) throw new Error(h.exception?.description || h.text);
      const b = Buffer.from(result.value, 'base64'), x = new Float32Array(b.length / 2);
      for (let i = 0; i < x.length; i++) x[i] = b.readInt16LE(i * 2) / 32767;
      cikti.push(x);
    }
    return cikti;
  } finally { p.kill(); srv.close(); }
};
