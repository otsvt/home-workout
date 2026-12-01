import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
// Original geometric app icon. No third-party artwork or raster dependency.
function crc32(data){let crc=0xffffffff;for(const byte of data){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return(crc^0xffffffff)>>>0}
function chunk(type,data){const tag=Buffer.from(type),length=Buffer.alloc(4),crc=Buffer.alloc(4);length.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([tag,data])));return Buffer.concat([length,tag,data,crc])}
for(const size of [192,512]){
  const raw=Buffer.alloc((size*4+1)*size)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const xx=x/size*512,yy=y/size*512
    const mark=(xx>=139&&xx<=194&&yy>=177&&yy<=335)||(xx>=318&&xx<=373&&yy>=177&&yy<=335)||(xx>=194&&xx<=318&&yy>=235&&yy<=277)
    const i=y*(size*4+1)+1+x*4
    raw[i]=mark?145:23;raw[i+1]=mark?201:26;raw[i+2]=mark?161:28;raw[i+3]=255
  }
  const header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=6
  writeFileSync(new URL(`../public/icon-${size}.png`,import.meta.url),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]))
}
