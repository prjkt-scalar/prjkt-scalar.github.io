import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getNew, toChangelog } from '../src/changes.ts';
import { toBuild, toSections } from '../src/devices.ts';
import { toGrid } from '../src/dots.ts';
import { LETTERS } from '../src/letters.ts';
import { matches, toPatterns } from '../src/search.ts';

const render = (lines: string[]) => {
  const { columns, rows, lit } = toGrid(lines);
  const cells = Array.from({ length: rows }, () => Array(columns).fill('.'));
  for (const [x, y] of lit) cells[y][x] = '#';
  return cells.map((row) => row.join(''));
};

test('draws the time on one line', () => {
  assert.deepEqual(render(['1:7']), [
    '..#.....#####',
    '.##.........#',
    '..#...#....#.',
    '..#.......#..',
    '..#...#...#..',
    '..#.......#..',
    '.###......#..',
  ]);
});

test('has a dot glyph for every character of a codename', () => {
  for (const character of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_') {
    const { columns, rows, lit } = toGrid([character], LETTERS);
    assert.deepEqual([columns, rows], [5, 7], character);
    assert.ok(lit.length > 4, character);
  }
});

test('centers a short hour above the minutes', () => {
  const rows = render(['1', '00']);
  assert.equal(rows.length, 16);
  assert.equal(rows[0], '.....#.....');
  assert.equal(rows[9], '.###...###.');
});

test('reads the newest build, or none', () => {
  assert.equal(toBuild([]), undefined);
  const file = {
    filename: 'a.zip', size: 1.5 * 1024 ** 3, os_patch_level: '2026-12-05', sha256: 'abc', url: 'https://example.com/a.zip',
  };
  assert.deepEqual(toBuild([{ datetime: 1798416000, version: 'Lawrence', files: [file] }]), {
    version: 'Lawrence', date: 'December 28, 2026', size: '1.50 GiB', patch: '2026-12-05',
    url: file.url, filename: 'a.zip', sha256: 'abc',
  });
});

test('reads changelogs and notes, without the underlines and repeated dates', () => {
  assert.deepEqual(toSections('2026-12-28\n----------\n\n28122026\n\n- One\n- Two\n  lines\n\n2026-12-01\n----------\n\n- Old\n'), [
    { title: '2026-12-28', items: ['One', 'Two lines'] },
    { title: '2026-12-01', items: ['Old'] },
  ]);
  assert.deepEqual(toSections('• Clean flash\n\nCredits\n• @someone for testing\n'), [
    { title: '', items: ['Clean flash'] },
    { title: 'Credits', items: ['@someone for testing'] },
  ]);
});

test('reads the source changelog', () => {
  const text = `Project Scalar 17 "Lawrence" source changelog
Commits on top of LineageOS. 28 December 2026.
2 commits by 2 authors.

packages/apps/Settings (2)  https://github.com/prjkt-scalar/android_packages_apps_Settings/commits/17
------------------------------------------------------------
e800d4f73  Settings: Add a page (#41) (Pranav Vashi)
bc3f6134b  Fix a crash (Quince)

Also included: LMOFreeform (freeform windows)
`;
  const repo = 'https://github.com/prjkt-scalar/android_packages_apps_Settings';
  const expected = {
    name: 'Lawrence',
    time: Date.parse('28 December 2026'),
    intro: 'Commits on top of LineageOS. 28 December 2026. 2 commits by 2 authors.',
    changes: [
      {
        part: 'Settings',
        isVisible: true,
        title: 'Add a page (#41)',
        author: 'Pranav Vashi',
        url: `${repo}/commit/e800d4f73`,
        text: 'Settings: Add a page (#41) (Pranav Vashi)',
      },
      {
        part: 'Settings',
        isVisible: true,
        title: 'Fix a crash',
        author: 'Quince',
        url: `${repo}/commit/bc3f6134b`,
        text: 'Fix a crash (Quince)',
      },
    ],
    outro: 'Also included: LMOFreeform (freeform windows)',
  };
  assert.deepEqual(toChangelog(text), expected);
  assert.deepEqual(toChangelog(text.replaceAll('\n', '\r\n')), expected);

  const rebased = toChangelog(text.replace('e800d4f73', '0123456ab').replace('Fix a crash', 'Add a clock'));
  assert.deepEqual(getNew(rebased.changes, expected.changes).map(({ title }) => title), ['Add a clock']);
});

test('finds phones by any part, without minding spaces, case or dashes', () => {
  const phone = 'Redmi Note 10 Pro\nsweet\nsomeone';
  const find = (query: string) => matches(phone, toPatterns(query));
  for (const query of ['', 'note10', 'pro redmi', 'NOTE-10', 'swe', 'some']) assert.ok(find(query), query);
  for (const query of ['prosweet', 'note 11', '.*x']) assert.ok(!find(query), query);
});
