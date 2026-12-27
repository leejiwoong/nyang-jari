// 작은 PNG 도구(라이브러리 없이): 머리 정보 읽기, 픽셀 풀기, 투명 채널(알파) 없는 24비트 PNG로 다시 쓰기
import zlib from 'node:zlib';

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = buf => { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

// 머리 정보만: { width, height, bitDepth, colorType, interlace, hasAlphaChannel }
export function pngInfo(buf) {
  if (buf.length < 33 || !buf.subarray(0, 8).equals(SIG) || buf.toString('latin1', 12, 16) !== 'IHDR') throw new Error('PNG 파일이 아니에요');
  const colorType = buf[25];
  let trns = false; for (let p = 8; p + 12 <= buf.length;) { const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8); if (type === 'tRNS') trns = true; if (type === 'IDAT' || type === 'IEND') break; p += 12 + len; }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bitDepth: buf[24], colorType, interlace: buf[28], hasAlphaChannel: colorType === 4 || colorType === 6 || trns };
}

// 8비트 RGB/RGBA(인터레이스 없음) PNG의 픽셀을 풀어요. { width, height, channels, data }
export function pngPixels(buf) {
  const info = pngInfo(buf);
  if (info.bitDepth !== 8 || (info.colorType !== 2 && info.colorType !== 6) || info.interlace) throw new Error(`이 도구는 8비트 RGB/RGBA PNG만 풀 수 있어요 (지금: ${info.bitDepth}비트, 색 종류 ${info.colorType})`);
  const parts = []; for (let p = 8; p + 12 <= buf.length;) { const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8); if (type === 'IDAT') parts.push(buf.subarray(p + 8, p + 8 + len)); if (type === 'IEND') break; p += 12 + len; }
  const raw = zlib.inflateSync(Buffer.concat(parts));
  const ch = info.colorType === 6 ? 4 : 3, { width: w, height: h } = info, stride = w * ch;
  const data = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? data[dst + x - ch] : 0, b = y ? data[dst + x - stride] : 0, c = y && x >= ch ? data[dst + x - stride - ch] : 0;
      let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      data[dst + x] = v & 255;
    }
  }
  return { width: w, height: h, channels: ch, data };
}

// 가장 낮은 알파 값(255면 완전히 불투명). 알파 채널이 없으면 255
export function minAlpha(px) { if (px.channels !== 4) return 255; let m = 255; for (let i = 3; i < px.data.length; i += 4) if (px.data[i] < m) m = px.data[i]; return m; }

// 알파 없는 24비트 PNG로 다시 써요. 반투명 픽셀은 bg 색 위에 얹어요.
export function toRgbPng(buf, bg = [255, 255, 255]) {
  const px = pngPixels(buf), { width: w, height: h } = px;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    let o = y * (w * 3 + 1); raw[o++] = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * px.channels, a = px.channels === 4 ? px.data[i + 3] / 255 : 1;
      for (let k = 0; k < 3; k++) raw[o++] = Math.round(px.data[i + k] * a + bg[k] * (1 - a));
    }
  }
  const chunk = (type, body) => { const head = Buffer.alloc(8); head.writeUInt32BE(body.length, 0); head.write(type, 4, 'latin1'); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0); return Buffer.concat([head, body, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
