/**
 * Individual arched room card representing a repository file (or virtual Entrance Hall).
 * Features:
 * - Arched gothic doorway/window card shape with accessible focus ring
 * - Multi-layer drifting fog clipped inside the card
 * - Inline SVG 4-pane window icon (warm yellow glow when clean, dark when haunted, subtle flicker on heavy)
 * - Genuine haunted -> clean clearing sequence (~800ms fog fade, ghost float-up & fade, soft window pulse)
 */
import { useEffect, useRef, useState, type FocusEvent, type MouseEvent } from 'react';
import type { RoomData, Severity } from '../../types';
import { formatRoomAriaLabel } from '../../utils/formatters';
import { FogOverlay } from './FogOverlay';

export function getRoomElementId(roomId: string): string {
  return `room-${roomId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

interface RoomProps {
  room: RoomData;
  isSelected: boolean;
  onSelect: (roomId: string) => void;
  onHover: (path: string | null, x: number, y: number) => void;
}

interface ClearingTransition {
  fromSeverity: Exclude<Severity, 'none'>;
  fromGhostCount: number;
}

function WindowIcon({
  isLit,
  isHeavy,
  justCleared,
}: {
  isLit: boolean;
  isHeavy: boolean;
  justCleared: boolean;
}) {
  const animClass = justCleared
    ? 'window-just-lit'
    : isHeavy
      ? 'window-flicker'
      : '';

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex items-center justify-center w-8 h-9 shrink-0 ${animClass}`}
    >
      {isLit && (
        <span
          className="absolute -inset-1.5 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(246, 211, 101, 0.42) 0%, rgba(212, 168, 75, 0) 72%)',
          }}
        />
      )}
      <svg
        viewBox="0 0 28 32"
        width="26"
        height="30"
        className="relative block"
        aria-hidden="true"
      >
        {/* Arched window outer frame */}
        <path
          d="M3 13 C3 6.2 7.8 2 14 2 C20.2 2 25 6.2 25 13 L25 29 L3 29 Z"
          fill={isLit ? '#F6D365' : '#181A22'}
          fillOpacity={isLit ? 0.92 : 0.95}
          stroke={isLit ? '#E5BC5A' : '#4C5062'}
          strokeWidth="2"
        />
        {/* Subtle inner glass sheen when haunted */}
        {!isLit && (
          <path
            d="M5 13 C5 7.6 8.8 4 14 4 C19.2 4 23 7.6 23 13 L23 27 L5 27 Z"
            fill={isHeavy ? '#28383C' : '#232634'}
            fillOpacity="0.65"
          />
        )}
        {/* Cross panes (muntins) */}
        <line
          x1="14"
          y1="3"
          x2="14"
          y2="29"
          stroke={isLit ? '#8A631B' : '#4C5062'}
          strokeWidth="1.7"
        />
        <line
          x1="3"
          y1="16"
          x2="25"
          y2="16"
          stroke={isLit ? '#8A631B' : '#4C5062'}
          strokeWidth="1.7"
        />
        {/* Window sill */}
        <rect
          x="1.5"
          y="28.5"
          width="25"
          height="2.5"
          rx="1"
          fill={isLit ? '#D4A84B' : '#3E4252'}
        />
      </svg>
    </span>
  );
}

function GhostBadge({
  count,
  isClearing,
}: {
  count: number;
  isClearing: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`absolute -top-2.5 right-2.5 z-20 inline-flex items-center pointer-events-none ${
        isClearing ? 'ghost-clearing' : 'ghost-float'
      }`}
    >
      <svg viewBox="0 0 30 28" width="30" height="28" aria-hidden="true">
        <path
          d="M3,15 C3,6.5 7,2.5 13,2.5 C19,2.5 23,6.5 23,15 L23,24 L19.5,21 L16,24 L13,21 L10,24 L6.5,21 L3,24 Z"
          fill="#ECECF4"
          stroke="#0D0D0F"
          strokeWidth="1.2"
        />
        <circle cx="10" cy="10.5" r="1.4" fill="#0D0D0F" />
        <circle cx="16" cy="10.5" r="1.4" fill="#0D0D0F" />
        <circle cx="22.5" cy="7" r="6.8" fill="#5A4582" stroke="#0D0D0F" strokeWidth="1.2" />
        <text
          x="22.5"
          y="10.2"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="700"
          fill="#F5F5F7"
          fontFamily="'Inter', sans-serif"
        >
          {count}
        </text>
      </svg>
    </span>
  );
}

