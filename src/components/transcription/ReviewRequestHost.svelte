<!--
  ReviewRequestHost.svelte: the Edit transcript dialog for a page asked for through stores/review-request.js.
  Mounted once in App, outside every view: the Timeline's live pen window goes when the pen disconnects,
  and a dialog inside it would go too, with its edits.
-->
<script>
  import { onMount } from 'svelte';
  import { get } from 'svelte/store';
  import ReviewEditorHost from './ReviewEditorHost.svelte';
  import { reviewRequest } from '$stores/review-request.js';
  import { pageTranscriptions } from '$stores/transcription.js';

  let host;
  let last = get(reviewRequest).n;

  onMount(() => reviewRequest.subscribe(({ pageKey, n }) => {
    if (n <= last) return;
    last = n;
    const waiting = get(pageTranscriptions).get(pageKey);
    if (waiting) host.open({ ...waiting, pageKey }); // saved or discarded since: nothing to review
  }));
</script>

<ReviewEditorHost bind:this={host} />
