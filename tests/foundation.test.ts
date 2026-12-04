import { describe, expect, test } from 'vitest';
import {
  createCellarRoom,
  detectFoundation,
  TRUNCATED_TREE_NOTE,
} from '../src/services/foundation';

describe('D-4: Foundation Detector ("The Cellar")', () => {
  test('flags missing license, missing tests, and missing CI on bare repo tree', () => {
    const { findings, neutralNote } = detectFoundation([
      'src/index.ts',
      'package.json',
    ]);

    expect(neutralNote).toBeUndefined();
    expect(findings.map((f) => f.type)).toEqual([
      'Missing License',
      'No Tests Found',
      'No CI Workflow',
    ]);
    for (const f of findings) {
      expect(f.detector).toBe('D-4');
      expect(f.severity).toBe('light');
      expect(f.line).toBeNull();
    }
  });

  test('recognizes root LICENSE, lowercase license.md, LICENSE.txt, and COPYING (ignores nested license)', () => {
    const base = ['tests/app.test.ts', '.github/workflows/ci.yml'];

    expect(detectFoundation(['LICENSE', ...base]).findings).toEqual([]);
    expect(detectFoundation(['license.md', ...base]).findings).toEqual([]);
    expect(detectFoundation(['LICENSE.TXT', ...base]).findings).toEqual([]);
    expect(detectFoundation(['copying', ...base]).findings).toEqual([]);

    // Nested LICENSE must NOT satisfy root license rule
    const nested = detectFoundation(['docs/LICENSE', ...base]);
    expect(nested.findings.map((f) => f.type)).toEqual(['Missing License']);
  });

  test('recognizes tests via __tests__/tests/spec directories and *.test.* / *.spec.* / Python patterns', () => {
    const base = ['LICENSE', '.github/workflows/ci.yaml'];

    expect(detectFoundation(['src/__tests__/util.ts', ...base]).findings).toEqual([]);
    expect(detectFoundation(['src/util.spec.ts', ...base]).findings).toEqual([]);
    expect(detectFoundation(['src/util.test.tsx', ...base]).findings).toEqual([]);
    expect(detectFoundation(['spec/helper.js', ...base]).findings).toEqual([]);
    expect(detectFoundation(['pkg/service_test.py', ...base]).findings).toEqual([]);
    expect(detectFoundation(['pkg/test_service.py', ...base]).findings).toEqual([]);
  });

  test('recognizes CI workflows ending in .yml or .yaml under .github/workflows/', () => {
    const base = ['LICENSE', 'tests/unit.test.ts'];

    expect(detectFoundation(['.github/workflows/build.yml', ...base]).findings).toEqual([]);
    expect(detectFoundation(['.GITHUB/WORKFLOWS/deploy.YAML', ...base]).findings).toEqual([]);

    // Non-yaml file under workflows does not satisfy CI rule
    const nonYaml = detectFoundation(['.github/workflows/README.md', ...base]);
    expect(nonYaml.findings.map((f) => f.type)).toEqual(['No CI Workflow']);
  });

  test('ignores paths under node_modules, dist, build, vendor, and .git', () => {
    const { findings } = detectFoundation([
      'src/index.ts',
      'node_modules/vitest/tests/foo.test.js',
      'dist/app.spec.js',
      'build/tests/run.js',
      'vendor/lib/test_mod.py',
      '.git/hooks/test_hook.py',
      'node_modules/pkg/LICENSE',
    ]);

    expect(findings.map((f) => f.type)).toEqual([
      'Missing License',
      'No Tests Found',
      'No CI Workflow',
    ]);
  });

  test('skips D-4 entirely and returns neutral note when GitHub tree is truncated', () => {
    const result = detectFoundation(['src/index.ts'], { treeTruncated: true });
    expect(result.findings).toEqual([]);
    expect(result.neutralNote).toBe(TRUNCATED_TREE_NOTE);

    const cellar = createCellarRoom(['src/index.ts'], { treeTruncated: true });
    expect(cellar.issues).toEqual([]);
    expect(cellar.severity).toBe('none');
    expect(cellar.ghostCount).toBe(0);
    expect(cellar.neutralNote).toBe(TRUNCATED_TREE_NOTE);
  });

  test('flags Very Short README (< 10 non-empty lines) ONLY when readmeContent is provided', () => {
    const healthyPaths = ['LICENSE', 'tests/a.test.ts', '.github/workflows/ci.yml'];

    // Not provided (missing README handled by Entrance Hall, not duplicated here)
    expect(detectFoundation(healthyPaths).findings).toEqual([]);
    expect(detectFoundation(healthyPaths, { readmeContent: null }).findings).toEqual([]);

    // Provided with 4 non-empty lines -> flagged
    const shortReadme = '# App\n\nShort description.\n\nRun npm start.\n\nDone.';
    const shortResult = detectFoundation(healthyPaths, { readmeContent: shortReadme });
    expect(shortResult.findings).toHaveLength(1);
    expect(shortResult.findings[0].type).toBe('Very Short README');
    expect(shortResult.findings[0].severity).toBe('light');

    // Provided with 10 non-empty lines -> clean
    const adequateReadme = Array.from({ length: 10 }, (_, i) => `Line ${i + 1}`).join('\n');
    expect(detectFoundation(healthyPaths, { readmeContent: adequateReadme }).findings).toEqual([]);
  });

  test('createCellarRoom returns clean/lit room when all checks pass and light/0-ghost room when haunted', () => {
    const cleanCellar = createCellarRoom([
      'LICENSE',
      'src/__tests__/app.test.ts',
      '.github/workflows/ci.yml',
    ]);
    expect(cleanCellar.id).toBe('the-cellar');
    expect(cleanCellar.name).toBe('The Cellar');
    expect(cleanCellar.path).toBe('');
    expect(cleanCellar.severity).toBe('none');
    expect(cleanCellar.ghostCount).toBe(0);
    expect(cleanCellar.wing).toBe('Foundation');

    const hauntedCellar = createCellarRoom(['src/index.ts']);
    expect(hauntedCellar.severity).toBe('light');
    expect(hauntedCellar.ghostCount).toBe(0);
    expect(hauntedCellar.issues).toHaveLength(3);
  });
});
