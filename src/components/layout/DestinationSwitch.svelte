<!--
  DestinationSwitch.svelte: the header's "where" (v4.0.0, V4-23): Library · Timeline · Editor · Sheets · Tasks, as text tabs
  (Field Book). Every route goes through navigateTo (stores/viewer.js), which asks before dropping unsaved transcript
  edits. Clicking Library while in the Library goes home (`onHome`, App's BookViewer).
  Clicking Sheets while a sheet is open goes to the list of sheets.
  Tasks opens Library › Tasks (openLibraryView, which asks the same way) and carries the open count, TODO and WAITING
  (V4-12); while it shows, Library isn't the one lit. Ctrl 1 / 2 / 3 / 4 (App.svelte) match the order.
-->
<script>
  import { destination, navigateTo, libraryView, openLibraryView, viewerSelection } from '$stores';
  import { openTaskCount, taskCountsStore } from '$stores/tasks.js';
  import { openSheetId } from '$stores/sheets.js';
  import { openTasksTitle } from '$lib/tasks.js';
  import { DESTINATIONS, DESTINATION_LABELS } from '$lib/navigation.js';
  import TextTabs from '../ui/TextTabs.svelte';

  /** Library home (App passes BookViewer's goHome). */
  export let onHome = () => {};

  $: tasksHere = $destination === 'library' && !$viewerSelection && $libraryView?.kind === 'tasks';
  $: items = [
    ...DESTINATIONS.map((dest, i) => ({
      id: dest,
      label: DESTINATION_LABELS[dest],
      title: dest === 'library' && $destination === 'library' ? 'Library home (Ctrl 1)' : `${DESTINATION_LABELS[dest]} (Ctrl ${i + 1})`
    })),
    // "15 open: 12 TODO · 3 WAITING"
    { id: 'tasks', label: 'Tasks', badge: $openTaskCount, badgeLabel: `${$openTaskCount} open`, title: openTasksTitle($taskCountsStore) }
  ];

  function select(id) {
    if (id === 'tasks') openLibraryView({ kind: 'tasks' });
    else if (id === 'library' && $destination === 'library') onHome();
    else if (id === 'sheets' && $destination === 'sheets') openSheetId.set(null);
    else navigateTo(id);
  }
</script>

<TextTabs kind="nav" label="Destination" {items} value={tasksHere ? 'tasks' : $destination} onSelect={select} />
