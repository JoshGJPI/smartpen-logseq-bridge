/**
 * MyScript Cloud API Integration
 * Handles handwriting recognition via MyScript's REST API
 */
import { debug } from './debug.js';
import { MyScriptError } from './myscript-errors.js';

const MYSCRIPT_API_URL = 'https://cloud.myscript.com/api/v4.0/iink/batch';

/**
 * Ncode units → millimetres. Same factor `convertStrokesToMyScript` uses to
 * build the request and `canvas-renderer`/`page-svg` use to draw.
 */
export const NCODE_TO_MM = 2.371;

/**
 * Where the topmost transcribed ink lands in the millimetre space MyScript
 * reports JIIX bounding boxes in.
 *
 * `convertStrokesToMyScript` shifts the batch so its topmost dot sits at the
 * request's 10px padding, which at 96 DPI ought to be 2.646mm — but the topmost
 * word bbox consistently comes back at 1.6458mm, so the constant is measured
 * rather than derived. Verified over the 96 saved pages that carry a transcript:
 * with this offset every line's Y range lands inside its page's stroke bounds on
 * 86 of them (the other 10 have Y-bounds produced by the interpolation fallback
 * in `parseMyScriptResponse`, which can run wild). Comparing the raw millimetre
 * values against Ncode directly — as if they shared a coordinate space — puts 84
 * of the 96 outside the page.
 */
export const MYSCRIPT_INK_ORIGIN_MM = 1.645833;

/**
 * Convert a transcript line's `yBounds` (MyScript millimetres) back into the
 * Ncode Y space that strokes live in.
 *
 * `originNcodeY` is the minimum Y of the strokes that were *sent* for
 * recognition. For a whole-page transcription that is the page's stroke bounds
 * `minY`; a partial re-transcription (only untranscribed strokes) has its own,
 * lower-down origin that isn't recoverable from the line data, so a caller
 * passing the page bounds gets a result shifted by that difference. Callers
 * should treat the result as approximate and clamp before drawing.
 *
 * @param {{minY:number,maxY:number}} yBounds
 * @param {number} originNcodeY
 * @returns {{minY:number,maxY:number}|null} null when yBounds is unusable
 */
export function yBoundsToNcode(yBounds, originNcodeY) {
  if (!yBounds || !Number.isFinite(originNcodeY)) return null;
  const { minY, maxY } = yBounds;
  if (!Number.isFinite(minY) || !Number.isFinite(maxY)) return null;
  // A 0-0 range is parseMyScriptResponse's "no word match" marker, not a
  // position at the top of the page.
  if (minY === 0 && maxY === 0) return null;
  return {
    minY: (minY - MYSCRIPT_INK_ORIGIN_MM) / NCODE_TO_MM + originNcodeY,
    maxY: (maxY - MYSCRIPT_INK_ORIGIN_MM) / NCODE_TO_MM + originNcodeY
  };
}

/**
 * The Ncode Y a batch of strokes will be anchored at once it reaches MyScript.
 *
 * `convertStrokesToMyScript` shifts the batch so its topmost dot lands on the
 * request padding, so this — the minimum dot Y of the strokes being sent — is
 * the value `yBoundsToNcode` needs to undo it. It is exported so the caller can
 * record it at recognition time: derived later from whatever strokes are still
 * around, it drifts the moment one is deleted or point-edited.
 *
 * The same function computes it for the request below, so the two cannot
 * disagree about where the batch starts.
 *
 * @param {Array} strokes - canvas-format strokes ({ dotArray: [{x, y, ...}] })
 * @returns {number} Ncode Y, or Infinity when there are no usable dots
 */
export function batchOriginY(strokes) {
  let min = Infinity;
  for (const stroke of strokes || []) {
    if (!stroke || !stroke.dotArray || stroke.dotArray.length === 0) continue;
    for (const dot of stroke.dotArray) {
      if (dot && dot.y < min) min = dot.y;
    }
  }
  return min;
}

/**
 * Check if running in Electron with the IPC bridge available
 */
function hasElectronBridge() {
  const available = typeof window !== 'undefined' && window.electronAPI && window.electronAPI.myscriptApiCall;
  debug('[MyScript] Electron bridge available:', available);
  return available;
}

