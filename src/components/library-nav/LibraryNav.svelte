<!--
  LibraryNav.svelte — the Library's left-panel tab (id 'contents'), which
  follows the Library view on the right (v3.14.0): the Tasks view's groups
  beside Tasks, every tag beside a tag's page, Untagged, the tag manager or the
  suggestions queue, and the notebook contents everywhere else (home, a
  notebook's pages, the reader). While a page or a notebook's page grid is open the contents are that notebook's pages
  (PagesPanel, Field Book slice 4); with none open, every notebook (LibraryContents). `libraryNavKind()` decides; LeftPanel uses the
  same answer for the tab's label.
-->
<script>
  import { libraryView, viewerSelection, libraryNotebook } from '$stores';
  import { libraryNavKind } from '$lib/left-panel.js';
  import LibraryContents from '../saved-pages/LibraryContents.svelte';
  import PagesPanel from './PagesPanel.svelte';
  import TaskGroupNav from './TaskGroupNav.svelte';
  import TagNav from './TagNav.svelte';

  $: kind = libraryNavKind($libraryView, !!$viewerSelection);
</script>

{#if kind === 'tasks'}
  <TaskGroupNav />
{:else if kind === 'tags'}
  <TagNav view={$libraryView} />
{:else if $viewerSelection || $libraryNotebook}
  <PagesPanel />
{:else}
  <LibraryContents />
{/if}
