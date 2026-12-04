/**
 * 100% deterministic, zero-API-key fix-plan builder:
 * - Pre-scanned samples load static pre-generated JSON (zero network/AI calls).
 * - Live repositories generate instant deterministic requirements & tasks from detected issues,
 *   plus a deterministic header-prepend helper for D-3 so the Edit code -> Re-scan loop works offline.
 * - Full AI-assisted refactoring is handed off cleanly via "Export to Kiro".
 */
import type { CurseIssue, FixSpecRequest, FixSpecResponse } from '../types';
import { LINE_COUNT_THRESHOLD } from '../utils/constants';
import { getFileExtension, getFileName } from '../utils/formatters';
import { loadAIFix } from './sample-loader';

export interface OracleResult {
  fixSpec: FixSpecResponse | null;
  fallbackNotice: string | null;
  rateLimited: boolean;
}

/**
 * Deterministic template-based fix-spec built solely from detected issues
 * (requirements + tasks only, no generated code). Zero API keys, zero dead ends.
 */
export function buildOfflineFixSpec(
  filePath: string,
  issues: CurseIssue[]
): FixSpecResponse {
  const fileName = getFileName(filePath);
  const requirements: string[] = [];
  const tasks: string[] = [];

  const hasD1 = issues.some((i) => i.detector === 'D-1');
  const d2Issues = issues.filter((i) => i.detector === 'D-2');
  const hasD3 = issues.some((i) => i.detector === 'D-3');

  if (hasD1) {
    requirements.push(
      `Reduce ${fileName} to ${LINE_COUNT_THRESHOLD} lines or fewer so responsibilities stay modular.`
    );
    tasks.push(
      `Extract cohesive helper functions, types, or constants out of ${fileName} into focused sibling modules.`
    );
  }

  for (const issue of d2Issues) {
    const lineRef = issue.line !== null ? `line ${issue.line}` : 'flagged line';
    requirements.push(`Resolve the ${issue.type} at ${lineRef}.`);
    tasks.push(
      `Inspect ${lineRef} (${issue.message}) — implement the fix or track it externally and remove the comment marker.`
    );
  }

  if (hasD3) {
    const ext = getFileExtension(filePath);
    const headerKind =
      ext === '.py'
        ? 'a top-of-file module docstring (""" ... """)'
        : 'a leading header comment (/* ... */ or // ...)';
    requirements.push(`Add ${headerKind} within the first 10 non-empty lines of ${fileName}.`);
    tasks.push(
      `Open the "Edit code" tab and click "Load suggested fix" to prepend a header comment template, then click "Re-scan this room".`
    );
  }

  if (requirements.length === 0) {
    requirements.push(`Keep ${fileName} free of length, comment-marker, and documentation debt.`);
    tasks.push(`No open curses detected in ${fileName}.`);
  }

  return {
    filePath,
    title: `Fix Plan for ${fileName}`,
    summary: `Deterministic checklist generated locally from ${issues.length} detected ${
      issues.length === 1 ? 'curse' : 'curses'
    } in ${filePath}.`,
    requirements,
    tasks,
    suggestedCode: '',
    explanation:
      'Generated deterministically in the browser with zero API keys. For full AI-assisted spec creation and code edits, use "Export to Kiro" in the header.',
    isOfflineTemplate: true,
  };
}

/**
 * Deterministic header-comment prepend for D-3 so the Edit code -> Re-scan loop
 * works end-to-end without any AI call or API key.
 */
export function buildDeterministicD3HeaderFix(
  filePath: string,
  currentContent: string
): string | null {
  const ext = getFileExtension(filePath);
  const fileName = getFileName(filePath);

  if (ext !== '.ts' && ext !== '.js' && ext !== '.py') {
    return null;
  }

  const lines = currentContent.split(/\r?\n/);
  const hasShebang = lines.length > 0 && lines[0].startsWith('#!');
  const shebangLine = hasShebang ? `${lines[0]}\n` : '';
  const body = hasShebang ? lines.slice(1).join('\n') : currentContent;

  if (ext === '.py') {
    const header = `"""\n${fileName} — Module overview.\nDescribe this module's purpose and public functions.\n"""\n\n`;
    return `${shebangLine}${header}${body}`;
  }

  const header = `/**\n * ${fileName} — Module overview.\n * Describe this module's purpose and key exports.\n */\n\n`;
  return `${shebangLine}${header}${body}`;
}

/**
 * Produces a structured fix specification for a single room with ZERO live AI calls
 * and ZERO API keys required.
 */
export async function requestFixSpec(
  request: FixSpecRequest,
  options?: { sampleId?: string; roomId?: string }
): Promise<OracleResult> {
  if (options?.sampleId) {
    const preGenerated = await loadAIFix(
      options.sampleId,
      options.roomId ?? request.filePath
    );
    if (preGenerated) {
      return {
        fixSpec: preGenerated,
        fallbackNotice: null,
        rateLimited: false,
      };
    }
  }

  return {
    fixSpec: buildOfflineFixSpec(request.filePath, request.issues),
    fallbackNotice: null,
    rateLimited: false,
  };
}
