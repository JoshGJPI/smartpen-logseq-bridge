# SmartPen-LogSeq Bridge - Archive Index

**Last Updated**: December 1, 2026

This document provides an index of archived implementation documentation organized by feature area and date.

---

## Current Active Documents (Root & Docs)

### Root Directory
- `README.md` - Main project documentation
- `CLAUDE.md` - Rules for every session: code map, data formats, invariants. Authoritative since the v2.0 pivot

### Docs Directory
- `ARCHITECTURE.md` - Component tree, stores, libraries (the map)
- `CHANGELOG.md` - Why each feature is built the way it is, v1 to now (the history; this index does not duplicate it)
- `TESTING.md` - Test-file inventory and the manual checklist
- `KNOWN-LIMITATIONS.md` - Per-feature limitations and open ideas
- `LOCAL-STORAGE-PIVOT-SPEC.md` - **Start here for storage.** v2.0 local-folder architecture; §12 records the amendments since
- Built specs, kept as design records: `VOLUMES-SPEC.md` (v2.6), `READING-UX-SPEC.md` (v3.0.0, with
  `READING-UX-MOCKUPS.html`), `PAGE-TAGS-SPEC.md` (v3.1.0, with `TAGS-UI-MOCKUPS.html`), `MCP-SERVER-SPEC.md`
  (v3.6.x), `MCP-WRITE-SPEC.md` (v3.18.0)
- `TAGS-TASKS-UX-REVIEW.html` - The tags and tasks UX review; most items built (v3.7.0 onward, G15 in v3.19.0), kept
  while it still lists "Later" items
- `temporal-data-specification.md` - Partly built (date-range loading, v2.6–v2.8); the rest is still proposal
- `EDITOR-IMPORT-SPEC.md` - The handwriting editor's import formats (the JSON / Markdown exports follow them)
- `NEOSMARTPEN-SDK-USAGE.md`, `Smartpen Web SDK README.md` - Pen SDK reference
- `v4-review/` - v4.0 wave reports and the deferred-items report: per-item status, manual check lists, what is left
  after 4.0 (the review they implement is archived, below)

`docs/implementation-logs/` and `docs/proposals/` no longer exist: the last implementation log was archived in
November 2026 (below), and the one proposal earlier (`2025-01-live-transcript-blocks-proposal/`).

---

## Archive Organization

### v4.0 UI/UX review (2026-12)

#### **2026-12-v4-ui-review** ✅ BUILT
The pre-v4.0 UI/UX review (2026-11-25): six area reports and the merged proposal, all built in v3.31.0 – v4.0.0
(Waves 1–3 and the deferred items). What each wave did, its manual check list and what is left after 4.0 are in
`docs/v4-review/` (`wave-1-report.md` … `wave-3-report.md`, `deferred-report.md`), which stay in `docs/` until the
v4.0 review is signed off.

**Files**:
- `v4-cleanup-proposal.html` - 28 cleanups V4-01..V4-28 in three waves with before/after mock-ups; decisions D1–D5
  (accepted 2026-11-25)
- `shell.md`, `library.md`, `timeline.md`, `editor.md`, `transcription.md`, `tags-tasks.md` - the area reports
  (99 findings, ids like LIB-05, TL-07, ED-10) the proposal and wave reports cite

### Documentation audit (2026-11)

#### **2026-11-v1-logseq-era-docs** ⚠️ SUPERSEDED
Top-level docs that described the v1 LogSeq-storage app (or proposals made for it), moved out of `docs/` at v3.19.0:

**Files**:
- `app-specification.md` - Original technical specification (v0.2.0, December 2024)
- `bridge-uuid-system.md` - LogSeq block-UUID collision scheme (removed by the v2.0 pivot)
- `TRANSCRIPT-STORAGE-SPEC.md` - v1 transcript architecture (LogSeq blocks with properties); the current model is
  `transcript.lines[]` in the PageDoc (`LOCAL-STORAGE-PIVOT-SPEC.md` §5)
- `QUICK-ARCHITECTURE-REFERENCE.md` - v1-era canvas / pen / MyScript notes; file paths are out of date, though the
  decorative-filter and offline-import notes that older CHANGELOG entries point to are still a fair read
- `bullet-journal-spec.md` - Proposed, never built: hand-drawn bullet / symbol detection. Task boxes (☐ / ☑) are
  instead read from MyScript text since v3.3.0 (`lib/task-markers.js`)
- `logseq-markup-converter-spec.md` - Proposed, never built: handwritten symbols → LogSeq markup (distinct from the
  shipped `transcript-markdown.js` copy)
