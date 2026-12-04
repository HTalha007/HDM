/**
 * CursePanel displaying detected issues (Details), AI Oracle fix spec (plain text/code only),
 * and the in-memory "Edit code" tab with "Load suggested fix" and "Re-scan this room".
 */
import { useEffect, useRef, useState } from 'react';
import type { CurseIssue, FixSpecResponse, RoomData } from '../types';
import { formatSeverityLabel } from '../utils/formatters';
import { CodeEditor } from './CodeEditor';
import { getRoomElementId } from './manor/Room';
import { Button } from './ui/Button';

export type CurseTab = 'details' | 'oracle' | 'edit';

export interface ReScanFeedback {
  cleared: boolean;
  remainingIssues: CurseIssue[];
  timestamp?: number;
}

interface CursePanelProps {
  room: RoomData | null;
  aiResponse: FixSpecResponse | null;
  isAiLoading: boolean;
  aiError: string | null;
  aiFallbackNotice: string | null;
  editedContent: string;
  reScanFeedback: ReScanFeedback | null;
  canLoadSuggestedFix: boolean;
  onClose: () => void;
  onConsultOracle: () => void;
  onChangeEditedContent: (content: string) => void;
  onLoadSuggestedFix: () => void;
  onReScanRoom: () => void;
}

const SEVERITY_BORDER: Record<string, string> = {
  light: 'border-l-severity-light',
  medium: 'border-l-severity-medium',
  heavy: 'border-l-severity-heavy',
  none: 'border-l-success-lit',
};

