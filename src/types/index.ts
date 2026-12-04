/**
 * Shared TypeScript types for Haunted Debt Manor.
 */

export type Severity = 'none' | 'light' | 'medium' | 'heavy';

export type DetectorType = 'D-1' | 'D-2' | 'D-3' | 'D-4';

export type CommentTag = 'TODO' | 'FIXME' | 'HACK';

export interface CommentMatch {
  line: number;
  type: CommentTag;
  text?: string;
}

export interface CurseIssue {
  detector: DetectorType;
  type: string;
  line: number | null; // null for D-3 Entrance Hall (missing README) and D-1 file-level length
  message: string;
  severity: Severity;
}

export interface RoomData {
  id: string; // e.g., "src/utils.ts" or "entrance-hall"
  path: string; // Full file path or virtual path
  name: string; // Display name (file name only)
  isVirtual?: boolean; // true for Entrance Hall and The Cellar
  neutralNote?: string; // Neutral note when repo tree is too large to evaluate D-4
  lineCount: number;
  content?: string; // In-memory editable content for US-6
  issues: CurseIssue[];
  severity: Severity;
  ghostCount: number;
  x?: number; // SVG x coordinate
  y?: number; // SVG y coordinate
  wing?: string; // Top-level folder name
}

export interface WingData {
  name: string;
  rooms: RoomData[];
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface ManorState {
  source: 'sample' | 'live';
  sampleId?: string;
  repoName: string;
  repoUrl: string;
  hasEntranceHall: boolean;
  wings: WingData[];
  truncated?: boolean;
  totalQualifyingFiles?: number;
  lastUpdated: string;
}

export interface FixSpecRequest {
  filePath: string;
  fileContent: string;
  issues: CurseIssue[];
  contextLines?: number; // default: 5
  maxInputLines?: number; // default: 300
}

export interface FixSpecResponse {
  filePath?: string;
  title: string;
  summary: string;
  requirements: string[];
  tasks: string[];
  suggestedCode: string;
  explanation: string;
  isOfflineTemplate?: boolean;
}

export interface GitHubRepoRef {
  owner: string;
  repo: string;
}

export interface GitHubTreeNode {
  path: string;
  mode?: string;
  type: 'blob' | 'tree' | string;
  sha?: string;
  size?: number;
  url?: string;
}

export interface GitHubCacheEntry {
  key: string;
  tree: GitHubTreeNode[];
  treeTruncated?: boolean;
  files: Record<string, string>;
  truncated: boolean;
  totalQualifyingFiles: number;
  fetchedAt: string;
}

export interface GitHubScanResult {
  repoRef: GitHubRepoRef;
  tree: GitHubTreeNode[];
  treeTruncated?: boolean;
  files: Record<string, string>;
  truncated: boolean;
  totalQualifyingFiles: number;
  fromCache: boolean;
  rateLimited?: boolean;
}

export interface SampleManifest {
  id: string;
  name: string;
  description: string;
  repoUrl: string;
  hasEntranceHall: boolean;
  roomCount: number;
  issuesTotal: number;
  hasFixableDemo: boolean;
  scanFiles: string[]; // Relative paths inside sample dir, e.g. "scans/src-main-ts.json"
  aiFixes: Record<string, string>; // Room id/path -> relative AI JSON path
}
