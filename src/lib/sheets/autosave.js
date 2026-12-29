/**
 * Saves that follow edits (no DOM, no stores): the last state of each sheet, written once things go quiet, one write at
 * a time. A job carries its own data folder, so a save that was waiting when the folder changed goes where it belongs.
 */
export const AUTOSAVE_MS = 600;

/**
 * @param {{ write: (key: string, job: any) => Promise<any>, onState?: (s: {state: 'saved'|'pending'|'failed', error?: string}) => void,
 *   delay?: number }} o
 */
export function createAutosave({ write, onState = () => {}, delay = AUTOSAVE_MS }) {
  const waiting = new Map();
  let timer = null;
  let chain = Promise.resolve();

  async function writeAll() {
    let error = null;
    for (const [key, job] of [...waiting]) {
      if (waiting.get(key) !== job) continue; // replaced or dropped meanwhile
      try {
        await write(key, job);
        if (waiting.get(key) === job) waiting.delete(key);
      } catch (err) {
        // Kept, so the next edit, leaving the view or Try again writes it.
        if (waiting.has(key)) error = err?.message || String(err);
      }
    }
    if (error) onState({ state: 'failed', error });
    else if (!waiting.size) onState({ state: 'saved' });
    return !error;
  }

  function stopTimer() {
    if (timer) clearTimeout(timer);
    timer = null;
  }

  /** Write everything waiting now. Resolves true when all of it is on disk. */
  function flush() {
    stopTimer();
    chain = chain.then(writeAll);
    return chain;
  }

  return {
    schedule(key, job) {
      waiting.set(key, job);
      onState({ state: 'pending' });
      stopTimer();
      timer = setTimeout(flush, delay);
    },
    flush,
    /** Forget a waiting save (its sheet was deleted), and wait out one being written. */
    async drop(key) {
      waiting.delete(key);
      await chain;
      if (!waiting.size) onState({ state: 'saved' });
    },
    /** A save still waiting (or that failed), or undefined. */
    peek: (key) => waiting.get(key),
    waiting: () => waiting.size
  };
}
