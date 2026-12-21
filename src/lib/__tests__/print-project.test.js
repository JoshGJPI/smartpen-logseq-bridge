/**
 * lib/print/print-project.js (v5.1.0): a project tag's blocks as a print job —
 * which strokes and lines each page prints, its heading, the order, and the HTML.
 */
import { describe, it, expect } from 'vitest';
import {
  projectItems, projectPagePlan, projectPrintPage, projectNote, isProjectItem, PROJECT_CONTENTS
} from '$lib/print/print-project.js';
import { addRefs, refKey, toRef } from '$lib/print/print-list.js';
import { buildPrintHtml } from '$lib/print/print-html.js';
import { sheetFor, normalizePrintOptions } from '$lib/print/print-layout.js';

const TAG = '2206-017';
const OTHER = '5444-006';
const DAY1 = new Date(2026, 11, 10, 9, 0).getTime();
const DAY2 = new Date(2026, 11, 17, 14, 0).getTime();

const line = (id, text, indentLevel = 0, extra = {}) => ({ id, text, indentLevel, parentId: null, checked: null, ...extra });
const stroke = (id, lineId, y, t = DAY1) => ({
  id, lineId, startTime: t, endTime: t + 10, points: [[10, y], [30, y + 1]]
});

/** Two projects on one page: 2206-017's block (lines a–c) and 5444-006's (d–e). */
function twoProjectPage() {
  return {
    transcript: {
      lines: [
        line('a', '2206-017 Call about blower door test'),
        line('b', 'Meet on site Tuesday', 1, { checked: false }),
        line('c', 'Bring the gauge', 2),
        line('d', '5444-006 Review set'),
        line('e', 'Send to the reviewer', 1, { checked: true })
      ]
    },
    strokes: [
      stroke('s1', 'a', 10), stroke('s2', 'b', 16), stroke('s3', 'c', 22, DAY2),
      stroke('s4', 'd', 40), stroke('s5', 'e', 46),
      stroke('s6', null, 23)   // an underline inside 2206-017's ink box
    ]
  };
}

describe('projectPagePlan', () => {
  it("prints only this project's block on a page with two projects", () => {
    const doc = twoProjectPage();
    const plan = projectPagePlan(doc, { tag: TAG });
    expect(plan.why).toBe('scoped');
    expect(plan.strokes.map((s) => s.id)).toEqual(['s1', 's2', 's3', 's6']);
    expect(plan.blocks).toHaveLength(1);
    expect(plan.blocks[0].map((l) => l.id)).toEqual(['a', 'b', 'c']);

    const other = projectPagePlan(doc, { tag: OTHER });
    expect(other.strokes.map((s) => s.id)).toEqual(['s4', 's5']);
    expect(other.blocks[0].map((l) => l.id)).toEqual(['d', 'e']);
  });

  it('keeps indent relative to the block root', () => {
    const doc = twoProjectPage();
    doc.transcript.lines = [line('x', 'Notes'), ...doc.transcript.lines.map((l) => ({ ...l, indentLevel: l.indentLevel + 1 }))];
    const plan = projectPagePlan(doc, { tag: TAG });
    expect(plan.blocks[0].map((l) => l.indentLevel)).toEqual([0, 1, 2]);
    // the doc's own lines are not changed
    expect(doc.transcript.lines[1].indentLevel).toBe(1);
  });

  it('prints the whole page when the number is written nowhere on it', () => {
    const doc = twoProjectPage();
    const plan = projectPagePlan(doc, { tag: '9999-001' });
    expect(plan.why).toBe('whole-page');
    expect(plan.strokes).toHaveLength(6);
    expect(plan.blocks).toHaveLength(1);
    expect(plan.blocks[0]).toHaveLength(5);
  });

  it('prints the whole page when it has no transcript', () => {
    const plan = projectPagePlan({ strokes: [stroke('s1', null, 5)], transcript: { lines: [] } }, { tag: TAG });
    expect(plan).toEqual({ why: 'untranscribed', blocks: [], strokes: [expect.objectContaining({ id: 's1' })] });
    expect(projectPagePlan(null, { tag: TAG })).toEqual({ why: 'untranscribed', blocks: [], strokes: [] });
  });

  it('honours a hand add: a line made a root of the project', () => {
    const doc = twoProjectPage();
    const plan = projectPagePlan(doc, { tag: TAG, correction: { add: ['d'] } });
    expect(plan.blocks.map((b) => b.map((l) => l.id))).toEqual([['a', 'b', 'c'], ['d', 'e']]);
    expect(plan.strokes.map((s) => s.id)).toEqual(['s1', 's2', 's3', 's4', 's5', 's6']);
  });

  it('honours a hand remove: a root that matched by accident', () => {
    const doc = twoProjectPage();
    doc.transcript.lines.push(line('f', 'Called 2206-017 office back'), line('g', 'left a message', 1));
    doc.strokes.push(stroke('s7', 'f', 60), stroke('s8', 'g', 66));
    expect(projectPagePlan(doc, { tag: TAG }).blocks).toHaveLength(2);
    const plan = projectPagePlan(doc, { tag: TAG, correction: { remove: ['f'] } });
    expect(plan.blocks.map((b) => b.map((l) => l.id))).toEqual([['a', 'b', 'c']]);
    expect(plan.strokes.map((s) => s.id)).not.toContain('s7');
  });

  it('a removed last root leaves the page whole, as the tag page does', () => {
    const plan = projectPagePlan(twoProjectPage(), { tag: TAG, correction: { remove: ['a'] } });
    expect(plan.why).toBe('whole-page');
  });

  it("untrusted links: the blocks' lines by text, the whole page's ink (as the tag page's Ink view)", () => {
    const plan = projectPagePlan(twoProjectPage(), { tag: TAG, trusted: false });
    expect(plan.why).toBe('untrusted');
    expect(plan.blocks[0].map((l) => l.id)).toEqual(['a', 'b', 'c']);
    expect(plan.strokes).toHaveLength(6);
  });
});

