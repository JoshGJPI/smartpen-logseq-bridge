/** A title block from an SVG file: reading it, making it safe, its size, its words. */
import { describe, it, expect } from 'vitest';
import { cleanSvg } from '../sheets/svg-clean.js';
import { readBlock, blockFields, blockSvg, blockPlace, recleanBlock } from '../sheets/title-block.js';
import { newSheet, readSheet, serializeSheet } from '../sheets/normalize.js';
import { setPaper } from '../sheets/edits.js';
import { drawArea } from '../sheets/sizes.js';

const svg = (body, attrs = 'width="24in" height="36in" viewBox="0 0 240 360"') => `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${attrs}>${body}</svg>`;
const LINE = '<path d="M0 0L9 9"/>';
const clean = (body, attrs) => { const r = cleanSvg(svg(body, attrs)); expect(r.message).toBeUndefined(); return r; };
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('cleanSvg', () => {
  it.each([
    ['<script>alert(1)</script>', 'scripts'], ['<svg:script>x</svg:script>', 'scripts'], ['<foreignObject><body onload="x"/></foreignObject>', 'web page parts'],
    ['<path d="M0 0" onclick="alert(1)"/>', 'scripts'], ['<image href="https://example.com/a.png" width="1" height="1"/>', 'pictures kept in other files'],
    ['<image xlink:href="file:///c:/a.png" width="1" height="1"/>', 'pictures kept in other files'], ['<image href="data:image/svg+xml;base64,PHN2Zz4=" width="1" height="1"/>', 'pictures that aren’t PNG or JPEG'],
    ['<use href="https://example.com/a.svg#b"/>', 'links to other files'], ['<rect fill="url(https://example.com/x)" width="1" height="1"/>', 'links to other files'],
    ['<rect style="fill:url(//example.com/x)" width="1" height="1"/>', 'links to other files'], ['<style>path{fill:url(http://example.com)}</style>', 'links to other files'],
    ['<iframe src="https://example.com"/>', 'web page parts'], ['<animate attributeName="href" to="javascript:alert(1)"/>', '<animate>'], ['<set attributeName="onload" to="x"/>', '<set>'],
    ['<mask id="m"/>', 'masks'], ['<svg x="1"><path d="M0 0"/></svg>', 'drawings inside the drawing']
  ])('takes out %s and says so', (body, said) => {
    const r = clean(body + LINE);
    expect(r.leftOut).toContain(said);
    expect(r.svg).toContain('d="M0 0L9 9"');
    expect(r.svg).not.toMatch(/script|onclick|onload|example\.com|javascript|file:|foreignObject|iframe|animate|<set|svg\+xml|style/i);
  });
  it('a link becomes a plain group, javascript: and all', () => {
    expect(clean(`<a xlink:href="javascript:alert(1)">${LINE}</a>`).svg).toBe('<g><path d="M0 0L9 9"/></g>');
  });
  it('markup hidden in text, CDATA or an attribute stays text', () => {
    const r = clean('<text>&lt;script&gt;<![CDATA[<img src=x onerror=alert(1)>]]></text><text font-family="&quot;&gt;&lt;script&gt;">x</text>');
    expect(r.svg).toBe('<text>&lt;script&gt;&lt;img src=x onerror=alert(1)&gt;</text><text>x</text>');
  });
  it('an expanding <use> bomb, one that holds itself, and endless nesting are refused at once', () => {
    let bomb = '<g id="a0"><path d="M0 0"/></g>';
    for (let i = 1; i < 40; i++) bomb += `<g id="a${i}">${`<use href="#a${i - 1}"/>`.repeat(10)}</g>`;
    expect(cleanSvg(svg(bomb)).message).toMatch(/too detailed/);
    expect(cleanSvg(svg('<g id="a"><use href="#a"/></g>')).message).toMatch(/too detailed/);
    expect(cleanSvg(svg('<g>'.repeat(5000) + '</g>'.repeat(5000))).message).toMatch(/nested/);
    let chain = '<g id="b0"><path d="M0 0"/></g>';
    for (let i = 1; i < 9000; i++) chain = `<g id="b${i}"><use href="#b${i - 1}"/></g>${chain}`;
    expect(cleanSvg(svg(chain)).ok).toBe(false);
  });
  it('entities of its own are never expanded; Illustrator’s DOCTYPE is passed over', () => {
    const doc = (body) => `<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/x.dtd" [<!ENTITY ns "http://ns.adobe.com/"><!ENTITY x "&ns;&ns;">]>${svg(body, 'xmlns:x="&ns;" width="1in" height="1in"').replace(/^<\?xml.*?\?>/, '')}`;
    expect(cleanSvg(doc(LINE)).ok).toBe(true);
    expect(cleanSvg(doc('<text>&x;</text>')).message).toMatch(/entities/);
  });
  it('writes a style sheet onto the elements, the stronger rule winning', () => {
    const r = clean('<style>/* a */ @import url(x.css); @media print{path{fill:red}} .cls-1,.b{fill:none;stroke:#231f20;stroke-width:.5px} g > .cls-1{stroke:blue} path{stroke:green;opacity:.5} #k:hover{fill:red}</style>'
      + '<g><path class="cls-1" d="M0 0"/><path class="b" fill="red" style="stroke-width:2" d="M1 1"/></g><path class="cls-1" id="k" d="M2 2"/>');
    const [a, b, c] = r.svg.match(/<path[^>]*>/g);
    expect(a).toContain('stroke="blue"');
    expect(a).toContain('stroke-width=".5px"');
    expect(a).toContain('opacity=".5"');
    expect(b).toMatch(/fill="none".*stroke="#231f20".*stroke-width="2"/);
    expect(c).toContain('stroke="#231f20"');
    expect(r.svg).not.toContain('class');
  });
  it('keeps pictures inside the file, clip paths and gradients, under ids of its own', () => {
    const r = clean(`<defs><clipPath id="c"><rect width="1" height="1"/></clipPath><linearGradient id="g"><stop offset="0" stop-color="#fff"/></linearGradient></defs><g clip-path="url(#c)"><rect fill="url('#g')" width="9" height="9"/><image xlink:href="${PNG}" width="1" height="1"/></g>`);
    expect(r.leftOut).toEqual([]);
    expect(r.svg).toMatch(/clipPath id="tb-c".*clip-path="url\(#tb-c\)".*fill="url\(#tb-g\)"/);
    expect(r.svg).toContain(`href="${PNG}"`);
  });
  it('cleaning a clean drawing changes nothing', () => {
    const r = clean(`<style>text{fill:#333}</style><g id="a"><text x="1"> A &amp; "B" {{title}} </text></g><use xlink:href="#a"/>${LINE}`);
    expect(recleanBlock({ svg: r.svg, viewBox: r.viewBox })).toBe(r.svg);
    const styled = clean(LINE, 'width="1in" height="1in" fill="none" stroke="red"');
    expect(recleanBlock({ svg: styled.svg, viewBox: styled.viewBox })).toBe(styled.svg);
  });
  it.each([['', /isn’t an SVG/], ['%PDF-1.7', /isn’t an SVG/], ['<html><body/></html>', /isn’t an SVG/], ['<svg><path></svg>', /damaged/], ['<svg><path d="M0', /damaged/],
    ['<svg width="1in" height="1in"/>', /nothing in it/], ['<svg><path d="M0 0"/></svg>', /how large/], ['<svg width="1in" height="1in"><g/></svg>', /nothing in it/]])('says why %s can’t be used', (text, why) => {
    expect(cleanSvg(text)).toMatchObject({ ok: false, message: expect.stringMatching(why) });
  });
  it('is quick on text made to be slow', () => {
    const t = performance.now();
    cleanSvg(svg(`<style>${'/*'.repeat(50000)}${'a '.repeat(100000)}</style>${LINE}`));
    cleanSvg(svg(`<style>${'g '.repeat(300)}path{fill:red}</style>${'<g>'.repeat(150)}${LINE.repeat(2000)}${'</g>'.repeat(150)}`));
    expect(performance.now() - t).toBeLessThan(2000);
  });
});

