/**
 * Low fog drifting across a window pane, clipped by the arched glass.
 * 2-3 soft, horizontally elongated layers with very slow transforms (38-64s cycles).
 * Severity controls density (layer count + opacity) and hue:
 * - light:  thin, cool grey-blue
 * - medium: denser, desaturated grey-lilac
 * - heavy:  densest, faintly sickly grey-green
 * Static under prefers-reduced-motion; lifts and fades (~650ms) when the room clears.
 */
import type { Severity } from '../../types';

interface FogOverlayProps {
  severity: Severity;
  isClearing?: boolean;
}

interface FogSpec {
  rgb: string;
  alphas: readonly number[];
}

const FOG_SPECS: Record<Exclude<Severity, 'none'>, FogSpec> = {
  light: { rgb: '172, 192, 220', alphas: [0.2, 0.13] },
  medium: { rgb: '178, 160, 200', alphas: [0.42, 0.3, 0.2] },
  heavy: { rgb: '138, 180, 156', alphas: [0.54, 0.42, 0.32] },
};

// Puff centers per layer (x%) so layers never line up into a uniform stain
const PUFF_X: readonly (readonly [number, number, number])[] = [
  [18, 50, 82],
  [30, 62, 90],
  [12, 44, 74],
];

function fogBand(rgb: string, alpha: number, layerIndex: number): string {
  const [a, b, c] = PUFF_X[layerIndex % PUFF_X.length];
  const puff = (x: number, w: number, h: number, strength: number) =>
    `radial-gradient(ellipse ${w}% ${h}% at ${x}% 55%, rgba(${rgb}, ${(alpha * strength).toFixed(3)}) 0%, rgba(${rgb}, ${(alpha * strength * 0.45).toFixed(3)}) 45%, transparent 72%)`;
  return [puff(a, 24, 46, 1), puff(b, 30, 50, 0.9), puff(c, 24, 44, 1)].join(', ');
}

export function FogOverlay({ severity, isClearing = false }: FogOverlayProps) {
  if (severity === 'none') return null;

  const spec = FOG_SPECS[severity];

  return (
    <span aria-hidden="true" className={`fog${isClearing ? ' fog--lifting' : ''}`}>
      {spec.alphas.map((alpha, index) => (
        <span
          key={index}
          className={`fog__layer fog__layer--${index + 1}`}
          style={{ background: fogBand(spec.rgb, alpha, index) }}
        />
      ))}
    </span>
  );
}
