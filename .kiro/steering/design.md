# Haunted Debt Manor — Visual Language

## Color Palette (WCAG AA Compliant)

### Background & Surface

| Token | Value | Usage | Contrast |
|-------|-------|-------|----------|
| `--bg-deep` | #0D0D0F | Main background | Base |
| `--bg-manor` | #141418 | Mansion/fog area | On deep |
| `--surface-dark` | #1A1A1F | Panel backgrounds | On deep |
| `--surface-light` | #25252B | Elevated surfaces | On deep |
| `--border-subtle` | #2F2F35 | Dividers, inactive | On deep |

### Text

| Token | Value | Usage | Contrast Ratio |
|-------|-------|-------|----------------|
| `--text-primary` | #F5F5F7 | Primary text | 17.8:1 on deep |
| `--text-secondary` | #A1A1A6 | Secondary text | 7.6:1 on deep |
| `--text-muted` | #85858D | Muted text | 5.2:1 on deep |
| `--text-on-accent` | #0D0D0F | Text on accent bg | 8.8:1 |

### Accent & Status

| Token | Value | Usage | Contrast |
|-------|-------|-------|----------|
| `--accent-warm` | #D4A84B | Lit room glow, CTAs | On deep |
| `--accent-warm-hover` | #E5BC5A | CTA hover | On deep |
| `--severity-light` | #8B9DC3 | Light fog tint | On deep |
| `--severity-medium` | #C4A35A | Medium fog tint | On deep |
| `--severity-heavy` | #8B4B4B | Heavy fog tint, error | On deep |
| `--ghost-white` | #E8E8F0 | Ghost badges | On heavy |
| `--success-lit` | #7CB87C | Clean room (subtle green tint) | On deep |

### Focus & Interactive

| Token | Value | Usage |
|-------|-------|-------|
| `--focus-ring` | #D4A84B | 2px solid, 2px offset |
| `--hover-bg` | #2A2A30 | Room hover state |

---

## Typography

### Font Stack

```css
font-family: 'Cinzel', 'Georgia', serif;        /* Display/Headings */
font-family: 'Inter', -apple-system, sans-serif; /* UI text */
font-family: 'JetBrains Mono', 'Fira Code', monospace; /* File paths, code */
```

### Scale

| Element | Size | Weight | Line Height |
|---------|------|--------|-------------|
| Display (manor title) | 2.5rem | 700 | 1.2 |
| H1 (panel headers) | 1.5rem | 600 | 1.3 |
| H2 (section headers) | 1.25rem | 600 | 1.4 |
| Body (UI text) | 1rem | 400 | 1.5 |
| Body small (metadata) | 0.875rem | 400 | 1.5 |
| Code (paths, line refs) | 0.8125rem | 500 | 1.4 |

### Google Fonts Import

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
```

---

## SVG Room Visual States

### Room Shape & Base

```svg
<g class="room" role="button" aria-label="src/main.ts: 2 issues, medium severity">
  <rect
    x="0" y="0" width="80" height="60" rx="4"
    class="room-base fill-surface-dark stroke-border-subtle"
  />
</g>
```

### State Classes

```css
.room { transition: all 0.3s ease; }

.room.lit {
  filter: drop-shadow(0 0 8px rgba(212, 168, 75, 0.4));
}

.room.light {
  fill: var(--severity-light);
  opacity: 0.9;
}

.room.medium {
  fill: var(--severity-medium);
  opacity: 0.85;
}

.room.heavy {
  fill: var(--severity-heavy);
  opacity: 0.8;
}

.room.selected {
  stroke: var(--accent-warm);
  stroke-width: 3;
  filter: drop-shadow(0 0 12px rgba(212, 168, 75, 0.6));
}

.room:hover {
  fill: var(--hover-bg);
}
```

### Ghost Badge

```svg
<g class="ghost-badge" transform="translate(65, -8)">
  <path
    d="M0,12 Q0,0 6,0 T12,12 Q12,18 6,18 T0,12"
    fill="var(--ghost-white)"
    class="ghost"
  />
  <!-- Ghost count indicator -->
  <text x="10" y="5" font-size="10" fill="var(--bg-deep)">
    2
  </text>
</g>
```

```css
.ghost {
  animation: float 2s ease-in-out infinite;
}