describe('title block', () => {
  const paper = newSheet({ name: 'S', size: 'archD' });
  const read = (attrs, body = '<text>{{Project}} {{ sheet number }} {{client}}</text>') => readBlock(svg(body, attrs), 'jpi.svg', paper);
  it.each([['width="24in" height="36in"', 24, 36], ['width="609.6mm" height="914.4mm"', 24, 36], ['width="1728" height="2592"', 24, 36], ['viewBox="0 0 1728 2592"', 24, 36],
    ['width="2304px" height="3456px"', 24, 36], ['width="288px" height="960px"', 3, 10], ['width="216pt" height="720pt"', 3, 10]])('true size from %s', (attrs, w, h) => {
    const { block } = read(attrs);
    expect(block.w).toBeCloseTo(w, 6);
    expect(block.h).toBeCloseTo(h, 6);
  });
  it('refuses one larger than the paper, tiny, or of uncertain size', () => {
    expect(read('width="36in" height="24in"').message).toMatch(/larger than this sheet/);
    expect(read('width="0.1in" height="2in"').message).toMatch(/only/);
    expect(read('width="3in" height="200" viewBox="0 0 1 1"').message).toMatch(/units/);
  });
  it('a full sheet lies on the paper, a small one in the corner by the border, and each leaves room', () => {
    const full = setPaper(paper, { block: read('width="24in" height="36in"').block, template: 'block' });
    expect(blockPlace(full)).toEqual({ x: 0, y: 0, w: 24, h: 36 });
    expect(drawArea(full)).toEqual({ x0: 2, y0: 1.25, x1: 19.75, y1: 34.75 });
    const strip = setPaper(paper, { block: read('width="3in" height="30in"').block, template: 'block' });
    expect(blockPlace(strip)).toMatchObject({ x: 20.25, y: 5.25 });
    expect(drawArea(strip).x1).toBeCloseTo(19.75, 9);
    expect(setPaper(paper, { template: 'block' }).template).not.toBe('block'); // none to show
  });
  it('fills its words, escaped, and asks for the ones it names', () => {
    let s = setPaper(paper, { block: read('width="24in" height="36in"').block, template: 'block' });
    expect(blockFields(s.block)).toEqual([{ id: 'project', label: 'Project' }, { id: 'number', label: 'Sheet number' }, { id: 'client', label: 'Client' }]);
    s = setPaper(s, { fields: { project: '1234-005 <b>&', client: '{{number}}' } });
    expect(blockSvg(s)).toContain('<text>1234-005 &lt;b&gt;&amp;  {{number}}</text>');
    expect(blockFields({ svg: '<text>{{constructor}} {{__proto__}}</text>' }).map((f) => f.id)).toEqual(['constructor', 'proto']);
    expect(blockSvg({ ...s, block: { ...s.block, svg: '<text>{{constructor}}</text>' } })).toContain('<text></text>');
  });
  it('is in the sheet’s file, and cleaned again when that is opened', () => {
    const s = setPaper(paper, { block: read('width="24in" height="36in"').block, template: 'block' });
    expect(readSheet(serializeSheet(s)).sheet).toEqual({ ...s });
    const tampered = JSON.parse(serializeSheet(s));
    tampered.block.svg += '<image href="https://example.com/x.png"/><script>1</script>';
    expect(readSheet(tampered).sheet.block.svg).toBe(s.block.svg);
    tampered.block.svg = '</svg><script>1</script>';
    expect(readSheet(tampered)).toMatchObject({ ok: false, reason: 'damaged' });
    expect(readSheet({ ...JSON.parse(serializeSheet(s)), block: undefined })).toMatchObject({ ok: false, reason: 'damaged' });
  });
});
