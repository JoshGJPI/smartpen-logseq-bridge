/**
 * feed-watch.js - the Timeline feed's lazy-loading watchers, moved whole out of
 * TimelineFeed.svelte (v4.0.0, no behaviour change).
 *
 * Each FeedDay registers its element; one IntersectionObserver (150%) marks a day
 * near, a wider one (400%) lets it go. `near` stays the component's Set: the
 * helper mutates it through getNear() and calls setNear(new Set(...)) to make
 * Svelte see the change, exactly as the inline code did.
 */
export function createDayWatcher({ getRoot, getNear, setNear }) {
  const elements = new Map(); // element → day key
  let loadObserver = null;
  let keepObserver = null;

  function register(el, day) {
    if (!el) return () => {};
    elements.set(el, day);
    loadObserver?.observe(el);
    keepObserver?.observe(el);
    return () => {
      elements.delete(el);
      loadObserver?.unobserve(el);
      keepObserver?.unobserve(el);
      const near = getNear();
      if (near.has(day)) {
        near.delete(day);
        setNear(new Set(near));
      }
    };
  }

  function watch(margin, onEntry) {
    return new IntersectionObserver((entries) => {
      let changed = false;
      for (const entry of entries) {
        const day = elements.get(entry.target);
        if (day && onEntry(entry, day)) changed = true;
      }
      if (changed) setNear(new Set(getNear()));
    }, { root: getRoot(), rootMargin: `${margin} 0px` });
  }

  /** Create both observers and observe the days that already mounted. */
  function start() {
    loadObserver = watch('150%', (entry, day) => {
      const near = getNear();
      if (!entry.isIntersecting || near.has(day)) return false;
      near.add(day);
      return true;
    });
    keepObserver = watch('400%', (entry, day) => {
      const near = getNear();
      if (entry.isIntersecting || !near.has(day)) return false;
      near.delete(day);
      return true;
    });
    // Days mount (and register) before this runs.
    for (const el of elements.keys()) {
      loadObserver.observe(el);
      keepObserver.observe(el);
    }
  }

  function stop() {
    loadObserver?.disconnect();
    keepObserver?.disconnect();
  }

  return { elements, register, start, stop };
}
