import { describe, it, expect, vi, afterEach } from 'vitest';
import { savedPdfToast } from '../../stores/print.js';

/** Save PDF's result toast (deferred past Wave 3): the file name and Open folder, nothing opened by itself. */
describe('savedPdfToast', () => {
  afterEach(() => { delete window.printAPI; });

  it('names the file and offers Open folder, which asks main to show the saved PDF', async () => {
    const showSavedPdf = vi.fn(() => Promise.resolve(true));
    window.printAPI = { showSavedPdf };
    const t = savedPdfToast('4 pages', 'C:\\Users\\me\\Documents\\Notes P42.pdf');
    expect(t.text).toBe('Saved PDF of 4 pages · Notes P42.pdf');
    expect(t.actions.map((a) => a.label)).toEqual(['Open folder']);
    expect(showSavedPdf).not.toHaveBeenCalled();
    t.actions[0].run();
    expect(showSavedPdf).toHaveBeenCalledTimes(1);
  });

  it('has no button outside Electron', () => {
    expect(savedPdfToast('1 page', '/tmp/a.pdf').actions).toEqual([]);
  });
});
