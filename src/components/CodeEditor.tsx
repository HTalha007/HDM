/**
 * In-memory code editor for the CursePanel "Edit code" tab (US-6).
 * Code is held strictly in browser memory and never executed.
 */
import { countLines } from '../services/detector';
import { LINE_COUNT_THRESHOLD } from '../utils/constants';

interface CodeEditorProps {
  filePath: string;
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
}

export function CodeEditor({
  filePath,
  value,
  onChange,
  disabled = false,
}: CodeEditorProps) {
  const lines = countLines(value);
  const exceedsThreshold = lines > LINE_COUNT_THRESHOLD;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-text-secondary">
        <label htmlFor="curse-code-editor" className="font-mono truncate">
          {filePath}
        </label>
        <span
          className={
            exceedsThreshold
              ? 'font-mono text-severity-medium font-medium'
              : 'font-mono text-text-muted'
          }
        >
          {lines} {lines === 1 ? 'line' : 'lines'} (limit: {LINE_COUNT_THRESHOLD})
        </span>
      </div>

      <textarea
        id="curse-code-editor"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        spellCheck={false}
        rows={14}
        aria-label={`In-memory code editor for ${filePath}`}
        placeholder="Edit file contents in memory, then click 'Re-scan this room'..."
        className="w-full rounded-md bg-bg-deep border border-border-subtle p-3 font-mono text-xs leading-relaxed text-text-primary placeholder:text-text-muted resize-y focus:border-accent-warm focus:outline-none disabled:opacity-60"
      />
    </div>
  );
}
