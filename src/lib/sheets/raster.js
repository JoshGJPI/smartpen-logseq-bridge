/** The sheet's SVG drawn into a PNG, band by band (needs a browser's canvas). The pixels are packed by png.js. */
import { encodePng } from './png.js';

/** Pixels in a band at most. */
const BAND_PIXELS = 8e6;

/**
 * @param {string} svg  of sheetSvgFile() with `px`
 * @param {{ w: number, h: number, dpi: number, transparent?: boolean, onProgress?: (done: number) => void }} o
 * @returns {Promise<Uint8Array>}
 */
export async function svgToPng(svg, { w, h, dpi, transparent = false, onProgress }) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const bandRows = Math.max(1, Math.min(h, Math.floor(BAND_PIXELS / w)));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = bandRows;
    // Its pixels are read back every time, so it is drawn by the processor.
    const ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: transparent });
    if (!ctx) throw new Error('there is not enough memory for this size');
    const band = async (y, rows) => {
      await new Promise((done) => { setTimeout(done); }); // the window stays alive
      ctx.clearRect(0, 0, w, bandRows);
      ctx.drawImage(img, 0, -y, w, h);
      return ctx.getImageData(0, 0, w, rows).data;
    };
    return await encodePng({ w, h, dpi, transparent, band, bandRows, onProgress });
  } finally {
    URL.revokeObjectURL(url);
  }
}
