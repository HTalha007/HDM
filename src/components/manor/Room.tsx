/**
 * A room is an arched window in the manor facade (a real <button>):
 * - Stone frame (severity-tinted when haunted, warm gold when clean) with a glass pane
 * - Haunted glass: cold and dark, a ghost lurking behind drifting fog; clean glass: candlelit
 * - File name + status (+ ghost count chip) on a solid window-sill plate, so text
 *   contrast never depends on fog density
 * - ~2.5s clearing sequence ONLY on a genuine haunted -> clean transition of the same room:
 *   fog lifts; the ghost rises to the screen center and grows large, hovers and "boos" while
 *   the glass warms from above and below; then it bolts to the moon and dissolves
 */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { playClearingSound } from '../../audio/sfx';
import type { RoomData, Severity } from '../../types';
import { formatRoomAriaLabel } from '../../utils/formatters';
import { FogOverlay } from './FogOverlay';

export function getRoomElementId(roomId: string): string {
  return `room-${roomId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

/** Full clearing sequence: ghost journey (2400ms) + last follower stagger (2 x 150ms) - overlap. */
const CLEARING_DURATION_MS = 2600;
const MAX_ESCAPING_GHOSTS = 3;
const GHOST_ASPECT = 34 / 30;
const IN_WINDOW_GHOST_PX = 24;

interface RoomProps {
  room: RoomData;
  isSelected: boolean;
  revealIndex?: number;
  onSelect: (roomId: string) => void;
  /** Anchor point (viewport px) is the horizontal center / top edge of the window frame. */
  onHover: (text: string | null, x: number, y: number) => void;
}

interface EscapingGhost {
  /** Rendered width at full size (px); smaller phases scale down from this, never up. */
  size: number;
  /** Start scale so the ghost first matches the small ghost inside the window. */
  startScale: number;
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
  delay: number;
}

interface EscapePlan {
  ghosts: EscapingGhost[];
  /** Spotlight focus point (main ghost's hover position). */
  focusX: number;
  focusY: number;
  /** Moon flare position, or null when the ghosts fly off-screen instead. */
  flare: { x: number; y: number } | null;
}

interface ClearingTransition {
  fromSeverity: Exclude<Severity, 'none'>;
  fromGhostCount: number;
  escape: EscapePlan | null;
}

/** Original sheet-ghost silhouette: wavy hem, slight lean, hollow eyes. */
export function GhostGlyph({ size = 26 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 30 34"
      width={size}
      height={(size * 34) / 30}
      aria-hidden="true"
      className="shrink-0"
    >
      <g transform="rotate(-7 16 17)">
        <path
          d="M6.5 31 C6 24 5.6 17 6.2 12.5 C7 6 10.8 2.5 15.5 2.5 C20.4 2.5 24.2 6.2 24.8 12.2 C25.3 17.5 25.6 24 26.6 30.4 C25 29 23.6 29.2 22.3 31 C21 32.8 19.4 32.6 18.4 30.8 C17.4 29 15.8 29 14.6 30.9 C13.4 32.8 11.6 32.8 10.6 30.9 C9.6 29.2 8 29.4 6.5 31 Z"
          fill="#ECEEF4"
          stroke="#0b0d13"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M24.7 16.6 C26.9 17 28.3 18.7 28.5 20.6 C27 20.2 25.8 20.1 25 20.5 Z"
          fill="#ECEEF4"
          stroke="#0b0d13"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <path
          d="M20 8 C23 10.2 24 16 24.3 22 C24.5 26 25 28.4 25.6 29.6 C24.2 29 23.1 29.4 22.4 30.3 C22.6 24 22.2 15 20 8 Z"
          fill="#C3CAD8"
          opacity="0.75"
        />
        <ellipse className="ghost-eye" cx="12.6" cy="12.8" rx="1.5" ry="2.2" fill="#161922" />
        <ellipse className="ghost-eye" cx="18.6" cy="12.8" rx="1.5" ry="2.2" fill="#161922" />
        <ellipse className="ghost-mouth" cx="15.8" cy="18.4" rx="1.2" ry="1.6" fill="#161922" opacity="0.75" />
      </g>
    </svg>
  );
}

function CandleSvg() {
  return (
    <svg viewBox="0 0 10 24" width="9" height="22" aria-hidden="true">
      <path d="M5 1 C6.8 4 7.4 6.2 6.6 8.2 C6.1 9.4 3.9 9.4 3.4 8.2 C2.6 6.2 3.2 4 5 1 Z" fill="#FFF1C4" />
      <path d="M5 4.2 C5.9 5.8 6 7 5.6 7.9 C5.3 8.4 4.7 8.4 4.4 7.9 C4 7 4.1 5.8 5 4.2 Z" fill="#FFB648" />
      <rect x="3" y="10" width="4" height="14" rx="0.8" fill="#F2E6C8" />
    </svg>
  );
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

/**
 * Plans the "spirit leaves" moment (3 acts, ~2.4s):
 * 1. the ghost seeps out of the window and rises to the middle of the screen, growing to
 *    clamp(120px, 24vmin, 230px) tall while the screen edges dim (spotlight);
 * 2. it hovers there for a beat and "boos" (stretch, eyes widen) while the room warms up;
 * 3. it bolts to the moon behind the roof (or off the top-right when the moon is out of
 *    view), shrinking and dissolving with a faint trail; the moon flares as it arrives.
 * Followers (2nd/3rd ghost) are 55% size, slightly to the side, 150ms behind.
 */
function planEscape(frame: HTMLElement | null, ghostCount: number): EscapePlan | null {
  if (!frame || ghostCount <= 0 || prefersReducedMotion()) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const peakHeight = Math.min(230, Math.max(120, Math.min(vw, vh) * 0.24));
  const mainSize = peakHeight / GHOST_ASPECT;

  const start = frame.getBoundingClientRect();
  // If the window is scrolled out of view (e.g. mobile, where the panel sits below the
  // manor), the ghost rises from the lower middle of the screen so the moment is always seen.
  const windowVisible = start.bottom > 0 && start.top < vh;
  const sx = windowVisible ? start.left + start.width * 0.62 : vw * 0.5;
  const sy = windowVisible ? start.top + start.height * 0.3 : vh * 0.82;

  const moon = document.querySelector('.roof-moon')?.getBoundingClientRect();
  const moonVisible = Boolean(moon && moon.bottom > 0 && moon.top < vh);
  const tx = moonVisible && moon ? moon.left + moon.width / 2 : vw * 0.9;
  const ty = moonVisible && moon ? moon.top + moon.height / 2 : -peakHeight;

  const cx = vw * 0.5;
  const cy = vh * 0.45;
  const sideOffset = Math.min(170, vw * 0.14);

  const count = Math.min(MAX_ESCAPING_GHOSTS, ghostCount);
  const ghosts = Array.from({ length: count }, (_, i): EscapingGhost => {
    const size = i === 0 ? mainSize : mainSize * 0.55;
    const side = i === 0 ? 0 : (i % 2 === 1 ? -1 : 1) * sideOffset;
    return {
      size,
      startScale: Math.min(1, IN_WINDOW_GHOST_PX / size),
      sx: sx + i * 10,
      sy,
      cx: cx + side,
      cy: cy + (i === 0 ? 0 : peakHeight * 0.28),
      tx: tx + (i === 0 ? 0 : side * 0.12),
      ty: ty + i * 8,
      delay: i * 150,
    };
  });

  return { ghosts, focusX: cx, focusY: cy, flare: moonVisible ? { x: tx, y: ty } : null };
}

function ghostStyle(g: EscapingGhost, extraDelayMs = 0): CSSProperties {
  return {
    width: `${g.size}px`,
    '--s0': g.startScale,
    '--sx': `${g.sx}px`,
    '--sy': `${g.sy}px`,
    '--cx': `${g.cx}px`,
    '--cy': `${g.cy}px`,
    '--tx': `${g.tx}px`,
    '--ty': `${g.ty}px`,
    animationDelay: `${g.delay + extraDelayMs}ms`,
  } as CSSProperties;
}

function GhostEscape({ plan }: { plan: EscapePlan | null }) {
  if (!plan || plan.ghosts.length === 0 || typeof document === 'undefined') return null;

  return createPortal(
    <div className="ghost-escape-layer" aria-hidden="true">
      <span
        className="escape-spotlight"
        style={{ '--fx': `${plan.focusX}px`, '--fy': `${plan.focusY}px` } as CSSProperties}
      />
      {plan.flare && (
        <span
          className="escape-flare"
          style={{ left: `${plan.flare.x}px`, top: `${plan.flare.y}px` }}
        />
      )}
      {plan.ghosts.map((g, i) => (
        <span key={i}>
          {/* Faint trail: the same journey a beat later, at low opacity */}
          <span className="escape-trail escape-trail--far">
            <span className="escaping-ghost" style={ghostStyle(g, 120)}>
              <GhostGlyph size={g.size} />
            </span>
          </span>
          <span className="escape-trail escape-trail--near">
            <span className="escaping-ghost" style={ghostStyle(g, 60)}>
              <GhostGlyph size={g.size} />
            </span>
          </span>
          <span className="escaping-ghost escaping-ghost--lead" style={ghostStyle(g)}>
            <GhostGlyph size={g.size} />
          </span>
        </span>
      ))}
    </div>,
    document.body
  );
}

export function Room({ room, isSelected, revealIndex = 0, onSelect, onHover }: RoomProps) {
  const isLit = room.severity === 'none';
  const frameRef = useRef<HTMLSpanElement | null>(null);
  const prevRef = useRef<{ id: string; severity: Severity; ghostCount: number }>({
    id: room.id,
    severity: room.severity,
    ghostCount: room.ghostCount,
  });

  const [clearing, setClearing] = useState<ClearingTransition | null>(null);

  // Trigger clearing sequence ONLY on a real haunted -> clean transition for the same room
  useEffect(() => {
    const prev = prevRef.current;
    let timer: number | null = null;

    if (prev.id === room.id && prev.severity !== 'none' && room.severity === 'none') {
      const escape = planEscape(frameRef.current, prev.ghostCount);
      setClearing({
        fromSeverity: prev.severity,
        fromGhostCount: prev.ghostCount,
        escape,
      });
      playClearingSound({ withGhost: escape !== null });
      timer = window.setTimeout(() => {
        setClearing(null);
      }, CLEARING_DURATION_MS);
    } else if (prev.id !== room.id || room.severity !== 'none') {
      setClearing(null);
    }

    prevRef.current = {
      id: room.id,
      severity: room.severity,
      ghostCount: room.ghostCount,
    };

    return () => {
      if (timer !== null) {
        window.clearTimeout(timer);
      }
    };
  }, [room.id, room.severity, room.ghostCount]);

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onSelect(room.id);
  };

  // Tooltip only when the full path adds information beyond the visible file name
  const tooltipText =
    !room.isVirtual && room.path && room.path !== room.name ? room.path : null;

  const showTooltip = () => {
    if (!tooltipText || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    onHover(tooltipText, rect.left + rect.width / 2, rect.top);
  };

  const hideTooltip = () => onHover(null, 0, 0);

  const handleFocus = (_e: FocusEvent<HTMLButtonElement>) => showTooltip();

  const statusText = room.neutralNote
    ? 'Tree too large'
    : isLit
      ? 'Clean · Lit'
      : room.id === 'entrance-hall'
        ? 'No README'
        : `${room.issues.length} ${room.issues.length === 1 ? 'curse' : 'curses'}`;

  const isClearing = Boolean(clearing);
  const activeFogSeverity = clearing ? clearing.fromSeverity : room.severity;
  const lurkingGhost = !isClearing && room.ghostCount > 0;

  const className = [
    'room-window reveal',
    isLit ? 'is-lit' : 'is-haunted',
    isClearing ? 'is-clearing' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      id={getRoomElementId(room.id)}
      type="button"
      aria-label={formatRoomAriaLabel(room)}
      aria-pressed={isSelected}
      data-severity={room.severity}
      onClick={handleClick}
      onMouseEnter={showTooltip}
      onMouseLeave={hideTooltip}
      onFocus={handleFocus}
      onBlur={hideTooltip}
      className={className}
      style={{ '--reveal-i': revealIndex } as CSSProperties}
    >
      <span className="window-halo" aria-hidden="true" />

      <span ref={frameRef} className="window-frame" aria-hidden="true">
        <span className="frame-warm" />
        <span className="frame-sheen" />
        <span className="window-glass">
          <span className="glass-candle">
            <CandleSvg />
          </span>
          <span className="glass-reflection" />
          {lurkingGhost && (
            <span className="glass-ghost">
              <GhostGlyph size={24} />
            </span>
          )}
          {room.severity === 'heavy' && <span className="glass-haunt-glow" />}
          {activeFogSeverity !== 'none' && (
            <FogOverlay severity={activeFogSeverity} isClearing={isClearing} />
          )}
          <span className="mullion-v" />
          <span className="mullion-h" />
        </span>
      </span>

      {/* Solid sill plate: full wrapped filename (no duplicate title tooltip) + status */}
      <span className="window-sill">
        <span className="block font-mono text-xs font-semibold text-[#F2F0EA] break-words leading-snug">
          {room.name}
        </span>
        <span className="mt-0.5 flex items-center justify-between gap-2">
          <span
            className={`text-[11.5px] font-medium leading-snug ${
              isLit ? 'text-[#F5CC6A]' : 'text-[#D5D9E3]'
            }`}
          >
            {statusText}
          </span>
          {lurkingGhost && (
            <span className="ghost-chip" aria-hidden="true">
              <GhostGlyph size={11} />×{room.ghostCount}
            </span>
          )}
        </span>
      </span>

      {clearing && <GhostEscape plan={clearing.escape} />}
    </button>
  );
}
