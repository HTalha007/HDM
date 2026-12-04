/**
 * Root Haunted Debt Manor application wiring LandingView -> MansionView -> CursePanel.
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { CursePanel } from './components/CursePanel';
import { ExportKiroDialog } from './components/ExportKiroDialog';
import { LandingView } from './components/LandingView';
import { MansionView } from './components/manor/MansionView';
import { NightSky } from './components/manor/NightSky';
import { Button } from './components/ui/Button';
import { SoundToggle } from './components/ui/SoundToggle';
import { Toast, type ToastMessage } from './components/ui/Toast';
import { useAI } from './hooks/useAI';
import { useManor } from './hooks/useManor';
import { buildDeterministicD3HeaderFix } from './services/ai-client';
import {
  buildKiroExport,
  DEFAULT_KIRO_EXPORT_CONFIG,
} from './services/kiro-export';
import { loadAIFix } from './services/sample-loader';
import { MAX_FILES_TO_FETCH } from './utils/constants';

export default function App() {
  const {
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
  } = useManor();

  const {
    aiResponse,
    setAiResponse,
    isLoading: isAiLoading,
    error: aiError,
    fallbackNotice: aiFallbackNotice,
    consultOracle,
    resetAI,
  } = useAI();

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const exportButtonRef = useRef<HTMLButtonElement | null>(null);

  const handleCloseExport = useCallback(() => {
    setIsExportOpen(false);
    requestAnimationFrame(() => {
      exportButtonRef.current?.focus();
    });
  }, []);

  const showToast = useCallback(
    (variant: ToastMessage['variant'], message: string) => {
      setToast({ id: String(Date.now()), variant, message });
    },
    []
  );

  const handleSelectSample = useCallback(
    async (sampleId: string) => {
      resetAI();
      await loadSample(sampleId);
    },
    [loadSample, resetAI]
  );

  const handleEnterGitHubRepo = useCallback(
    async (url: string) => {
      resetAI();
      const outcome = await loadGitHubRepo(url);
      if (outcome.rateLimitedCache) {
        showToast(
          'warning',
          'GitHub rate limit reached — loaded cached manor from sessionStorage.'
        );
      }
    },
    [loadGitHubRepo, resetAI, showToast]
  );

  const handleSelectRoom = useCallback(
    (roomId: string) => {
      setSelectedRoomId(roomId);
      setReScanFeedback(null);
      resetAI();
    },
    [setSelectedRoomId, setReScanFeedback, resetAI]
  );

  const handleClosePanel = useCallback(() => {
    setSelectedRoomId(null);
    setReScanFeedback(null);
    resetAI();
  }, [setSelectedRoomId, setReScanFeedback, resetAI]);

  const handleConsultOracle = useCallback(() => {
    if (!manor || !selectedRoom) return;
    void consultOracle(selectedRoom, manor.source, manor.sampleId);
  }, [manor, selectedRoom, consultOracle]);

  const handleLoadSuggestedFix = useCallback(async () => {
    if (!manor || !selectedRoom) return;

    // Prefer current AI response first, fall back to pre-generated sample fix (AC-6.2)
    if (aiResponse?.suggestedCode) {
      setRoomEditedContent(selectedRoom.id, aiResponse.suggestedCode);
      showToast('info', 'Loaded suggested fix into the in-memory editor.');
      return;
    }

    if (manor.source === 'sample' && manor.sampleId) {
      const preGenerated = await loadAIFix(manor.sampleId, selectedRoom.id);
      if (preGenerated?.suggestedCode) {
        setAiResponse(preGenerated);
        setRoomEditedContent(selectedRoom.id, preGenerated.suggestedCode);
        showToast('info', 'Loaded pre-generated fix into the in-memory editor.');
        return;
      }
    }

    // Deterministic D-3 header template prepend so re-scan works without AI
    const hasD3Issue = selectedRoom.issues.some((i) => i.detector === 'D-3');
    if (hasD3Issue && !selectedRoom.isVirtual) {
      const baseContent = editedContentMap[selectedRoom.id] ?? selectedRoom.content ?? '';
      const withHeader = buildDeterministicD3HeaderFix(selectedRoom.path, baseContent);
      if (withHeader) {
        setRoomEditedContent(selectedRoom.id, withHeader);
        showToast(
          'info',
          'Prepended a header comment template — click "Re-scan this room" to verify.'
        );
        return;
      }
    }

    showToast(
      'info',
      'No suggested fix loaded yet. Consult the Oracle first or edit the code directly.'
    );
  }, [
    manor,
    selectedRoom,
    aiResponse,
    editedContentMap,
    setAiResponse,
    setRoomEditedContent,
    showToast,
  ]);

  const handleReScanRoom = useCallback(() => {
    if (!selectedRoom) return;
    const feedback = reScanRoom(selectedRoom);
    if (feedback?.cleared) {
      showToast('success', `${selectedRoom.name} is now lit and free of curses!`);
    }
  }, [selectedRoom, reScanRoom, showToast]);

  const allManorRooms = useMemo(
    () => (manor ? manor.wings.flatMap((wing) => wing.rooms) : []),
    [manor]
  );

  const hasHauntedRooms = useMemo(
    () => allManorRooms.some((room) => room.severity !== 'none' && room.issues.length > 0),
    [allManorRooms]
  );

  const kiroExportText = useMemo(() => {
    if (!manor || !isExportOpen) return '';
    return buildKiroExport(manor.repoName, allManorRooms, DEFAULT_KIRO_EXPORT_CONFIG);
  }, [manor, isExportOpen, allManorRooms]);

  if (!manor) {
    return (
      <>
        <LandingView
          isLoading={isLoadingRepo}
          error={landingError}
          onEnterGitHubRepo={(url) => void handleEnterGitHubRepo(url)}
          onSelectSample={(id) => void handleSelectSample(id)}
        />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  const currentEditedContent = selectedRoom
    ? (editedContentMap[selectedRoom.id] ?? selectedRoom.content ?? '')
    : '';

  const canLoadSuggestedFix = Boolean(
    aiResponse?.suggestedCode ||
      (selectedRoom &&
        !selectedRoom.isVirtual &&
        (manor.source === 'sample' ||
          selectedRoom.issues.some((i) => i.detector === 'D-3')))
  );

  return (
    <div className="relative isolate min-h-screen text-text-primary flex flex-col">
      <NightSky showMoon={false} />
      <a
        href="#manor-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-accent-warm focus:px-4 focus:py-2 focus:text-text-on-accent"
      >
        Skip to mansion view
      </a>

      <header className="border-b border-[#1d2029] bg-[#07090f]/85 backdrop-blur px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="font-display text-xl font-bold text-accent-warm truncate">
              Haunted Debt Manor
            </h1>
            <span className="hidden sm:inline text-text-muted" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline font-mono text-xs sm:text-sm text-text-secondary truncate">
              {manor.repoName}
            </span>
            {manor.source === 'sample' && (
              <span className="hidden sm:inline rounded-[3px] border border-[#D4A84B]/40 px-2 py-0.5 text-xs font-mono text-[#D8CFB6]">
                Pre-scanned Sample
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <SoundToggle />
            <Button
              ref={exportButtonRef}
              variant="primary"
              size="sm"
              disabled={!hasHauntedRooms}
              onClick={() => setIsExportOpen(true)}
            >
              Export to Kiro
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsExportOpen(false);
                resetManor();
                resetAI();
              }}
            >
              Change Repository
            </Button>
          </div>
        </div>
      </header>

      {manor.truncated && (
        <div
          role="status"
          aria-live="polite"
          className="bg-[#0b0e16]/90 border-b border-[#D4A84B]/30 px-4 py-2 text-center text-xs text-text-primary"
        >
          Showing the first <strong>{MAX_FILES_TO_FETCH}</strong> of{' '}
          <strong>{manor.totalQualifyingFiles}</strong> qualifying code files to respect GitHub&apos;s unauthenticated rate limit.
        </div>
      )}

      <main
        id="manor-main"
        className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col lg:flex-row gap-6 items-start"
      >
        <div className="flex-1 w-full min-w-0">
          <MansionView
            manor={manor}
            selectedRoomId={selectedRoomId}
            justLitRoomId={justLitRoomId}
            onSelectRoom={handleSelectRoom}
            onBackdropClick={handleClosePanel}
          />
        </div>

        <CursePanel
          room={selectedRoom}
          aiResponse={aiResponse}
          isAiLoading={isAiLoading}
          aiError={aiError}
          aiFallbackNotice={aiFallbackNotice}
          editedContent={currentEditedContent}
          reScanFeedback={reScanFeedback}
          canLoadSuggestedFix={canLoadSuggestedFix}
          onClose={handleClosePanel}
          onConsultOracle={handleConsultOracle}
          onChangeEditedContent={(next) => {
            if (!selectedRoom) return;
            setRoomEditedContent(selectedRoom.id, next);
          }}
          onLoadSuggestedFix={() => void handleLoadSuggestedFix()}
          onReScanRoom={handleReScanRoom}
        />
      </main>

      <ExportKiroDialog
        isOpen={isExportOpen}
        repoName={manor.repoName}
        exportText={kiroExportText}
        onClose={handleCloseExport}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
