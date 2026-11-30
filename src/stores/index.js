/**
 * Store Index - Export all stores from one place
 */

// Strokes
export {
  strokes,
  pages,
  strokeCount,
  canvasPageKeys,
  currentPageInfo,
  batchMode,
  addStroke,
  updateLastStroke,
  addOfflineStrokes,
  startBatchMode,
  endBatchMode,
  clearStrokes,
  removeStrokesByIndices,
  clearStrokeBlockUuids,
  getActiveStrokesForPageFromStore,
  // Sketch strokes (pressure-varying thickness)
  sketchStrokeCount,
  setStrokesSketch,
  markStrokesAsSketch,
  unmarkStrokesAsSketch,
  // Point editing (the one path that mutates captured geometry)
  removeStrokePoints,
  snapStrokePoints,
  clearPointEditMarkers
} from './strokes.js';

// "Not text": strokes left out of transcripts (v3.20.0)
export { setStrokesTextless, countTextless, applySavedDeletedInk, syncCanvasAfterPageWrite } from './textless.js';

// Context Ink (the halftoned remainder of a partially-loaded page)
export {
  contextInk,
  contextInkCount,
  contextInkPageKeys,
  addContextInk,
  pruneContextInk,
  removeContextInkForPage,
  clearContextInk
} from './context-ink.js';

// Timeline (capture-date index + the selected range)
export {
  timelineIndex,
  timelineLoading,
  timelineError,
  timelineRange,
  timelineDays,
  timelineRangeExtent,
  timelineSummary,
  timelineRangeDays,
  canvasPageOrder,
  loadTimeline,
  setTimelineRange,
  showTimelineToday,
  timelineRangeIsDefault,
  setCanvasPageOrder,
  // Book filter (shared by the Dates tab and the Timeline feed)
  timelineExcludedBooks,
  timelineTypeExcludedBooks,
  timelineFiltering,
  timelineIndexFiltered,
  timelineBooks,
  setBookIncluded,
  includeAllBooks,
  includeOnlyBook,
  // Tag filter (v3.25.0, session-only)
  timelineTagFilter,
  timelineTags,
  setTagIncluded,
  includeOnlyTag,
  clearTagFilter
} from './timeline.js';

// Point Edit mode (canvas point handles)
export {
  pointEditMode,
  pointEditStrokes,
  pointEditPointCount,
  selectedPoints,
  selectedPointCount,
  strayPoints,
  strayPointKeys,
  MAX_POINT_EDIT_STROKES,
  enterPointEditMode,
  exitPointEditMode,
  togglePointEditMode,
  selectPoint,
  selectPoints,
  clearPointSelection,
  selectStrayPoints,
  deleteSelectedPoints,
  deleteStrayPoints
} from './point-edit.js';

// Page orientation (display rotation for pages written sideways)
export {
  pageOrientations,
  loadOrientations,
  setPageRotation
} from './orientation.js';

// Page tags (keywords and project numbers per page, pages/_tags.json)
export {
  pageTags,
  dismissedTags,
  tagInfo,
  tagBlocks,
  tagBlock,
  untagBlock,
  setTagInfo,
  setTagType,
  tagIndex,
  tagStatsList,
  loadTags,
  clearTags,
  setPageTagList,
  addTagToPages,
  removeTagFromPages,
  renameTag,
  mergeTags,
  deleteTag,
  dismissSuggestion,
  resetDismissed,
  carryTagsForMoves,
  tagsFor
} from './tags.js';

// Tag suggestions (project numbers found in stored transcripts)
export {
  suggestionsFound,
  pendingSuggestions,
  suggestionCount,
  suggestionScan,
  ensureSuggestionScan,
  cancelSuggestionScan,
  clearSuggestions
} from './tag-suggestions.js';

// Page backgrounds (Neo's printed pages, read-only views)
export {
  backgroundsEnabled,
  setBackgroundsEnabled,
  toggleBackgrounds,
  installedBackgrounds,
  backgroundsAvailable,
  resolvePageBackground,
  refreshBackgrounds
} from './backgrounds.js';

