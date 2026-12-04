/**
 * GitHub integration service:
 * - Makes ONE recursive tree API call (HEAD?recursive=1)
 * - Fetches individual file contents via raw.githubusercontent.com/HEAD
 * - Enforces MAX_FILES_TO_FETCH = 25 and skips binaries/lockfiles/vendor/dist
 * - Caches results in sessionStorage and falls back on rate limits
 */
import type {
  GitHubCacheEntry,
  GitHubRepoRef,
  GitHubScanResult,
  GitHubTreeNode,
} from '../types';
import {
  CACHE_PREFIX,
  CACHE_TTL_MS,
  CODE_EXTENSIONS,
  MAX_FILES_TO_FETCH,
  SKIPPED_PATTERNS,
  WHITELISTED_EXTENSIONS,
} from '../utils/constants';
import { getFileExtension } from '../utils/formatters';

export type GitHubErrorCode =
  | 'invalid-url'
  | 'not-found'
  | 'rate-limit'
  | 'network-error';

export class GitHubServiceError extends Error {
  public readonly code: GitHubErrorCode;

  constructor(code: GitHubErrorCode, message: string) {
    super(message);
    this.name = 'GitHubServiceError';
    this.code = code;
  }
}

const VALID_SEGMENT = /^[a-zA-Z0-9._-]+$/;

/**
 * Parses a GitHub URL or "owner/repo" shorthand into { owner, repo }.
 */
export function parseGitHubUrl(input: string): GitHubRepoRef | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let pathPart = trimmed;

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (!/^(www\.)?github\.com$/i.test(parsed.hostname)) {
        return null;
      }
      pathPart = parsed.pathname;
    } catch {
      return null;
    }
  } else if (/^(www\.)?github\.com\//i.test(trimmed)) {
    pathPart = trimmed.replace(/^(www\.)?github\.com\//i, '');
  }

  const segments = pathPart.split('/').filter(Boolean);
  if (segments.length < 2) return null;

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, '');

  if (
    !VALID_SEGMENT.test(owner) ||
    !VALID_SEGMENT.test(repo) ||
    owner === '.' ||
    owner === '..' ||
    repo === '.' ||
    repo === '..'
  ) {
    return null;
  }

  return { owner, repo };
}

/**
 * Returns true if the path matches any skipped directory, binary, lockfile, or minified asset.
 */
export function shouldSkip(path: string): boolean {
  return SKIPPED_PATTERNS.some((pattern) => pattern.test(path));
}

/**
 * Returns true if the file path should be fetched and scanned.
 */
export function shouldScan(path: string): boolean {
  if (shouldSkip(path)) return false;
  const ext = getFileExtension(path);
  return WHITELISTED_EXTENSIONS.includes(ext);
}

const ROOT_README_REGEX = /^README(\..+)?$/i;

/**
 * Orders qualifying blobs so the limited fetch budget goes to what detectors can use:
 * root README first (for the D-4 short-README check), then source-code files,
 * then prose/data files (.md, .json). Original tree order is kept within each group.
 */
export function prioritizeBlobs<T extends { path: string }>(blobs: readonly T[]): T[] {
  const rank = (path: string): number => {
    if (ROOT_README_REGEX.test(path)) return 0;
    return CODE_EXTENSIONS.includes(getFileExtension(path)) ? 1 : 2;
  };
  return blobs
    .map((blob, index) => ({ blob, index, rank: rank(blob.path) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ blob }) => blob);
}

function getCacheKey(owner: string, repo: string): string {
  return `${CACHE_PREFIX}github:${owner.toLowerCase()}:${repo.toLowerCase()}`;
}

/**
 * True when a cache entry is younger than CACHE_TTL_MS (fresh enough to skip the tree API call).
 */
export function isCacheFresh(fetchedAt: string, now: number = Date.now()): boolean {
  const fetchedMs = Date.parse(fetchedAt);
  if (Number.isNaN(fetchedMs)) return false;
  const age = now - fetchedMs;
  return age >= 0 && age < CACHE_TTL_MS;
}

export function readCachedRepo(owner: string, repo: string): GitHubCacheEntry | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(getCacheKey(owner, repo));
    if (!raw) return null;
    return JSON.parse(raw) as GitHubCacheEntry;
  } catch {
    return null;
  }
}

export function writeCachedRepo(
  owner: string,
  repo: string,
  entry: Omit<GitHubCacheEntry, 'key' | 'fetchedAt'>
): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    const payload: GitHubCacheEntry = {
      key: getCacheKey(owner, repo),
      ...entry,
      fetchedAt: new Date().toISOString(),
    };
    sessionStorage.setItem(payload.key, JSON.stringify(payload));
  } catch {
    // Ignore QuotaExceededError or private browsing storage restrictions
  }
}

export interface RepoTreeResponse {
  tree: GitHubTreeNode[];
  treeTruncated: boolean;
}

