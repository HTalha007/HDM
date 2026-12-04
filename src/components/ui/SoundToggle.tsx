/**
 * Header toggle for the procedurally generated sound effects (default on).
 */
import { useEffect, useState } from 'react';
import { isSoundEnabled, setSoundEnabled, subscribeSound } from '../../audio/soundPreference';
import { Button } from './Button';

export function SoundToggle() {
  const [enabled, setEnabled] = useState(isSoundEnabled);

  useEffect(() => subscribeSound(setEnabled), []);

  return (
    <Button
      variant="secondary"
      size="sm"
      aria-label="Sound effects"
      aria-pressed={enabled}
      title={enabled ? 'Sound on: click to mute' : 'Sound off: click to unmute'}
      onClick={() => setSoundEnabled(!enabled)}
      className="!px-2.5"
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none" />
        {enabled ? (
          <>
            <path d="M15.5 9.2a4 4 0 0 1 0 5.6" />
            <path d="M18 6.8a7.5 7.5 0 0 1 0 10.4" />
          </>
        ) : (
          <path d="M16 9.5l5 5m0-5l-5 5" />
        )}
      </svg>
    </Button>
  );
}