/**
 * Make MyScript API call via Electron main process (preserves header casing)
 */
async function callViaElectron(appKey, hmacKey, body) {
  debug('[MyScript] Calling via Electron IPC bridge');
  debug('[MyScript] appKey length:', appKey?.length, 'hmacKey length:', hmacKey?.length, 'body length:', body?.length);
  const result = await window.electronAPI.myscriptApiCall(appKey, hmacKey, body);
  debug('[MyScript] IPC result:', { status: result.status, bodyLength: result.body?.length });
  return result;
}

/**
 * Generate HMAC-SHA512 signature for MyScript API (browser fallback)
 */
async function generateSignature(appKey, hmacKey, message) {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(appKey + hmacKey);
  const messageData = encoder.encode(message);

  const key = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign('HMAC', key, messageData);
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Convert pen strokes to MyScript format
 */
function convertStrokesToMyScript(strokes) {
  if (!strokes || strokes.length === 0) {
    throw new Error('No strokes to convert');
  }

  // Calculate bounds. minY is the batch origin every JIIX y-coordinate that
  // comes back will be measured from, so it goes through the shared helper
  // rather than being recomputed here.
  const minY = batchOriginY(strokes);
  let minX = Infinity, maxX = -Infinity;
  let maxY = -Infinity;

  strokes.forEach(stroke => {
    if (!stroke.dotArray || stroke.dotArray.length === 0) return;
    stroke.dotArray.forEach(dot => {
      if (dot.x < minX) minX = dot.x;
      if (dot.x > maxX) maxX = dot.x;
      if (dot.y > maxY) maxY = dot.y;
    });
  });

  // Conversion factor: Ncode to pixels
  // 1 Ncode unit × 2.371 = 1mm
  // (ncodeValue × 2.371 × DPI) / 25.4 = pixels
  const DPI = 96;
  const MM_TO_PIXELS = DPI / 25.4;
  const NCODE_TO_PIXELS = NCODE_TO_MM * MM_TO_PIXELS;

  const padding = 10; // pixels

  // Convert strokes - filter out empty strokes
  const msStrokes = strokes
    .filter(stroke => stroke.dotArray && stroke.dotArray.length > 0)
    .map(stroke => {
      const x = [];
      const y = [];
      const t = [];
      const p = [];

      stroke.dotArray.forEach(dot => {
        // Convert Ncode coordinates to pixels with padding
        const pixelX = (dot.x - minX) * NCODE_TO_PIXELS + padding;
        const pixelY = (dot.y - minY) * NCODE_TO_PIXELS + padding;

        x.push(pixelX);
        y.push(pixelY);
        t.push(dot.timestamp || Date.now());
        p.push((dot.f || 500) / 1000); // Normalize pressure 0-1
      });

      return { x, y, t, p };
    });

  // MyScript expects strokeGroups with strokes inside
  const strokeGroups = [{
    strokes: msStrokes
  }];

  const width = (maxX - minX) * NCODE_TO_PIXELS + padding * 2;
  const height = (maxY - minY) * NCODE_TO_PIXELS + padding * 2;

  return {
    strokeGroups,
    width: Math.ceil(width),
    height: Math.ceil(height)
  };
}

/**
 * Build MyScript API request
 */
function buildRequest(strokes, options = {}) {
  const { strokeGroups, width, height } = convertStrokesToMyScript(strokes);

  return {
    xDPI: 96,
    yDPI: 96,
    contentType: 'Text',
    configuration: {
      lang: options.lang || 'en_US',
      text: {
        guides: { enable: false },
        mimeTypes: ['text/plain', 'application/vnd.myscript.jiix']
      },
      export: {
        jiix: {
          'bounding-box': true,
          strokes: true,
          text: { chars: true, words: true }
        }
      }
    },
    strokeGroups,
    width,
    height
  };
}

/**
 * Normalize transcript for canonical comparison
 * Converts checkbox symbols to standard format
 */
function normalizeTranscript(text) {
  return text
    .replace(/☐/g, '[ ]')     // Empty checkbox
    .replace(/☑/g, '[x]')     // Checked (variant 1)
    .replace(/☒/g, '[x]')     // Checked (variant 2)
    .replace(/\s+/g, ' ')     // Normalize whitespace
    .trim();
}

/**
 * Parse MyScript response and extract structured data.
 * Exported for unit testing.
 */
export function parseMyScriptResponse(response) {
  debug('MyScript response:', response);

  // MyScript returns the text with \n line breaks - TRUST THIS!
  const text = response.label || '';
  const words = response.words || [];

  debug('Text:', text);
  debug('Words count:', words.length);

  // Filter words to only those with valid bounding boxes
  const wordsWithBounds = words.filter(w => w && w['bounding-box'] && 
    typeof w['bounding-box'].x === 'number' && 
    typeof w['bounding-box'].y === 'number');

  debug('Words with valid bounding boxes:', wordsWithBounds.length);

  // Split by MyScript's line breaks
  const labelLines = text.split('\n').filter(l => l.trim());
  debug('Label lines:', labelLines);

  // Build lines with word data
  const lines = [];

  // Try to match words to lines based on Y position (baseline).
  // searchStart persists across lines so that repeated words (e.g. two lines
  // both starting with "Line") consume distinct JIIX entries rather than
  // always matching the first occurrence.
  let searchStart = 0;
  labelLines.forEach((lineText, lineIdx) => {
    // Find words that match this line's text
    const lineWords = [];
    const lineTextWords = lineText.split(/\s+/).filter(w => w.length > 0);

    // Try to find matching words in the words array (only those with bounding boxes)
    for (const textWord of lineTextWords) {
      for (let i = searchStart; i < wordsWithBounds.length; i++) {
        const word = wordsWithBounds[i];
        if (word && word.label && word.label.toLowerCase() === textWord.toLowerCase()) {
          lineWords.push(word);
          searchStart = i + 1;
          break;
        }
      }
    }

    // Calculate line position
    let lineX = 0;
    let lineY = 0;
    let minY = 0;
    let maxY = 0;

    if (lineWords.length > 0) {
      // Use actual word positions - all words in lineWords have valid bounding boxes
      const leftmostWord = lineWords.reduce((left, word) => {
        if (!left) return word;
        return word['bounding-box'].x < left['bounding-box'].x ? word : left;
      }, null);

      if (leftmostWord && leftmostWord['bounding-box']) {
        lineX = leftmostWord['bounding-box'].x;
        lineY = leftmostWord['bounding-box'].y;
      }

      // Calculate Y-bounds from word bounding boxes
      minY = lineY;
      maxY = lineY;
      lineWords.forEach(word => {
        if (word && word['bounding-box']) {
          const bbox = word['bounding-box'];
          const wordMinY = bbox.y;
          const wordMaxY = bbox.y + (bbox.height || 0);
          if (wordMinY < minY) minY = wordMinY;
          if (wordMaxY > maxY) maxY = wordMaxY;
        }
      });
    } else if (wordsWithBounds.length > 0) {
      // No word matches for this line — mark with zero bounds for later interpolation
      lineX = Math.min(...wordsWithBounds.map(w => w['bounding-box'].x));
      // minY = maxY = 0 (interpolation pass below will fix these)
    }

    lines.push({
      text: lineText,
      canonical: normalizeTranscript(lineText),
      words: lineWords,
      x: lineX,
      baseline: lineY,
      yBounds: { minY, maxY },
      mergedLineCount: 1,
      blockUuid: null,
      syncStatus: 'unsaved'
    });
  });

  // Interpolate Y-bounds for lines that failed word matching (yBounds = 0-0).
  // Uses nearest neighboring lines that did get valid word-match bounds.
  for (let i = 0; i < lines.length; i++) {
    const b = lines[i].yBounds;
    if (b.minY !== 0 || b.maxY !== 0) continue; // already has valid bounds

    // Find nearest predecessor and successor with valid bounds
    let prev = null;
    for (let j = i - 1; j >= 0; j--) {
      if (lines[j].yBounds.minY !== 0 || lines[j].yBounds.maxY !== 0) {
        prev = { idx: j, bounds: lines[j].yBounds };
        break;
      }
    }
    let next = null;
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[j].yBounds.minY !== 0 || lines[j].yBounds.maxY !== 0) {
        next = { idx: j, bounds: lines[j].yBounds };
        break;
      }
    }

    if (prev && next) {
      const span = next.idx - prev.idx;
      const t = (i - prev.idx) / span;
      const avgHeight = ((prev.bounds.maxY - prev.bounds.minY) + (next.bounds.maxY - next.bounds.minY)) / 2;
      const estMinY = prev.bounds.maxY + t * (next.bounds.minY - prev.bounds.maxY);
      lines[i].yBounds = { minY: estMinY, maxY: estMinY + avgHeight };
    } else if (prev) {
      const lineHeight = prev.bounds.maxY - prev.bounds.minY;
      const estMinY = prev.bounds.maxY + (i - prev.idx) * lineHeight;
      lines[i].yBounds = { minY: estMinY, maxY: estMinY + lineHeight };
    } else if (next) {
      const lineHeight = next.bounds.maxY - next.bounds.minY;
      const estMaxY = next.bounds.minY - (next.idx - i) * lineHeight;
      lines[i].yBounds = { minY: estMaxY - lineHeight, maxY: estMaxY };
    }
    // If no valid neighbors at all, bounds stay 0-0 (line will be excluded by filter)
    if (lines[i].yBounds.minY !== 0 || lines[i].yBounds.maxY !== 0) {
      debug(`Interpolated Y-bounds for line ${i} ("${lines[i].text.substring(0, 30)}..."): ${lines[i].yBounds.minY.toFixed(1)}-${lines[i].yBounds.maxY.toFixed(1)}`);
    }
  }

  debug('Parsed lines:', lines);

  // Calculate indentation
  if (lines.length > 0) {
    // Get all unique X positions and sort them
    const xPositions = [...new Set(lines.map(l => l.x))].sort((a, b) => a - b);
    const baseX = xPositions[0] || 0;

    // Calculate indent unit from word heights (using pre-filtered wordsWithBounds)
    const wordHeights = wordsWithBounds
      .map(w => w['bounding-box'].height)
      .filter(h => typeof h === 'number' && h > 0);
    const medianHeight = wordHeights.length > 0 
      ? wordHeights.sort((a, b) => a - b)[Math.floor(wordHeights.length / 2)]
      : 20;
    // Ensure indent unit is reasonable (minimum 5 pixels to avoid division issues)
    const indentUnit = Math.max(medianHeight * 0.75, 5);

    debug('Base X:', baseX, 'Indent unit:', indentUnit);
    debug('X positions:', xPositions);

    // Cluster X positions into indent levels
    // Group positions that are within indentUnit/2 of each other
    const indentLevels = [];
    xPositions.forEach(x => {
      const indentPixels = x - baseX;
      const level = Math.round(indentPixels / indentUnit);

      // Find or create indent level
      let existingLevel = indentLevels.find(l => Math.abs(l.level - level) < 0.5);
      if (!existingLevel) {
        existingLevel = { level, xPositions: [] };
        indentLevels.push(existingLevel);
      }
      existingLevel.xPositions.push(x);
    });

    // Sort by level and calculate average X for each level
    indentLevels.sort((a, b) => a.level - b.level);
    const levelMap = new Map();
    indentLevels.forEach((levelData, idx) => {
      levelData.xPositions.forEach(x => {
        levelMap.set(x, idx);
      });
    });

    debug('Indent levels:', indentLevels);
    debug('Level map:', levelMap);

    lines.forEach(line => {
      line.indentLevel = levelMap.get(line.x) || 0;
      debug(`Line "${line.text}" - X: ${line.x}, Level: ${line.indentLevel}`);
    });

    // Build hierarchy
    const stack = [{ indent: -1, index: -1 }];
    lines.forEach((line, index) => {
      line.parent = null;
      line.children = [];

      // Pop until we find a parent with lower indent
      while (stack.length > 1 && stack[stack.length - 1].indent >= line.indentLevel) {
        stack.pop();
      }

      const parent = stack[stack.length - 1];
      if (parent.index >= 0) {
        line.parent = parent.index;
        lines[parent.index].children.push(index);
      }

      stack.push({ indent: line.indentLevel, index });
    });
  }

  // Detect commands like [page: Title] or [sketch]
  const commands = [];
  const commandPattern = /\[(\w+)(?::\s*([^\]]+))?\]/g;

  lines.forEach((line, lineIndex) => {
    let match;
    while ((match = commandPattern.exec(line.text)) !== null) {
      const command = match[1].toLowerCase();
      const value = match[2] ? match[2].trim() : null;

      // Find all descendant lines
      const affectedLines = [lineIndex];
      const findChildren = (idx) => {
        lines[idx].children.forEach(childIdx => {
          affectedLines.push(childIdx);
          findChildren(childIdx);
        });
      };
      findChildren(lineIndex);

      commands.push({
        command,
        value,
        lineIndex,
        affectedLines
      });
    }
  });

  debug('Final lines:', lines);
  debug('Commands:', commands);

  return {
    text,
    lines,
    words,
    commands,
    raw: response
  };
}

