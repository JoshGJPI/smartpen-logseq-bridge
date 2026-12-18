<!--
  SketchPreview.svelte — the live preview ribbon in Settings → Pressure ink.

  Draws a synthetic stroke (pressure ramps up, spikes, tails off) through the
  current sketch profile, so every control in SketchStyleSettings visibly acts.
-->
<script>
  import { sketchProfile } from '$stores';
  import { widthsForPressures } from '$lib/sketch-width.js';

  /**
   * Synthetic force series for the preview: a gentle start, a firm middle, an
   * abrupt spike (so the smoothing/spike controls visibly do something), then a
   * taper off the end.
   */
  const PREVIEW_PRESSURES = (() => {
    const out = [];
    const n = 120;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      // Base arc from light to firm and back.
      let f = 120 + 620 * Math.sin(Math.PI * t);
      // A deliberate spike at ~62% — the thing "max thickness" and "spike
      // smoothing" exist to tame.
      if (i > n * 0.60 && i < n * 0.66) f = 1000;
      out.push(f);
    }
    return out;
  })();

  const PREVIEW_W = 320;
  const PREVIEW_H = 64;

  // Rebuilt whenever the profile changes.
  $: previewWidths = widthsForPressures(PREVIEW_PRESSURES, $sketchProfile);

  /**
   * The preview is drawn as a filled ribbon rather than a stroked path: a single
   * SVG path cannot vary its stroke-width, which is the same constraint the
   * canvas renderer works around by splitting into runs. A ribbon shows the
   * envelope exactly and needs one path.
   */
  $: previewPath = (() => {
    const n = previewWidths.length;
    if (n < 2) return '';

    const pad = 8;
    const usableW = PREVIEW_W - pad * 2;
    const midY = PREVIEW_H / 2;
    // mm → preview px. Scaled so the widest configurable line still fits.
    const pxPerMm = 7;

    const top = [];
    const bottom = [];
    for (let i = 0; i < n; i++) {
      const x = pad + (usableW * i) / (n - 1);
      // A shallow wave so the ribbon reads as a pen stroke, not a bar chart.
      const y = midY + Math.sin((i / (n - 1)) * Math.PI * 1.4) * 8;
      const half = (previewWidths[i] * pxPerMm) / 2;
      top.push(`${x.toFixed(1)} ${(y - half).toFixed(1)}`);
      bottom.push(`${x.toFixed(1)} ${(y + half).toFixed(1)}`);
    }
    bottom.reverse();
    return `M ${top.join(' L ')} L ${bottom.join(' L ')} Z`;
  })();
</script>

  <svg
    class="preview"
    viewBox="0 0 {PREVIEW_W} {PREVIEW_H}"
    width="100%"
    height={PREVIEW_H}
    role="img"
    aria-label="Preview of the current Pressure ink line thickness"
  >
    <path d={previewPath} fill="currentColor" />
  </svg>

<style>
  .preview {
    display: block;
    background: var(--paper);
    border-radius: var(--radius);
    /* The ribbon fills with currentColor so the ink reads as ink on the white
       preview card regardless of the surrounding theme. */
    color: var(--text);
  }
</style>
