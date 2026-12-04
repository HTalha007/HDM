/**
 * Deterministic wing/grid layout algorithm for 2D SVG mansion rendering.
 * Folders become wings; files become rooms (max 25 file rooms + optional virtual Entrance Hall).
 */
import type { RoomData, WingData } from '../types';
import { MAX_FILES_TO_FETCH } from './constants';
import { getWingName } from './formatters';

export const ROOM_WIDTH = 128;
export const ROOM_HEIGHT = 84;
export const ROOM_GAP = 18;
export const WING_PADDING = 20;
export const WING_HEADER_HEIGHT = 32;
export const WING_GAP = 36;
export const MANOR_PADDING_X = 40;
export const MANOR_TOP_OFFSET = 96; // Space for gothic roof silhouette
export const MANOR_BOTTOM_PADDING = 44;

export interface ManorLayout {
  wings: WingData[];
  viewBoxWidth: number;
  viewBoxHeight: number;
}

/**
 * Groups file rooms by top-level folder into sorted wings, enforcing the 25 file room cap.
 * Optional virtual Entrance Hall is placed first in "Entrance" wing.
 * Optional virtual Cellar room is placed last in its own "Foundation" wing.
 */
export function assignWings(
  rooms: RoomData[],
  entranceHall?: RoomData | null,
  cellar?: RoomData | null
): WingData[] {
  const fileRooms = rooms
    .filter((room) => !room.isVirtual)
    .slice(0, MAX_FILES_TO_FETCH);

  const wingMap = new Map<string, RoomData[]>();

  for (const room of fileRooms) {
    const wingName = room.wing ?? getWingName(room.path);
    const list = wingMap.get(wingName) ?? [];
    list.push({ ...room, wing: wingName });
    wingMap.set(wingName, list);
  }

  const sortedWings: WingData[] = Array.from(wingMap.entries())
    .sort(([a], [b]) => {
      if (a === 'Root') return -1;
      if (b === 'Root') return 1;
      return a.localeCompare(b);
    })
    .map(([name, wingRooms]) => ({
      name,
      rooms: [...wingRooms].sort((a, b) => a.path.localeCompare(b.path)),
    }));

  const result: WingData[] = [];

  if (entranceHall) {
    result.push({
      name: 'Entrance',
      rooms: [{ ...entranceHall, isVirtual: true, wing: 'Entrance' }],
    });
  }

  result.push(...sortedWings);

  if (cellar) {
    result.push({
      name: 'Foundation',
      rooms: [{ ...cellar, isVirtual: true, wing: 'Foundation' }],
    });
  }

  return result;
}

/**
 * Computes deterministic SVG coordinates for all wings and rooms without any external layout engine.
 */
export function calculateLayout(wings: WingData[]): ManorLayout {
  let currentX = MANOR_PADDING_X;
  let maxBottom = MANOR_TOP_OFFSET + 200;

  const laidOutWings: WingData[] = wings.map((wing) => {
    const count = Math.max(1, wing.rooms.length);
    const cols = Math.min(4, Math.ceil(Math.sqrt(count)));
    const rows = Math.ceil(count / cols);

    const innerWidth = cols * ROOM_WIDTH + (cols - 1) * ROOM_GAP;
    const innerHeight = rows * ROOM_HEIGHT + (rows - 1) * ROOM_GAP;

    const wingWidth = innerWidth + WING_PADDING * 2;
    const wingHeight = WING_HEADER_HEIGHT + innerHeight + WING_PADDING * 2;
    const wingX = currentX;
    const wingY = MANOR_TOP_OFFSET;

    const positionedRooms: RoomData[] = wing.rooms.map((room, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      return {
        ...room,
        x: wingX + WING_PADDING + col * (ROOM_WIDTH + ROOM_GAP),
        y: wingY + WING_HEADER_HEIGHT + WING_PADDING + row * (ROOM_HEIGHT + ROOM_GAP),
      };
    });

    currentX += wingWidth + WING_GAP;
    maxBottom = Math.max(maxBottom, wingY + wingHeight);

    return {
      ...wing,
      x: wingX,
      y: wingY,
      width: wingWidth,
      height: wingHeight,
      rooms: positionedRooms,
    };
  });

  const viewBoxWidth = Math.max(
    680,
    laidOutWings.length > 0 ? currentX - WING_GAP + MANOR_PADDING_X : 680
  );
  const viewBoxHeight = maxBottom + MANOR_BOTTOM_PADDING;

  return {
    wings: laidOutWings,
    viewBoxWidth,
    viewBoxHeight,
  };
}
