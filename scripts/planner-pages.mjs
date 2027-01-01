#!/usr/bin/env node
/**
 * Print which dates each page of a planner holds, as Markdown, from the app's own rule (src/lib/planner.js):
 *
 *     node scripts/planner-pages.mjs <year> [--month-start sun] [--week-page 34] [--month-page 8] [--first-month YYYY-MM]
 *
 * docs/PLANNER-2027-PAGES.md is this for 2027. For reading and checking against the book only: the app never reads it.
 */
import { defaultPlanner, normalizePlanner, plannerPage, weekCount, monthCount } from '../src/lib/planner.js';
import { dayStart } from '../src/lib/timeline.js';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const start = defaultPlanner(Number(args[0]));
const planner = normalizePlanner({
  ...start,
  monthStart: opt('--month-start') ?? start.monthStart,
  weekPage: Number(opt('--week-page') ?? start.weekPage),
  monthPage: Number(opt('--month-page') ?? start.monthPage),
  firstMonth: opt('--first-month') ?? start.firstMonth
});
if (!planner) {
  console.error('Usage: node scripts/planner-pages.mjs <year> [--month-start sun] [--week-page n] [--month-page n] [--first-month YYYY-MM]');
  process.exit(1);
}

const show = (day, o) => dayStart(day).toLocaleDateString('en-US', o);
const short = (day) => show(day, { weekday: 'short', month: 'short', day: 'numeric' });
const out = [
  `# ${planner.year} planner: pages and dates`, '',
  `Made by \`node scripts/planner-pages.mjs ${args.join(' ')}\` from \`src/lib/planner.js\`. Boxes are described in [PLANNER-COLUMNS-SPEC.md](PLANNER-COLUMNS-SPEC.md).`, '',
  '## Months', '', `Columns start on ${planner.monthStart === 'sun' ? 'Sunday' : 'Monday'}: four on the left page, three and Memo on the right.`, '',
  '| Left | Right | Month | Weeks (rows) |', '|---|---|---|---|'
];
for (let m = 0; m < monthCount(planner); m++) {
  const p = planner.monthPage + m * 2;
  const a = plannerPage(planner, p);
  const rows = Math.round((88.5 - 16.7) / (a.boxes[0].y1 - a.boxes[0].y0));
  out.push(`| P${p} | P${p + 1} | ${show(`${a.month}-01`, { month: 'long', year: 'numeric' })} | ${rows} |`);
}
out.push('', '## Weeks', '', '| Left | Column 1 | Column 2 | Column 3 | Right | Column 1 | Column 2 | Column 3, top | Column 3, bottom |', '|---|---|---|---|---|---|---|---|---|');
for (let w = 0; w < weekCount(planner); w++) {
  const p = planner.weekPage + w * 2;
  const cells = (page) => plannerPage(planner, page).boxes.map((b) => short(b.day)).join(' | ');
  out.push(`| P${p} | ${cells(p)} | P${p + 1} | ${cells(p + 1)} |`);
}
console.log(out.join('\n'));
