/**
 * Accessible modal dialog for "Export to Kiro":
 * - Focus trapped (Tab / Shift+Tab stays inside dialog)
 * - Escape closes and restores focus to the trigger button
 * - Read-only plain-text textarea (never rendered as HTML)
 * - Copy and Download .md buttons with role="status" guidance
 */
import { useEffect, useRef, useState } from 'react';
import { Button } from './ui/Button';

interface ExportKiroDialogProps {
  isOpen: boolean;
  repoName: string;
  exportText: string;
  onClose: () => void;
}

const POST_ACTION_STATUS =
  'Paste into Kiro chat, or keep it as a note for a new spec.';
const COPY_FAILED_STATUS =
  'Copy failed — the text is selected, press Ctrl+C (⌘C on Mac) to copy it.';

interface StatusMessage {
  tone: 'success' | 'warning';
  text: string;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'button:not([disabled])',
    'textarea:not([disabled])',
    'input:not([disabled])',
    'a[href]',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ');
  return Array.from(container.querySelectorAll<HTMLElement>(selector));
}

function buildDownloadFilename(repoName: string): string {
  const slug = repoName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug ? `${slug}-kiro-export.md` : 'debt-cleanup-kiro-export.md';
}

export function ExportKiroDialog({
  isOpen,
  repoName,
  exportText,
  onClose,
}: ExportKiroDialogProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const copyButtonRef = useRef<HTMLButtonElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<StatusMessage | null>(null);

  // Reset status message and move initial focus inside dialog when opened
  useEffect(() => {
    if (!isOpen) {
      setStatusMessage(null);
      return;
    }

    const frame = requestAnimationFrame(() => {
      copyButtonRef.current?.focus();
    });

    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  // Trap Tab focus inside the dialog and close cleanly on Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = getFocusableElements(dialogRef.current);
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!active || active === first || !dialogRef.current.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !dialogRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(exportText);
        copied = true;
      } else if (textareaRef.current) {
        textareaRef.current.select();
        copied = document.execCommand('copy');
      }
    } catch {
      copied = false;
    }

    if (copied) {
      setStatusMessage({ tone: 'success', text: POST_ACTION_STATUS });
      return;
    }

    // Never claim success when nothing was copied: select the text for a manual copy
    textareaRef.current?.focus();
    textareaRef.current?.select();
    setStatusMessage({ tone: 'warning', text: COPY_FAILED_STATUS });
  };

  const handleDownload = () => {
    const blob = new Blob([exportText], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = buildDownloadFilename(repoName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // Revoke after the browser has started the download
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMessage({ tone: 'success', text: POST_ACTION_STATUS });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-kiro-title"
        aria-describedby="export-kiro-desc"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-[4px] bg-[#0f1118] border border-[#2a2e3a] flex flex-col max-h-[90vh] overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 px-5 py-4 border-b border-[#2a2e3a] flex items-start justify-between gap-3">
          <div>
            <h2
              id="export-kiro-title"
              className="font-display text-lg font-bold text-accent-warm"
            >
              Export to Kiro
            </h2>
            <p id="export-kiro-desc" className="text-xs text-text-secondary mt-0.5">
              Deterministic pre-triage brief reflecting the manor&apos;s current haunted rooms.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Export to Kiro dialog"
            className="rounded-md px-2 py-1 text-text-secondary hover:text-text-primary hover:bg-hover-bg text-lg leading-none"
          >
            ×
          </button>
        </div>

        {/* Body: the textarea flexes to the space left by header + footer (scrolls internally) */}
        <div className="flex-1 min-h-0 flex flex-col p-5 pb-3">
          <label htmlFor="export-kiro-textarea" className="sr-only">
            Exported Markdown for Kiro
          </label>
          <textarea
            ref={textareaRef}
            id="export-kiro-textarea"
            readOnly
            value={exportText}
            spellCheck={false}
            className="w-full flex-1 min-h-[160px] h-[46vh] rounded-[3px] bg-[#05070c] border border-[#2a2e3a] p-3 font-mono text-xs leading-relaxed text-text-primary resize-none focus:border-accent-warm focus:outline-none"
          />
        </div>

        {/* Footer: always visible actions + live status */}
        <div className="shrink-0 border-t border-[#2a2e3a] px-5 py-3 space-y-2.5">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <Button
              ref={copyButtonRef}
              variant="primary"
              size="sm"
              onClick={() => void handleCopy()}
            >
              Copy
            </Button>
            <Button variant="secondary" size="sm" onClick={handleDownload}>
              Download .md
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose} className="col-span-2 sm:ml-auto">
              Close
            </Button>
          </div>

          <div
            role="status"
            aria-live="polite"
            className={`text-xs leading-relaxed ${
              statusMessage
                ? `rounded-[3px] border px-3 py-2 ${
                    statusMessage.tone === 'success'
                      ? 'border-[#D4A84B]/50 text-[#F2F0EA]'
                      : 'border-[#C98A4B]/70 text-[#F5D6A8]'
                  }`
                : 'sr-only'
            }`}
          >
            {statusMessage?.text ?? ''}
          </div>
        </div>
      </div>
    </div>
  );
}
