<!--
  SketchCalibration.svelte — the collapsed "Pen calibration" section of the
  Pressure ink settings: force floor / ceiling and the no-pressure-data width.
-->
<script>
  import { sketchProfile, updateSketchProfile } from '$stores';
</script>

  <details class="advanced">
    <summary>Pen calibration</summary>
    <p class="control-hint">
      The force range your pen actually produces. Anything at or below the floor
      draws at the thinnest width, at or above the ceiling at the thickest. If your
      Pressure ink comes out uniformly thin or uniformly fat, narrow this band around
      the range you really use.
    </p>

    <div class="control">
      <label for="sketch-floor">
        Force floor <span class="value">{$sketchProfile.pressureFloor}</span>
      </label>
      <input
        type="range"
        id="sketch-floor"
        min="0" max="1000" step="10"
        value={$sketchProfile.pressureFloor}
        on:input={(e) => updateSketchProfile({ pressureFloor: Number(e.currentTarget.value) })}
      />
    </div>

    <div class="control">
      <label for="sketch-ceil">
        Force ceiling <span class="value">{$sketchProfile.pressureCeil}</span>
      </label>
      <input
        type="range"
        id="sketch-ceil"
        min="10" max="2000" step="10"
        value={$sketchProfile.pressureCeil}
        on:input={(e) => updateSketchProfile({ pressureCeil: Number(e.currentTarget.value) })}
      />
    </div>

    <div class="control">
      <label for="sketch-flat">
        Width without pressure data <span class="value">{$sketchProfile.flatWidth.toFixed(2)} mm</span>
      </label>
      <input
        type="range"
        id="sketch-flat"
        min="0.1" max="3" step="0.05"
        value={$sketchProfile.flatWidth}
        on:input={(e) => updateSketchProfile({ flatWidth: Number(e.currentTarget.value) })}
      />
      <p class="control-hint">
        Used for pages saved before this app recorded pen pressure — there is no
        force data to vary, so they draw at one width.
      </p>
    </div>
  </details>

<style>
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

  .control-hint {
    font-size: 0.72rem;
    color: var(--text-secondary, #a0a0a0);
    margin: 0;
    line-height: 1.4;
  }

  .advanced {
    border-top: 1px solid var(--border, #333);
    padding-top: 8px;
  }

  .advanced summary {
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--text-primary, #eee);
    cursor: pointer;
    margin-bottom: 6px;
  }

  .advanced .control {
    margin-top: 8px;
  }
</style>