- `implementation-logs/` - its README and a v1 blockUuid manual-test checklist (Jan 2026); `docs/TESTING.md` is
  the current reference

#### **2026-11-built-feature-mockups** ✅ BUILT
Feasibility notes, mockups and reviews whose features shipped; the CHANGELOG entries link here:

**Files**:
- `TASKS-MOCKUPS.html` - Tasks feasibility and mockups (built v3.4.0–v3.5.0)
- `RETIME-MOCKUPS.html` - Stroke retime feasibility and mockups (built v3.6.0)
- `UX-REVIEW-V3.13.html` - UX review after v3.13, items U1–U14 (all built in v3.14.0)

---

### Recent Implementations (2026-08)

#### **2026-01-superseded-planning-docs** ⚠️ SUPERSEDED
Pre-v2.0 planning docs, moved out of the root now that they no longer describe live behaviour:

**Files**:
- `FUTURE_ENHANCEMENTS_ROADMAP.md` - Line-consolidation merge/unmerge roadmap (Jan 22, 2026)
- `UUID-REFERENCE-GAP-SPEC.md` - Stroke→Block UUID persistence fix spec (Jan 23, 2026)

**Summary**: Both describe the v1 LogSeq `blockUuid` journal-sync architecture, which the
v2.0 local-storage pivot (May 2026) removed entirely. Neither was still an accurate "current
plans" or "to implement" pointer, so they were archived rather than left at the root
implying open work.

---

### Major Feature Eras (2026-05 – 2026-08) — 📌 Not Archived Here

Nothing below is missing by accident. Starting with the v2.0 pivot, this project stopped
spinning up a new dated `docs/Archive/` folder per feature and started keeping the
authoritative history directly in **[docs/CHANGELOG.md](../CHANGELOG.md)**,
updated in place as each feature lands. That section (and `docs/LOCAL-STORAGE-PIVOT-SPEC.md`
for storage specifically) is the real source for everything below — this is only a dated
pointer so this index doesn't look like the trail goes cold in March 2026.

- **v2.0.0 (May 2026)** — LogSeq → Local Folder pivot. Storage replaced entirely: PageDoc
  JSON files, hybrid serializer, IPC-backed local-store, append-only save, migration script.
  See `docs/LOCAL-STORAGE-PIVOT-SPEC.md`.
- **v2.0.1 – v2.0.2 (May – June 2026)** — Book View toggle scaffolding, canvas-rendering and
  close-blocking fixes, RawJSON tab removed, metadata-only page loading (lazy stroke load).
- **v2.1.0 (June 2026)** — Book View: read/edit saved pages as spreads, transcript
  view/edit/copy, "Load into Editor."
- **"Publish to graph" (June 2026)** — auto-mirror every save into a LogSeq graph as plugin
  assets. **Superseded** by v2.3.0 below.
- **v2.2.0 (July 2026)** — Book View transcript editor: line reordering, side-by-side
  strokes-while-editing, a merge-ordering bug fix.
- **v2.3.0 (July 2026)** — Export to LogSeq: replaced auto-publish with a manual, selective,
  additive stroke export (`graph-export.js`); also fixed a `selectRange()` ReferenceError
  that broke every Shift+click range-select.
- **Clear-canvas fixes (July 2026)** — stale "in canvas" badge; pages piling at the origin
  after clearing and re-importing fewer strokes.
- **Copy transcript from canvas (July 2026)** — per-page and header copy-to-LogSeq-markdown
  buttons in the canvas text view.
- **Sketch strokes (August 2026, v2.4)** — pressure-varying line thickness
  (`sketch-width.js`, `stores/sketch.js`).
- **Pending-changes `modifications` (August 2026)** — sketch-flag toggles reported as their
  own dirty-state category, separate from additions/deletions.
- **Point editing (August 2026, v2.5)** — Edit Points mode; the one deliberate exception to
  immutable stored geometry, gated on an explicit `pointsEdited` marker.

---

### Recent Implementations (2026-03)

#### **2026-03-live-capture-canvas-fixes** ✅ COMPLETED
Live pen capture and canvas rendering bug fixes:

**Files**:
- `LIVE-CAPTURE-CANVAS-FIXES.md` - Complete fix summary (4 bugs across 3 files)

**Summary**: Fixed invalid pen-down dot artifact (origin-line + stale pageInfo), `calculateBounds` offsetY double-subtraction, zoom/pan reset on every stroke, and auto-fit viewport jumping during live writing. Added `setLiveWritingView()` method and rewrote StrokeCanvas auto-fit to distinguish live vs. offline sessions.

---

### Recent Implementations (2026-01/02)

