/**
 * The Editor's text view: draw each shown page's transcript inside its page
 * boundary and say where a Copy button belongs. Takes the renderer and the
 * transcriptions as arguments; keeps no state (StrokeCanvas.svelte holds the
 * overlays it returns).
 */

import { debug } from './debug.js';
import { filterTranscriptionProperties } from '../utils/formatting.js';
import { findPageKey } from './canvas-text-view.js';

/**
 * @param {object} renderer  CanvasRenderer
 * @param {Array} visibleTranscriptions  from collectVisibleTranscriptions()
 * @param {string} searchTerm  the canvas-search term, marked wherever it appears
 * @returns {Array<{key, entry, left, top, width}>}  one per page that drew text, in screen coords
 */
export function drawTranscriptPages(renderer, visibleTranscriptions, searchTerm) {
  const overlays = [];

  debug('📝 Rendering transcribed text for', visibleTranscriptions.length, 'pages');

  visibleTranscriptions.forEach(pageData => {
    if (!pageData.text || !pageData.text.trim()) {
      debug('  ⚠️ No text for', pageData.pageKey);
      return;
    }

    // Filter out property lines before displaying
    const filteredText = filterTranscriptionProperties(pageData.text);

    if (!filteredText || !filteredText.trim()) {
      debug('  ⚠️ No text after filtering properties for', pageData.pageKey);
      return;
    }

    // A saved page's key (S0/O0/...) need not be the renderer's (the pen's
    // real section / owner), so find the renderer's page by book and page.
    const { book, page } = pageData.pageInfo;
    const matchingPageKey = findPageKey(renderer.pageOffsets.keys(), book, page);

    if (!matchingPageKey) {
      debug('  ❌ No matching page in renderer for B', book, 'P', page);
      return;
    }

    debug('  ✅ Rendering text for', matchingPageKey, '(', filteredText.length, 'chars )');

    // The search term is marked so a text-view search shows where on the
    // page the hit is, not just which page.
    renderer.drawPageText(matchingPageKey, filteredText, searchTerm);

    // A copy button goes over this page (screen coords, so it follows pan/zoom)
    const rect = renderer.getPageBoundsScreen(matchingPageKey);
    if (rect) {
      overlays.push({
        key: matchingPageKey,
        entry: pageData,
        left: rect.left,
        top: rect.top,
        width: rect.width
      });
    }
  });

  return overlays;
}
