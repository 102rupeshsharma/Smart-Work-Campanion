// Draws the app icon and writes build/icon.png (512x512).
// electron-builder turns that PNG into the .ico used by the installer and the .exe.
// Run with: npm run icon
//
// The icon is drawn from signed-distance functions and encoded as a PNG by hand, so
// regenerating it needs nothing but Node itself.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const SIZE = 512;
const OUTPUT = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'build', 'icon.png');

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const mix = (a, b, t) => a + (b - a) * t;

/** Distance to a rounded square centred on the canvas (negative inside). */
function roundedSquare(x, y, half, radius) {
  const dx = Math.abs(x - SIZE / 2) - (half - radius);
  const dy = Math.abs(y - SIZE / 2) - (half - radius);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - radius;
}

/** Distance to a line segment with round ends. */
function capsule(x, y, ax, ay, bx, by, radius) {
  const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1);
  return Math.hypot(x - (ax + (bx - ax) * t), y - (ay + (by - ay) * t)) - radius;
}

/** Turns a distance into 0..1 coverage with a one-pixel soft edge. */
const coverage = (distance) => clamp(0.5 - distance, 0, 1);

const TOP = [124, 92, 240]; // violet
const BOTTOM = [78, 52, 204]; // deeper violet

const pixels = Buffer.alloc(SIZE * SIZE * 4);
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const px = x + 0.5;
    const py = y + 0.5;

    const plate = coverage(roundedSquare(px, py, 232, 108));
    const blend = clamp((px + py) / (2 * SIZE), 0, 1);
    let r = mix(TOP[0], BOTTOM[0], blend);
    let g = mix(TOP[1], BOTTOM[1], blend);
    let b = mix(TOP[2], BOTTOM[2], blend);

    // White clock face: a ring plus two hands.
    const ring = Math.abs(Math.hypot(px - 256, py - 256) - 132) - 17;
    const minuteHand = capsule(px, py, 256, 256, 256, 176, 17);
    const hourHand = capsule(px, py, 256, 256, 312, 288, 17);
    const glyph = coverage(Math.min(ring, minuteHand, hourHand));
    r = mix(r, 255, glyph);
    g = mix(g, 255, glyph);
    b = mix(b, 255, glyph);

    const offset = (y * SIZE + x) * 4;
    pixels[offset] = Math.round(r);
    pixels[offset + 1] = Math.round(g);
    pixels[offset + 2] = Math.round(b);
    pixels[offset + 3] = Math.round(plate * 255);
  }
}

/* ------------------------------------------------------------ PNG encoding */

const CRC_TABLE = new Uint32Array(256).map((_, index) => {
  let c = index;
  for (let bit = 0; bit < 8; bit++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

const header = Buffer.alloc(13);
header.writeUInt32BE(SIZE, 0);
header.writeUInt32BE(SIZE, 4);
header[8] = 8; // bit depth
header[9] = 6; // colour type: RGBA
// bytes 10-12 (compression, filter, interlace) stay 0

// Each scanline is prefixed with a filter byte (0 = none).
const scanlines = Buffer.alloc((SIZE * 4 + 1) * SIZE);
for (let y = 0; y < SIZE; y++) {
  pixels.copy(scanlines, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', header),
  chunk('IDAT', deflateSync(scanlines, { level: 9 })),
  chunk('IEND', Buffer.alloc(0))
]);

mkdirSync(dirname(OUTPUT), { recursive: true });
writeFileSync(OUTPUT, png);
console.log(`Wrote ${OUTPUT} (${SIZE}x${SIZE}, ${png.length} bytes)`);