/**
 * Test MyScript credentials
 */
export async function testMyScriptCredentials(appKey, hmacKey) {
  try {
    // Create a minimal test request
    const testRequest = {
      xDPI: 96,
      yDPI: 96,
      contentType: 'Text',
      configuration: {
        lang: 'en_US',
        text: { mimeTypes: ['text/plain'] }
      },
      strokeGroups: [{
        strokes: [{
          x: [10, 20, 30],
          y: [10, 10, 10],
          t: [0, 100, 200],
          p: [0.5, 0.5, 0.5]
        }]
      }],
      width: 100,
      height: 100
    };

    const message = JSON.stringify(testRequest);

    // Use Electron IPC bridge if available (preserves header casing)
    if (hasElectronBridge()) {
      const result = await callViaElectron(appKey, hmacKey, message);
      if (result.status >= 200 && result.status < 300) {
        return { success: true };
      } else {
        return {
          success: false,
          error: `HTTP ${result.status}: ${result.body}`,
          status: result.status
        };
      }
    }

    // Browser fallback
    const signature = await generateSignature(appKey, hmacKey, message);

    const response = await fetch(MYSCRIPT_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, application/vnd.myscript.jiix',
        'applicationKey': appKey,
        'hmac': signature
      },
      body: message
    });

    if (response.ok) {
      return { success: true };
    } else {
      const errorText = await response.text();
      return {
        success: false,
        error: `HTTP ${response.status}: ${errorText}`,
        status: response.status
      };
    }
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Transcribe strokes to text
 */
