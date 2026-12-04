import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import fc from 'fast-check';
import {
  aggregateRoom,
  countLines,
  createEntranceHallRoom,
  detectComments,
  detectLongFile,
  detectMissingModuleDocs,
  getD2Severity,
  hasRootReadme,
  scanFileContent,
} from '../src/services/detector';

describe('D-1: Long File Detector (unit tests)', () => {
  test('0 lines = none', () => {
    expect(detectLongFile(0)).toBe('none');
  });

  test('400 lines = none (boundary)', () => {
    expect(detectLongFile(400)).toBe('none');
  });

  test('401 lines = light (boundary)', () => {
    expect(detectLongFile(401)).toBe('light');
  });

  test('500 lines = light', () => {
    expect(detectLongFile(500)).toBe('light');
  });

  test('501 lines = medium', () => {
    expect(detectLongFile(501)).toBe('medium');
  });

  test('800 lines = medium', () => {
    expect(detectLongFile(800)).toBe('medium');
  });

  test('801 lines = heavy', () => {
    expect(detectLongFile(801)).toBe('heavy');
  });

  test('countLines ignores a single trailing newline (POSIX files)', () => {
    expect(countLines('')).toBe(0);
    expect(countLines('a')).toBe(1);
    expect(countLines('a\n')).toBe(1);
    expect(countLines('a\r\n')).toBe(1);
    expect(countLines('a\nb')).toBe(2);
    expect(countLines('a\n\n')).toBe(2);
  });

  test('D-1 applies to source code only, never to .md/.json prose or data', () => {
    const longText = Array.from({ length: 900 }, (_, i) => `line ${i}`).join('\n');
    expect(scanFileContent('CHANGELOG.md', longText).issues).toEqual([]);
    expect(scanFileContent('data/fixtures.json', longText).severity).toBe('none');
    const longCode = ['/** Documented module */', ...longText.split('\n')].join('\n');
    expect(scanFileContent('src/big.ts', longCode).severity).toBe('heavy');
  });

  test('400-line file ending with a newline stays clean', () => {
    const body = Array.from({ length: 399 }, (_, i) => `export const a${i} = ${i};`);
    const content = ['/** Documented module */', ...body].join('\n') + '\n';
    const room = scanFileContent('src/boundary.ts', content);
    expect(room.lineCount).toBe(400);
    expect(room.severity).toBe('none');
  });
});

describe('D-2: TODO/FIXME/HACK Comment Detector (unit tests)', () => {
  test('detects TODO in JS/TS single-line comment', () => {
    const matches = detectComments('// TODO: refactor helper', '.ts');
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ line: 1, type: 'TODO' });
  });

  test('detects case-insensitive fixme and hack in multi-line comment', () => {
    const content = `/*\n * fixme: handle null\n * hack: temporary override\n */`;
    const matches = detectComments(content, '.js');
    expect(matches.map((m) => ({ line: m.line, type: m.type }))).toEqual([
      { line: 2, type: 'FIXME' },
      { line: 3, type: 'HACK' },
    ]);
  });

  test('does NOT match identifiers like todoList or handleFIXME', () => {
    const content = `const todoList = [];\nconst handleFIXME = () => 'hackValue';`;
    expect(detectComments(content, '.ts')).toEqual([]);
  });

  test('does NOT match string literals or URLs containing // and TODO', () => {
    const content = [
      'const msg = "TODO: implement later";',
      "const url = 'https://example.com/TODO';",
      'const tpl = `/* FIXME: inside template */`;',
    ].join('\n');
    expect(detectComments(content, '.ts')).toEqual([]);
  });

  test('detects trailing comment on same line as a string literal', () => {
    const content = 'const label = "https://example.com"; // TODO: replace URL';
    const matches = detectComments(content, '.ts');
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ line: 1, type: 'TODO' });
  });

  test('detects Python # comments but ignores Python strings and triple-quoted docstrings', () => {
    const content = [
      '"""TODO: docstring should not trigger D-2"""',
      'msg = "# HACK inside string"',
      '# FIXME: real python comment',
    ].join('\n');
    const matches = detectComments(content, '.py');
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ line: 3, type: 'FIXME' });
  });

  test('detects HTML comments with exact keyword type', () => {
    const content = '<!-- FIXME: replace placeholder -->\n<div>TODO in text</div>\n<!-- HACK: layout -->';
    const matches = detectComments(content, '.html');
    expect(matches.map((m) => ({ line: m.line, type: m.type }))).toEqual([
      { line: 1, type: 'FIXME' },
      { line: 3, type: 'HACK' },
    ]);
  });

  test('detects CSS block comments only', () => {
    const content = '/* HACK: z-index override */\n.todo-item { color: red; }';
    const matches = detectComments(content, '.css');
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ line: 1, type: 'HACK' });
  });

  test('caps ghost count at 3 even when more than 3 comments match', () => {
    const content = ['/** doc */', '// TODO: 1', '// FIXME: 2', '// HACK: 3', '// TODO: 4'].join('\n');
    const room = scanFileContent('src/many.ts', content);
    expect(room.issues.filter((i) => i.detector === 'D-2')).toHaveLength(4);
    expect(room.ghostCount).toBe(3);
    expect(room.severity).toBe('heavy');
  });
});

