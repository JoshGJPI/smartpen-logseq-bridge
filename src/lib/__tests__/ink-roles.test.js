import { describe, it, expect } from 'vitest';
import { inkRole, kindLinesOf, inkRolePageKey, inkRoleColor, INK_ROLES } from '../ink-roles.js';

describe('ink roles (ED-10)', () => {
  const kinds = new Set(['k1']);
  it('reads Not text first, then unlinked, sketch and linked', () => {
    expect(inkRole({ textless: true, blockUuid: 'k1' }, kinds)).toBe('not-text');
    expect(inkRole({ blockUuid: null }, kinds)).toBe('unlinked');
    expect(inkRole({}, null)).toBe('unlinked');
    expect(inkRole({ blockUuid: 'k1' }, kinds)).toBe('sketch');
    expect(inkRole({ blockUuid: 'L2' }, kinds)).toBe('linked');
    expect(inkRole({ blockUuid: 'k1' }, null)).toBe('linked');
  });

  it('finds a page\'s kind lines and keys pages by book and page', () => {
    const doc = { transcript: { lines: [{ id: 'a', text: 'x' }, { id: 'k', kind: 'sketch', text: 'Plan' }] } };
    expect([...kindLinesOf(doc)]).toEqual(['k']);
    expect(kindLinesOf(null).size).toBe(0);
    expect(inkRolePageKey({ book: '388v2', page: 12 })).toBe('388v2/12');
  });

  it('gives every role a colour, black by default', () => {
    for (const r of INK_ROLES) expect(inkRoleColor(r.id)).toBe(r.color);
    expect(inkRoleColor('nope')).toBe('#000000');
  });
});
