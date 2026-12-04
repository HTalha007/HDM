/**
 * Multi-layer drifting CSS fog clipped inside arched room cards.
 * - light: pale blue-grey
 * - medium: muted violet
 * - heavy: deep violet-green
 * Static under prefers-reduced-motion; fades out smoothly over 800ms when clearing.
 */
import type { Severity } from '../../types';

interface FogOverlayProps {
  severity: Severity;
  isClearing?: boolean;
}

const FOG_LAYERS: Record<Exclude<Severity, 'none'>, string[]> = {
  light: [
    'radial-gradient(ellipse 85% 65% at 25% 30%, rgba(164, 186, 212, 0.28) 0%, rgba(138, 160, 188, 0.08) 58%, transparent 100%)',
    'radial-gradient(ellipse 80% 70% at 78% 72%, rgba(190, 208, 228, 0.2) 0%, rgba(145, 168, 196, 0.06) 62%, transparent 100%)',
  ],
  medium: [
    'radial-gradient(ellipse 88% 68% at 22% 28%, rgba(143, 116, 184, 0.42) 0%, rgba(108, 82, 152, 0.14) 60%, transparent 100%)',
    'radial-gradient(ellipse 82% 72% at 80% 70%, rgba(118, 92, 168, 0.34) 0%, rgba(88, 64, 134, 0.12) 62%, transparent 100%)',
    'linear-gradient(155deg, rgba(168, 144, 210, 0.18) 0%, rgba(92, 68, 136, 0.24) 100%)',
  ],
  heavy: [
    'radial-gradient(ellipse 90% 70% at 24% 26%, rgba(86, 56, 138, 0.54) 0%, rgba(56, 38, 98, 0.2) 62%, transparent 100%)',
    'radial-gradient(ellipse 86% 74% at 76% 76%, rgba(42, 122, 104, 0.46) 0%, rgba(28, 86, 76, 0.16) 64%, transparent 100%)',
    'linear-gradient(160deg, rgba(72, 46, 118, 0.34) 0%, rgba(32, 92, 82, 0.36) 100%)',
  ],
};

export function FogOverlay({ severity, isClearing = false }: FogOverlayProps) {
  if (severity === 'none') return null;

  const layers = FOG_LAYERS[severity];

  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none ${
        isClearing ? 'fog-clearing' : ''
      }`}
    >
      {layers.map((background, index) => (
        <span
          key={index}
          className={`fog-layer fog-layer-${index + 1}`}
          style={{ background }}
        />
      ))}
    </div>
  );
}
