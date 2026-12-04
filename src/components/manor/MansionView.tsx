/**
 * 2D Haunted Mansion view ("Moonlit Manor"):
 * - Top stats plaque with an animated "N / total rooms lit" counter and progress bar
 * - Legend ("Clean", "Light fog", "Medium fog", "Heavy fog", Ghost explanation)
 * - One building: roofline (gable, chimney, two towers) over a stone facade whose bays
 *   are the folder wings (separated by pilasters), standing on a foggy lawn
 * - Deterministic, responsive layout down to ~375px (towers hide, bays stack)
 */
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { ManorState } from '../../types';
import { Tooltip } from '../ui/Tooltip';
import { GhostGlyph, Room } from './Room';

interface MansionViewProps {
  manor: ManorState;
  selectedRoomId: string | null;
  justLitRoomId: string | null;
  onSelectRoom: (roomId: string) => void;
  onBackdropClick: () => void;
}

/** Max stagger index so the whole initial reveal stays under ~1 second. */
const MAX_REVEAL_INDEX = 10;

/**
 * Counter that rolls (old number lifts out, new one settles in) ONLY when the value
 * increases within the same manor. No animation on first render or on manor change.
 */
function AnimatedCount({ value, resetKey }: { value: number; resetKey: string }) {
  const prevRef = useRef({ value, resetKey });
  const [roll, setRoll] = useState<{ from: number; to: number } | null>(null);

  useLayoutEffect(() => {
    const prev = prevRef.current;
    let timer: number | null = null;

    if (prev.resetKey === resetKey && value > prev.value) {
      setRoll({ from: prev.value, to: value });
      // Rolls in sync with the clearing climax (ghost reaches the moon at ~2s)
      timer = window.setTimeout(() => setRoll(null), 2500);
    } else {
      setRoll(null);
    }

    prevRef.current = { value, resetKey };
    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [value, resetKey]);

  if (!roll) return <>{value}</>;

  return (
    <span className="count-roll">
      <span className="count-out" aria-hidden="true">
        {roll.from}
      </span>
      <span className="count-in">{roll.to}</span>
    </span>
  );
}

/** Tower top (spire + upper body). Its body continues below as a .tower-column in the facade. */
function TowerTop() {
  return (
    <svg
      viewBox="0 0 56 150"
      preserveAspectRatio="none"
      className="tower-top hidden sm:block h-full shrink-0"
      aria-hidden="true"
    >
      <line x1="28" y1="0" x2="28" y2="9" stroke="#3a3f4d" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <polygon points="-2,66 28,6 58,66" fill="#0c0e14" stroke="#2c303c" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <rect x="0" y="66" width="56" height="84" fill="#12141c" />
      <rect x="-2" y="62" width="60" height="5" fill="#1d2029" />
      <line x1="0.5" y1="66" x2="0.5" y2="150" stroke="#262a35" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <line x1="55.5" y1="66" x2="55.5" y2="150" stroke="#262a35" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <path d="M22 128 v-16 a6 6 0 0 1 12 0 v16 z" fill="#0a0d14" stroke="#2f3442" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Tower body running down the facade edge to the ground, with two slit windows. */
function TowerColumn() {
  return (
    <div className="tower-column hidden sm:block" aria-hidden="true">
      <svg viewBox="0 0 56 40" className="absolute left-0 top-10 w-full h-10">
        <path d="M23 36 v-18 a5 5 0 0 1 10 0 v18 z" fill="#0a0d14" stroke="#2f3442" strokeWidth="1.2" />
      </svg>
      <svg viewBox="0 0 56 40" className="absolute left-0 bottom-12 w-full h-10">
        <path d="M23 36 v-18 a5 5 0 0 1 10 0 v18 z" fill="#0a0d14" stroke="#2f3442" strokeWidth="1.2" />
      </svg>
    </div>
  );
}

function ManorRoof({ repoName }: { repoName: string }) {
  return (
    <div className="relative flex items-end h-24 sm:h-36 select-none overflow-x-clip" aria-hidden="true">
      <TowerTop />
      <div className="relative flex-1 h-full">
        {/* The moon hangs low behind the house, its halo cut by the roof */}
        <div className="roof-moon-halo" />
        <div className="roof-moon moon-disc" />
        {/* Chimney rises from behind the roof slope */}
        <div className="absolute left-[19%] bottom-[30%] h-[52%] w-5 bg-[#10121a] border border-[#2c303c]">
          <div className="absolute -top-1 -left-1 -right-1 h-1.5 bg-[#1d2029] border border-[#2c303c]" />
        </div>
        <svg
          viewBox="0 0 1000 150"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
        >
          <polygon
            points="0,150 500,18 1000,150"
            fill="#0d0f16"
            stroke="#2c303c"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points="70,150 500,36 930,150"
            fill="none"
            stroke="#1a1d26"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <p className="absolute inset-x-0 bottom-2.5 sm:bottom-3 text-center font-display text-sm sm:text-base font-bold tracking-[0.14em] text-accent-warm uppercase truncate px-[20%]">
          {repoName}
        </p>
      </div>
      <TowerTop />
    </div>
  );
}

function LegendSwatch({ background, border }: { background: string; border: string }) {
  return (
    <span
      className="inline-block w-3 h-3.5 border"
      style={{ background, borderColor: border, borderRadius: '999px 999px 1px 1px' }}
      aria-hidden="true"
    />
  );
}

export function MansionView({
  manor,
  selectedRoomId,
  justLitRoomId: _justLitRoomId,
  onSelectRoom,
  onBackdropClick,
}: MansionViewProps) {
  const [tooltip, setTooltip] = useState<{ text: string | null; x: number; y: number }>({
    text: null,
    x: 0,
    y: 0,
  });

  const allRooms = manor.wings.flatMap((w) => w.rooms);
  const totalRooms = allRooms.length;
  const hauntedCount = allRooms.filter((r) => r.severity !== 'none').length;
  const litCount = totalRooms - hauntedCount;
  const litRatio = totalRooms > 0 ? litCount / totalRooms : 0;
  const manorKey = `${manor.source}:${manor.repoName}`;

  let revealCursor = 0;
  const nextRevealIndex = () => Math.min(MAX_REVEAL_INDEX, revealCursor++);

  return (
    <section
      aria-label={`Haunted manor map for ${manor.repoName}`}
      className="flex flex-col gap-4 w-full"
    >
      {/* Stats plaque & legend */}
      <div className="relative z-10 rounded-[4px] bg-[#0b0e16]/85 border border-[#262a36] backdrop-blur-sm px-4 py-3.5 space-y-3 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-[#D8DAE4]">
            <span className="font-medium">
              <strong className="font-display text-base text-[#F5CC6A] font-bold tabular-nums">
                <AnimatedCount value={litCount} resetKey={manorKey} /> / {totalRooms}
              </strong>{' '}
              rooms lit
            </span>
            <span className="text-[#B4B8C6]">
              <strong className="text-text-primary">{hauntedCount}</strong> haunted
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:w-56">
            <div
              role="progressbar"
              aria-label="Rooms lit progress"
              aria-valuemin={0}
              aria-valuemax={totalRooms}
              aria-valuenow={litCount}
              className="flex-1 h-1.5 rounded-full bg-[#05070c] border border-[#262a36] overflow-hidden"
            >
              <div
                className="lit-progress-fill h-full w-full rounded-full bg-gradient-to-r from-[#B8862F] to-[#F6D365]"
                style={{ transform: `scaleX(${litRatio})` }}
              />
            </div>
            <span className="font-mono text-[11px] text-[#D8DAE4] w-9 text-right tabular-nums">
              {Math.round(litRatio * 100)}%
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2.5 border-t border-[#262a36] text-[#D0D3DF]">
          <span className="inline-flex items-center gap-1.5">
            <LegendSwatch
              background="radial-gradient(ellipse 80% 70% at 50% 90%, #ffd884 0%, #c47a2c 70%)"
              border="#E2B85C"
            />
            Clean
          </span>
          <span className="inline-flex items-center gap-1.5">
            <LegendSwatch background="linear-gradient(180deg, #2a3342, #5d6b80)" border="#5d6b80" />
            Light fog
          </span>
          <span className="inline-flex items-center gap-1.5">
            <LegendSwatch background="linear-gradient(180deg, #2c2938, #6c6684)" border="#6c6684" />
            Medium fog
          </span>
          <span className="inline-flex items-center gap-1.5">
            <LegendSwatch background="linear-gradient(180deg, #1d2a27, #577a6d)" border="#577a6d" />
            Heavy fog
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#D8DAE4]">
            <GhostGlyph size={14} />
            Ghost = number of TODO/FIXME/HACK comments
          </span>
        </div>
      </div>

      {/* The manor: roof + facade + lawn (clicking the building's empty space closes the panel) */}
      <div className="w-full" onClick={onBackdropClick}>
        <ManorRoof repoName={manor.repoName} />

        <div className="manor-body">
        <TowerColumn />
        <div role="group" aria-label="Mansion wings and rooms" className="manor-wall">
          {manor.wings.map((wing) => {
            // Preferred bay width: up to 3 window columns, never wider than the facade
            const preferredColumns = Math.min(3, Math.max(1, wing.rooms.length));
            const style = {
              flexBasis: `${Math.max(212, preferredColumns * 148 + 34)}px`,
              '--reveal-i': nextRevealIndex(),
            } as CSSProperties;

            return (
              <div
                key={wing.name}
                aria-label={`${wing.name} wing`}
                style={style}
                className="manor-bay grow shrink min-w-0 max-w-full space-y-4"
              >
                <div className="flex justify-center">
                  <h2 className="wing-plaque max-w-full whitespace-nowrap font-display text-[11px] font-semibold tracking-[0.14em] uppercase">
                    {wing.name} Wing
                    <span className="font-mono text-[10px] tracking-normal text-[#A9A28C]">
                      {wing.rooms.length}
                    </span>
                  </h2>
                </div>

                <div className="grid gap-x-4 gap-y-6 pt-2 grid-cols-[repeat(auto-fit,minmax(120px,1fr))]">
                  {wing.rooms.map((room) => (
                    <Room
                      key={room.id}
                      room={room}
                      isSelected={room.id === selectedRoomId}
                      revealIndex={nextRevealIndex()}
                      onSelect={onSelectRoom}
                      onHover={(text, x, y) => setTooltip({ text, x, y })}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <TowerColumn />
        </div>

        {/* Foundation, entrance steps, and a lawn that melts into the night (no hard box edge) */}
        <div className="manor-ground" aria-hidden="true">
          <div className="manor-plinth" />
          <div className="manor-steps">
            <span style={{ width: 'clamp(110px, 18%, 220px)' }} />
            <span style={{ width: 'clamp(130px, 22%, 260px)' }} />
            <span style={{ width: 'clamp(150px, 26%, 300px)' }} />
          </div>
          <div className="manor-lawn" />
          <div className="manor-ground__fog">
            <span className="manor-ground__fog-layer manor-ground__fog-layer--1" />
            <span className="manor-ground__fog-layer manor-ground__fog-layer--2" />
          </div>
        </div>
      </div>

      <Tooltip text={tooltip.text} x={tooltip.x} y={tooltip.y} />
    </section>
  );
}