describe('D-3: Missing Documentation Detector & Aggregation (unit tests)', () => {
  test('hasRootReadme detects root README case-insensitively and ignores nested README', () => {
    expect(hasRootReadme([{ path: 'docs/README.md', type: 'blob' }])).toBe(false);
    expect(hasRootReadme([{ path: 'readme.md', type: 'blob' }])).toBe(true);
    expect(hasRootReadme([{ path: 'README', type: 'blob' }])).toBe(true);
  });

  test('detectMissingModuleDocs accepts /* */, /** */, leading // comments, and Python docstrings', () => {
    expect(detectMissingModuleDocs('/* License & overview */\nexport const a = 1;', '.ts')).toEqual({
      triggered: false,
      line: null,
    });
    expect(detectMissingModuleDocs('/** ok */\nexport const a = 1;', '.ts')).toEqual({
      triggered: false,
      line: null,
    });
    expect(
      detectMissingModuleDocs("'use strict';\n\n// Module header\n// Second line\nexport const a = 1;", '.js')
    ).toEqual({
      triggered: false,
      line: null,
    });
    expect(detectMissingModuleDocs('export const a = 1;', '.ts')).toEqual({ triggered: true, line: 1 });
    expect(detectMissingModuleDocs('module.exports = 1;', '.js')).toEqual({ triggered: true, line: 1 });
    expect(detectMissingModuleDocs('def f(): pass', '.py')).toEqual({ triggered: true, line: 1 });
    expect(detectMissingModuleDocs('#!/usr/bin/env python3\n"""doc"""\ndef f(): pass', '.py')).toEqual({
      triggered: false,
      line: null,
    });

    // Must NOT trigger on .tsx, .jsx, .html, .json, .css, .md
    expect(detectMissingModuleDocs('export const A = () => <div />;', '.tsx')).toEqual({ triggered: false, line: null });
    expect(detectMissingModuleDocs('export const A = () => <div />;', '.jsx')).toEqual({ triggered: false, line: null });
    expect(detectMissingModuleDocs('<!doctype html><html><body>hi</body></html>', '.html')).toEqual({
      triggered: false,
      line: null,
    });
    expect(detectMissingModuleDocs('{}', '.json')).toEqual({ triggered: false, line: null });
  });

  test('single D-3 issue calibrates to light fog (never heavy)', () => {
    const room = scanFileContent('src/no-header.ts', 'export const x = 42;\n');
    expect(room.issues).toHaveLength(1);
    expect(room.issues[0].detector).toBe('D-3');
    expect(room.issues[0].severity).toBe('light');
    expect(room.severity).toBe('light');
    expect(room.ghostCount).toBe(0);
  });

  test('Entrance Hall virtual room has light severity, line: null, and 0 ghosts', () => {
    const hall = createEntranceHallRoom();
    expect(hall.isVirtual).toBe(true);
    expect(hall.severity).toBe('light');
    expect(hall.ghostCount).toBe(0);
    expect(hall.issues[0].line).toBeNull();
  });

  test('aggregateRoom computes max severity and ghost count from D-2 only', () => {
    const room = scanFileContent(
      'src/legacy.js',
      '/** Module docs */\n' + Array(519).fill('const x = 1;').join('\n')
    );
    expect(room.lineCount).toBe(520);
    expect(room.severity).toBe('medium');
    expect(room.ghostCount).toBe(0);

    const combined = aggregateRoom({
      lineCount: 423,
      issues: [
        { detector: 'D-1', type: 'Long File', line: null, message: '423 lines', severity: 'light' },
        { detector: 'D-2', type: 'TODO Comment', line: 10, message: 'TODO', severity: 'medium' },
        { detector: 'D-2', type: 'FIXME Comment', line: 20, message: 'FIXME', severity: 'medium' },
      ],
    });
    expect(combined).toEqual({ severity: 'medium', ghostCount: 2 });
    expect(getD2Severity(0)).toBe('none');
  });
});