@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-3px); }
}
```

### Fog Overlay (SVG Native)

```svg
<defs>
  <filter id="fog-filter" x="-50%" y="-50%" width="200%" height="200%">
    <feTurbulence type="fractalNoise" baseFrequency="0.01" numOctaves="3" result="noise"/>
    <feDisplacementMap in="SourceGraphic" in2="noise" scale="8" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  
  <radialGradient id="fog-gradient-heavy" cx="50%" cy="50%" r="70%">
    <stop offset="0%" stop-color="var(--severity-heavy)" stop-opacity="0"/>
    <stop offset="100%" stop-color="var(--severity-heavy)" stop-opacity="0.7"/>
  </radialGradient>
  <radialGradient id="fog-gradient-medium" cx="50%" cy="50%" r="70%">
    <stop offset="0%" stop-color="var(--severity-medium)" stop-opacity="0"/>
    <stop offset="100%" stop-color="var(--severity-medium)" stop-opacity="0.4"/>
  </radialGradient>
  <radialGradient id="fog-gradient-light" cx="50%" cy="50%" r="70%">
    <stop offset="0%" stop-color="var(--severity-light)" stop-opacity="0"/>
    <stop offset="100%" stop-color="var(--severity-light)" stop-opacity="0.2"/>
  </radialGradient>
</defs>

<!-- Fog overlay as inner rect (inside the room group) -->
<g class="room heavy">
  <rect class="room-base" width="80" height="60" rx="4" fill="var(--surface-dark)" stroke="var(--border-subtle)"/>
  <rect class="room-fog" width="80" height="60" rx="4" fill="url(#fog-gradient-heavy)" filter="url(#fog-filter)"/>
</g>

<g class="room medium">
  <rect class="room-base" width="80" height="60" rx="4" fill="var(--surface-dark)" stroke="var(--border-subtle)"/>
  <rect class="room-fog" width="80" height="60" rx="4" fill="url(#fog-gradient-medium)"/>
</g>

<g class="room light">
  <rect class="room-base" width="80" height="60" rx="4" fill="var(--surface-dark)" stroke="var(--border-subtle)"/>
  <rect class="room-fog" width="80" height="60" rx="4" fill="url(#fog-gradient-light)"/>
</g>

<!-- Lit room: SVG native glow via filter and stroke -->
<g class="room lit">
  <rect class="room-base" width="80" height="60" rx="4" fill="var(--surface-dark)" stroke="var(--accent-warm)" stroke-width="2"/>
  <rect class="room-glow" width="76" height="56" x="2" y="2" rx="3" fill="none" stroke="var(--accent-warm)" stroke-opacity="0.3"/>
</g>
```

```css
/* Room base */
.room {
  transition: all 0.3s ease;
}

.room-base {
  fill: var(--surface-dark);
  stroke: var(--border-subtle);
  stroke-width: 1;
}

/* Lit room: warm inner glow using SVG filter */
.room.lit {
  filter: drop-shadow(0 0 8px rgba(212, 168, 75, 0.4));
}

.room.lit .room-base {
  stroke: var(--accent-warm);
  stroke-width: 2;
}

/* Fog states using opacity */
.room-fog {
  pointer-events: none;
  transition: opacity 0.5s ease;
  mix-blend-mode: screen;
}

.room.heavy .room-fog {
  opacity: 1;
}

.room.medium .room-fog {
  opacity: 0.6;
}

.room.light .room-fog {
  opacity: 0.3;
}
```

---

## Fog-Clearing Transition

```css
/* When re-scan clears a room */
.room.clearing {
  animation: fog-dissipate 0.8s ease-out forwards;
}

@keyframes fog-dissipate {
  0% {
    fill: var(--severity-heavy);
    opacity: 0.8;
    filter: drop-shadow(0 0 8px rgba(139, 75, 75, 0.5));
  }
  50% {
    fill: var(--severity-medium);
    opacity: 0.5;
  }
  100% {
    fill: var(--surface-dark);
    opacity: 1;
    filter: drop-shadow(0 0 8px rgba(212, 168, 75, 0.4));
  }
}

/* Celebration pulse on fully lit */
.room.just-lit {
  animation: light-pulse 0.6s ease-out;
}

@keyframes light-pulse {
  0% { filter: drop-shadow(0 0 4px rgba(212, 168, 75, 0.3)); }
  50% { filter: drop-shadow(0 0 20px rgba(212, 168, 75, 0.8)); }
  100% { filter: drop-shadow(0 0 8px rgba(212, 168, 75, 0.4)); }
}
```

---

## Focus & Keyboard Styles

```css
*:focus-visible {
  outline: 2px solid var(--accent-warm);
  outline-offset: 2px;
}

