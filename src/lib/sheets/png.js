/**
 * Writing a PNG a few rows at a time (pure; no canvas). A 24 × 36 sheet at 600 dots per inch is 311 million pixels, more than
 * a canvas can hold, so raster.js draws it in bands and hands their pixels here. Black ink needs one byte a pixel, or two
 * with transparent paper.
 */
export const DPI_CHOICES = Object.freeze([100, 150, 200, 300, 400, 600]);
export const DEFAULT_DPI = 300;
/** What programs still open without trouble. */
export const MAX_PIXELS = 320e6;
export const MAX_SIDE = 30000;

/** `{ w, h, ok }`: a picture's size in pixels for an area in inches. */
export function pixelSize({ w, h }, dpi) {
  // Rounded up, so a line at the edge isn't cut; a hair over a whole number is that number.
  const px = { w: Math.max(1, Math.ceil(w * dpi - 1e-3)), h: Math.max(1, Math.ceil(h * dpi - 1e-3)) };
  return { ...px, ok: px.w <= MAX_SIDE && px.h <= MAX_SIDE && px.w * px.h <= MAX_PIXELS };
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(...parts) {
  let c = 0xffffffff;
  for (const p of parts) for (let i = 0; i < p.length; i++) c = CRC[(c ^ p[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Uint8Array.from(type, (ch) => ch.charCodeAt(0));
  const out = new Uint8Array(12 + data.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  out.set(name, 4);
  out.set(data, 8);
  v.setUint32(8 + data.length, crc32(name, data));
  return out;
}

function numbers(length, fill) {
  const out = new Uint8Array(length);
  fill(new DataView(out.buffer));
  return out;
}

/** Rows of a canvas's RGBA as PNG rows: a filter byte (none), then gray, or black with its alpha. */
export function rowsOf(rgba, w, transparent) {
  const h = rgba.length / 4 / w;
  const each = transparent ? 2 : 1;
  const out = new Uint8Array(h * (1 + w * each));
  let o = 0;
  let i = 0;
  for (let y = 0; y < h; y++) {
    o++;
    for (let x = 0; x < w; x++, i += 4) {
      if (transparent) o++; // black
      out[o++] = transparent ? rgba[i + 3] : rgba[i];
    }
  }
  return out;
}

/**
 * @param {{ w: number, h: number, dpi: number, transparent?: boolean, band: (y: number, rows: number) => Uint8ClampedArray|Promise<Uint8ClampedArray>,
 *   bandRows?: number, onProgress?: (done: number) => void }} o  `band`: the RGBA of those rows; `done` 0 to 1
 * @returns {Promise<Uint8Array>}
 */
export async function encodePng({ w, h, dpi, transparent = false, band, bandRows = 256, onProgress = () => {} }) {
  const packer = new CompressionStream('deflate');
  const writer = packer.writable.getWriter();
  const parts = [
    Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
    chunk('IHDR', numbers(13, (v) => {
      v.setUint32(0, w);
      v.setUint32(4, h);
      v.setUint8(8, 8);
      v.setUint8(9, transparent ? 4 : 0);
    })),
    // Dots per meter: what makes it come in at its true size.
    chunk('pHYs', numbers(9, (v) => {
      v.setUint32(0, Math.round(dpi / 0.0254));
      v.setUint32(4, Math.round(dpi / 0.0254));
      v.setUint8(8, 1);
    }))
  ];
  const feed = async () => {
    try {
      for (let y = 0; y < h; y += bandRows) {
        const rows = Math.min(bandRows, h - y);
        await writer.write(rowsOf(await band(y, rows), w, transparent));
        onProgress((y + rows) / h);
      }
      await writer.close();
    } catch (err) {
      await writer.abort(err).catch(() => {});
      throw err;
    }
  };
  const collect = async () => {
    const reader = packer.readable.getReader();
    for (let r = await reader.read(); !r.done; r = await reader.read()) parts.push(chunk('IDAT', r.value));
  };
  const [fed, collected] = await Promise.allSettled([feed(), collect()]);
  for (const r of [fed, collected]) if (r.status === 'rejected') throw r.reason;
  parts.push(chunk('IEND', new Uint8Array(0)));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
