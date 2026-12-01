<!--
  SketchStyleSettings.svelte — how sketch strokes are rendered.

  Controls the pressure → thickness mapping applied to every stroke flagged as a
  sketch (canvas header → "Mark as Sketch"). This is a display preference, so it
  restyles the whole notebook at once and never touches what is on disk.

  The live preview is the point of this panel: min/max/response are hard to reason
  about numerically but obvious to see, so every control redraws a synthetic
  stroke whose pressure ramps up, spikes, and tails off.
-->
<script>
  import {
    sketchProfile,
    sketchPresets,
    sketchPresetName,
    sketchProfileSummary,
    applySketchPreset,
    updateSketchProfile,
    resetSketchProfile,
    sketchStrokeCount
  } from '$stores';
  import SketchPreview from './SketchPreview.svelte';
  import SketchCalibration from './SketchCalibration.svelte';

  $: minWidth = $sketchProfile.minWidth;
  $: maxWidth = $sketchProfile.maxWidth;

  /** Keep min ≤ max while dragging, without the sliders fighting each other. */
  function onMinWidth(event) {
    const value = Number(event.currentTarget.value);
    updateSketchProfile({ minWidth: value, maxWidth: Math.max(value, maxWidth) });
  }

  function onMaxWidth(event) {
    const value = Number(event.currentTarget.value);
    updateSketchProfile({ maxWidth: value, minWidth: Math.min(value, minWidth) });
  }

  /**
   * The response slider runs "Brush ← → Pencil" left-to-right, which is inverted
   * from gamma (low gamma = broadens readily = brush). Exposing gamma raw would
   * make the useful direction unguessable.
   */
  $: responseValue = $sketchProfile.gamma;
</script>

<div class="sketch-settings">
  <div class="summary-row">
    <span class="summary">{$sketchProfileSummary}</span>
    {#if $sketchStrokeCount > 0}
      <span class="count">{$sketchStrokeCount} Pressure ink stroke{$sketchStrokeCount !== 1 ? 's' : ''} loaded</span>
    {/if}
  </div>

  <SketchPreview />

  <div class="presets">
    {#each sketchPresets as preset (preset.name)}
      <button
        class="preset-btn"
        class:active={$sketchPresetName === preset.name}
        on:click={() => applySketchPreset(preset.name)}
        title={preset.description}
      >
        {preset.label}
      </button>
    {/each}
  </div>

  <div class="control">
    <label for="sketch-min-width">
      Thinnest <span class="value">{minWidth.toFixed(2)} mm</span>
    </label>
    <input
      type="range"
      id="sketch-min-width"
      min="0.1" max="3" step="0.05"
      value={minWidth}
      on:input={onMinWidth}
    />
  </div>

  <div class="control">
    <label for="sketch-max-width">
      Thickest <span class="value">{maxWidth.toFixed(2)} mm</span>
    </label>
    <input
      type="range"
      id="sketch-max-width"
      min="0.1" max="6" step="0.05"
      value={maxWidth}
      on:input={onMaxWidth}
    />
  </div>

  <div class="control">
    <label for="sketch-gamma">
      Response <span class="value">{responseValue < 0.9 ? 'Brush' : responseValue > 1.2 ? 'Pencil' : 'Linear'} ({responseValue.toFixed(2)})</span>
    </label>
    <input
      type="range"
      id="sketch-gamma"
      min="0.4" max="2.5" step="0.05"
      value={responseValue}
      on:input={(e) => updateSketchProfile({ gamma: Number(e.currentTarget.value) })}
    />
    <p class="control-hint">
      Left broadens readily with light pressure (brush); right stays thin until you
      press hard (pencil).
    </p>
  </div>

  <div class="control">
    <label for="sketch-smoothing">
      Spike smoothing <span class="value">{$sketchProfile.smoothing <= 1 ? 'off' : `${$sketchProfile.smoothing} dots`}</span>
    </label>
    <input
      type="range"
      id="sketch-smoothing"
      min="0" max="15" step="1"
      value={$sketchProfile.smoothing}
      on:input={(e) => updateSketchProfile({ smoothing: Number(e.currentTarget.value) })}
    />
    <p class="control-hint">
      Averages pressure over neighbouring points, so a sudden jab widens the line
      gradually instead of bulging.
    </p>
  </div>

  <div class="control">
    <label for="sketch-slew">
      Max change per point <span class="value">{$sketchProfile.slewLimit <= 0 ? 'unlimited' : `${$sketchProfile.slewLimit.toFixed(2)} mm`}</span>
    </label>
    <input
      type="range"
      id="sketch-slew"
      min="0" max="1" step="0.02"
      value={$sketchProfile.slewLimit}
      on:input={(e) => updateSketchProfile({ slewLimit: Number(e.currentTarget.value) })}
    />
  </div>

  <SketchCalibration />


  <button class="btn btn-secondary" on:click={resetSketchProfile}>↺ Reset to defaults</button>

  <p class="hint">
    Applies to strokes with <strong>Pressure ink</strong> ticked on the Editor's bottom bar.
    Everything else renders as a uniform line.
  </p>
</div>

<style>
  .sketch-settings {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .summary-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
    flex-wrap: wrap;
  }

  .summary {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text-primary, #eee);
  }

  .count {
    font-size: 0.72rem;
    color: var(--text-secondary, #a0a0a0);
  }

  .presets {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .preset-btn {
    flex: 1 1 auto;
    padding: 5px 10px;
    font-size: 0.75rem;
    font-weight: 500;
    border: 1px solid var(--border, #333);
    border-radius: 4px;
    background: var(--bg-tertiary, #2a2a3e);
    color: var(--text-primary, #eee);
    cursor: pointer;
  }

  .preset-btn:hover {
    border-color: #7c5cff;
  }

  .preset-btn.active {
    background: #7c5cff;
    border-color: #7c5cff;
    color: white;
  }

  .control {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .control label {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
    font-size: 0.78rem;
    color: var(--text-secondary, #a0a0a0);
  }

  .control .value {
    font-variant-numeric: tabular-nums;
    color: var(--text-primary, #eee);
    font-weight: 600;
  }

  .control input[type='range'] {
    width: 100%;
    accent-color: #7c5cff;
  }

  .control-hint,
  .hint {
    font-size: 0.72rem;
    color: var(--text-secondary, #a0a0a0);
    margin: 0;
    line-height: 1.4;
  }

</style>