#### **2026-02-data-loss-fixes** ✅ RESOLVED
Data loss fixes v3.1 — explicit append-only with tracked deletions:

**Files**:
- `DATA-LOSS-FIXES-SUMMARY.md` - Three data-loss issues and their fixes (commits `0a836ac`, `8c129a8`)

**Summary**: Transitioned from v3.0's implicit deletion detection (arithmetic count diff) to
explicit tracked deletions; fixed phantom stroke deletions, the Edit Structure UI, and
Y-bounds preservation across LogSeq round-trips. This is the v1/LogSeq-era predecessor of
the same "never infer deletions" principle the v2.0+ local-storage layer still follows.

---

#### **2026-01-electron-conversion** ✅ COMPLETED
Electron desktop app conversion guide:

**Files**:
- `ELECTRON_CONVERSION_GUIDE.md` - Step-by-step guide for converting to Electron desktop application

**Summary**: Conversion guide based on LogSeq Project Visualizer experience, covering Vite+Svelte to Electron migration steps.

---

#### **2026-01-hierarchical-blocks-fix** ✅ COMPLETED
Fix for LogSeq block creation order:

**Files**:
- `HIERARCHICAL-BLOCKS-FIX.md` - Block creation order fix documentation

**Summary**: Fixed issue where child blocks were created before parent blocks, breaking LogSeq hierarchy.

---

#### **2026-01-transcript-data-loss-fix** ✅ COMPLETED
Transcript data preservation fixes:

**Files**:
- `IMPLEMENTATION-SUMMARY.md` - Complete fix summary (Y-bounds, blockUuid, merge logic)
- `SESSION-SUMMARY-2026-01-28.md` - Session log with implementation details
- `APPEND-TROUBLESHOOTING-GUIDE.md` - Debugging guide for append transcription issues

**Summary**: Fixed transcript data loss during updates including Y-bounds preservation, blockUuid preservation, merge logic corrections, and read-only UI improvements.

---

#### **2026-01-transcription-blockuuid-bug** ✅ COMPLETED
BlockUUID over-assignment bug analysis:

**Files**:
- `TRANSCRIPTION-BLOCKUUID-ASSIGNMENT-ISSUE.md` - Deep analysis of UUID over-assignment bug

**Summary**: Documented and fixed bug where transcribing 691 strokes resulted in 1127 strokes incorrectly getting blockUuid assigned.

---

#### **2026-01-documentation-organization** ✅ COMPLETED
Documentation reorganization effort:

**Files**:
- `DOCUMENTATION-ORGANIZATION-COMPLETE.md` - January 23, 2026 reorganization summary

**Summary**: Meta-documentation describing the archive structure creation and file movements.

---

#### **2026-01-recent-implementations** ✅ COMPLETED
Latest features implemented in January 2026:

**Files**:
- `EDIT-STRUCTURE-COMPLETE.md` - Pre-save transcription editing
- `PROPERTY-CLEANUP-COMPLETE.md` - Removed unnecessary block properties
- `UUID-IMPLEMENTATION-COMPLETE.md` - Custom Bridge UUID system
- `custom-uuid-addition.md` - UUID implementation details
- `edit-structure-feature.md` - Edit structure feature docs
- `incremental-update-implementation-summary.md` - Incremental transcription updates
- `property-cleanup-and-stroke-fix.md` - Property cleanup + stroke→block fix attempt

**Summary**: Latest transcription system improvements including custom UUIDs, property cleanup, and edit structure feature. Note: the stroke→block UUID persistence gap mentioned here was specific to the v1 LogSeq journal workflow and never got that UI wiring — moot after the v2.0 pivot removed that mechanism entirely (see `docs/Archive/2026-01-superseded-planning-docs/UUID-REFERENCE-GAP-SPEC.md`).

---

#### **2026-01-transcription-editor** ✅ COMPLETED
Transcription editor modal implementation:

**Files**:
- `LINE_CONSOLIDATION_IMPLEMENTATION.md` - Line merge/split implementation
- `LINE_CONSOLIDATION_OPTIONS.md` - Design options for line consolidation
- `TESTING_GUIDE_LINE_CONSOLIDATION.md` - Testing procedures
- `TRANSCRIPTION_EDITOR_MODAL_SPEC.md` - Editor modal specification
- `transcription-editor-incremental-update-spec.md` - Incremental update design

**Summary**: Full transcription editor with merge, split, hierarchy adjustment, and undo/redo support.

---

#### **2026-01-book-aliases** ✅ COMPLETED
Book naming system for human-readable identification:

**Files**: Multiple implementation and fix documents

