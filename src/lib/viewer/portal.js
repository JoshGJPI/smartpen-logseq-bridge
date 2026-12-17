/**
 * portal: a Svelte action that shows an element inside another one and can bring it home again. Focus mode moves each
 * page's header and transcript into its side column with it, so they stay the same mounted components: an unsaved
 * draft, its editor hold and the line → ink hover all survive the move.
 *
 * The element must be the only child of its home (the parent it was created in). `use:portal={host}`; null = home.
 * @param {HTMLElement} node
 * @param {HTMLElement|null} host
 */
export function portal(node, host) {
  const home = node.parentNode;
  function place(to) {
    const want = to || home;
    if (want && node.parentNode !== want) want.appendChild(node);
  }
  place(host);
  return {
    update: place,
    // Svelte only detaches the home; what was moved out of it has to go as well.
    destroy() { node.remove(); }
  };
}
