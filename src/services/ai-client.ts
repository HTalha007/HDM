/**
 * Client-side interface to the Vercel serverless Oracle endpoint (api/generate-fix-spec.ts),
 * static pre-scanned sample loader, and deterministic Offline Oracle template fallback.
 */
import type { CurseIssue, FixSpecRequest, FixSpecResponse } from '../types';
import {
  CONTEXT_LINES,
  LINE_COUNT_THRESHOLD,
  MAX_AI_INPUT_LINES,
} from '../utils/constants';
import { getFileExtension, getFileName } from '../utils/formatters';
import { loadAIFix } from './sample-loader';

export interface OracleResult {
  fixSpec: FixSpecResponse | null;
  fallbackNotice: string | null;
  rateLimited: boolean;
}

interface ServerlessErrorPayload {
  error?: string;
  message?: string;
  fallback?: FixSpecResponse | null;
}

const NOT_CONFIGURED_NOTICE =
  'Live AI Oracle is not configured on this server — showing Offline oracle (template) built from detected issues.';

const RATE_LIMITED_NOTICE =
  'Live AI Oracle rate limit reached (the ghost is sleeping) — showing Offline oracle (template) built from detected issues.';

const ENDPOINT_FAILED_NOTICE =
  'Live AI Oracle is temporarily unavailable — showing Offline oracle (template) built from detected issues.';

/**
 * Deterministic template-based fix-spec built solely from detected issues
 * (requirements + tasks only, no generated code). Eliminates Oracle dead ends.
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
    summary: `Deterministic checklist generated from ${issues.length} detected ${
      issues.length === 1 ? 'curse' : 'curses'
    } in ${filePath}.`,
    requirements,
    tasks,
    suggestedCode: '',
    explanation:
      'Built deterministically from the static detector results without live AI code generation.',
    isOfflineTemplate: true,
  };
}

/**
 * Deterministic header-comment prepend for D-3 so the Edit code -> Re-scan loop
 * works end-to-end without AI.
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
 * Requests a structured fix specification for a single room.
 * - In sample mode, loads pre-generated static JSON with ZERO live AI calls (NFR-2).
 * - In live mode, calls POST /api/generate-fix-spec and falls back to Offline oracle (template)
 *   on 429, missing server configuration, or endpoint failure.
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
    return {
      fixSpec: buildOfflineFixSpec(request.filePath, request.issues),
      fallbackNotice:
        'No pre-generated prophecy stored for this sample room — showing Offline oracle (template).',
      rateLimited: false,
    };
  }

  let response: Response;
  try {
    response = await fetch('/api/generate-fix-spec', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        filePath: request.filePath,
        fileContent: request.fileContent,
        issues: request.issues,
        contextLines: request.contextLines ?? CONTEXT_LINES,
        maxInputLines: request.maxInputLines ?? MAX_AI_INPUT_LINES,
      }),
    });
  } catch {
    return {
      fixSpec: buildOfflineFixSpec(request.filePath, request.issues),
      fallbackNotice: NOT_CONFIGURED_NOTICE,
      rateLimited: false,
    };
  }

  if (response.status === 429) {
    let payload: ServerlessErrorPayload = {};
    try {
      payload = (await response.json()) as ServerlessErrorPayload;
    } catch {
      // Ignore malformed JSON on 429
    }
    return {
      fixSpec: payload.fallback ?? buildOfflineFixSpec(request.filePath, request.issues),
      fallbackNotice: payload.message
        ? `${payload.message} Showing Offline oracle (template).`
        : RATE_LIMITED_NOTICE,
      rateLimited: true,
    };
  }

  if (!response.ok) {
    let payload: ServerlessErrorPayload = {};
    try {
      payload = (await response.json()) as ServerlessErrorPayload;
    } catch {
      // Non-JSON error (e.g., 404 from local vite dev without Vercel serverless)
    }

    const isNotConfigured =
      response.status === 404 ||
      payload.error === 'not-configured' ||
      payload.error === 'server-config';

    return {
      fixSpec: payload.fallback ?? buildOfflineFixSpec(request.filePath, request.issues),
      fallbackNotice: isNotConfigured ? NOT_CONFIGURED_NOTICE : ENDPOINT_FAILED_NOTICE,
      rateLimited: false,
    };
  }

  const fixSpec = (await response.json()) as FixSpecResponse;
  return {
    fixSpec,
    fallbackNotice: null,
    rateLimited: false,
  };
}
