import { describe, expect, test } from 'vitest';
import fc from 'fast-check';
import { isCacheFresh, prioritizeBlobs } from '../src/services/github';
import { CACHE_TTL_MS } from '../src/utils/constants';

describe('prioritizeBlobs (fetch budget ordering)', () => {
  test('root README first, then source code, then prose/data; tree order kept within groups', () => {
    const blobs = [
      '.github/ISSUE_TEMPLATE/bug.md',
      'CHANGELOG.md',
      'README.md',
      'docs/README.md',
      'lib/a.js',
      'package.json',
      'src/b.ts',
      'src/c.py',
    ].map((path) => ({ path }));

    expect(prioritizeBlobs(blobs).map((b) => b.path)).toEqual([
      'README.md',
      'lib/a.js',
      'src/b.ts',
      'src/c.py',
      '.github/ISSUE_TEMPLATE/bug.md',
      'CHANGELOG.md',
      'docs/README.md',
      'package.json',
    ]);
  });

  test('is a permutation of its input and does not mutate it', () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom('README.md', 'a.ts', 'b.md', 'c.json', 'd/e.js', 'f.css')),
        (paths) => {
          const input = paths.map((path, i) => ({ path, i }));
          const snapshot = input.map((b) => b.i);
          const output = prioritizeBlobs(input);
          expect(input.map((b) => b.i)).toEqual(snapshot);
          expect([...output.map((b) => b.i)].sort((a, b) => a - b)).toEqual(snapshot);
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('isCacheFresh (same-session re-scan cache)', () => {
  const now = Date.parse('2026-12-04T12:00:00.000Z');

  test('fresh within TTL, stale at/after TTL', () => {
    expect(isCacheFresh(new Date(now - 1000).toISOString(), now)).toBe(true);
    expect(isCacheFresh(new Date(now - CACHE_TTL_MS + 1).toISOString(), now)).toBe(true);
    expect(isCacheFresh(new Date(now - CACHE_TTL_MS).toISOString(), now)).toBe(false);
  });

  test('invalid or future timestamps are never fresh', () => {
    expect(isCacheFresh('not-a-date', now)).toBe(false);
    expect(isCacheFresh(new Date(now + 60_000).toISOString(), now)).toBe(false);
  });
});