export function Room({ room, isSelected, onSelect, onHover }: RoomProps) {
  const isLit = room.severity === 'none';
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
      setClearing({
        fromSeverity: prev.severity,
        fromGhostCount: prev.ghostCount,
      });
      timer = window.setTimeout(() => {
        setClearing(null);
      }, 850);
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

  const tooltipText = room.path || room.name;

  const handleMouseMove = (e: MouseEvent<HTMLButtonElement>) => {
    onHover(tooltipText, e.clientX, e.clientY);
  };

  const handleFocus = (e: FocusEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    onHover(tooltipText, rect.left + rect.width / 2, rect.top);
  };

  const statusText = room.neutralNote
    ? 'Tree too large'
    : isLit
      ? 'Clean · Lit'
      : room.id === 'entrance-hall'
        ? 'No README'
        : `${room.issues.length} ${room.issues.length === 1 ? 'curse' : 'curses'}`;

  const borderClasses = isSelected
    ? 'border-accent-warm ring-2 ring-accent-warm/70'
    : isLit
      ? 'border-accent-warm/75 hover:border-accent-warm'
      : room.severity === 'heavy'
        ? 'border-[#4D6E68]/80 hover:border-[#7EA89F]'
        : room.severity === 'medium'
          ? 'border-[#7E66A8]/80 hover:border-[#A88FD4]'
          : 'border-[#748BA8]/75 hover:border-[#9DB2CC]';

  const activeFogSeverity = clearing ? clearing.fromSeverity : room.severity;
  const displayedGhostCount = clearing ? clearing.fromGhostCount : room.ghostCount;

  return (
    <button
      id={getRoomElementId(room.id)}
      type="button"
      aria-label={formatRoomAriaLabel(room)}
      aria-pressed={isSelected}
      onClick={handleClick}
      onMouseEnter={handleMouseMove}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => onHover(null, 0, 0)}
      onFocus={handleFocus}
      onBlur={() => onHover(null, 0, 0)}
      className={`room-card relative w-full min-h-[118px] px-3.5 pt-5 pb-3.5 text-left flex flex-col justify-between bg-[#15151C] border-2 ${borderClasses} shadow-lg cursor-pointer`}
    >
      {/* Clipped inner atmosphere: warm clean wash OR multi-layer drifting/clearing fog */}
      {isLit && (
        <div
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 90% 75% at 50% 15%, rgba(246, 211, 101, 0.2) 0%, rgba(212, 168, 75, 0.04) 68%, transparent 100%)',
          }}
        />
      )}

      {activeFogSeverity !== 'none' && (
        <FogOverlay severity={activeFogSeverity} isClearing={Boolean(clearing)} />
      )}

      {/* Floating / departing ghost badge (outside fog clip so it floats up cleanly on clear) */}
      {displayedGhostCount > 0 && (
        <GhostBadge count={displayedGhostCount} isClearing={Boolean(clearing)} />
      )}

      {/* Top row: inline SVG 4-pane window icon */}
      <div className="relative z-10 flex items-start justify-between gap-2 pl-1">
        <WindowIcon
          isLit={isLit}
          isHeavy={!isLit && room.severity === 'heavy'}
          justCleared={Boolean(clearing)}
        />
      </div>

      {/* Bottom text stack: full wrapped filename (no duplicate title tooltip) + high-contrast status */}
      <div className="relative z-10 mt-2 space-y-0.5 min-w-0">
        <p className="font-mono text-xs font-semibold text-[#F5F5F7] break-words [overflow-wrap:anywhere] leading-snug">
          {room.name}
        </p>
        <p
          className={`text-[11.5px] font-medium leading-snug ${
            isLit ? 'text-[#F5CC6A]' : 'text-[#E3E6F0]'
          }`}
        >
          {statusText}
        </p>
      </div>
    </button>
  );
}
