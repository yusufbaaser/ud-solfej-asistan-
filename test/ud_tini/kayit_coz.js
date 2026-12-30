// index.html'e gömülü gerçek ud notalarını (UD_KAYIT, CC0) WAV'a çözer; `node test/olc.js --tini kayit` bunları kullanır.
//   npm i @wasm-audio-decoders/ogg-vorbis   (repo dışında kurulabilir, NODE_PATH ile gösterilir)
//   node test/ud_tini/kayit_coz.js          → test/cikti/ud_kayit/<Hz>.wav
'use strict';
const fs = require('fs'), path = require('path');
const { OggVorbisDecoder } = require('@wasm-audio-decoders/ogg-vorbis');
const { wavYaz } = require('../ortak');
(async () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
  for (const o of JSON.parse(html.match(/const UD_KAYIT = (.*);/)[1])) {
    const d = new OggVorbisDecoder(); await d.ready;
    const { channelData, sampleRate } = await d.decodeFile(new Uint8Array(Buffer.from(o.b, 'base64')));
    wavYaz(path.join(__dirname, '..', 'cikti', 'ud_kayit', o.f + '.wav'), channelData[0], sampleRate);
    console.log(o.f + ' Hz', (channelData[0].length / sampleRate).toFixed(2) + ' sn'); d.free();
  }
})();
