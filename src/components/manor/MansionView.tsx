/**
 * 2D Haunted Mansion view:
 * - Top stats bar with animated "N / total rooms lit" progress bar
 * - Updated legend ("Clean", "Light fog", "Medium fog", "Heavy fog", Ghost explanation)
 * - Gothic SVG roof silhouette + folder wings containing arched room cards
 */
import { useState } from 'react';
import type { ManorState } from '../../types';
import { Tooltip } from '../ui/Tooltip';
import { Room } from './Room';

interface MansionViewProps {
  manor: ManorState;
  selectedRoomId: string | null;
  justLitRoomId: string | null;
  onSelectRoom: (roomId: string) => void;
  onBackdropClick: () => void;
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

  return (
    <section
      aria-label={`Haunted manor map for ${manor.repoName}`}
      className="flex flex-col gap-4 w-full"
    >
      {/* Top Stats Bar & Legend */}
      <div className="rounded-lg bg-surface-dark border border-border-subtle px-4 py-3.5 space-y-3 text-xs">
        {/* Stats + Animated "N / total rooms lit" progress bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-[#D8DAE4]">
            <span className="font-medium">
              <strong className="text-[#F5CC6A] font-semibold">
                {litCount} / {totalRooms}
              </strong>{' '}
              rooms lit
            </span>
            <span className="text-text-secondary">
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
              className="flex-1 h-2 rounded-full bg-bg-deep border border-border-subtle overflow-hidden"
            >
              <div
                className="lit-progress-fill h-full w-full rounded-full bg-gradient-to-r from-[#D4A84B] to-[#F6D365]"
                style={{ transform: `scaleX(${litRatio})` }}
              />
            </div>
            <span className="font-mono text-[11px] text-[#D8DAE4] w-9 text-right">
              {Math.round(litRatio * 100)}%
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2.5 border-t border-border-subtle/70 text-[#D0D3DF]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-t-full rounded-b-[2px] border border-[#F5CC6A] bg-[#F6D365]/30"
              aria-hidden="true"
            />
            Clean
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-t-full rounded-b-[2px] border border-[#9DB2CC]/80 bg-[#9DB2CC]/45"
              aria-hidden="true"
            />
            Light fog
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-t-full rounded-b-[2px] border border-[#9E84C9]/80 bg-[#8F74B8]/55"
              aria-hidden="true"
            />
            Medium fog
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-t-full rounded-b-[2px] border border-[#4E8B7E]/90"
              style={{
                background: 'linear-gradient(135deg, #56388A 0%, #2A7A68 100%)',
              }}
              aria-hidden="true"
            />
            Heavy fog
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#D8DAE4]">
            <svg
              viewBox="0 0 20 20"
              width="14"
              height="14"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                d="M3,11 C3,5 6,2 10,2 C14,2 17,5 17,11 L17,18 L14.5,16 L12,18 L10,16 L8,18 L5.5,16 L3,18 Z"
                fill="#ECECF4"
              />
              <circle cx="8" cy="8.5" r="1.1" fill="#0D0D0F" />
              <circle cx="12" cy="8.5" r="1.1" fill="#0D0D0F" />
            </svg>
            Ghost = number of TODO/FIXME/HACK comments
          </span>
        </div>
      </div>

      {/* Mansion Container with Gothic Roof Silhouette & Wings */}
      <div
        className="w-full rounded-xl bg-bg-manor border border-border-subtle px-4 sm:px-6 pt-4 pb-6 shadow-2xl"
        onClick={onBackdropClick}
      >
        {/* Subtle Gothic SVG Roof Header */}
        <div className="relative mb-5">
          <svg
            viewBox="0 0 720 64"
            className="w-full h-14 block select-none"
            aria-hidden="true"
          >
            <circle cx="662" cy="24" r="16" fill="#D4A84B" fillOpacity="0.16" />
            <path
              d="M 16 58 L 360 8 L 704 58"
              fill="none"
              stroke="#2F2F35"
              strokeWidth="2"
            />
            <line x1="16" y1="58" x2="704" y2="58" stroke="#2F2F35" strokeWidth="1" />
          </svg>
          <p className="absolute inset-x-0 bottom-2 text-center font-display text-sm sm:text-base font-bold tracking-[0.12em] text-accent-warm uppercase truncate px-8 pointer-events-none">
            {manor.repoName}
          </p>
        </div>

        {/* Wings (Top-Level Folders) & Arched Rooms */}
        <div
          role="group"
          aria-label="Mansion wings and rooms"
          className="flex flex-wrap gap-5 items-start"
        >
          {manor.wings.map((wing) => {
            // Preferred wing width: up to 3 room columns of >= 132px, but never wider than the container
            const preferredColumns = Math.min(3, Math.max(1, wing.rooms.length));
            const flexBasis = `${preferredColumns * 148 + 34}px`;

            return (
              <div
                key={wing.name}
                aria-label={`${wing.name} wing`}
                style={{ flexBasis }}
                className="grow shrink min-w-0 max-w-full rounded-xl bg-surface-dark/70 border border-border-subtle p-4 space-y-3.5"
              >
                <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                  <h2 className="font-display text-xs font-semibold tracking-[0.08em] uppercase text-[#D0D3DF]">
                    {wing.name} Wing
                  </h2>
                  <span className="font-mono text-[11px] text-text-muted">
                    {wing.rooms.length}
                  </span>
                </div>

                <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(120px,1fr))]">
                  {wing.rooms.map((room) => (
                    <Room
                      key={room.id}
                      room={room}
                      isSelected={room.id === selectedRoomId}
                      onSelect={onSelectRoom}
                      onHover={(text, x, y) => setTooltip({ text, x, y })}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Tooltip text={tooltip.text} x={tooltip.x} y={tooltip.y} />
    </section>
  );
}
