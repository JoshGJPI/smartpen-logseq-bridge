import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../storage/local-store.js', () => ({ getPage: vi.fn() }));
vi.mock('../storage/graph-export.js', () => ({ exportPageDocToGraph: vi.fn() }));

import { getPage } from '../storage/local-store.js';
import { exportPageDocToGraph } from '../storage/graph-export.js';
import { sendPageToGraph } from '../storage/page-graph-send.js';

describe('sendPageToGraph', () => {
  let log;
  const args = () => ({ book: '388', pageRef: '12', name: 'B388 P12', ready: true, log });
  beforeEach(() => {
    vi.clearAllMocks();
    log = vi.fn();
  });

  it('warns and reads nothing when no graph folder is set', async () => {
    await sendPageToGraph({ ...args(), ready: false });
    expect(log).toHaveBeenCalledWith(expect.stringContaining('No LogSeq graph folder'), 'warning');
    expect(getPage).not.toHaveBeenCalled();
  });

  it('reports an unreadable page', async () => {
    getPage.mockResolvedValue(null);
    await sendPageToGraph(args());
    expect(log).toHaveBeenCalledWith('Could not read B388 P12', 'error');
    expect(exportPageDocToGraph).not.toHaveBeenCalled();
  });

  it('reports a failed export', async () => {
    getPage.mockResolvedValue({});
    exportPageDocToGraph.mockResolvedValue({ success: false, error: 'boom' });
    await sendPageToGraph(args());
    expect(log).toHaveBeenCalledWith('Send to LogSeq failed for B388 P12: boom', 'error');
  });

  it('reports success with the duplicate note', async () => {
    getPage.mockResolvedValue({});
    exportPageDocToGraph.mockResolvedValue({ success: true, added: 3, duplicates: 2, total: 9 });
    await sendPageToGraph(args());
    expect(log).toHaveBeenCalledWith('Sent B388 P12 to LogSeq: +3 stroke(s), 2 already published, 9 total on the page', 'success');
  });

  it('logs info when nothing was added', async () => {
    getPage.mockResolvedValue({});
    exportPageDocToGraph.mockResolvedValue({ success: true, added: 0, duplicates: 0, total: 4 });
    await sendPageToGraph(args());
    expect(log).toHaveBeenCalledWith(expect.stringContaining('+0 stroke(s), 4 total'), 'info');
  });

  it('catches a thrown error', async () => {
    getPage.mockRejectedValue(new Error('disk'));
    await sendPageToGraph(args());
    expect(log).toHaveBeenCalledWith('Send to LogSeq failed: disk', 'error');
  });
});
