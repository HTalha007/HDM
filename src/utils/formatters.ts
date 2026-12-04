/**
 * Formatting helpers for file paths, severity labels, and accessible descriptions.
 */
import type { RoomData, Severity } from '../types';

export function getFileExtension(filePath: string): string {
  const baseName = filePath.split('/').pop() ?? filePath;
  const dotIndex = baseName.lastIndexOf('.');
  if (dotIndex <= 0) return '';
  return baseName.slice(dotIndex).toLowerCase();
}

export function getFileName(filePath: string): string {
  return filePath.split('/').pop() ?? filePath;
}

export function getWingName(filePath: string): string {
  const parts = filePath.split('/').filter(Boolean);
  return parts.length > 1 ? parts[0] : 'Root';
}

export function formatSeverityLabel(severity: Severity): string {
  switch (severity) {
    case 'none':
      return 'lit (clean)';
    case 'light':
      return 'light fog';
    case 'medium':
      return 'medium fog';
    case 'heavy':
      return 'heavy fog';
  }
}

export function formatRoomAriaLabel(room: RoomData): string {
  const label = room.path || room.name;
  const issueWord = room.issues.length === 1 ? 'issue' : 'issues';
  const severityText = room.severity === 'none' ? 'clean, lit' : `${room.severity} severity`;
  const ghostText =
    room.ghostCount > 0
      ? `, ${room.ghostCount} ${room.ghostCount === 1 ? 'ghost' : 'ghosts'}`
      : '';
  return `${label}: ${room.issues.length} ${issueWord}, ${severityText}${ghostText}`;
}
