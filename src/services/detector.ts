/**
 * Zero-AI technical debt detectors (D-1, D-2, D-3) and room severity aggregation.
 */
import type {
  CommentMatch,
  CommentTag,
  CurseIssue,
  DetectorType,
  GitHubTreeNode,
  RoomData,
  Severity,
} from '../types';
import {
  CODE_EXTENSIONS,
  GHOST_CAP,
  LINE_COUNT_LIGHT_MAX,
  LINE_COUNT_MEDIUM_MAX,
  LINE_COUNT_THRESHOLD,
  MODULE_DOC_EXTENSIONS,
  SEVERITY_ORDER,
} from '../utils/constants';
import { getFileExtension, getFileName, getWingName } from '../utils/formatters';

const COMMENT_KEYWORD_REGEX = /\b(TODO|FIXME|HACK)\b/i;

/**
 * Counts lines in a text file (empty string = 0 lines).
 * A single trailing newline terminates the last line and does not start a new one,
 * matching editors and `wc -l` for POSIX-style files.
 */
export function countLines(content: string): number {
  if (content.length === 0) return 0;
  const withoutTrailingNewline = content.replace(/\r?\n$/, '');
  return withoutTrailingNewline.split(/\r?\n/).length;
}

/**
 * Single source of truth for detector severity calibration (documented in .kiro/steering/structure.md):
 * - D-1 (Long File): <=400 none | 401-500 light | 501-800 medium | 801+ heavy
 * - D-2 (TODO/FIXME/HACK): 0 none | 1 light | 2 medium | 3+ heavy
 * - D-3 (Missing Documentation / Entrance Hall): light (never heavy on its own)
 * - Room severity: max(triggered detector severities)
 */
export const D3_SEVERITY: Severity = 'light';

/**
 * D-1: Long File Detector.
 * <= 400 lines: none | 401-500: light | 501-800: medium | 801+: heavy
 */
export function detectLongFile(
  lineCount: number,
  threshold: number = LINE_COUNT_THRESHOLD
): Severity {
  if (lineCount <= threshold) return 'none';
  if (lineCount <= LINE_COUNT_LIGHT_MAX) return 'light';
  if (lineCount <= LINE_COUNT_MEDIUM_MAX) return 'medium';
  return 'heavy';
}

/**
 * Computes D-2 severity from comment hit count.
 */
export function getD2Severity(hitCount: number): Severity {
  if (hitCount <= 0) return 'none';
  if (hitCount === 1) return 'light';
  if (hitCount === 2) return 'medium';
  return 'heavy';
}

/**
 * Resolves a single detector's severity from the unified severity mapping.
 */
export function resolveDetectorSeverity(
  detector: DetectorType,
  context: { lineCount: number; d2Hits: number }
): Severity {
  switch (detector) {
    case 'D-1':
      return detectLongFile(context.lineCount);
    case 'D-2':
      return getD2Severity(context.d2Hits);
    case 'D-3':
      return D3_SEVERITY;
    case 'D-4':
      return 'light';
  }
}

interface CommentSpan {
  line: number;
  text: string;
}

function extractJsLikeComments(content: string, allowLineComments: boolean): CommentSpan[] {
  const spans: CommentSpan[] = [];
  let state: 'code' | 'single' | 'double' | 'template' | 'line' | 'block' = 'code';
  let line = 1;
  let buffer = '';
  let bufferLine = 1;

  const flush = () => {
    if (buffer.length > 0) {
      spans.push({ line: bufferLine, text: buffer });
      buffer = '';
    }
  };

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    const next = content[i + 1];

    if (ch === '\n') {
      if (state === 'line') {
        flush();
        state = 'code';
      } else if (state === 'block') {
        flush();
      } else if (state === 'single' || state === 'double') {
        state = 'code';
      }
      line++;
      if (state === 'block') {
        bufferLine = line;
      }
      continue;
    }

    if (state === 'code') {
      if (allowLineComments && ch === '/' && next === '/') {
        state = 'line';
        bufferLine = line;
        buffer = '';
        i++;
      } else if (ch === '/' && next === '*') {
        state = 'block';
        bufferLine = line;
        buffer = '';
        i++;
      } else if (ch === "'") {
        state = 'single';
      } else if (ch === '"') {
        state = 'double';
      } else if (ch === '`') {
        state = 'template';
      }
      continue;
    }

    if (state === 'single' || state === 'double' || state === 'template') {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (
        (state === 'single' && ch === "'") ||
        (state === 'double' && ch === '"') ||
        (state === 'template' && ch === '`')
      ) {
        state = 'code';
      }
      continue;
    }

    if (state === 'line') {
      buffer += ch;
      continue;
    }

    if (state === 'block') {
      if (ch === '*' && next === '/') {
        flush();
        state = 'code';
        i++;
      } else {
        buffer += ch;
      }
    }
  }

  if (state === 'line' || state === 'block') {
    flush();
  }

  return spans;
}