describe('projectNote', () => {
  it('says why a section is not narrowed', () => {
    expect(projectNote('scoped', 'ink')).toBe('');
    expect(projectNote('whole-page', 'text')).toMatch(/number isn’t written/);
    expect(projectNote('untranscribed', 'ink')).toMatch(/not transcribed/);
    expect(projectNote('untrusted', 'ink')).toMatch(/Relink/);
    expect(projectNote('untrusted', 'text')).toBe('');
  });
});

describe('projectPrintPage', () => {
  const PAPER = { x0: 0, y0: 0, x1: 60, y1: 90 };

  it("ink: the blocks' strokes on the page's paper, dated by those strokes", () => {
    const plan = projectPagePlan(twoProjectPage(), { tag: TAG });
    const page = projectPrintPage(plan, 'ink', { title: 'Legal · P35', paperFrame: PAPER, rotation: 90, background: null });
    expect(page.inkOnly).toBe(true);
    expect(page.frame).toEqual(PAPER);
    expect(page.rotation).toBe(90);
    expect(page.strokes.map((s) => s.id)).toEqual(['s1', 's2', 's3', 's6']);
    expect(page.subtitle).toBe('Dec 10 – Dec 17, 2026');
    expect(page.note).toBe('');
  });

  it('dates follow the printed ink, not the page', () => {
    const plan = projectPagePlan(twoProjectPage(), { tag: OTHER });
    expect(projectPrintPage(plan, 'ink', { title: 't', paperFrame: PAPER }).subtitle).toBe('Dec 10, 2026');
  });

  it('text: the blocks, no frame, no ink', () => {
    const plan = projectPagePlan(twoProjectPage(), { tag: TAG });
    const page = projectPrintPage(plan, 'text', { title: 'Legal · P35' });
    expect(page.textOnly).toBe(true);
    expect(page.frame).toBeNull();
    expect(page.blocks[0].map((l) => l.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('projectItems', () => {
  const recs = [
    { book: 388, pageId: '12' }, { book: '388v2', page: 3 }, { book: 3017, pageId: '151b' }, { book: 388, pageId: '2' }
  ];
  const dates = new Map([['388/12', { first: '2026-12-15' }], ['388v2/3', { first: '2026-11-02' }], ['3017/151b', { first: '2026-12-15' }]]);

  it('orders pages by the first day written, undated last in notebook order', () => {
    const items = projectItems(recs, TAG, dates);
    expect(items.map((i) => `${i.book}/${i.pageId}`)).toEqual(['388v2/3', '388/12', '3017/151b', '388/2']);
    expect(items.every((i) => isProjectItem(i) && i.tag === TAG)).toBe(true);
  });

  it('joins the print list beside the same page, once per tag', () => {
    const [item] = projectItems([{ book: 388, pageId: '12' }], TAG);
    expect(refKey(item)).toBe('proj:2206-017:388/12');
    expect(toRef(item)).toEqual({ book: '388', pageId: '12', project: true, tag: TAG });
    const list = addRefs([{ book: '388', pageId: '12' }], [item, item]);
    expect(list).toHaveLength(2);
    expect(toRef({ book: '388', pageId: '12', project: true })).toBeNull();
  });
});

describe('print options', () => {
  it('remembers Ink, Text or Whole pages for project blocks, Ink by default', () => {
    expect(PROJECT_CONTENTS).toEqual(['ink', 'text', 'pages']);
    expect(normalizePrintOptions({}).projectContent).toBe('ink');
    expect(normalizePrintOptions({ projectContent: 'text' }).projectContent).toBe('text');
    expect(normalizePrintOptions({ projectContent: 'both' }).projectContent).toBe('ink');
  });
});

describe('project pages in the print HTML', () => {
  const sheet = sheetFor({ layout: '1-portrait' });
  const opts = (o = {}) => ({ ...normalizePrintOptions(o), sheet, docTitle: '2206-017 project blocks' });
  const plan = () => projectPagePlan(twoProjectPage(), { tag: TAG });

  it('text mode prints the heading, the block lines and task boxes, never ink', () => {
    const page = projectPrintPage(plan(), 'text', { title: 'Legal · P35' });
    // the job's general content choice doesn't change a project page
    const html = buildPrintHtml([page], opts({ content: 'strokes' }));
    expect(html).toContain('<h2 class="lb"><span class="lb-t">Legal · P35</span><span class="lb-s">Dec 10 – Dec 17, 2026</span></h2>');
    expect(html).toContain('2206-017 Call about blower door test');
    expect(html).toContain('Meet on site Tuesday');
    expect(html).toContain('padding-left:2.8em');
    expect(html).toContain('class="box"');
    expect(html).not.toContain('5444-006');
    expect(html).not.toContain('<figure');
  });

  it('text mode: two blocks each get a group; a sketch line prints its label', () => {
    const doc = twoProjectPage();
    doc.transcript.lines.push(line('k', '2206-017 framing', 0), line('m', 'Wall section', 1, { kind: 'sketch', bounds: { minX: 0, maxX: 5, minY: 70, maxY: 80 } }));
    const page = projectPrintPage(projectPagePlan(doc, { tag: TAG }), 'text', { title: 'P35' });
    const html = buildPrintHtml([page], opts());
    expect(html.match(/class="blk"/g)).toHaveLength(2);
    expect(html).toContain('SKETCH</span> <span class="tx">Wall section');
  });

  it('ink mode prints the figure with the note, and no transcript even under Ink + text', () => {
    const page = projectPrintPage(projectPagePlan(twoProjectPage(), { tag: TAG, trusted: false }), 'ink',
      { title: 'P35', paperFrame: { x0: 0, y0: 0, x1: 60, y1: 90 } });
    const html = buildPrintHtml([page], opts({ content: 'both' }));
    expect(html).toContain('<figure class="ink">');
    expect(html).toContain('class="lb-n">Whole page: ink not linked to lines');
    expect(html).not.toContain('<section class="page-tx"');
  });

  it('a text page with no lines says so', () => {
    const page = projectPrintPage({ why: 'untranscribed', blocks: [], strokes: [] }, 'text', { title: 'P9' });
    expect(buildPrintHtml([page], opts())).toContain('<p class="none">Not transcribed</p>');
  });

  it('stays white: no theme token, no data-theme, white body', () => {
    document.documentElement.setAttribute('data-theme', 'kraft');
    try {
      const html = buildPrintHtml([
        projectPrintPage(plan(), 'text', { title: 'P35' }),
        projectPrintPage(plan(), 'ink', { title: 'P35', paperFrame: { x0: 0, y0: 0, x1: 60, y1: 90 } })
      ], opts());
      expect(html).toContain('background: #fff');
      expect(html).not.toMatch(/var\(--/);
      expect(html).not.toContain('data-theme');
    } finally {
      document.documentElement.removeAttribute('data-theme');
    }
  });
});
