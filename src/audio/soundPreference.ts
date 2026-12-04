/**
 * Sound effects on/off preference. Default: on. Persisted in localStorage (`hdm:sound`);
 * falls back to in-memory state when storage is missing or blocked.
 */
export const SOUND_STORAGE_KEY = 'hdm:sound';

type Listener = (enabled: boolean) => void;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

let storageOverride: StorageLike | null | undefined;
let memoryValue: boolean | null = null;
const listeners = new Set<Listener>();

function getStorage(): StorageLike | null {
  if (storageOverride !== undefined) return storageOverride;
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Test hook: inject a storage (or null for "no storage"); undefined restores the default. */
export function __setSoundStorageForTests(storage: StorageLike | null | undefined): void {
  storageOverride = storage;
  memoryValue = null;
  listeners.clear();
}

export function isSoundEnabled(): boolean {
  if (memoryValue !== null) return memoryValue;
  try {
    const stored = getStorage()?.getItem(SOUND_STORAGE_KEY);
    return stored !== 'off';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  memoryValue = enabled;
  try {
    getStorage()?.setItem(SOUND_STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // Storage blocked: keep the in-memory value for this session.
  }
  listeners.forEach((listener) => listener(enabled));
}

export function subscribeSound(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