function extractPythonComments(content: string): CommentSpan[] {
  const spans: CommentSpan[] = [];
  let state: 'code' | 'single' | 'double' | 'tripleSingle' | 'tripleDouble' | 'line' = 'code';
  let line = 1;
  let buffer = '';
  let bufferLine = 1;

  const flush = () => {
    if (buffer.length > 0) {
      spans.push({ line: bufferLine, text: buffer });
      buffer = '';
    }
  };

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    const next = content[i + 1];
    const next2 = content[i + 2];

    if (ch === '\n') {
      if (state === 'line') {
        flush();
        state = 'code';
      } else if (state === 'single' || state === 'double') {
        state = 'code';
      }
      line++;
      continue;
    }

    if (state === 'code') {
      if (ch === '#') {
        state = 'line';
        bufferLine = line;
        buffer = '';
      } else if (ch === "'" && next === "'" && next2 === "'") {
        state = 'tripleSingle';
        i += 2;
      } else if (ch === '"' && next === '"' && next2 === '"') {
        state = 'tripleDouble';
        i += 2;
      } else if (ch === "'") {
        state = 'single';
      } else if (ch === '"') {
        state = 'double';
      }
      continue;
    }

    if (state === 'single' || state === 'double') {
      if (ch === '\\') {
        i++;
        continue;
      }
      if ((state === 'single' && ch === "'") || (state === 'double' && ch === '"')) {
        state = 'code';
      }
      continue;
    }

    if (state === 'tripleSingle') {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === "'" && next === "'" && next2 === "'") {
        state = 'code';
        i += 2;
      }
      continue;
    }

    if (state === 'tripleDouble') {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === '"' && next === '"' && next2 === '"') {
        state = 'code';
        i += 2;
      }
      continue;
    }

    if (state === 'line') {
      buffer += ch;
    }
  }

  if (state === 'line') {
    flush();
  }

  return spans;
}

function extractHtmlComments(content: string): CommentSpan[] {
  const spans: CommentSpan[] = [];
  let inComment = false;
  let line = 1;
  let buffer = '';
  let bufferLine = 1;

  const flush = () => {
    if (buffer.length > 0) {
      spans.push({ line: bufferLine, text: buffer });
      buffer = '';
    }
  };

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];

    if (ch === '\n') {
      if (inComment) {
        flush();
      }
      line++;
      if (inComment) {
        bufferLine = line;
      }
      continue;
    }

    if (!inComment) {
      if (content.startsWith('<!--', i)) {
        inComment = true;
        bufferLine = line;
        buffer = '';
        i += 3;
      }
    } else {
      if (content.startsWith('-->', i)) {
        flush();
        inComment = false;
        i += 2;
      } else {
        buffer += ch;
      }
    }
  }

  if (inComment) {
    flush();
  }

  return spans;
}

/**
 * D-2: Comment-only TODO / FIXME / HACK detector.
 * Skips string literals and identifiers; returns exact 1-based line numbers.
 */
export function detectComments(content: string, extension: string): CommentMatch[] {
  const ext = extension.toLowerCase();
  let spans: CommentSpan[] = [];

  if (['.ts', '.tsx', '.js', '.jsx'].includes(ext)) {
    spans = extractJsLikeComments(content, true);
  } else if (ext === '.css') {
    spans = extractJsLikeComments(content, false);
  } else if (ext === '.py') {
    spans = extractPythonComments(content);
  } else if (['.html', '.htm'].includes(ext)) {
    spans = extractHtmlComments(content);
  } else {
    return [];
  }

  const matches: CommentMatch[] = [];
  for (const span of spans) {
    const match = COMMENT_KEYWORD_REGEX.exec(span.text);
    if (match) {
      matches.push({
        line: span.line,
        type: match[1].toUpperCase() as CommentTag,
        text: span.text.trim(),
      });
    }
  }

  return matches;
}

/**
 * D-3 (Repo-level): Returns true if repository root has any README* file (case-insensitive).
 */
export function hasRootReadme(tree: GitHubTreeNode[]): boolean {
  return tree.some(
    (node) => node.type === 'blob' && /^README(\..+)?$/i.test(node.path)
  );
}

const MAX_HEADER_SCAN_LINES = 10;
const JS_DIRECTIVE_REGEX = /^['"]use (strict|client|server)['"];?$/;
const PY_ENCODING_REGEX = /^#.*coding[:=]\s*[-\w.]+/i;

/**
 * Checks whether a JS/TS file has a valid leading header comment within the first
 * 10 non-empty lines: any leading block comment (/* or /**) or leading // comment run.
 */
export function hasJsDoc(content: string): boolean {
  const firstNonEmpty = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, MAX_HEADER_SCAN_LINES);

  for (const line of firstNonEmpty) {
    if (line.startsWith('#!') || JS_DIRECTIVE_REGEX.test(line)) {
      continue;
    }
    if (line.startsWith('/*') || line.startsWith('//')) {
      return true;
    }
    return false;
  }

  return false;
}