**Summary**: Book alias system allowing custom names (e.g., "Field Notes" instead of "B3017") with LogSeq property sync.

---

#### **2026-01-delete-strokes-implementation** ✅ COMPLETED
Stroke deletion with undo functionality:

**Files**: Delete feature implementation and fixes

**Summary**: Delete selected strokes with visual feedback, undo support, and proper canvas updates.

---

#### **2026-01-new-stroke-indicator** ✅ COMPLETED
UX improvements for stroke management:

**Files**: UX improvements implementation

**Summary**: Visual indicators for new strokes and improved selection feedback.

---

#### **2026-01-page-resizing** ✅ COMPLETED
Per-page zoom/scale functionality:

**Files**: Page resize feature spec and implementation

**Summary**: Individual page scaling with anchor point control and persistent settings.

---

#### **2026-01-smart-import-db-strokes** ✅ COMPLETED
Import strokes from LogSeq database:

**Files**: Import feature implementation and reference

**Summary**: Load previously saved strokes from LogSeq back into canvas for continued editing.

---

#### **2026-01-stroke-duplication** ✅ COMPLETED
Copy/paste/duplicate stroke functionality:

**Files**: Multiple implementation documents for copy/paste features

**Summary**: Full copy/paste support with clipboard, append mode, and unique timestamp generation.

---

#### **2026-01-stroke-memory-deletion** ✅ COMPLETED
Pen memory management:

**Files**: Pen memory deletion spec and implementation

**Summary**: Delete offline notes from pen memory to free up storage space.

---

#### **2026-01-transcript-search** ✅ COMPLETED
Search and preview transcriptions:

**Files**: Search dialog spec and implementation

**Summary**: Search across all transcriptions with page previews and navigation.

---

#### **2026-01-transcription-saving-clarifications** ✅ COMPLETED
Transcription save workflow improvements:

**Files**: Multiple bug fixes and feature enhancements for transcription saving

**Summary**: Selective page save, double-dash bug fixes, and improved transcription storage.

---

### Earlier Implementations (2025)

#### **2025-12-offline-import-debug-logs** ✅ COMPLETED
Working notes from debugging multi-book offline import (pen memory), moved from the repo-root
`debug-logs/` folder in October 2026:

