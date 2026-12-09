<!--
  ClaudeSettings.svelte: Settings → Claude (v4.0.0, V4-16; the switch was under Data folder). The
  setting is still `allowClaudeEdits` (stores/settings.js); while it is on, main runs the local endpoint
  that the smartpen-bridge MCP's edit_transcript posts to (docs/MCP-WRITE-SPEC.md). v4.11.0: a second switch,
  `allowClaudeProjectDetails`, for set_tag_details (a project's details); the endpoint runs while either is on.
-->
<script>
  import { allowClaudeEdits, allowClaudeProjectDetails } from '$stores/settings.js';

  $: anyOn = $allowClaudeEdits || $allowClaudeProjectDetails;
  $: stateText = !anyOn
    ? 'Off: Claude can read your pages, never change them.'
    : `On: Claude can ${[$allowClaudeEdits && 'correct saved transcripts', $allowClaudeProjectDetails && 'fill in project details']
      .filter(Boolean).join(' and ')} while the app is open.`;
</script>

<p class="state" class:on={anyOn}>{stateText}</p>

<label class="check">
  <input type="checkbox" bind:checked={$allowClaudeEdits} />
  Allow Claude to edit transcripts
</label>
<p class="hint">
  Lets the smartpen-bridge MCP (registered with <code>SMARTPEN_MCP_WRITES=1</code>) correct a page's saved
  transcript through this app while it is open: wording, indent, order, missing lines. Never ink or task
  state. Refused on a page you are editing; each edit can be undone, and each one shows a message with
  Open. Off = read-only.
</p>
<label class="check second">
  <input type="checkbox" bind:checked={$allowClaudeProjectDetails} />
  Allow Claude to fill in project details
</label>
<p class="hint">
  Lets the same MCP set a project tag's name, client, active, job and aliases (Manage tags → Details), for
  project numbers already tagged here. Never a person or topic, never PRELIMINARY, never a page's tags. Each
  change shows a message with Undo.
</p>

<style>
  .state {
    margin: 0 0 12px;
    padding: 8px 10px;
    border-radius: 6px;
    font-size: 0.85rem;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    color: var(--text-secondary);
  }
  .state.on { border-color: var(--selected-line); color: var(--text-primary); }
  .check.second { margin-top: 16px; }
  .check { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; cursor: pointer; }
  .hint { margin: 8px 0 0; font-size: 0.78rem; line-height: 1.45; color: var(--text-secondary); }
  .hint code { background: rgba(255, 255, 255, 0.06); padding: 1px 4px; border-radius: 3px; font-size: 0.9em; }
</style>
