/**
 * search-context — everything `runSearch()` (lib/global-search.js) reads besides the query, as one
 * derived store (v4.1.0), so the header dropdown (SearchField) and the panel's Search tab (PanelSearch)
 * search the same index with the same tags, dates and notebooks. Metadata only: the scan records'
 * index, the filtered capture-date index, the tags sidecar and the block-scope lines.
 */
import { derived } from 'svelte/store';
import { globalSearchIndex, searchRecords, searchDates, notebookNames } from './library.js';
import { tagStatsList, pageTags, tagInfo, tagBlocks } from './tags.js';
import { scopeLines } from './tag-scope.js';
import { timelineIndexFiltered } from './timeline.js';

export const searchContext = derived(
  [globalSearchIndex, notebookNames, timelineIndexFiltered, searchDates, searchRecords,
    tagStatsList, pageTags, tagInfo, tagBlocks, scopeLines],
  ([index, notebooks, timeline, dates, records, tags, $pageTags, info, blocks, $scopeLines]) => ({
    index, notebooks, timeline, dates, records, tags, pageTags: $pageTags, info, blocks, scopeLines: $scopeLines
  })
);
