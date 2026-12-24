const fs=require('fs');const {OggVorbisDecoder}=require('@wasm-audio-decoders/ogg-vorbis');
(async()=>{const d=new OggVorbisDecoder();await d.ready;const r=await d.decodeFile(new Uint8Array(fs.readFileSync(process.argv[2])));
const x=r.channelData[0],sr=r.sampleRate;const b=Buffer.alloc(44+x.length*2);b.write('RIFF',0);b.writeUInt32LE(36+x.length*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(x.length*2,40);
for(let i=0;i<x.length;i++)b.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(x[i]*32767))),44+i*2);fs.writeFileSync(process.argv[3],b);console.log(sr,x.length/sr,'sn');})();