// Sketch render profile (pressure → thickness)
export {
  sketchProfile,
  sketchPresetName,
  sketchPresets,
  sketchProfileSummary,
  applySketchPreset,
  updateSketchProfile,
  resetSketchProfile
} from './sketch.js';

// Selection
export {
  selectedIndices,
  lastSelectedIndex,
  selectedStrokes,
  selectionCount,
  hasSelection,
  selectStroke,
  selectAll,
  clearSelection,
  handleStrokeClick,
  selectFromBox,
  deselectIndices,
  adjustSelectionAfterDeletion
} from './selection.js';

// Pen
export {
  penConnected,
  penAuthorized,
  penInfo,
  penController,
  penBattery,
  penMemoryUsed,
  transferProgress,
  transferPercent,
  setPenConnected,
  setPenAuthorized,
  setPenInfo,
  setPenController,
  updateTransferProgress,
  resetTransferProgress
} from './pen.js';

// Transcription
export {
  pageTranscriptions,
  isTranscribing,
  pageTranscriptionsArray,
  pageTranscriptionCount,
  hasPageTranscriptions,
  setPageTranscription,
  clearTranscription,
  clearPageTranscription,
  setIsTranscribing,
  updatePageTranscriptionLines
} from './transcription.js';

// Re-transcribing a saved page (v3.17.0)
export {
  resetPages,
  resetKey,
  resetPageTranscript,
  resetRefusalText,
  undoResetPageTranscript,
  isPageReset,
  forgetReset,
  forgetAllResets
} from './transcript-reset.js';

// Settings
export {
  myscriptAppKey,
  myscriptHmacKey,
  hasMyScriptCredentials,
  getMyScriptCredentials,
  autoPickPen,
  rememberedPen,
  // v2.0 local-folder storage
  dataRoot,
  dataFolderReady,
  dataFolderStatusText,
  setDataFolderStatus,
  getDataRoot,
  // "Send to LogSeq" — publish curated strokes into a LogSeq graph
  graphRoot,
  graphFolderReady,
  graphFolderStatusText,
  setGraphFolderStatus,
  getGraphRoot
} from './settings.js';

// UI
export {
  activeTab,
  panelTab,
  canvasZoom,
  logMessages,
  transcriptsMode,
  transcriptSearchFocus,
  showActivityLogDialog,
  log,
  setActiveTab,
  setCanvasZoom,
  clearLog,
  openActivityLogDialog,
  closeActivityLogDialog,
  revealLeftPanel,
  openTranscriptSearch,
  openTranscriptReview,
  svgExportDialog,
  openSvgExportDialog,
  closeSvgExportDialog,
  // Settings modal and shortcuts sheet (v4.0.0, V4-16 / V4-24), the log's unread errors (V4-15)
  settingsOpen,
  settingsSection,
  openSettings,
  closeSettings,
  setSettingsSection,
  shortcutsOpen,
  openShortcuts,
  unreadLogErrors,
  markLogSeen
} from './ui.js';

// Left panel collapse (reading-first package B)
export {
  leftPanelCollapsed,
  setLeftPanelCollapsed,
  toggleLeftPanel,
  expandLeftPanel,
  collapseLeftPanel,
  contentsOpenBooks,
  setContentsBookOpen
} from './left-panel.js';

// Storage
export {
  storageStatus,
  storageStats,
  setStorageSaving,
  recordSuccessfulSave,
  recordStorageError,
  // v2.0 unsaved-changes indicator
  unsavedChanges,
  markUnsavedChanges,
  clearUnsavedChanges
} from './storage.js';

// Saved Pages (data-folder index)
export {
  savedPages,
  isScanning,
  lastScanTime,
  pagesByBook,
  bookIds,
  setSavedPages,
  setScanning,
  clearSavedPages,
  applyTranscriptToRecord,
  applyTaskStateToRecord
} from './saved-pages.js';

