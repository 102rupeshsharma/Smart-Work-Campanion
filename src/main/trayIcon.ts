import { deflateSync } from 'node:zlib';
import { nativeImage, type NativeImage } from 'electron';

/**
 * Draws the tray icons in code: a round badge with a clock face, green while a
 * session is running and grey while stopped. Drawing them here means there are no
 * image files to locate inside the packaged app, and each size is drawn sharp
 * instead of being scaled.
 */

type Rgb = readonly [number, number, number];

const ACTIVE: Rgb = [22, 163, 74]; // green, matches the START button
const STOPPED: Rgb = [107, 114, 128]; // neutral grey

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** Distance to a line segment with round ends. */
function capsule(x: number, y: number, ax: number, ay: number, bx: number, by: number, radius: number): number {
  const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1);
  return Math.hypot(x - (ax + (bx - ax) * t), y - (ay + (by - ay) * t)) - radius;
}

/** Turns a distance (in pixels) into 0..1 coverage with a one-pixel soft edge. */
const coverage = (distance: number): number => clamp(0.5 - distance, 0, 1);

function drawBadge(size: number, color: Rgb): Buffer {
  const pixels = Buffer.alloc(size * size * 4);
  const unit = size / 32; // drawn on a 32-unit grid
  const centre = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const disc = coverage(Math.hypot(px - centre, py - centre) - 15.5 * unit);
      const ring = Math.abs(Math.hypot(px - centre, py - centre) - 9.5 * unit) - 1.6 * unit;
      const minute = capsule(px, py, centre, centre, centre, centre - 6.5 * unit, 1.6 * unit);
      const hour = capsule(px, py, centre, centre, centre + 4.5 * unit, centre + 2.5 * unit, 1.6 * unit);
      const glyph = coverage(Math.min(ring, minute, hour));

      const offset = (y * size + x) * 4;
      pixels[offset] = Math.round(color[0] + (255 - color[0]) * glyph);
      pixels[offset + 1] = Math.round(color[1] + (255 - color[1]) * glyph);
      pixels[offset + 2] = Math.round(color[2] + (255 - color[2]) * glyph);
      pixels[offset + 3] = Math.round(disc * 255);
    }
  }
  return encodePng(size, pixels);
}

/* ------------------------------------------------------------ PNG encoding */

const CRC_TABLE = new Uint32Array(256).map((_, index) => {
  let c = index;
  for (let bit = 0; bit < 8; bit++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** Encodes straight RGBA pixels as a PNG, so channel order is never in doubt. */
function encodePng(size: number, rgba: Buffer): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // colour type: RGBA
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    rows[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

/* ----------------------------------------------------------------- Images */

/** Tray sizes for 100%, 125%, 150% and 200% display scaling. */
const TRAY_SCALES: readonly [number, number][] = [
  [1, 16],
  [1.25, 20],
  [1.5, 24],
  [2, 32]
];

function badge(color: Rgb): NativeImage {
  const image = nativeImage.createEmpty();
  for (const [scaleFactor, size] of TRAY_SCALES) {
    image.addRepresentation({ scaleFactor, width: size, height: size, buffer: drawBadge(size, color) });
  }
  return image;
}

export interface TrayImages {
  active: NativeImage;
  stopped: NativeImage;
  /** A larger version for notifications. */
  notification: NativeImage;
}

export function createTrayImages(): TrayImages {
  return {
    active: badge(ACTIVE),
    stopped: badge(STOPPED),
    notification: nativeImage.createFromBuffer(drawBadge(64, ACTIVE))
  };
}
