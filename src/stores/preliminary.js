/**
 * PRELIMINARY's To assign list (v4.6.0, docs/PRELIMINARY-TAG-PLAN.html D3): every block still in
 * the placeholder's scope on the pages carrying it, newest first. The tag page's list
 * (PreliminaryAssignList) and the tag nav's count read this one store, so they always agree.
 *
 * From the scan records' transcript text and the hand corrections (lib/tag-scope.js
 * tagBlockEntries; pages with corrections come from stores/tag-scope.js scopeLines), as the Blocks
 * list of any other tag: no page is read until a block is assigned (stores/tags.js assignPreliminary).
 */

import { derived } from 'svelte/store';
import { tagIndex, tagInfo, tagBlocks } from './tags.js';
import { scopeLines } from './tag-scope.js';
import { searchRecords, libraryPageDates } from './library.js';
import { recordsForKeys, PLACEHOLDER_PROJECT } from '../lib/tags.js';
import { preliminaryEntriesOf } from '../lib/preliminary.js';

/** The blocks to assign: tagBlockEntries() entries for `preliminary`, every line kept. */
export const preliminaryEntries = derived(
  [tagIndex, searchRecords, tagInfo, tagBlocks, scopeLines, libraryPageDates],
  ([$index, $records, $info, $blocks, $lines, $dates]) => {
    const keys = $index.get(PLACEHOLDER_PROJECT);
    if (!keys || !keys.length) return [];
    return preliminaryEntriesOf(recordsForKeys(keys, $records), { info: $info, blocks: $blocks, scopeLines: $lines, dates: $dates });
  }
);

/** How many blocks are still to assign (the tag nav's badge). */
export const preliminaryToAssign = derived(preliminaryEntries, ($e) => $e.length);
