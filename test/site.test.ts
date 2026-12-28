import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toBuild } from '../src/devices.ts';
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
  const file = { size: 1.5 * 1024 ** 3, os_patch_level: '2026-12-05', url: 'https://example.com/a.zip' };
  assert.deepEqual(toBuild([{ datetime: 1798416000, files: [file] }]), {
    date: 'December 28, 2026', size: '1.50 GiB', patch: '2026-12-05', url: file.url,
  });
});

test('finds phones by any part, without minding spaces, case or dashes', () => {
  const phone = 'Redmi Note 10 Pro\nsweet\nsomeone';
  const find = (query: string) => matches(phone, toPatterns(query));
  for (const query of ['', 'note10', 'pro redmi', 'NOTE-10', 'swe', 'some']) assert.ok(find(query), query);
  for (const query of ['prosweet', 'note 11', '.*x']) assert.ok(!find(query), query);
});
