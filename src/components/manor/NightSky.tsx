/**
 * Fixed, decorative moonlit night backdrop shared by the landing page and the manor:
 * blue-black sky, one moon with a soft halo, faint static stars, a low hill,
 * a slow fog band, and a vignette. Optionally a distant manor silhouette on the hill.
 * Purely visual (aria-hidden, pointer-events: none); deterministic star field.
 */

interface Star {
  x: number;
  y: number;
  size: number;
  opacity: number;
}

// Deterministic pseudo-random star field (Park–Miller LCG with a fixed seed)
const STARS: readonly Star[] = (() => {
  let seed = 1337;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: 46 }, () => ({
    x: Math.round(next() * 1000) / 10,
    y: Math.round(next() * 520) / 10,
    size: next() > 0.82 ? 2 : 1,
    opacity: Math.round((0.18 + next() * 0.42) * 100) / 100,
  }));
})();

function ManorSilhouette() {
  const roofRim = 'rgba(190, 200, 225, 0.12)';
  return (
    <svg className="night-sky__silhouette" viewBox="0 0 400 170" role="presentation">
      <g fill="#040509">
        {/* towers */}
        <rect x="34" y="70" width="48" height="100" />
        <polygon points="26,72 58,6 90,72" stroke={roofRim} strokeWidth="1" />
        <rect x="318" y="70" width="48" height="100" />
        <polygon points="310,72 342,6 374,72" stroke={roofRim} strokeWidth="1" />
        {/* chimney behind the gable */}
        <rect x="122" y="48" width="14" height="44" />
        {/* main body + gable */}
        <rect x="82" y="92" width="236" height="78" />
        <polygon points="74,96 200,26 326,96" stroke={roofRim} strokeWidth="1" />
      </g>
      {/* cold, unlit windows */}
      <g fill="#141a26">
        <path d="M52 120 v-10 a6 6 0 0 1 12 0 v10 z" />
        <path d="M336 120 v-10 a6 6 0 0 1 12 0 v10 z" />
        <path d="M110 150 v-16 a7 7 0 0 1 14 0 v16 z" />
        <path d="M150 150 v-16 a7 7 0 0 1 14 0 v16 z" />
        <path d="M236 150 v-16 a7 7 0 0 1 14 0 v16 z" />
        <path d="M276 150 v-16 a7 7 0 0 1 14 0 v16 z" />
        <circle cx="200" cy="74" r="7" />
      </g>
    </svg>
  );
}

interface NightSkyProps {
  /** Distant manor silhouette on the hill (landing page). */
  showManor?: boolean;
  /** Sky moon; the manor page draws its moon behind the roof instead. */
  showMoon?: boolean;
}

export function NightSky({ showManor = false, showMoon = true }: NightSkyProps) {
  return (
    <div className="night-sky" aria-hidden="true">
      {showMoon && <div className="night-sky__halo" />}
      {STARS.map((star, index) => (
        <span
          key={index}
          className="night-sky__star"
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: star.size,
            height: star.size,
            opacity: star.opacity,
          }}
        />
      ))}
      {showMoon && <div className="night-sky__moon moon-disc" />}
      <div className="night-sky__fog night-sky__fog--back" />
      {showManor && <ManorSilhouette />}
      <svg
        className="night-sky__hill"
        viewBox="0 0 1440 160"
        preserveAspectRatio="none"
        role="presentation"
      >
        <path
          d="M0 90 C 240 60, 420 70, 720 58 C 1000 46, 1220 72, 1440 64 L1440 160 L0 160 Z"
          fill="#06070b"
        />
        <path
          d="M0 90 C 240 60, 420 70, 720 58 C 1000 46, 1220 72, 1440 64"
          fill="none"
          stroke="rgba(170, 185, 210, 0.07)"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="night-sky__fog night-sky__fog--front" />
      <div className="night-sky__vignette" />
    </div>
  );
}
