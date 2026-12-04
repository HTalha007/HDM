/**
 * Floating tooltip showing a room's full file path.
 * Anchored above the window frame (x = frame center, y = frame top) so it never
 * covers the room it describes.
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
      className="fixed z-40 pointer-events-none max-w-[80vw] truncate rounded-[3px] bg-[#0b0d13] border border-[#D4A84B]/40 px-2.5 py-1 text-xs font-mono text-[#F2F0EA]"
      style={{
        left: `${x}px`,
        top: `${y}px`,
        transform: 'translate(-50%, calc(-100% - 10px))',
      }}
    >
      {text}
    </div>
  );
}