describe('Property-Based Tests (fast-check)', () => {
  test('D-1 severity matches exact boundaries across 0..2000 lines', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2000 }), (lineCount) => {
        const result = detectLongFile(lineCount);
        if (lineCount <= 400) {
          expect(result).toBe('none');
        } else if (lineCount <= 500) {
          expect(result).toBe('light');
        } else if (lineCount <= 800) {
          expect(result).toBe('medium');
        } else {
          expect(result).toBe('heavy');
        }
      }),
      { numRuns: 500 }
    );
  });

  test('D-1 is monotonic: n1 <= n2 implies severity(n1) <= severity(n2)', () => {
    const order = ['none', 'light', 'medium', 'heavy'];
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1500 }),
        fc.integer({ min: 0, max: 1500 }),
        (a, b) => {
          const lo = Math.min(a, b);
          const hi = Math.max(a, b);
          expect(order.indexOf(detectLongFile(lo))).toBeLessThanOrEqual(
            order.indexOf(detectLongFile(hi))
          );
        }
      ),
      { numRuns: 300 }
    );
  });

  test('D-2 never crashes on arbitrary strings and returns valid 1-based line numbers', () => {
    fc.assert(
      fc.property(
        fc.string(),
        fc.constantFrom('.ts', '.js', '.py', '.css', '.html', '.json'),
        (content, ext) => {
          const matches = detectComments(content, ext);
          const maxLine = Math.max(1, content.split(/\r?\n/).length);
          expect(Array.isArray(matches)).toBe(true);
          for (const m of matches) {
            expect(m.line).toBeGreaterThanOrEqual(1);
            expect(m.line).toBeLessThanOrEqual(maxLine);
            expect(['TODO', 'FIXME', 'HACK']).toContain(m.type);
          }
        }
      ),
      { numRuns: 300 }
    );
  });

  test('D-2 reports exact 1-based line number for injected comment at any line', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 500 }),
        fc.constantFrom<'TODO' | 'FIXME' | 'HACK'>('TODO', 'FIXME', 'HACK'),
        (prefixLines, tag) => {
          const lines = Array(prefixLines).fill('const cleanVar = 1;');
          lines.push(`// ${tag}: inspect this`);
          const matches = detectComments(lines.join('\n'), '.ts');
          expect(matches).toHaveLength(1);
          expect(matches[0].line).toBe(prefixLines + 1);
          expect(matches[0].type).toBe(tag);
        }
      ),
      { numRuns: 200 }
    );
  });

  test('D-2 never false-positives on identifier names containing todo/fixme/hack', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('todo', 'TODO', 'fixme', 'FIXME', 'hack', 'HACK'),
        fc.stringMatching(/^[a-zA-Z]{1,8}$/),
        (tag, suffix) => {
          const code = `const ${tag}${suffix} = "${tag}: in string";`;
          expect(detectComments(code, '.ts')).toEqual([]);
        }
      ),
      { numRuns: 150 }
    );
  });

  test('Ghost count is always capped between 0 and 3 regardless of D-2 hit count', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 20 }), (hitCount) => {
        const lines = ['/** Documented module */'];
        for (let i = 0; i < hitCount; i++) {
          lines.push(`// TODO: item ${i}`);
        }
        const room = scanFileContent('src/test.ts', lines.join('\n'));
        expect(room.ghostCount).toBe(Math.min(3, hitCount));
        expect(room.ghostCount).toBeGreaterThanOrEqual(0);
        expect(room.ghostCount).toBeLessThanOrEqual(3);
      }),
      { numRuns: 100 }
    );
  });
});

describe('Pre-scanned Sample Integrity (2-minute demo path)', () => {
  const sampleDir = path.resolve('public/samples/haunted-sample');

  test('sample has no root README so Entrance Hall triggers', () => {
    const entries = fs.readdirSync(sampleDir);
    expect(entries.some((name) => /^README(\..+)?$/i.test(name))).toBe(false);
  });

  test('all pre-generated AI suggestedCode fixes clear D-1, D-2, and D-3 completely', () => {
    const fixFiles = [
      { file: 'ai/src-main-ts-fix.json', targetPath: 'src/main.ts' },
      { file: 'ai/src-utils-ts-fix.json', targetPath: 'src/utils.ts' },
      { file: 'ai/src-legacy-js-fix.json', targetPath: 'src/legacy.js' },
    ];

    for (const { file, targetPath } of fixFiles) {
      const fix = JSON.parse(fs.readFileSync(path.join(sampleDir, file), 'utf8')) as {
        suggestedCode: string;
      };
      const rescanned = scanFileContent(targetPath, fix.suggestedCode);
      expect(rescanned.issues).toEqual([]);
      expect(rescanned.severity).toBe('none');
      expect(rescanned.ghostCount).toBe(0);
    }
  });
});
