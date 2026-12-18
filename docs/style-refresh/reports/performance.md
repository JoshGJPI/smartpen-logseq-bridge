# Performance review: Library, tag pages, start (2026-12-17)

Measured in the built app on an invented library of 446 pages, 446,000 strokes, 413 MB, at 1500 × 900; old and new code
built side by side, same steps. Files were already in Windows' file cache, so a first start after a reboot gains more.

| What | Before | After |
|---|---|---|
| Reload, until the app is still | 1,260 ms | 400 ms |
| Library home, all thumbnails in | 1,010 ms | 200 ms |
| Elements on the Library home | 18,600 to 24,600 | about 610 |
| Tags as cards | 340 ms | 110 ms |
| Project page opens (first frame) | 290 ms | 110 ms |
| A 144-page notebook, thumbnails in | 1,230 ms | 270 ms |
| The same, window frozen | 770 ms | 55 ms |
| Reading one page of 1,000 strokes | 45 ms | 8 ms |

## What was slow, and the change

1. **Thumbnails were full-detail drawings**: about 400 KB and 1,000 elements each. All the ink is now one simplified path
   (`lib/viewer/page-svg.js` `simplifyLine`, 0.2 px tolerance), about 40 KB here. 1,000 are kept instead of 150.
2. **A page crossed to the window as an object**, copied point by point through the context bridge. It crosses as text now
   (`storage:getPageText`, `local-store.js` `getPage()`), so the reader, Timeline, Editor and tag filter gain too.
3. **Every start read every page file.** `electron/scan-cache.cjs` keeps the scan records in `<userData>/scan-cache/` and
   reads only files whose time or size changed. Never in the data folder; safe to delete; emptied by itself when the code
   that builds the records changes. Both Rescan buttons read everything again.

## Left alone

- **Tasks** is the slowest view left: 110 ms with 447 tasks, about 1.5 s with several thousand, as it draws every row.
- Saving still sends the page as an object (one page at a time, so about 45 ms each).
- Thumbnails are drawn again after each start (about 10 ms each, only those on screen).
- The slice 6 notes on one watcher per tile and scope worked out twice: too small to see here.