/**
 * Makes ONE recursive GitHub Git Trees API call using HEAD.
 */
export async function fetchRepoTree(
  owner: string,
  repo: string
): Promise<RepoTreeResponse> {
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/HEAD?recursive=1`;

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
      },
    });
  } catch {
    throw new GitHubServiceError(
      'network-error',
      'The spirits could not reach GitHub. Check your network connection and try again.'
    );
  }

  const remaining = response.headers.get('x-ratelimit-remaining');
  if (response.status === 429 || (response.status === 403 && remaining === '0') || response.status === 403) {
    throw new GitHubServiceError(
      'rate-limit',
      'The GitHub spirits are overwhelmed (unauthenticated rate limit reached). Try again shortly or explore a pre-scanned manor.'
    );
  }

  if (response.status === 404) {
    throw new GitHubServiceError(
      'not-found',
      `Repository "${owner}/${repo}" was not found or is private. Only public GitHub repositories can be entered.`
    );
  }

  if (!response.ok) {
    throw new GitHubServiceError(
      'network-error',
      `GitHub returned an unexpected response (${response.status}).`
    );
  }

  const data = (await response.json()) as { tree?: GitHubTreeNode[]; truncated?: boolean };
  if (!Array.isArray(data.tree)) {
    throw new GitHubServiceError(
      'network-error',
      'GitHub returned an unexpected repository tree structure.'
    );
  }

  return {
    tree: data.tree,
    treeTruncated: Boolean(data.truncated),
  };
}

/**
 * Fetches raw file text from raw.githubusercontent.com using HEAD (no REST API quota cost).
 */
export async function fetchFileContent(
  owner: string,
  repo: string,
  filePath: string
): Promise<string> {
  const encodedPath = filePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const url = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/HEAD/${encodedPath}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${filePath} (${response.status})`);
  }
  return response.text();
}

/**
 * Scans a public GitHub repository with sessionStorage caching and rate-limit fallback.
 */
export async function scanGitHubRepo(
  urlOrSlug: string
): Promise<GitHubScanResult> {
  const repoRef = parseGitHubUrl(urlOrSlug);
  if (!repoRef) {
    throw new GitHubServiceError(
      'invalid-url',
      'Please enter a valid public GitHub repository URL (e.g., https://github.com/owner/repo).'
    );
  }

  const { owner, repo } = repoRef;
  const cached = readCachedRepo(owner, repo);

  // Fresh same-session cache: reuse it entirely (zero GitHub API calls)
  if (cached && isCacheFresh(cached.fetchedAt)) {
    return {
      repoRef,
      tree: cached.tree,
      treeTruncated: cached.treeTruncated,
      files: cached.files,
      truncated: cached.truncated,
      totalQualifyingFiles: cached.totalQualifyingFiles,
      fromCache: true,
    };
  }

  let tree: GitHubTreeNode[];
  let treeTruncated = false;
  try {
    const treeResult = await fetchRepoTree(owner, repo);
    tree = treeResult.tree;
    treeTruncated = treeResult.treeTruncated;
  } catch (error) {
    if (
      error instanceof GitHubServiceError &&
      error.code === 'rate-limit' &&
      cached
    ) {
      return {
        repoRef,
        tree: cached.tree,
        treeTruncated: cached.treeTruncated,
        files: cached.files,
        truncated: cached.truncated,
        totalQualifyingFiles: cached.totalQualifyingFiles,
        fromCache: true,
        rateLimited: true,
      };
    }
    throw error;
  }

  const qualifyingBlobs = tree.filter(
    (node) => node.type === 'blob' && shouldScan(node.path)
  );
  const totalQualifyingFiles = qualifyingBlobs.length;
  const truncated = totalQualifyingFiles > MAX_FILES_TO_FETCH;
  const selectedBlobs = prioritizeBlobs(qualifyingBlobs).slice(0, MAX_FILES_TO_FETCH);

  const files: Record<string, string> = {};
  const BATCH_SIZE = 6;

  for (let i = 0; i < selectedBlobs.length; i += BATCH_SIZE) {
    const batch = selectedBlobs.slice(i, i + BATCH_SIZE);
    const settled = await Promise.allSettled(
      batch.map(async (node) => {
        if (cached?.files[node.path] !== undefined) {
          return { path: node.path, content: cached.files[node.path] };
        }
        const content = await fetchFileContent(owner, repo, node.path);
        return { path: node.path, content };
      })
    );

    for (const result of settled) {
      if (result.status === 'fulfilled') {
        files[result.value.path] = result.value.content;
      }
    }
  }

  writeCachedRepo(owner, repo, {
    tree,
    treeTruncated,
    files,
    truncated,
    totalQualifyingFiles,
  });

  return {
    repoRef,
    tree,
    treeTruncated,
    files,
    truncated,
    totalQualifyingFiles,
    fromCache: false,
  };
}
