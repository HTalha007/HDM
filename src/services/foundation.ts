/**
 * D-4 ("foundation") detector & "The Cellar" virtual room builder.
 * Pure functions derived ONLY from already-fetched file tree paths (and already-fetched README content).
 * Zero network calls, zero AI, zero changes to D-1/D-2/D-3.
 */
import type { CurseIssue, RoomData, Severity } from '../types';
import { SEVERITY_ORDER } from '../utils/constants';

export const D4_SEVERITY: Severity = 'light';
export const SHORT_README_MIN_LINES = 10;
export const TRUNCATED_TREE_NOTE =
  'Repository tree too large to evaluate foundation checks.';

export interface FoundationOptions {
  treeTruncated?: boolean;
  readmeContent?: string | null;
}

export interface FoundationResult {
  findings: CurseIssue[];
  neutralNote?: string;
}

const IGNORED_SEGMENT_REGEX =
  /(^|\/)(node_modules|dist|build|vendor|\.git|\.next|out|coverage|__pycache__|\.venv|venv)(\/|$)/i;

const ROOT_LICENSE_REGEX = /^(license(\.(md|txt))?|copying)$/i;
const TEST_DIR_SEGMENT_REGEX = /(^|\/)(tests?|__tests__|spec)\//i;
const TEST_FILE_REGEX =
  /(^|\/)([^/]+\.(test|spec)\.[^/]+|[^/]+_test\.py|test_[^/]+\.py)$/i;
const CI_WORKFLOW_REGEX = /^\.github\/workflows\/.+\.ya?ml$/i;

function normalizePath(rawPath: string): string {
  return rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
}

function isIgnoredFoundationPath(path: string): boolean {
  return IGNORED_SEGMENT_REGEX.test(path);
}

/**
 * Pure D-4 foundation detector operating on already-fetched file tree paths.
 */
export function detectFoundation(
  treePaths: readonly string[],
  options: FoundationOptions = {}
): FoundationResult {
  if (options.treeTruncated) {
    return {
      findings: [],
      neutralNote: TRUNCATED_TREE_NOTE,
    };
  }

  const eligiblePaths = treePaths
    .map(normalizePath)
    .filter((p) => p.length > 0 && !isIgnoredFoundationPath(p));

  const findings: CurseIssue[] = [];

  // 1. Missing license at repository root
  const hasLicense = eligiblePaths.some(
    (p) => !p.includes('/') && ROOT_LICENSE_REGEX.test(p)
  );
  if (!hasLicense) {
    findings.push({
      detector: 'D-4',
      type: 'Missing License',
      line: null,
      message:
        'No LICENSE, LICENSE.md, LICENSE.txt, or COPYING file found at repository root (heuristic).',
      severity: D4_SEVERITY,
    });
  }

  // 2. No tests found in directory segments or test file naming conventions
  const hasTests = eligiblePaths.some(
    (p) => TEST_DIR_SEGMENT_REGEX.test(p) || TEST_FILE_REGEX.test(p)
  );
  if (!hasTests) {
    findings.push({
      detector: 'D-4',
      type: 'No Tests Found',
      line: null,
      message: 'No test files or directories found in the file tree (heuristic).',
      severity: D4_SEVERITY,
    });
  }

  // 3. No CI workflows under .github/workflows/
  const hasCI = eligiblePaths.some((p) => CI_WORKFLOW_REGEX.test(p));
  if (!hasCI) {
    findings.push({
      detector: 'D-4',
      type: 'No CI Workflow',
      line: null,
      message:
        'No CI workflow file found under .github/workflows/ (.yml or .yaml) (heuristic).',
      severity: D4_SEVERITY,
    });
  }

  // 4. Very short README — ONLY when README content was already fetched
  if (typeof options.readmeContent === 'string') {
    const nonEmptyLines = options.readmeContent
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0).length;
    if (nonEmptyLines < SHORT_README_MIN_LINES) {
      findings.push({
        detector: 'D-4',
        type: 'Very Short README',
        line: null,
        message: `README has fewer than ${SHORT_README_MIN_LINES} non-empty lines (${nonEmptyLines} found) (heuristic).`,
        severity: D4_SEVERITY,
      });
    }
  }

  return { findings };
}

/**
 * Builds the virtual "The Cellar" room from D-4 foundation findings.
 * - No file path (path: ''), no line numbers (line: null), no ghost badge (ghostCount: 0)
 * - Severity = max of its findings ('none' when clean/lit)
 */
export function createCellarRoom(
  treePaths: readonly string[],
  options: FoundationOptions = {}
): RoomData {
  const { findings, neutralNote } = detectFoundation(treePaths, options);

  let maxSeverity: Severity = 'none';
  for (const issue of findings) {
    if (SEVERITY_ORDER.indexOf(issue.severity) > SEVERITY_ORDER.indexOf(maxSeverity)) {
      maxSeverity = issue.severity;
    }
  }

  return {
    id: 'the-cellar',
    path: '',
    name: 'The Cellar',
    isVirtual: true,
    neutralNote,
    lineCount: 0,
    content: '',
    issues: findings,
    severity: maxSeverity,
    ghostCount: 0,
    wing: 'Foundation',
  };
}
