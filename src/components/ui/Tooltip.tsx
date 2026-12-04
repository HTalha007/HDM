/**
 * Floating tooltip component displaying hovered/focused room file paths.
 */
interface TooltipProps {
  text: string | null;
  x: number;
  y: number;
}

export function Tooltip({ text, x, y }: TooltipProps) {
  if (!text) return null;

  return (
    <div
      role="tooltip"
      className="fixed z-40 pointer-events-none rounded bg-surface-dark border border-border-subtle px-3 py-1.5 text-xs font-mono text-text-primary shadow-xl"
      style={{
        left: `${x}px`,
        top: `${y}px`,
        transform: 'translate(-50%, -120%)',
      }}
    >
      {text}
    </div>
  );
}