// Viewer (Book View pane)
export {
  viewerMode,
  viewerDirty,
  recentViews,
  viewerSelection,
  setViewerMode,
  markViewerDirtyPage,
  clearViewerDirtyPage,
  clearAllViewerDirty,
  recordRecentView,
  setViewerSelection,
  clearViewerSelection,
  // Reading order + grid filters (v3.2.0)
  readerSequence,
  readerOrder,
  setReaderSequence,
  setReaderOrder,
  gridFilters,
  setGridFilter,
  // Timeline feed (Book View's date mode)
  bookViewMode,
  setBookViewMode,
  feedOrder,
  setFeedOrder,
  sittingHoverEnabled,
  toggleSittingHover,
  feedVisible,
  feedDayInView,
  feedJumpRequest,
  requestFeedJump,
  // Navigation spine (reading-first package C)
  destination,
  navigateTo,
  openPageInLibrary,
  // Library home + global search (reading-first package E)
  libraryNotebook,
  libraryView,
  showLibraryGrid,
  openNotebookInLibrary,
  openLibraryView,
  transcriptEditing,
  readerPages,
  readerFocus,
  focusReaderLine,
  clearReaderFocus,
  // Tasks (v3.4.0)
  viewerDirtyPages,
  isViewerPageDirty,
  focusReaderLineId,
  lastTaskWrite,
  noteTaskWritten,
  // Claude's transcript edits (v3.18.0)
  isTranscriptEditorOpen,
  transcriptEditorHold,
  lastPageWrite,
  notePagesWritten,
  // Reader keys (v4.0.0, V4-24): G go to page, E edit the transcript
  goToPageFocus,
  readerEditRequest,
  requestReaderEdit
} from './viewer.js';

// Library home + global search (reading-first package E)
export {
  librarySort,
  setLibrarySort,
  libraryPageDates,
  notebookCardList,
  globalSearchIndex,
  searchRecords,
  searchDates,
  notebookNames,
  ensureTimelineLoaded,
  // Page tags: Group by Notebook | Tag (v3.1.0)
  libraryGroupBy,
  setLibraryGroupBy,
  libraryTagSort,
  setLibraryTagSort,
  libraryTagView,
  setLibraryTagView,
  collapsedTagGroups,
  toggleTagGroup,
  tagPageSort,
  setTagPageSort,
  notebookPageSort,
  setNotebookPageSort,
  tagCardList,
  untaggedSummary,
  // Reading order (v3.2.0)
  readingSequence,
  readingList,
  readingLabel
} from './library.js';

// Book Aliases
export {
  bookAliases,
  knownBookIds,
  setBookAliases,
  setBookAlias,
  removeBookAlias,
  getBookAlias,
  registerBookId,
  registerBookIds
} from './book-aliases.js';

// Notebook types (v3.15.0) and the type filter
export {
  bookTypes,
  bookTypeNames,
  bookTypeFilter,
  setBookTypeFilter,
  setNotebookType,
  loadBookTypes,
  clearBookTypes
} from './book-types.js';

// Page Positions (Spatial Layout)
export {
  pagePositions,
  useCustomPositions,
  setPagePosition,
  movePageBy,
  clearPagePositions
} from './page-order.js';

// Pending Changes (Deletions & Undo)
export {
  deletedIndices,
  deletedCount,
  hasPendingDeletions,
  canUndo,
  pendingChanges,
  hasPendingChanges,
  markStrokesDeleted,
  deleteSelectedStrokes,
  undoLastDeletion,
  clearDeletedIndices,
  getActiveStrokesForPage,
  getDeletedStrokeIdsForPage,
  // On-disk stroke-id index (powers the additions diff without holding strokes resident)
  onDiskStrokeIds,
  noteOnDiskStrokeIds
} from './pending-changes.js';

// Page Scales (Per-Page Resize)
export {
  pageScales,
  hasScaledPages,
  setPageScale,
  getPageScale,
  resetPageScale,
  resetAllPageScales
} from './page-scale.js';


// Pasted Strokes
export {
  pastedStrokes,
  pastedSelection,
  pastedCount,
  duplicateStrokes,
  movePastedStrokes,
  deleteSelectedPasted,
  clearPastedStrokes,
  selectPastedStroke,
  clearPastedSelection,
  getPastedAsNewPage
} from './pasted-strokes.js';