export async function transcribeStrokes(strokes, appKey, hmacKey, options = {}) {
  try {
    if (!strokes || strokes.length === 0) {
      throw new Error('No strokes to transcribe');
    }

    if (!appKey || !hmacKey) {
      throw new Error('MyScript API credentials not configured');
    }

    // Build request with strokes
    // Note: Decorative stroke filtering is now user-controlled via deselection
    const requestBody = buildRequest(strokes, options);
    const message = JSON.stringify(requestBody);

    let data;

    // Use Electron IPC bridge if available (preserves header casing)
    if (hasElectronBridge()) {
      const result = await callViaElectron(appKey, hmacKey, message);
      if (result.status < 200 || result.status >= 300) {
        // A sentence for the user, the status for the batch's stop rule (V4-10); the raw body stays on .body.
        throw new MyScriptError(result.status, result.body);
      }
      data = JSON.parse(result.body);
    } else {
      // Browser fallback
      const signature = await generateSignature(appKey, hmacKey, message);

      let response;
      try {
        response = await fetch(MYSCRIPT_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json, application/vnd.myscript.jiix',
            'applicationKey': appKey,
            'hmac': signature
          },
          body: message
        });
      } catch (err) {
        throw new MyScriptError(0, err && err.message);
      }

      if (!response.ok) {
        const errorText = await response.text();
        throw new MyScriptError(response.status, errorText);
      }

      data = await response.json();
    }

    // Parse and return structured result
    return parseMyScriptResponse(data);

  } catch (error) {
    console.error('MyScript transcription error:', error);
    throw error;
  }
}
