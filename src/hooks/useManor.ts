/**
 * Mansion state management hook:
 * - Loads pre-scanned samples (zero external network/AI calls)
 * - Scans public GitHub repositories with sessionStorage cache & rate-limit fallback
 * - Manages in-memory edited file contents and single-room US-6 re-scanning
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import type { ReScanFeedback } from '../components/CursePanel';
import {
  createEntranceHallRoom,
  hasRootReadme,
  scanFileContent,
} from '../services/detector';
import { createCellarRoom } from '../services/foundation';
import { GitHubServiceError, scanGitHubRepo } from '../services/github';
import {
  loadAllSampleRooms,
  loadSampleManifest,
} from '../services/sample-loader';
import type { ManorState, RoomData } from '../types';
import { assignWings } from '../utils/layout';

export interface LoadManorOutcome {
  ok: boolean;
  rateLimitedCache?: boolean;
  error?: string;
}

export function useManor() {
  const [manor, setManor] = useState<ManorState | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [editedContentMap, setEditedContentMap] = useState<Record<string, string>>({});
  const [reScanFeedback, setReScanFeedback] = useState<ReScanFeedback | null>(null);
  const [justLitRoomId, setJustLitRoomId] = useState<string | null>(null);
  const [isLoadingRepo, setIsLoadingRepo] = useState(false);
  const [landingError, setLandingError] = useState<string | null>(null);
  const justLitTimerRef = useRef<number | null>(null);

  const selectedRoom: RoomData | null = useMemo(() => {
    if (!manor || !selectedRoomId) return null;
    for (const wing of manor.wings) {
      const found = wing.rooms.find((r) => r.id === selectedRoomId);
      if (found) return found;
    }
    return null;
  }, [manor, selectedRoomId]);

  const loadSample = useCallback(async (sampleId: string): Promise<LoadManorOutcome> => {
    setIsLoadingRepo(true);
    setLandingError(null);
    setSelectedRoomId(null);
    setReScanFeedback(null);

    try {
      const manifest = await loadSampleManifest(sampleId);
      const rooms = await loadAllSampleRooms(manifest);
      const entranceHall = manifest.hasEntranceHall
        ? createEntranceHallRoom()
        : null;
      const cellar = createCellarRoom(rooms.map((room) => room.path));
      const wings = assignWings(rooms, entranceHall, cellar);

      const contentMap: Record<string, string> = {};
      for (const room of rooms) {
        contentMap[room.id] = room.content ?? '';
      }

      setEditedContentMap(contentMap);
      setManor({
        source: 'sample',
        sampleId: manifest.id,
        repoName: manifest.name,
        repoUrl: manifest.repoUrl,
        hasEntranceHall: manifest.hasEntranceHall,
        wings,
        truncated: false,
        totalQualifyingFiles: rooms.length,
        lastUpdated: new Date().toISOString(),
      });
      return { ok: true };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to load pre-scanned sample.';
      setLandingError(message);
      return { ok: false, error: message };
    } finally {
      setIsLoadingRepo(false);
    }
  }, []);

  const loadGitHubRepo = useCallback(async (url: string): Promise<LoadManorOutcome> => {
    setIsLoadingRepo(true);
    setLandingError(null);
    setSelectedRoomId(null);
    setReScanFeedback(null);

    try {
      const result = await scanGitHubRepo(url);
      const rooms = Object.entries(result.files).map(([filePath, content]) =>
        scanFileContent(filePath, content)
      );
      const hasReadme = hasRootReadme(result.tree);
      const entranceHall = hasReadme ? null : createEntranceHallRoom();
      const rootReadmeEntry = Object.entries(result.files).find(([filePath]) =>
        /^README(\..+)?$/i.test(filePath)
      );
      const treeBlobPaths = result.tree
        .filter((node) => node.type === 'blob')
        .map((node) => node.path);
      const cellar = createCellarRoom(treeBlobPaths, {
        treeTruncated: result.treeTruncated,
        readmeContent: rootReadmeEntry ? rootReadmeEntry[1] : undefined,
      });
      const wings = assignWings(rooms, entranceHall, cellar);

      const contentMap: Record<string, string> = {};
      for (const room of rooms) {
        contentMap[room.id] = room.content ?? '';
      }

      setEditedContentMap(contentMap);
      setManor({
        source: 'live',
        repoName: `${result.repoRef.owner}/${result.repoRef.repo}`,
        repoUrl: `https://github.com/${result.repoRef.owner}/${result.repoRef.repo}`,
        hasEntranceHall: !hasReadme,
        wings,
        truncated: result.truncated,
        totalQualifyingFiles: result.totalQualifyingFiles,
        lastUpdated: new Date().toISOString(),
      });

      return {
        ok: true,
        rateLimitedCache: Boolean(result.rateLimited && result.fromCache),
      };
    } catch (err) {
      const message =
        err instanceof GitHubServiceError
          ? err.message
          : 'Unable to scan repository. Please verify the URL and try again.';
      setLandingError(message);
      return { ok: false, error: message };
    } finally {
      setIsLoadingRepo(false);
    }
  }, []);

  const setRoomEditedContent = useCallback((roomId: string, content: string) => {
    setEditedContentMap((prev) => ({ ...prev, [roomId]: content }));
  }, []);

  /**
   * US-6: Re-scans ONLY the targeted room using the real TypeScript detectors
   * on the edited in-memory content (AC-6.3, AC-6.4, AC-6.5, AC-6.6).
   */
  const reScanRoom = useCallback(
    (room: RoomData): ReScanFeedback | null => {
      if (room.isVirtual) return null;

      const edited = editedContentMap[room.id] ?? room.content ?? '';
      const rescanned = scanFileContent(room.path, edited);
      const cleared = rescanned.severity === 'none' && rescanned.ghostCount === 0;

      // Update ONLY the affected room inside manor state (AC-6.6)
      setManor((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          wings: prev.wings.map((wing) => ({
            ...wing,
            rooms: wing.rooms.map((existing) =>
              existing.id === room.id
                ? {
                    ...existing,
                    lineCount: rescanned.lineCount,
                    content: edited,
                    issues: rescanned.issues,
                    severity: rescanned.severity,
                    ghostCount: rescanned.ghostCount,
                  }
                : existing
            ),
          })),
          lastUpdated: new Date().toISOString(),
        };
      });

      const feedback: ReScanFeedback = {
        cleared,
        remainingIssues: rescanned.issues,
        timestamp: Date.now(),
      };
      setReScanFeedback(feedback);

      if (cleared) {
        if (justLitTimerRef.current !== null) {
          window.clearTimeout(justLitTimerRef.current);
        }
        setJustLitRoomId(room.id);
        justLitTimerRef.current = window.setTimeout(() => {
          setJustLitRoomId((current) => (current === room.id ? null : current));
          justLitTimerRef.current = null;
        }, 900);
      }

      return feedback;
    },
    [editedContentMap]
  );

  const resetManor = useCallback(() => {
    setManor(null);
    setSelectedRoomId(null);
    setEditedContentMap({});
    setReScanFeedback(null);
    setJustLitRoomId(null);
    setLandingError(null);
  }, []);

  return {
    manor,
    selectedRoomId,
    selectedRoom,
    setSelectedRoomId,
    editedContentMap,
    setRoomEditedContent,
    reScanFeedback,
    setReScanFeedback,
    justLitRoomId,
    isLoadingRepo,
    landingError,
    loadSample,
    loadGitHubRepo,
    reScanRoom,
    resetManor,
  };
}
