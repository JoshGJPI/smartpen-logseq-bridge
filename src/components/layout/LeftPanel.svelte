<!--
  LeftPanel.svelte - Data explorer with a single row of tabs.

  Was two nested tab levels (Data Explorer / Activity Log, then Strokes /
  Transcription / Saved Pages). The log moved to Settings → Maintenance (then Troubleshooting) in
  v2.7, which left the outer level switching between one thing, so it went and
  the inner row became the navigation.

  Tab ids are unchanged from the nested version — `setActiveTab('transcription')`
  is called from elsewhere (ActionBar, after a transcription run) and renaming
  ids for a label change would be churn with a chance of a silent miss.

  Collapsible (reading-first package B): a chevron, Ctrl L or the `[` key (App.svelte)
  folds the panel to a ~48 px rail. The rail keeps what a hidden panel would
  lose: an expand chevron, one icon per tab (click = expand and select) and the
  Transcripts badge. The tab content is not mounted while collapsed.

  Contextual (package C): the tabs follow the destination on the right
  (lib/left-panel.js CONTEXT_TABS): Library → Contents,
  Editor → Strokes, Transcripts (review; the Editor's only since
  v3.14.0), Pages. The Library's one tab follows its view (v3.14.0, LibraryNav):
  Contents, or Tags beside a tag's page. Since v4.0.0 (V4-23) a destination with
  one tab shows its label as a panel heading ("Contents") instead of a one-tab
  strip (lib/left-panel.js panelUsesHeading); tab ids are unchanged.
  The Search tab (v4.1.0, search/PanelSearch.svelte) joins the
  tabs while it is open (the header's "See all", Ctrl+Shift+F) and leaves on
  its Close, so the Library shows a tab row only meanwhile.
  The Editor (Field Book) always shows the rail, with its tab's content beside it when open. Closed is its default,
  remembered apart from the other views (stores/left-panel.js), so the canvas has the room.
  Beside an open sheet: Add and On this sheet (docs/SHEETS-SPEC.md).
  Full-width views (Field Book): the Timeline, Tasks and the list of sheets have no panel; App mounts
  this one there only while a search is open, with Search as its one tab
  (lib/left-panel.js frameFor, which also picks the tab shown). Notebook names and volume routing (the old Books tab) are
  in Settings → Notebooks.
-->
<script>
  import StrokeList from '../strokes/StrokeList.svelte';
  import SavedPagesTab from '../saved-pages/SavedPagesTab.svelte';
  import LibraryNav from '../library-nav/LibraryNav.svelte';
  import TranscriptsPanel from '../transcription/TranscriptsPanel.svelte';
  import PanelSearch from '../search/PanelSearch.svelte';
  import SheetAddPanel from '../sheets/SheetAddPanel.svelte';
  import SheetItemsPanel from '../sheets/SheetItemsPanel.svelte';
  import PanelCollapseButton from './PanelCollapseButton.svelte';
  import TextTabs from '../ui/TextTabs.svelte';
  import Resizer from '../ui/Resizer.svelte';
  import Icon from '../ui/Icon.svelte';
  import { frameFor, libraryNavKind, LIBRARY_NAV_LABELS, panelUsesHeading } from '$lib/left-panel.js';

  import {
    activeTab, setActiveTab, pageTranscriptionCount, destination,
    leftPanelCollapsed, toggleLeftPanel, revealLeftPanel, libraryView, libraryNotebook, viewerSelection, panelSearch
  } from '$stores';

  import { openSheetId, sheet } from '$stores/sheets.js';

  let asideEl;

  // `icon`: a ui/Icon name, for the rail.
  const TAB_META = {
    strokes: { label: 'On canvas', icon: 'pages' },
    transcription: { label: 'Transcripts', icon: 'lines' },
    'saved-pages': { label: 'Pages', icon: 'book' },
    contents: { label: 'Contents', icon: 'book' },
    'sheet-add': { label: 'Add', icon: 'plus' },
    'sheet-items': { label: 'On this sheet', icon: 'pages' },
    search: { label: 'Search', icon: 'search' }
  };

  // The Library's tab follows its view (v3.14.0): Contents or Tags.
  $: navKind = libraryNavKind($libraryView, !!$viewerSelection);
  $: contentsLabel = navKind === 'contents' && ($viewerSelection || $libraryNotebook) ? 'Pages' : LIBRARY_NAV_LABELS[navKind];
  $: frame = frameFor({ destination: $destination, view: $libraryView, pageOpen: !!$viewerSelection, search: $panelSearch.open, activeTab: $activeTab, sheetOpen: $openSheetId !== null });
  $: shownTab = frame.tab;
  $: tabs = frame.tabs.map((id) => ({ id, ...TAB_META[id], ...(id === 'contents' ? { label: contentsLabel } : {}),
    ...(id === 'sheet-items' ? { badge: $sheet?.items.length, badgeLabel: `${$sheet?.items.length} on the sheet` } : {}) }));
  $: inEditor = $destination === 'editor';
  // The Editor's rail is its tab row, so the open tab is named by a heading there.
  $: heading = inEditor || panelUsesHeading(frame.tabs) ? tabs.find((t) => t.id === shownTab) : null;

  const railLabel = (tab, toReview) => (tab.id === 'transcription' && toReview > 0 ? `${tab.label} (${toReview} to review)` : tab.label);
</script>

<aside class="left-panel panel" class:collapsed={$leftPanelCollapsed} class:with-rail={inEditor} bind:this={asideEl}>
  {#if inEditor}
    <!-- The Editor's rail never goes away: an icon opens its tab beside the canvas, the open one's closes it again. -->
    <div class="rail" role="group" aria-label="Panels">
      {#each tabs as tab (tab.id)}
        {@const open = !$leftPanelCollapsed && shownTab === tab.id}
        <button
          class="rail-btn"
          class:active={open}
          aria-expanded={open}
          aria-label={railLabel(tab, $pageTranscriptionCount)}
          title={open ? `Close ${tab.label}  (Ctrl L or [ )` : tab.label}
          on:click={() => (open ? toggleLeftPanel() : revealLeftPanel(tab.id))}
        >
          <Icon name={tab.icon} size={20} />
          <!-- A finished MyScript run stays visible with the panel closed. -->
          {#if tab.id === 'transcription' && $pageTranscriptionCount > 0}
            <span class="rail-badge">{$pageTranscriptionCount}</span>
          {/if}
        </button>
      {/each}
    </div>
  {:else if $leftPanelCollapsed}
    <div class="rail" role="tablist" aria-label="Panel tabs (collapsed)" aria-orientation="vertical">
      <button
        class="rail-btn rail-chevron"
        on:click={toggleLeftPanel}
        title="Expand the panel  (Ctrl L or [ )"
        aria-label="Expand the panel"
        aria-expanded="false"
      ><Icon name="show" /></button>
      {#each tabs as tab (tab.id)}
        <button
          class="rail-btn"
          class:active={shownTab === tab.id}
          role="tab"
          aria-selected={shownTab === tab.id}
          aria-label={tab.label}
          title={tab.label}
          on:click={() => revealLeftPanel(tab.id)}
        ><Icon name={tab.icon} size={20} /></button>
      {/each}
    </div>
  {/if}

  {#if !$leftPanelCollapsed}
  <div class="panel-body">
    <Resizer id={inEditor ? 'left-editor' : 'left-reading'} label="the panel" at="top:0; bottom:0; right:2px;"
      measure={() => asideEl.offsetWidth} room={() => window.innerWidth * 0.6} />
    {#if heading}
      <div class="panel-heading">
        <h2>{heading.label}</h2>
        <PanelCollapseButton />
      </div>
    {:else}
    <div class="panel-tabs">
      <TextTabs size="panel" label="Panel tabs" value={shownTab} onSelect={setActiveTab} items={tabs} />
      <PanelCollapseButton />
    </div>
    {/if}

    <div class="tab-content">
      {#if shownTab === 'strokes'}
        <StrokeList />
      {:else if shownTab === 'transcription'}
        <TranscriptsPanel />
      {:else if shownTab === 'saved-pages'}
        <SavedPagesTab />
      {:else if shownTab === 'contents'}
        <LibraryNav />
      {:else if shownTab === 'sheet-add'}
        <SheetAddPanel />
      {:else if shownTab === 'sheet-items'}
        <SheetItemsPanel />
      {:else if shownTab === 'search'}
        <PanelSearch />
      {/if}
    </div>
  </div>
  {/if}
</aside>

<style>
  .left-panel {
    position: relative;
    display: flex;
    flex-direction: column;
    /* Fills the grid row (App.svelte pins it to minmax(0, 1fr)) instead of
       guessing the header's height, which now changes with the capture bar. */
    min-height: 0;
    max-height: 100%;
    overflow: hidden;
    gap: 0;
    padding: 6px 16px 12px;
    border-right: 1px solid var(--rule);
  }

  /* ~48 px rail: the grid column (App.svelte) sets the width, this trims the
     panel's padding to fit. */
  .left-panel.collapsed {
    padding: 8px 0;
  }

  .panel-body { flex: 1; display: flex; flex-direction: column; min-width: 0; min-height: 0; }

  /* The Editor: the rail, then the open tab. */
  .left-panel.with-rail { flex-direction: row; padding: 0; }
  .with-rail .rail { flex: none; width: 47px; padding-top: 6px; }
  .with-rail .rail-btn { height: 38px; }
  .with-rail .panel-body { padding: 0 14px 12px; border-left: 1px solid var(--rule); }

  .rail {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
  }

  .rail-btn {
    position: relative;
    height: 36px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    border: none;
    color: var(--text-soft);
    cursor: pointer;
  }

  .rail-btn:hover {
    color: var(--text);
    background: var(--hover);
  }

  /* The selected tab, as in the expanded row: the orange mark, at the side here. */
  .rail-btn.active {
    color: var(--text);
    background: var(--select);
    box-shadow: inset 3px 0 0 var(--cover);
  }

  .rail-btn:focus-visible { outline-offset: -2px; }

  .rail-chevron {
    margin-bottom: 4px;
  }

  .rail-badge {
    position: absolute;
    top: 0;
    right: 4px;
    min-width: 17px;
    padding: 0 4px;
    border-radius: 9px;
    background: var(--attention);
    color: var(--paper);
    font-size: 12px;
    font-weight: 600;
    line-height: 17px;
  }

  .panel-tabs,
  .panel-heading {
    flex: none;
    display: flex;
    align-items: center;
    min-height: 38px;
    margin-bottom: 10px;
    border-bottom: 1px solid var(--rule);
  }

  .panel-heading h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
    line-height: 1.3;
  }

  .tab-content {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    /* Children handle their own overflow. */
  }
</style>
