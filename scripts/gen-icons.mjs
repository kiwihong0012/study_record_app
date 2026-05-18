import { createWriteStream } from 'fs';
import { deflateSync } from 'zlib';
import { mkdirSync } from 'fs';

mkdirSync('public/icons', { recursive: true });

function createPNG(size, bgR, bgG, bgB) {
  const width = size;
  const height = size;
  const pixels = new Uint8Array(height * (1 + width * 3));

  for (let y = 0; y < height; y++) {
    pixels[y * (1 + width * 3)] = 0; // filter type
    for (let x = 0; x < width; x++) {
      const i = y * (1 + width * 3) + 1 + x * 3;
      pixels[i] = bgR;
      pixels[i + 1] = bgG;
      pixels[i + 2] = bgB;
    }
  }

  const compressed = deflateSync(pixels);

  function crc32(buf) {
    let c = 0xFFFFFFFF;
    for (const b of buf) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function chunk(type, data) {
    const typeBytes = Buffer.from(type, 'ascii');
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const crc = Buffer.alloc(4);
    const crcInput = Buffer.concat([typeBytes, data]);
    crc.writeUInt32BE(crc32(crcInput), 0);
    return Buffer.concat([len, typeBytes, data, crc]);
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 2;  // color type RGB
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const ihdrChunk = chunk('IHDR', ihdr);
  const idatChunk = chunk('IDAT', compressed);
  const iendChunk = chunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// 파란색 (#1e40af = rgb(30, 64, 175)) 아이콘 생성
const icon192 = createPNG(192, 30, 64, 175);
const icon512 = createPNG(512, 30, 64, 175);

const ws192 = createWriteStream('public/icons/icon-192.png');
ws192.write(icon192);
ws192.end();

const ws512 = createWriteStream('public/icons/icon-512.png');
ws512.write(icon512);
ws512.end();

console.log('Icons generated: icon-192.png, icon-512.png');
