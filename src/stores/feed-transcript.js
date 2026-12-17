/**
 * The Timeline's "Transcript" switch: each sitting's text beside its ink (viewer/FeedPart.svelte). Off until switched
 * on; the ink then has the width.
 */
import { writable } from 'svelte/store';
import { readString, write } from '$lib/safe-storage.js';

const KEY = 'smartpen-timeline-transcript';

export const feedTranscriptOn = writable(readString(KEY) === 'on');

export function toggleFeedTranscript() {
  feedTranscriptOn.update((on) => {
    write(KEY, on ? 'off' : 'on');
    return !on;
  });
}
