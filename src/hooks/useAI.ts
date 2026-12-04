/**
 * React hook orchestrating Oracle AI calls, loading states, and rate-limit fallbacks.
 */
import { useCallback, useState } from 'react';
import type { FixSpecResponse, RoomData } from '../types';
import { requestFixSpec } from '../services/ai-client';

export function useAI() {
  const [aiResponse, setAiResponse] = useState<FixSpecResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  const consultOracle = useCallback(
    async (room: RoomData, source: 'sample' | 'live', sampleId?: string) => {
      setIsLoading(true);
      setError(null);
      setFallbackNotice(null);

      try {
        const result = await requestFixSpec(
          {
            filePath: room.path,
            fileContent: room.content ?? '',
            issues: room.issues,
          },
          source === 'sample' ? { sampleId, roomId: room.id } : undefined
        );

        setAiResponse(result.fixSpec);
        setFallbackNotice(result.fallbackNotice);
        return result.fixSpec;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'The Oracle failed to respond.';
        setError(message);
        setAiResponse(null);
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const resetAI = useCallback(() => {
    setAiResponse(null);
    setIsLoading(false);
    setError(null);
    setFallbackNotice(null);
  }, []);

  return {
    aiResponse,
    setAiResponse,
    isLoading,
    error,
    fallbackNotice,
    consultOracle,
    resetAI,
  };
}
