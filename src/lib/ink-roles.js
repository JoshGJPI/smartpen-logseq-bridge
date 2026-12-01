/**
 * ink-roles — the Editor's opt-in Ink roles view (ED-10, deferred past Wave 3). Drawing only: no store
 * or save change. Each canvas stroke gets one role:
 *
 *   not-text   flagged Not text (`textless: true`): Transcribe never sends it      dashed grey
 *   sketch     linked to a sketch line (or any `kind` line): never sent either     teal
 *   unlinked   in no line and not Not text: the next Transcribe sends it           orange
 *   linked     in a text line                                                       black (as now)
 *
 * Pressure ink keeps its pressure-driven width in every role. Which lines are sketch lines isn't on
 * the canvas, so the store reads each canvas page once while the view is on (`kindLinesOf`).
 */
import { isKindLine } from './line-kinds.js';

export const INK_ROLES = [
  { id: 'unlinked', label: 'Will be sent', color: '#c2410c', hint: 'In no line yet: the next Transcribe sends it' },
  { id: 'sketch', label: 'Sketch', color: '#0f8a7e', hint: 'In a sketch line: never sent' },
  { id: 'not-text', label: 'Not text', color: '#9a9aa6', hint: 'Left out of transcripts on purpose: never sent' },
  { id: 'linked', label: 'In a line', color: '#000000', hint: 'Linked to a transcript line' }
];

const COLORS = Object.fromEntries(INK_ROLES.map((r) => [r.id, r.color]));

/** The colour a role draws in. */
export function inkRoleColor(role) {
  return COLORS[role] || '#000000';
}

/** Ids of a PageDoc's kind (sketch) lines. */
export function kindLinesOf(doc) {
  return new Set((doc?.transcript?.lines || []).filter(isKindLine).map((l) => l.id).filter(Boolean));
}

/** "book/page" for a stroke's page, as the store keys its kind lines. */
export function inkRolePageKey(pageInfo) {
  return pageInfo ? `${pageInfo.book}/${pageInfo.page}` : '';
}

/**
 * A stroke's role. `kindIds`: the kind-line ids of its page (null while unknown: linked ink then reads
 * as linked).
 */
export function inkRole(stroke, kindIds = null) {
  if (stroke?.textless === true) return 'not-text';
  const line = stroke?.blockUuid || null;
  if (!line) return 'unlinked';
  if (kindIds && kindIds.has(line)) return 'sketch';
  return 'linked';
}
