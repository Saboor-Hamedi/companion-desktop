/**
 * @file server/services/rasterEncoders.ts
 * Zero-dependency 2D anti-aliased pixel canvas (`PixelSurface`), valid PNG encoder
 * (for high-resolution PDF visuals), and valid GIF89a looping multi-frame animated
 * GIF encoder (for real animated PowerPoint `.pptx` visuals).
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { deflateSync } from 'node:zlib';

export type RGBA = [number, number, number, number];

export function hexToRgba(hex: string, alpha = 255): RGBA {
  const clean = hex.replace(/^#/, '').trim();
  const n = parseInt(clean.length === 6 ? clean : '0F172A', 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, Math.max(0, Math.min(255, Math.round(alpha)))];
}

export function mixRgba(a: RGBA, b: RGBA, t: number): RGBA {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
    Math.round(a[3] + (b[3] - a[3]) * k),
  ];
}

/** Compact RGBA raster surface with crisp alpha-blended geometric primitives. */
export class PixelSurface {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;

  constructor(width: number, height: number, fill?: RGBA) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
    if (fill) this.clear(fill);
  }

  clear(c: RGBA) {
    for (let i = 0; i < this.data.length; i += 4) {
      this.data[i] = c[0];
      this.data[i + 1] = c[1];
      this.data[i + 2] = c[2];
      this.data[i + 3] = 255;
    }
  }

  blend(x: number, y: number, c: RGBA, coverage = 1) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height || coverage <= 0) return;
    const a = (c[3] / 255) * coverage;
    if (a <= 0.002) return;
    const idx = (y * this.width + x) * 4;
    if (a >= 0.998) {
      this.data[idx] = c[0];
      this.data[idx + 1] = c[1];
      this.data[idx + 2] = c[2];
      this.data[idx + 3] = 255;
      return;
    }
    const inv = 1 - a;
    this.data[idx] = Math.round(c[0] * a + this.data[idx] * inv);
    this.data[idx + 1] = Math.round(c[1] * a + this.data[idx + 1] * inv);
    this.data[idx + 2] = Math.round(c[2] * a + this.data[idx + 2] * inv);
    this.data[idx + 3] = 255;
  }

  fillGradientV(top: RGBA, bottom: RGBA, y0 = 0, y1 = this.height) {
    const startY = Math.max(0, Math.floor(y0));
    const endY = Math.min(this.height, Math.ceil(y1));
    const span = Math.max(1, endY - startY);
    for (let y = startY; y < endY; y++) {
      const col = mixRgba(top, bottom, (y - startY) / span);
      for (let x = 0; x < this.width; x++) {
        this.blend(x, y, col);
      }
    }
  }

  fillRect(x: number, y: number, w: number, h: number, c: RGBA) {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.width, Math.ceil(x + w));
    const y1 = Math.min(this.height, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.blend(px, py, c);
      }
    }
  }

  fillRoundRect(x: number, y: number, w: number, h: number, r: number, c: RGBA) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    const x0 = Math.max(0, Math.floor(x - 1));
    const y0 = Math.max(0, Math.floor(y - 1));
    const x1 = Math.min(this.width - 1, Math.ceil(x + w + 1));
    const y1 = Math.min(this.height - 1, Math.ceil(y + h + 1));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = Math.max(x + rad - px, 0, px - (x + w - rad));
        const dy = Math.max(y + rad - py, 0, py - (y + h - rad));
        const dist = Math.hypot(dx, dy) - rad;
        if (dist <= 0.8) {
          this.blend(px, py, c, Math.max(0, Math.min(1, 0.8 - dist)));
        }
      }
    }
  }

  fillCircle(cx: number, cy: number, r: number, c: RGBA) {
    const x0 = Math.max(0, Math.floor(cx - r - 1));
    const y0 = Math.max(0, Math.floor(cy - r - 1));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + r + 1));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + r + 1));
    for (let py = y0; py <= y1; py++) {
      const dy = py - cy;
      for (let px = x0; px <= x1; px++) {
        const dist = Math.hypot(px - cx, dy) - r;
        if (dist <= 0.8) {
          this.blend(px, py, c, Math.max(0, Math.min(1, 0.8 - dist)));
        }
      }
    }
  }

  drawGlow(cx: number, cy: number, r: number, c: RGBA) {
    const x0 = Math.max(0, Math.floor(cx - r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + r));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + r));
    const invR = 1 / Math.max(1, r);
    for (let py = y0; py <= y1; py++) {
      const dy = py - cy;
      for (let px = x0; px <= x1; px++) {
        const d = Math.hypot(px - cx, dy) * invR;
        if (d < 1) {
          const falloff = (1 - d) * (1 - d);
          this.blend(px, py, c, falloff);
        }
      }
    }
  }

  strokeCircle(cx: number, cy: number, r: number, thickness: number, c: RGBA) {
    const half = Math.max(0.6, thickness * 0.5);
    const outer = r + half + 1;
    const x0 = Math.max(0, Math.floor(cx - outer));
    const y0 = Math.max(0, Math.floor(cy - outer));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + outer));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + outer));
    for (let py = y0; py <= y1; py++) {
      const dy = py - cy;
      for (let px = x0; px <= x1; px++) {
        const err = Math.abs(Math.hypot(px - cx, dy) - r) - half;
        if (err <= 0.8) {
          this.blend(px, py, c, Math.max(0, Math.min(1, 0.8 - err)));
        }
      }
    }
  }

  fillEllipse(cx: number, cy: number, rx: number, ry: number, c: RGBA, rot = 0) {
    const bound = Math.max(rx, ry) + 2;
    const x0 = Math.max(0, Math.floor(cx - bound));
    const y0 = Math.max(0, Math.floor(cy - bound));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + bound));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + bound));
    const cos = Math.cos(-rot);
    const sin = Math.sin(-rot);
    const invRx = 1 / Math.max(0.5, rx);
    const invRy = 1 / Math.max(0.5, ry);
    for (let py = y0; py <= y1; py++) {
      const dy = py - cy;
      for (let px = x0; px <= x1; px++) {
        const dx = px - cx;
        const ux = (dx * cos - dy * sin) * invRx;
        const uy = (dx * sin + dy * cos) * invRy;
        const d = Math.hypot(ux, uy) - 1;
        if (d <= 0.08) {
          this.blend(px, py, c, Math.max(0, Math.min(1, (0.08 - d) / 0.14)));
        }
      }
    }
  }

  strokeEllipse(cx: number, cy: number, rx: number, ry: number, thickness: number, c: RGBA, rot = 0) {
    const steps = Math.max(40, Math.round(Math.max(rx, ry) * 2.4));
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    let px = 0;
    let py = 0;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const lx = Math.cos(a) * rx;
      const ly = Math.sin(a) * ry;
      const nx = cx + lx * cos - ly * sin;
      const ny = cy + lx * sin + ly * cos;
      if (i > 0) this.drawLine(px, py, nx, ny, thickness, c);
      px = nx;
      py = ny;
    }
  }

  drawLine(x1: number, y1: number, x2: number, y2: number, thickness: number, c: RGBA) {
    const r = Math.max(0.55, thickness * 0.5);
    const x0 = Math.max(0, Math.floor(Math.min(x1, x2) - r - 1));
    const y0 = Math.max(0, Math.floor(Math.min(y1, y2) - r - 1));
    const xMax = Math.min(this.width - 1, Math.ceil(Math.max(x1, x2) + r + 1));
    const yMax = Math.min(this.height - 1, Math.ceil(Math.max(y1, y2) + r + 1));
    const vx = x2 - x1;
    const vy = y2 - y1;
    const lenSq = vx * vx + vy * vy || 1;
    for (let py = y0; py <= yMax; py++) {
      for (let px = x0; px <= xMax; px++) {
        const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
        const dist = Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t)) - r;
        if (dist <= 0.8) {
          this.blend(px, py, c, Math.max(0, Math.min(1, 0.8 - dist)));
        }
      }
    }
  }

  fillPolygon(pts: Array<[number, number]>, c: RGBA) {
    if (pts.length < 3) return;
    let minY = this.height;
    let maxY = 0;
    for (const [, y] of pts) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const y0 = Math.max(0, Math.floor(minY));
    const y1 = Math.min(this.height - 1, Math.ceil(maxY));
    const xs: number[] = [];
    for (let py = y0; py <= y1; py++) {
      xs.length = 0;
      const sy = py + 0.5;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [x1, y1p] = pts[i];
        const [x2, y2p] = pts[j];
        if ((y1p > sy) !== (y2p > sy)) {
          xs.push(x1 + ((sy - y1p) * (x2 - x1)) / (y2p - y1p));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const startX = Math.max(0, Math.floor(xs[k]));
        const endX = Math.min(this.width - 1, Math.ceil(xs[k + 1]));
        for (let px = startX; px <= endX; px++) this.blend(px, py, c);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Valid PNG Encoder (zero external dependencies)
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

export function encodePng(surface: PixelSurface): Buffer {
  const { width, height, data } = surface;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    const srcStart = y * width * 4;
    raw.set(data.subarray(srcStart, srcStart + width * 4), rowStart + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 6; // RGBA
  const compressed = deflateSync(raw, { level: 6 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Valid GIF89a Multi-Frame Looping Animated GIF Encoder
// ---------------------------------------------------------------------------
function buildGlobalPalette(frames: PixelSurface[]): { palette: Uint8Array; mapRgb: (r: number, g: number, b: number) => number } {
  const palette = new Uint8Array(256 * 3);
  // 0..215: crisp 6x6x6 uniform RGB cube
  let idx = 0;
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        palette[idx * 3] = Math.round((r * 255) / 5);
        palette[idx * 3 + 1] = Math.round((g * 255) / 5);
        palette[idx * 3 + 2] = Math.round((b * 255) / 5);
        idx++;
      }
    }
  }
  // 216..255: 40 extra exact sampled colors from the first frame for smooth gradients & exact theme tones
  const counts = new Map<number, number>();
  const sample = frames[0].data;
  for (let i = 0; i < sample.length; i += 16) {
    const key = ((sample[i] >> 2) << 12) | ((sample[i + 1] >> 2) << 6) | (sample[i + 2] >> 2);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const topColors = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40);
  for (let k = 0; k < 40; k++) {
    const key = topColors[k]?.[0] ?? 0;
    palette[(216 + k) * 3] = ((key >> 12) & 63) * 4 + 2;
    palette[(216 + k) * 3 + 1] = ((key >> 6) & 63) * 4 + 2;
    palette[(216 + k) * 3 + 2] = (key & 63) * 4 + 2;
  }

  // Fast 15-bit RGB cache (32x32x32 = 32768 entries)
  const lut = new Int16Array(32768).fill(-1);
  const mapRgb = (r: number, g: number, b: number): number => {
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const cached = lut[key];
    if (cached >= 0) return cached;
    let best = 0;
    let bestDist = 1e9;
    for (let i = 0; i < 256; i++) {
      const dr = r - palette[i * 3];
      const dg = g - palette[i * 3 + 1];
      const db = b - palette[i * 3 + 2];
      const d = dr * dr + dg * dg + db * db;
      if (d < bestDist) {
        bestDist = d;
        best = i;
        if (d <= 6) break;
      }
    }
    lut[key] = best;
    return best;
  };
  return { palette, mapRgb };
}

function lzwEncode(indices: Uint8Array, minCodeSize = 8): Buffer {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const outBytes: number[] = [];
  let bitBuf = 0;
  let bitCount = 0;

  const emit = (code: number, size: number) => {
    bitBuf |= code << bitCount;
    bitCount += size;
    while (bitCount >= 8) {
      outBytes.push(bitBuf & 0xff);
      bitBuf >>>= 8;
      bitCount -= 8;
    }
  };

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let dict = new Map<number, number>();
  emit(clearCode, codeSize);

  let prefix = indices[0] ?? 0;
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const pairKey = (prefix << 8) | k;
    const hit = dict.get(pairKey);
    if (hit !== undefined) {
      prefix = hit;
    } else {
      emit(prefix, codeSize);
      if (nextCode < 4096) {
        dict.set(pairKey, nextCode++);
        if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        emit(clearCode, codeSize);
        dict = new Map<number, number>();
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
      }
      prefix = k;
    }
  }
  emit(prefix, codeSize);
  emit(eoiCode, codeSize);
  if (bitCount > 0) outBytes.push(bitBuf & 0xff);

  // Pack into GIF sub-blocks (max 255 bytes each) + terminator 0x00
  const chunks: Buffer[] = [Buffer.from([minCodeSize])];
  for (let i = 0; i < outBytes.length; i += 255) {
    const slice = outBytes.slice(i, i + 255);
    chunks.push(Buffer.from([slice.length, ...slice]));
  }
  chunks.push(Buffer.from([0]));
  return Buffer.concat(chunks);
}

/** Encodes an array of equal-sized frames into an infinitely looping GIF89a binary Buffer. */
export function encodeAnimatedGif(frames: PixelSurface[], delayCs = 8): Buffer {
  if (frames.length === 0) throw new Error('Animated GIF requires at least one frame.');
  const { width, height } = frames[0];
  const { palette, mapRgb } = buildGlobalPalette(frames);

  const header = Buffer.alloc(13);
  header.write('GIF89a', 0, 'ascii');
  header.writeUInt16LE(width, 6);
  header.writeUInt16LE(height, 8);
  header[10] = 0xf7; // Global Color Table flag + 8-bit color + 256 entries
  header[11] = 0;
  header[12] = 0;

  // NETSCAPE2.0 application extension for infinite looping
  const loopExt = Buffer.from([
    0x21, 0xff, 0x0b,
    0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
    0x03, 0x01, 0x00, 0x00, 0x00,
  ]);

  const parts: Buffer[] = [header, Buffer.from(palette), loopExt];
  const indices = new Uint8Array(width * height);

  for (const frame of frames) {
    // Graphic Control Extension
    const gce = Buffer.from([0x21, 0xf9, 0x04, 0x04, delayCs & 0xff, (delayCs >> 8) & 0xff, 0x00, 0x00]);
    const desc = Buffer.alloc(10);
    desc[0] = 0x2c;
    desc.writeUInt16LE(0, 1);
    desc.writeUInt16LE(0, 3);
    desc.writeUInt16LE(width, 5);
    desc.writeUInt16LE(height, 7);
    desc[9] = 0;

    const px = frame.data;
    for (let i = 0, p = 0; i < indices.length; i++, p += 4) {
      indices[i] = mapRgb(px[p], px[p + 1], px[p + 2]);
    }
    parts.push(gce, desc, lzwEncode(indices, 8));
  }

  parts.push(Buffer.from([0x3b])); // GIF Trailer
  return Buffer.concat(parts);
}