**Files**: `BATCH-MODE-OPTIMIZATION.md` (canvas reset per batch), `DEBUGGING-B390-ISSUE.md` (one book's
strokes dropped), `FIX-APPLIED.md` (sequential transfers: the pen can't serve two books at once),
`MULTI-BOOK-PARTIAL-DATA-FIX.md` (Dec 16, 2025: partial data across books)

**Summary**: The resulting rules live in CLAUDE.md under "Pen and SDK" (offline import: per-page
`OFFLINE_DATA_SEND_SUCCESS`, hold the promise until received ≥ expected, book-id mismatch).

#### **2025-12-box-filtering** ✅ COMPLETED
Stroke filtering and preprocessing:

**Files**: Multiple implementation documents

**Summary**: Automatic detection and filtering of decorative elements (boxes, underlines) from transcription.

---

#### **2025-12-box-selection** ✅ COMPLETED
Box selection implementation:

**Files**: Multiple implementation and fix documents

**Summary**: Drag-to-select box selection with Ctrl+click multi-select and proper selection behavior.

---

#### **2025-12-db-import** ✅ COMPLETED
Database import features:

**Files**: Multiple specs and implementations

**Summary**: LogSeq database explorer and import functionality.

---

#### **2025-12-logseq-storage-implementation** ✅ COMPLETED
LogSeq storage system:

**Files**: Chunked storage implementation, line detection, format updates

**Summary**: Efficient chunked storage system (200 strokes/chunk) for large datasets with proper LogSeq integration.

---

#### **2025-12-ui-updates** ✅ COMPLETED
Major UI improvements:

**Files**: Multiple UI fixes and enhancements

**Summary**: Activity log fixes, hierarchy display, indentation detection, left panel consolidation, pen info header, and general UI cleanup.

---

#### **2025-property-based-storage-v2.0** ✅ COMPLETED
Property-based transcription storage architecture:

**Files**:
- `STORAGE_ARCHITECTURE_v2.0.md` - Complete v2.0 architecture
- `IMPLEMENTATION_SUMMARY_v2.0.md` - Implementation summary
- `INTEGRATION_COMPLETE_v2.0.md` - Integration completion
- `INTEGRATION_GUIDE_v2.0.md` - Integration guide
- `TESTING_CHECKLIST_v2.0.md` - Testing procedures
- `v2.0-property-display-import-fix.md` - Property display fix
- `property-filtering-complete.md` - Property filtering
- `property-filtering-display-fix.md` - Display fix
- `IMPLEMENTATION-COMPLETE.md` - General implementation completion
- `README_IMPLEMENTATION_COMPLETE.md` - README update

**Summary**: Major architectural change from code blocks to property-based storage (v2.0). Introduced `stroke-y-bounds`, `canonical-transcript`, and `stroke-ids` properties for intelligent incremental updates. Later refined to v3.0 with only `stroke-y-bounds` property.

---

#### **2025-01-live-transcript-blocks-proposal** ⚠️ SUPERSEDED
Proposal to store each transcribed line as a live LogSeq block:

**Files**:
- `live-transcript-blocks-spec.md` / `live-transcript-blocks-summary.md` / `live-transcript-blocks-visual.md` - v0.1.0 (Jan 2025)
- `live-transcript-blocks-spec-v2.md` / `live-transcript-blocks-summary-v2.md` / `live-transcript-blocks-visual-v2.md` - v0.2.0, added checkbox preservation + simplified properties (Jan 2025)

**Summary**: Proposed giving each transcribed line a LogSeq block with Y-bounds and a
canonical-transcript property, for granular updates and native LogSeq features (checked
tasks, tags) that survive re-transcription. Moved here (Aug 2026) rather than left in
`docs/proposals/` as pending: the v2.0 pivot removed LogSeq as the storage backend the whole
proposal was built on, and Book View's `TranscriptPane` (v2.1, June 2026) independently
delivers the same goal — granular per-line editing with preserved checkbox state — against
the current PageDoc `transcript.lines[]` model instead.

---

## Legacy/Voided Documents

### Archive Root
- `svelte-migration-spec.md` - Svelte 4 migration plan (partially completed)
- `VOIDED-implementation-summary-stroke-id-tracking.md` - Superseded approach
- `Github-Pages-DEPLOYMENT.md` - Deployment guide (voided: the app needs Electron's storage; the workflow was removed in v3.0.0)

---

## Document Type Guide

### Status Markers
- ✅ **COMPLETED** - Feature implemented and tested
- ⚠️ **TO IMPLEMENT** - Specification ready, awaiting implementation
- 🚧 **IN PROGRESS** - Currently under development
- ❌ **VOIDED** - Superseded or abandoned approach

### Document Types
- **SPEC** - Detailed feature specification
- **IMPLEMENTATION** - Implementation summary/guide
- **COMPLETE** - Completion summary with quick reference
- **FIX** - Bug fix documentation
- **SUMMARY** - High-level overview

---

## Finding Documents

### By Feature
Use the folder structure above to locate feature-specific documentation.

### By Date
Folders are organized by YYYY-MM-feature pattern.

### By Type
Look for suffixes: `-spec`, `-implementation`, `-complete`, `-fix`, `-summary`

---

## Notes for Developers

1. **Current State**: See root `CLAUDE.md` (rules) and `docs/CHANGELOG.md` (history)
2. **Architecture**: See `docs/ARCHITECTURE.md` (the map) and `docs/LOCAL-STORAGE-PIVOT-SPEC.md` (storage)
3. **Testing**: See [../TESTING.md](../TESTING.md) (automated test table + manual
   scenarios, kept current alongside each feature)
4. **Future Plans**: No live roadmap document at present. `FUTURE_ENHANCEMENTS_ROADMAP.md`
   was archived as superseded — see `docs/Archive/2026-01-superseded-planning-docs/`

---

## Archive Maintenance

This archive is organized to:
- Keep root directory clean (only active specs and README)
- Preserve implementation history
- Make document discovery easier
- Separate completed features from active development

**When to Archive**:
- Feature is complete and tested
- Document is superseded by newer version
- Quick reference docs after feature integration

**What Stays in Root/Docs**:
- Active specifications
- Current implementation logs
- Main README and roadmap
- Architecture documentation

---

*Archive Index maintained by: Claude Project System*  
*Last major reorganization: February 6, 2026*  
*Last catch-up pass: August 5, 2026 — added the missing `2026-02-data-loss-fixes` entry,
refreshed "Current Active Documents" to match what's actually current, added the
`2026-05`–`2026-08` major-feature-era timeline (v2.0 pivot through point editing, none of
which got dated Archive folders), and archived three superseded document sets: two
root-level docs (`docs/Archive/2026-01-superseded-planning-docs/`) and the
`live-transcript-blocks` proposal (`docs/Archive/2025-01-live-transcript-blocks-proposal/`),
leaving `docs/proposals/` empty. Everything from here forward should keep landing in
docs/CHANGELOG.md as it already has been — update this index only when a
new dated folder is actually archived.*
