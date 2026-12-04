/**
 * Loads pre-scanned sample manifests, room scan JSONs, and pre-generated AI fix specs
 * from public/samples/ with in-memory caching and zero external API calls.
 */
import type { FixSpecResponse, RoomData, SampleManifest } from '../types';
import { DEFAULT_SAMPLE_ID } from '../utils/constants';

export interface SampleListItem {
  id: string;
  name: string;
  description: string;
  repoUrl: string;
  roomCount: number;
  issuesTotal: number;
  hasEntranceHall: boolean;
}

export const AVAILABLE_SAMPLES: readonly SampleListItem[] = [
  {
    id: DEFAULT_SAMPLE_ID,
    name: 'Haunted Sample Repo',
    description:
      'A purpose-built TypeScript & JS repository with planted technical debt across D-1 (long files), D-2 (TODO/FIXME comments), D-3 (missing docs), and D-4 (missing license, tests, and CI) — ready for the 2-minute demo.',
    repoUrl: 'https://github.com/example/haunted-sample',
    roomCount: 6,
    issuesTotal: 9,
    hasEntranceHall: true,
  },
] as const;

const manifestCache = new Map<string, SampleManifest>();
const roomCache = new Map<string, RoomData>();
const aiFixCache = new Map<string, FixSpecResponse>();

function sampleBaseUrl(sampleId: string): string {
  const base =
    typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}samples/${encodeURIComponent(sampleId)}`;
}

/**
 * Loads manifest.json for a pre-scanned sample repository.
 */
export async function loadSampleManifest(
  sampleId: string = DEFAULT_SAMPLE_ID
): Promise<SampleManifest> {
  const cached = manifestCache.get(sampleId);
  if (cached) return cached;

  const response = await fetch(`${sampleBaseUrl(sampleId)}/manifest.json`);
  if (!response.ok) {
    throw new Error(`Failed to load sample manifest for "${sampleId}" (${response.status})`);
  }

  const manifest = (await response.json()) as SampleManifest;
  manifestCache.set(sampleId, manifest);
  return manifest;
}

/**
 * Loads a single pre-scanned room JSON file (mirrors RoomData 1:1).
 */
export async function loadRoomScan(
  sampleId: string,
  scanRelativePath: string
): Promise<RoomData> {
  const cacheKey = `${sampleId}:${scanRelativePath}`;
  const cached = roomCache.get(cacheKey);
  if (cached) return { ...cached, issues: [...cached.issues] };

  const response = await fetch(`${sampleBaseUrl(sampleId)}/${scanRelativePath}`);
  if (!response.ok) {
    throw new Error(`Failed to load sample room scan "${scanRelativePath}" (${response.status})`);
  }

  const room = (await response.json()) as RoomData;
  roomCache.set(cacheKey, room);
  return { ...room, issues: [...room.issues] };
}

/**
 * Loads all room scans defined in a sample's manifest.
 */
export async function loadAllSampleRooms(
  manifest: SampleManifest
): Promise<RoomData[]> {
  return Promise.all(
    manifest.scanFiles.map((scanFile) => loadRoomScan(manifest.id, scanFile))
  );
}

/**
 * Loads a pre-generated AI fix specification JSON for a room, or returns null if unavailable.
 */
export async function loadAIFix(
  sampleId: string,
  roomId: string,
  manifest?: SampleManifest
): Promise<FixSpecResponse | null> {
  const resolvedManifest = manifest ?? (await loadSampleManifest(sampleId));
  const relativePath = resolvedManifest.aiFixes[roomId];
  if (!relativePath) return null;

  const cacheKey = `${sampleId}:${relativePath}`;
  const cached = aiFixCache.get(cacheKey);
  if (cached) return cached;

  const response = await fetch(`${sampleBaseUrl(sampleId)}/${relativePath}`);
  if (!response.ok) {
    return null;
  }

  const fixSpec = (await response.json()) as FixSpecResponse;
  aiFixCache.set(cacheKey, fixSpec);
  return fixSpec;
}
