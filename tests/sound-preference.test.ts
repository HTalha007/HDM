import { afterEach, describe, expect, it } from 'vitest';
import {
  SOUND_STORAGE_KEY,
  __setSoundStorageForTests,
  isSoundEnabled,
  setSoundEnabled,
  subscribeSound,
} from '../src/audio/soundPreference';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  };
}

afterEach(() => __setSoundStorageForTests(undefined));

describe('sound preference', () => {
  it('defaults to on', () => {
    __setSoundStorageForTests(memoryStorage());
    expect(isSoundEnabled()).toBe(true);
  });

  it('reads a stored "off" value', () => {
    __setSoundStorageForTests(memoryStorage({ [SOUND_STORAGE_KEY]: 'off' }));
    expect(isSoundEnabled()).toBe(false);
  });

  it('persists toggles to storage', () => {
    const storage = memoryStorage();
    __setSoundStorageForTests(storage);
    setSoundEnabled(false);
    expect(storage.data.get(SOUND_STORAGE_KEY)).toBe('off');
    expect(isSoundEnabled()).toBe(false);
    setSoundEnabled(true);
    expect(storage.data.get(SOUND_STORAGE_KEY)).toBe('on');
    expect(isSoundEnabled()).toBe(true);
  });

  it('notifies subscribers and stops after unsubscribe', () => {
    __setSoundStorageForTests(memoryStorage());
    const seen: boolean[] = [];
    const unsubscribe = subscribeSound((v) => seen.push(v));
    setSoundEnabled(false);
    unsubscribe();
    setSoundEnabled(true);
    expect(seen).toEqual([false]);
  });

  it('works without storage and when storage throws', () => {
    __setSoundStorageForTests(null);
    expect(isSoundEnabled()).toBe(true);
    setSoundEnabled(false);
    expect(isSoundEnabled()).toBe(false);

    __setSoundStorageForTests({
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(isSoundEnabled()).toBe(true);
    expect(() => setSoundEnabled(false)).not.toThrow();
    expect(isSoundEnabled()).toBe(false);
  });
});