/**
 * Checks whether a Python file has a module docstring (""" or ''') or leading header comment
 * within the first 10 non-empty lines (allowing shebang / coding directives first).
 */
export function hasPyDocstring(content: string): boolean {
  const firstNonEmpty = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, MAX_HEADER_SCAN_LINES);

  for (const line of firstNonEmpty) {
    if (line.startsWith('#!') || PY_ENCODING_REGEX.test(line)) {
      continue;
    }
    if (line.startsWith('"""') || line.startsWith("'''")) {
      return true;
    }
    return false;
  }

  return false;
}

/**
 * D-3 (File-level): Module documentation check strictly for .ts, .js, and .py files.
 */
export function detectMissingModuleDocs(
  content: string,
  extension: string
): { triggered: boolean; line: number | null } {
  const ext = extension.toLowerCase();
  if (!MODULE_DOC_EXTENSIONS.includes(ext)) {
    return { triggered: false, line: null };
  }

  if (ext === '.py') {
    const missing = !hasPyDocstring(content);
    return { triggered: missing, line: missing ? 1 : null };
  }

  const missing = !hasJsDoc(content);
  return { triggered: missing, line: missing ? 1 : null };
}

/**
 * Aggregates room severity (max of triggered detector severities) and ghost count (min(3, D-2 hits)).
 */
export function aggregateRoom(
  room: Pick<RoomData, 'lineCount' | 'issues'>
): { severity: Severity; ghostCount: number } {
  const d2Hits = room.issues.filter((i) => i.detector === 'D-2').length;
  const severities: Severity[] = room.issues.map((issue) =>
    resolveDetectorSeverity(issue.detector, {
      lineCount: room.lineCount,
      d2Hits,
    })
  );

  let maxSeverity: Severity = 'none';
  for (const s of severities) {
    if (SEVERITY_ORDER.indexOf(s) > SEVERITY_ORDER.indexOf(maxSeverity)) {
      maxSeverity = s;
    }
  }

  const ghostCount = Math.min(GHOST_CAP, d2Hits);
  return { severity: maxSeverity, ghostCount };
}

/**
 * Runs all file-level TypeScript detectors (D-1, D-2, D-3) on file content and returns RoomData.
 */
export function scanFileContent(filePath: string, content: string): RoomData {
  const extension = getFileExtension(filePath);
  const lineCount = countLines(content);
  const issues: CurseIssue[] = [];

  // D-1: Long File (source-code files only; prose/data like CHANGELOG.md or JSON fixtures are exempt)
  const d1Severity = CODE_EXTENSIONS.includes(extension) ? detectLongFile(lineCount) : 'none';
  if (d1Severity !== 'none') {
    issues.push({
      detector: 'D-1',
      type: 'Long File',
      line: null,
      message: `File has ${lineCount} lines (threshold: ${LINE_COUNT_THRESHOLD})`,
      severity: d1Severity,
    });
  }

  // D-2: TODO / FIXME / HACK comments
  const commentMatches = detectComments(content, extension);
  const d2Severity = getD2Severity(commentMatches.length);
  for (const match of commentMatches) {
    const excerpt = match.text ? `: ${match.text.slice(0, 80)}` : '';
    issues.push({
      detector: 'D-2',
      type: `${match.type} Comment`,
      line: match.line,
      message: `${match.type} found${excerpt}`,
      severity: d2Severity,
    });
  }

  // D-3: Missing module docs (.ts, .js, .py only)
  const docResult = detectMissingModuleDocs(content, extension);
  if (docResult.triggered) {
    const expected = extension === '.py' ? 'a module docstring' : 'a leading header comment';
    issues.push({
      detector: 'D-3',
      type: 'Missing Documentation',
      line: docResult.line,
      message: `Module file (${extension}) is missing ${expected}`,
      severity: D3_SEVERITY,
    });
  }

  const { severity, ghostCount } = aggregateRoom({ lineCount, issues });

  return {
    id: filePath,
    path: filePath,
    name: getFileName(filePath),
    lineCount,
    content,
    issues,
    severity,
    ghostCount,
    wing: getWingName(filePath),
  };
}

/**
 * Creates the virtual "Entrance Hall" room when repository root has no README file.
 */
export function createEntranceHallRoom(): RoomData {
  return {
    id: 'entrance-hall',
    path: '(Virtual) Documentation Missing',
    name: 'Entrance Hall',
    isVirtual: true,
    lineCount: 0,
    content: '',
    issues: [
      {
        detector: 'D-3',
        type: 'Documentation Missing',
        line: null,
        message: 'No README file found at repository root',
        severity: D3_SEVERITY,
      },
    ],
    severity: D3_SEVERITY,
    ghostCount: 0,
    wing: 'Virtual',
  };
}