.room:focus-visible {
  stroke: var(--accent-warm);
  stroke-width: 3;
}

/* Skip link for keyboard users */
.skip-link {
  position: absolute;
  top: -100px;
  left: 0;
  background: var(--accent-warm);
  color: var(--text-on-accent);
  padding: 0.5rem 1rem;
  z-index: 1000;
}

.skip-link:focus {
  top: 0;
}
```

---

## Reduced Motion Variants

```css
@media (prefers-reduced-motion: reduce) {
  .room {
    transition: none;
  }

  .room-fog {
    transition: none;
  }

  .ghost {
    animation: none;
  }

  /* Lit room: simplified glow without animation */
  .room.lit {
    filter: drop-shadow(0 0 4px rgba(212, 168, 75, 0.3));
  }

  /* Fog clearing: instant instead of animated */
  .room.clearing .room-fog {
    opacity: 0;
  }

  .room.clearing,
  .room.just-lit {
    animation: none;
  }
}
```

---

## Curse Panel Styling

```css
.curse-panel {
  background: var(--surface-dark);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
}

/* Tabs */
.curse-tab {
  background: transparent;
  border: none;
  color: var(--text-secondary);
  padding: 0.75rem 1.25rem;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.2s ease;
}

.curse-tab:hover {
  color: var(--text-primary);
  background: var(--hover-bg);
}

.curse-tab.active {
  color: var(--accent-warm);
  border-bottom-color: var(--accent-warm);
}

/* Issue list */
.issue-item {
  background: var(--surface-light);
  border-left: 3px solid var(--severity-heavy);
  padding: 0.75rem 1rem;
  margin-bottom: 0.5rem;
  border-radius: 0 4px 4px 0;
}

.issue-item.light { border-left-color: var(--severity-light); }
.issue-item.medium { border-left-color: var(--severity-medium); }

/* Code block in AI response */
.ai-code-block {
  background: var(--bg-deep);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  padding: 1rem;
  overflow-x: auto;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.8125rem;
  line-height: 1.5;
}

/* Buttons */
.btn-primary {
  background: var(--accent-warm);
  color: var(--text-on-accent);
  font-weight: 500;
  padding: 0.625rem 1.25rem;
  border-radius: 6px;
  border: none;
  cursor: pointer;
  transition: background 0.2s ease;
}

.btn-primary:hover {
  background: var(--accent-warm-hover);
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Loading state */
.loading-spinner {
  border: 2px solid var(--border-subtle);
  border-top-color: var(--accent-warm);
  border-radius: 50%;
  width: 20px;
  height: 20px;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
```

---

## Tooltip

```css
.tooltip {
  background: var(--surface-dark);
  color: var(--text-primary);
  padding: 0.5rem 0.75rem;
  border-radius: 4px;
  font-size: 0.8125rem;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
  pointer-events: none;
  z-index: 100;
}

/* Tailwind-style positioning via data attributes */
.tooltip[data-placement="top"] {
  transform: translateY(-8px);
}
```

---

## Toast/Notification

```css
.toast {
  background: var(--surface-dark);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 1rem 1.25rem;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  animation: slideIn 0.3s ease;
}

.toast.error {
  border-left: 4px solid var(--severity-heavy);
}

.toast.success {
  border-left: 4px solid var(--success-lit);
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(1rem);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
```

---

## Contrast Verification Summary

| Element | Foreground | Background | Ratio | Pass |
|---------|------------|------------|-------|------|
| Primary text | #F5F5F7 | #0D0D0F | 17.8:1 | ✅ AA |
| Secondary text | #A1A1A6 | #0D0D0F | 7.6:1 | ✅ AA |
| Muted text | #85858D | #0D0D0F | 5.2:1 | ✅ AA |
| Accent button | #0D0D0F | #D4A84B | 8.8:1 | ✅ AA |
| Ghost on heavy | #E8E8F0 | #8B4B4B | 5.4:1 | ✅ AA |
| Room hover | #F5F5F7 | #2A2A30 | 13.1:1 | ✅ AA |

All text meets or exceeds WCAG AA (4.5:1). Large text and UI components meet 3:1 minimum.