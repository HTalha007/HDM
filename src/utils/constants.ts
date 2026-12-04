/**
 * Configurable thresholds and constants for Haunted Debt Manor.
 */
import type { Severity } from '../types';

export const LINE_COUNT_THRESHOLD = 400;
export const LINE_COUNT_LIGHT_MAX = 500;
export const LINE_COUNT_MEDIUM_MAX = 800;

export const MAX_FILES_TO_FETCH = 25;
export const GHOST_CAP = 3;

export const CONTEXT_LINES = 5;
export const MAX_AI_INPUT_LINES = 300;
export const AI_MAX_TOKENS = 1024;

export const GLOBAL_DAILY_AI_CAP = 40;
export const IP_DAILY_AI_CAP = 5;

export const CACHE_PREFIX = 'haunted-debt:';
/** Same-session re-scans within this window reuse sessionStorage and skip the GitHub API. */
export const CACHE_TTL_MS = 10 * 60 * 1000;

export const SEVERITY_ORDER: readonly Severity[] = [
  'none',
  'light',
  'medium',
  'heavy',
] as const;

export const WHITELISTED_EXTENSIONS: readonly string[] = [
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.py',
  '.css',
  '.html',
  '.json',
  '.md',
] as const;

/**
 * Source-code extensions that D-1 (Long File) applies to and that are prioritized
 * when choosing which MAX_FILES_TO_FETCH files to scan. Prose/data files (.md, .json)
 * are still scanned for context but never flagged as "long" (e.g. CHANGELOG.md, fixtures).
 */
export const CODE_EXTENSIONS: readonly string[] = [
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.py',
  '.css',
  '.html',
] as const;

export const MODULE_DOC_EXTENSIONS: readonly string[] = [
  '.ts',
  '.js',
  '.py',
] as const;

export const SKIPPED_PATTERNS: readonly RegExp[] = [
  /(^|\/)node_modules\//i,
  /(^|\/)dist\//i,
  /(^|\/)build\//i,
  /(^|\/)vendor\//i,
  /\.min\.(js|css|html)$/i,
  /\.(png|jpe?g|gif|svg|ico|webp|bmp|woff2?|ttf|eot|otf|mp3|mp4|wav|pdf|zip|tar|gz|exe|dll|so|wasm)$/i,
  /(^|\/)package-lock\.json$/i,
  /(^|\/)yarn\.lock$/i,
  /(^|\/)pnpm-lock\.yaml$/i,
] as const;

export const DEFAULT_SAMPLE_ID = 'haunted-sample';