export function CursePanel({
  room,
  aiResponse,
  isAiLoading,
  aiError,
  aiFallbackNotice,
  editedContent,
  reScanFeedback,
  canLoadSuggestedFix,
  onClose,
  onConsultOracle,
  onChangeEditedContent,
  onLoadSuggestedFix,
  onReScanRoom,
}: CursePanelProps) {
  const [activeTab, setActiveTab] = useState<CurseTab>('details');
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const reScanResultRef = useRef<HTMLDivElement | null>(null);

  // Reset to Details tab whenever a different room is opened, move keyboard focus into the
  // panel, and on stacked (< lg) layouts scroll the panel into view so it is never below the fold
  useEffect(() => {
    if (!room) return;
    setActiveTab('details');

    const frame = requestAnimationFrame(() => {
      closeButtonRef.current?.focus({ preventScroll: true });
      const isStackedLayout = window.matchMedia?.('(max-width: 1023px)').matches;
      if (isStackedLayout) {
        const prefersReducedMotion = window.matchMedia?.(
          '(prefers-reduced-motion: reduce)'
        ).matches;
        panelRef.current?.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [room?.id]);

  // Scroll the re-scan status banner into view whenever a re-scan completes
  useEffect(() => {
    if (!reScanFeedback || activeTab !== 'edit') return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    reScanResultRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'nearest',
    });
  }, [reScanFeedback, activeTab]);

  // Escape key closes panel and restores focus to the room SVG element (AC-4.5)
  useEffect(() => {
    if (!room) return;
    const activeRoomId = room.id;

    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        requestAnimationFrame(() => {
          document.getElementById(getRoomElementId(activeRoomId))?.focus();
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [room, onClose]);

  if (!room) return null;

  const isCellar = room.id === 'the-cellar';
  // The header reflects the last scan; flag in-memory edits that have not been re-scanned yet
  const hasUnscannedEdits = !room.isVirtual && editedContent !== (room.content ?? '');

  const handleCloseWithFocusRestore = () => {
    const activeRoomId = room.id;
    onClose();
    requestAnimationFrame(() => {
      document.getElementById(getRoomElementId(activeRoomId))?.focus();
    });
  };

  return (
    <aside
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby="curse-panel-title"
      onClick={(e) => e.stopPropagation()}
      className="w-full lg:w-[440px] shrink-0 rounded-xl bg-surface-dark border border-border-subtle shadow-2xl flex flex-col max-h-[78vh] overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-border-subtle flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="curse-panel-title"
            className="font-display text-lg font-bold text-text-primary truncate"
          >
            {room.name}
          </h2>
          {room.path && (
            <p className="font-mono text-xs text-text-secondary truncate mt-0.5">
              {room.path}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
            <span className="rounded bg-surface-light px-2 py-0.5 text-text-primary capitalize">
              {formatSeverityLabel(room.severity)}
            </span>
            {!room.isVirtual && (
              <span className="text-text-muted font-mono">
                {room.lineCount} lines{hasUnscannedEdits ? ' (last scan)' : ''}
              </span>
            )}
            {hasUnscannedEdits && (
              <span className="rounded-[3px] border border-[#D4A84B]/55 px-1.5 py-0.5 text-[11px] font-medium text-[#F5CC6A]">
                Edited · re-scan to update
              </span>
            )}
            {room.ghostCount > 0 && (
              <span className="text-ghost-white font-medium">
                {room.ghostCount} {room.ghostCount === 1 ? 'ghost' : 'ghosts'}
              </span>
            )}
          </div>
        </div>

        <button
          ref={closeButtonRef}
          type="button"
          onClick={handleCloseWithFocusRestore}
          aria-label="Close Curse panel"
          className="rounded-md px-2 py-1 text-text-secondary hover:text-text-primary hover:bg-hover-bg text-lg leading-none"
        >
          ×
        </button>
      </div>

      {/* Tabs: hide Oracle and Edit code for The Cellar (no editable code / no fake clear) */}
      {!isCellar && (
        <div
          role="tablist"
          aria-label="Room inspection tabs"
          className="flex border-b border-border-subtle bg-bg-manor/50"
        >
          {(
            [
              { id: 'details', label: 'Details' },
              { id: 'oracle', label: 'Oracle' },
              { id: 'edit', label: 'Edit code' },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`tabpanel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  isActive
                    ? 'border-accent-warm text-accent-warm bg-surface-dark'
                    : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-hover-bg'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Tab Content */}
      <div className="p-5 overflow-y-auto flex-1 space-y-4">
        {/* TAB 1: DETAILS */}
        {activeTab === 'details' && (
          <div
            role="tabpanel"
            id="tabpanel-details"
            aria-labelledby="tab-details"
            className="space-y-4"
          >
            {room.neutralNote ? (
              <div
                role="status"
                className="rounded-lg bg-surface-light border border-border-subtle p-4 space-y-1"
              >
                <p className="text-sm font-semibold text-text-primary">
                  Foundation checks skipped
                </p>
                <p className="text-xs text-text-secondary leading-relaxed">
                  {room.neutralNote}
                </p>
              </div>
            ) : room.issues.length === 0 ? (
              <div className="rounded-lg bg-surface-light border border-accent-warm/40 p-4 space-y-1">
                <p className="text-sm font-semibold text-accent-warm">
                  {isCellar
                    ? 'The Cellar is lit — foundation checks passed!'
                    : 'This room is lit and free of curses!'}
                </p>
                <p className="text-xs text-text-secondary">
                  {isCellar
                    ? 'License, test suite, and CI workflow files were all detected in the repository tree.'
                    : 'Zero issues detected across D-1 (line count), D-2 (TODO/FIXME/HACK comments), and D-3 (documentation).'}
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5" aria-label="Detected curses">
                {room.issues.map((issue, idx) => (
                  <li
                    key={`${issue.detector}-${issue.line ?? 'none'}-${idx}`}
                    className={`rounded-r-md bg-surface-light border-l-4 ${
                      SEVERITY_BORDER[issue.severity] ?? 'border-l-severity-heavy'
                    } p-3 space-y-1`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-text-primary">
                        {issue.type}
                      </span>
                      <div className="flex items-center gap-2 text-xs font-mono">
                        <span className="rounded bg-bg-deep px-1.5 py-0.5 text-text-secondary">
                          {issue.detector}
                        </span>
                        {issue.line !== null && (
                          <span className="text-accent-warm">Line {issue.line}</span>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      {issue.message}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            {room.issues.length > 0 && !room.isVirtual && (
              <div className="flex flex-wrap gap-2 pt-2">
                <Button
                  variant="primary"
                  className="shrink-0 whitespace-nowrap"
                  onClick={() => {
                    setActiveTab('oracle');
                    if (!aiResponse && !isAiLoading) {
                      onConsultOracle();
                    }
                  }}
                >
                  Consult the Oracle
                </Button>
                <Button variant="secondary" className="shrink-0 whitespace-nowrap" onClick={() => setActiveTab('edit')}>
                  Edit code
                </Button>
              </div>
            )}

            {room.isVirtual && (
              <p className="text-xs text-text-secondary leading-relaxed">
                {isCellar ? (
                  'Foundation issues are fixed in the repository (add a license, tests, CI). Re-scan the repository to refresh.'
                ) : (
                  <>
                    The Entrance Hall is a virtual room representing missing root repository documentation. Add a{' '}
                    <code className="font-mono text-text-primary">README.md</code> at the repository root to clear this curse.
                  </>
                )}
              </p>
            )}
          </div>
        )}

        {/* TAB 2: ORACLE (Plain text & code blocks ONLY — NO dangerouslySetInnerHTML) */}
        {activeTab === 'oracle' && (
          <div
            role="tabpanel"
            id="tabpanel-oracle"
            aria-labelledby="tab-oracle"
            className="space-y-4"
          >
            {room.isVirtual ? (
              <p className="text-sm text-text-secondary">
                Add a <code className="font-mono text-text-primary">README.md</code> at your repository root with setup, usage, and architecture notes to illuminate the Entrance Hall.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-text-secondary">
                    Generates a deterministic fix plan locally (zero API keys required).
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    className="shrink-0 whitespace-nowrap"
                    onClick={onConsultOracle}
                    disabled={isAiLoading || room.issues.length === 0}
                  >
                    {isAiLoading ? 'Summoning…' : 'Consult the Oracle'}
                  </Button>
                </div>

                {isAiLoading && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-3 rounded-lg bg-surface-light p-4 text-sm text-text-secondary"
                  >
                    <span
                      className="inline-block w-4 h-4 rounded-full border-2 border-border-subtle border-t-accent-warm animate-spin"
                      aria-hidden="true"
                    />
                    The Oracle is inspecting the haunted corridors…
                  </div>
                )}

                {aiFallbackNotice && (
                  <div
                    role="status"
                    className="rounded-lg bg-surface-light border border-severity-medium/60 p-3 text-xs text-text-primary"
                  >
                    {aiFallbackNotice}
                  </div>
                )}

                {aiError && (
                  <div
                    role="alert"
                    className="rounded-lg bg-surface-light border border-severity-heavy p-3 text-xs text-text-primary"
                  >
                    {aiError}
                  </div>
                )}

                {aiResponse && (
                  <div className="space-y-4 text-sm">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-accent-warm">
                          {aiResponse.title}
                        </h3>
                        {aiResponse.isOfflineTemplate && (
                          <span className="rounded bg-surface-light border border-border-subtle px-2 py-0.5 text-[11px] font-mono text-text-primary">
                            Deterministic plan
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-text-secondary leading-relaxed">
                        {aiResponse.summary}
                      </p>
                    </div>

                    {aiResponse.requirements.length > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
                          Requirements (fix-spec.md)
                        </h4>
                        <ul className="list-disc pl-5 space-y-1 text-xs text-text-primary">
                          {aiResponse.requirements.map((req, idx) => (
                            <li key={idx}>{req}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {aiResponse.tasks.length > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
                          Actionable Tasks
                        </h4>
                        <ol className="list-decimal pl-5 space-y-1 text-xs text-text-primary">
                          {aiResponse.tasks.map((task, idx) => (
                            <li key={idx}>{task}</li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {aiResponse.suggestedCode && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                            Suggested Code
                          </h4>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              onLoadSuggestedFix();
                              setActiveTab('edit');
                            }}
                          >
                            Load in Edit code
                          </Button>
                        </div>
                        <pre className="rounded-md bg-bg-deep border border-border-subtle p-3 overflow-x-auto font-mono text-xs text-text-primary leading-relaxed whitespace-pre">
                          <code>{aiResponse.suggestedCode}</code>
                        </pre>
                      </div>
                    )}

                    {aiResponse.explanation && (
                      <p className="text-xs text-text-secondary leading-relaxed border-t border-border-subtle pt-3">
                        {aiResponse.explanation}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 3: EDIT CODE (US-6) */}
        {activeTab === 'edit' && (
          <div
            role="tabpanel"
            id="tabpanel-edit"
            aria-labelledby="tab-edit"
            className="space-y-4"
          >
            {room.isVirtual ? (
              <p className="text-sm text-text-secondary">
                Virtual Entrance Hall cannot be edited in-browser. Add a <code className="font-mono text-text-primary">README.md</code> file to the repository root to clear it.
              </p>
            ) : (
              <>
                <CodeEditor
                  filePath={room.path}
                  value={editedContent}
                  onChange={onChangeEditedContent}
                />

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={onLoadSuggestedFix}
                    disabled={!canLoadSuggestedFix}
                  >
                    Load suggested fix
                  </Button>
                  <Button variant="primary" size="sm" onClick={onReScanRoom}>
                    Re-scan this room
                  </Button>
                </div>

                {reScanFeedback && (
                  <div
                    ref={reScanResultRef}
                    role="status"
                    aria-live="polite"
                    className={`rounded-lg border p-3 text-xs ${
                      reScanFeedback.cleared
                        ? 'bg-surface-light border-success-lit text-text-primary'
                        : 'bg-surface-light border-severity-medium text-text-primary'
                    }`}
                  >
                    {reScanFeedback.cleared ? (
                      <p className="font-medium text-success-lit">
                        The fog has cleared and the lights are on! Zero issues remain in {room.name}.
                      </p>
                    ) : (
                      <div className="space-y-1">
                        <p className="font-medium text-severity-medium">
                          The curse lingers — {reScanFeedback.remainingIssues.length}{' '}
                          {reScanFeedback.remainingIssues.length === 1 ? 'issue remains' : 'issues remain'}:
                        </p>
                        <ul className="list-disc pl-4 text-text-secondary space-y-0.5">
                          {reScanFeedback.remainingIssues.map((issue, idx) => (
                            <li key={idx}>
                              {issue.type}
                              {issue.line !== null ? ` (Line ${issue.line})` : ''}: {issue.message}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
