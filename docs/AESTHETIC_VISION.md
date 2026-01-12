# Free Trader - Aesthetic Vision Document

## Core Philosophy

**"Resilient beauty through layered inheritance"**

The Golden Triangle exists in the aftermath of the Scream - a cataclysm that shattered interstellar civilization. What remains is technology built to survive apocalypse: redundant, analog-compatible, designed for repair by whoever comes next. The societies of the Golden Triangle have built upon this pretech foundation with their own cultural layers, creating interfaces that are simultaneously ancient and futuristic.

This is not the sleek minimalism of Apple, nor the maximalist neon of cyberpunk. It is **functional density**, **tactile honesty**, and **cultural stratification** made visible.

---

## Three Aesthetic Pillars

### 1. Pretech Foundation: Built to Last

The underlying technology layer draws from Cold War-era engineering - systems designed for reliability under stress, not elegance.

**Visual References:**
- [Soviet Soyuz spacecraft control panels](https://web.mit.edu/slava/space/essays/essay-tiapchenko1.htm) - The Globus INK navigation computer used mechanical gears and cams to compute orbits, providing "a high-resolution, full-color display" beyond what electronic computers could provide in the 1960s
- [Nuclear power plant control rooms](https://controlroomsolution.com/a-guide-to-the-nuclear-power-plant-control-room/) - Information hierarchy with annunciator panels along the top, critical systems in the center, secondary systems on the periphery
- [Safavid Persian astrolabes](https://www.sothebys.com/buy/d59903e9-de07-4f89-907a-86415176ba9b/lots/c4efe8d7-26b7-4ef4-b435-82f0b4c69334) - Mathematical precision combined with "intricate ornamentation," proving that scientific instruments can be beautiful

**Design Principles:**
- Analog redundancy: digital readouts paired with physical gauges
- Visible state: switches with clear on/off positions, not hidden toggles
- Error tolerance: large touch targets, confirmation for destructive actions
- Patina welcome: interfaces that look like they've survived centuries of use

### 2. Cultural Layers: Southeast Asian & Middle Eastern Synthesis

The Golden Triangle's cultures (Nusantara, Javanese, Arabic, Chinese-influenced) have overlaid their aesthetic traditions onto pretech systems.

**Visual References:**
- [Wayang kulit shadow puppetry](https://en.wikipedia.org/wiki/Wayang_kulit) - Silhouettes against warm light, intricate perforated patterns, layered depth planes (foreground/midground/background)
- [Islamic geometric patterns](https://en.wikipedia.org/wiki/Islamic_geometric_patterns) - "Mathematical tessellations that can extend indefinitely, suggesting infinity" - used as frame borders and decorative fills
- [Mamluk metalwork](https://smarthistory.org/mamluk-candlestick-base/) - Brass with silver inlay, calligraphic bands containing functional information
- [Javanese batik](https://mutiaraheritage.com/blogs/materials-101/the-meaning-behind-batik-patterns-exploring-indonesian-symbols-and-motifs) - Symbolic motifs encoding hierarchy (parang size indicates royal rank), geometric ceplok patterns
- [Chinese apothecary cabinets](https://www.1stdibs.com/furniture/storage-case-pieces/apothecary-cabinets/origin/chinese/) - 30-100 labeled drawers, "each containing three to four compartments" - dense information storage with elegant organization
- [Mughal miniature painting](https://en.wikipedia.org/wiki/Mughal_painting) - "Multiple perspectives," "well-packed composition with minutest of details," narrative density

**Design Principles:**
- Borders as information: geometric frames that indicate section hierarchy
- Silhouette legibility: icons readable as pure shapes (wayang influence)
- Warm metallics: brass, copper, gold tones on dark backgrounds
- Pattern fills: geometric backgrounds that suggest cultural origin without overwhelming
- Calligraphic headers: faction/cultural elements rendered in appropriate scripts

### 3. Information Architecture: Grand Strategy Density

This is desktop-first, for players who want spreadsheets-in-space done beautifully.

**Visual References:**
- [Cassette Futurism](https://aesthetics.fandom.com/wiki/Cassette_Futurism) - "Amber monochrome displays, industrial-grade hardware, a tactile vision of tomorrow"
- [Paradox grand strategy games](https://gamestudio.n-ix.com/case-study/crusader-kings-iii/) - "Icon readability was vital; players should easily understand what they are looking at"
- [1970s Japanese electronics](https://insheepsclothinghifi.com/technics-walkman-documentary/) - Technics SL-1200 "known for high-performance, precision and durability" - tactile buttons, warm analog displays

**Design Principles:**
- Everything visible: no hidden menus, all critical data on primary view
- Progressive disclosure: summary → detail on hover/click
- Tabular data: proper tables with strong grid lines (ledger book aesthetic)
- Color-coded categories: consistent semantic colors across all views
- Keyboard-first: all actions accessible without mouse

---

## Color System

### Primary Palette: Amber-on-Dark

Derived from cassette futurism CRT displays but enriched with cultural warmth.

```
Background Layers:
  --bg-deepest:    #0a0806    (almost black, warm)
  --bg-panel:      #151210    (raised panel surface)
  --bg-elevated:   #1f1a16    (modal/dropdown background)
  --bg-highlight:  #2a2320    (hover states)

Amber Family (Primary):
  --amber-dim:     #994400    (secondary text, disabled)
  --amber:         #ff6a00    (primary text, active elements)
  --amber-bright:  #ffaa44    (headers, emphasis)
  --amber-glow:    rgba(255, 106, 0, 0.3)  (glow effects)

Metallic Accents:
  --brass:         #c9a227    (borders, decorative)
  --copper:        #b87333    (warm accent)
  --silver:        #a8a8a8    (inlay effect on brass)
  --gold:          #d4af37    (special/rare indicators)

Semantic Colors:
  --profit:        #4ade80    (green - money gained)
  --loss:          #f87171    (red - money lost)
  --warning:       #fbbf24    (yellow - caution)
  --info:          #60a5fa    (blue - neutral information)
  --illegal:       #a855f7    (purple - contraband/danger)

Faction Colors (for charts/indicators):
  --faction-5th-legion:    #1e3a5f    (military blue)
  --faction-counters:      #c9a227    (guild gold)
  --faction-cartel:        #7f1d1d    (blood red)
  --faction-void-botanist: #166534    (deep green)
```

### Secondary Palette: Patina & Wear

For texture and environmental storytelling.

```
  --rust:          #8b4513
  --verdigris:     #4a7c59    (oxidized copper green)
  --oil-stain:     #1a1a1a    (darker marks)
  --dust:          rgba(139, 119, 101, 0.1)
```

---

## Typography

### Font Stack

```css
/* Primary UI: Monospace for data reliability */
--font-mono: 'IBM Plex Mono', 'Fira Code', 'Consolas', monospace;

/* Headers: Geometric sans for clarity */
--font-display: 'Orbitron', 'Rajdhani', 'Share Tech', sans-serif;

/* Body: Readable sans for longer text */
--font-body: 'Inter', 'Noto Sans', system-ui, sans-serif;

/* Calligraphic accents (faction-specific) */
--font-arabic: 'Noto Naskh Arabic', serif;
--font-javanese: 'Noto Sans Javanese', sans-serif;
```

### Scale & Hierarchy

```css
/* Size scale (based on 16px root) */
--text-xs:   0.75rem;    /* 12px - tertiary labels */
--text-sm:   0.875rem;   /* 14px - secondary text */
--text-base: 1rem;       /* 16px - body text */
--text-lg:   1.125rem;   /* 18px - emphasis */
--text-xl:   1.25rem;    /* 20px - section headers */
--text-2xl:  1.5rem;     /* 24px - panel headers */
--text-3xl:  2rem;       /* 32px - page titles */

/* Weight */
--font-normal: 400;
--font-medium: 500;
--font-bold:   700;

/* CRITICAL: Tabular figures for all numbers */
font-variant-numeric: tabular-nums;
```

---

## Component Patterns

### Panel Structure (Apothecary Cabinet Model)

Inspired by Chinese medicine cabinets - nested containers with clear boundaries.

```
┌─────────────────────────────────────────┐
│ ╔═══════════════════════════════════╗   │  ← Outer frame (brass border)
│ ║  MARKET PRICES                    ║   │  ← Header bar (elevated)
│ ╠═══════════════════════════════════╣   │
│ ║ ┌──────┬──────┬──────┬──────────┐ ║   │
│ ║ │Grain │ 52   │ ▲ +3 │ ████░░░░ │ ║   │  ← Data rows (drawer compartments)
│ ║ ├──────┼──────┼──────┼──────────┤ ║   │
│ ║ │Spice │ 441  │ ▼ -8 │ ██░░░░░░ │ ║   │
│ ║ └──────┴──────┴──────┴──────────┘ ║   │
│ ╚═══════════════════════════════════╝   │
└─────────────────────────────────────────┘
```

### Border Language (Islamic Geometric Hierarchy)

```
/* Level 1: Major sections - ornate brass with corner accents */
.border-major {
  border: 2px solid var(--brass);
  /* Corner ornaments via CSS or SVG */
}

/* Level 2: Sub-panels - simple brass line */
.border-panel {
  border: 1px solid var(--brass);
}

/* Level 3: Data groups - subtle separator */
.border-group {
  border: 1px solid rgba(201, 162, 39, 0.3);
}

/* Level 4: Individual items - implied by spacing */
.border-item {
  border-bottom: 1px dotted rgba(201, 162, 39, 0.2);
}
```

### Button States (Industrial Control)

Buttons should feel like physical switches - clear states, satisfying feedback.

```
Default:     Recessed, dark background, amber text
Hover:       Slightly raised, amber glow appears
Active:      Depressed, inverted colors
Disabled:    Dimmed, no interaction feedback
Destructive: Red tint, requires confirmation
```

### Icons (Wayang Silhouette Principle)

All icons must be legible as pure silhouettes (solid fill, no internal detail).

```
- Ship classes: Distinctive hull profiles
- Commodities: Simple symbolic shapes (grain = bundle, ore = cube)
- Actions: Universal symbols (arrow = travel, coin = trade)
- Status: Geometric indicators (circle = ok, triangle = warning)
```

---

## Layout Philosophy

### Information Density Zones

```
┌────────────────────────────────────────────────────────────┐
│  HEADER BAR: Time, Credits, Ship Status, Alerts           │
├────────────┬───────────────────────────────┬───────────────┤
│            │                               │               │
│  SIDEBAR   │      PRIMARY VIEWPORT         │   CONTEXT     │
│            │                               │   PANEL       │
│  - Nav     │   (Map / Market / Ship)       │               │
│  - Quick   │                               │  - Details    │
│    Stats   │                               │  - Actions    │
│            │                               │  - Log        │
│            │                               │               │
├────────────┴───────────────────────────────┴───────────────┤
│  FOOTER: Command input, Keyboard shortcuts help           │
└────────────────────────────────────────────────────────────┘
```

### Star Map (PixiJS Canvas)

The crown jewel - must feel like a navigation instrument, not a game map.

**Inspirations:**
- Soyuz Globus INK: Physical, tactile, mechanical beauty
- Astrolabe rete: Star pointers as "arabesques, palmettes and leaves"
- Wayang screen: Layered depth, silhouettes against warm glow

**Elements:**
- Background: Dark void with subtle dust/nebula texture
- Star systems: Glowing points with size indicating importance
- Routes: Arcing lines showing jump paths (not straight lines)
- Ships: Silhouette icons with heading indicators
- Selection: Concentric rings emanating outward (astrolabe aesthetic)

---

## Animation Philosophy

### Timing

```css
--duration-instant: 50ms;   /* State changes */
--duration-fast:    150ms;  /* Micro-interactions */
--duration-normal:  300ms;  /* Panel transitions */
--duration-slow:    500ms;  /* Major view changes */
```

### Easing

```css
--ease-out: cubic-bezier(0.16, 1, 0.3, 1);     /* Primary */
--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1); /* Symmetrical */
```

### Principles

- **No decoration**: Every animation serves function
- **Spatial continuity**: Elements slide from where they originated
- **State telegraphing**: Show what's changing before it changes
- **Interruptible**: Animations can be cancelled by new input

---

## Texture & Surface Treatment

### Screen Effects (Subtle CRT)

```css
/* Very subtle scanlines - don't overdo it */
.screen-surface::before {
  background: repeating-linear-gradient(
    transparent 0px,
    transparent 2px,
    rgba(0,0,0,0.03) 2px,
    rgba(0,0,0,0.03) 4px
  );
}

/* Amber glow on interactive elements */
.interactive:hover {
  box-shadow: 0 0 20px var(--amber-glow);
}
```

### Surface Wear (Environmental Storytelling)

Apply sparingly to frame elements, not content areas:
- Corner wear on panel frames
- Subtle scratches on metal borders
- Dust accumulation in unused areas

---

## Sound Design Notes

(For future implementation)

- **Interaction feedback**: Mechanical clicks, switch sounds
- **State changes**: Soft tones (not harsh beeps)
- **Alerts**: Graduated urgency (gentle → insistent → alarm)
- **Ambient**: Low hum of ship systems, distant radio chatter

---

## Anti-Patterns (What to Avoid)

1. **Sleek minimalism**: This world is dense, layered, used
2. **Neon cyberpunk**: We're post-Scream, not pre-Scream
3. **Gratuitous weathering**: Wear should suggest history, not ruin
4. **Western-default**: Every design choice should consider SE Asian / Middle Eastern alternatives first
5. **Empty space as luxury**: Information density is a feature, not a bug
6. **Animated decoration**: If it moves, it must mean something

---

## Reference Board

### Primary Inspirations
- Soyuz spacecraft control panels (Soviet space program)
- Safavid brass astrolabes (Isfahan school)
- Chinese apothecary cabinets (organizational density)
- Wayang kulit silhouettes (visual hierarchy through shape)
- Mamluk metalwork (brass + silver inlay aesthetic)
- Javanese batik (symbolic pattern language)

### Secondary Inspirations
- Cassette futurism (amber CRT, tactile controls)
- Nuclear control rooms (information hierarchy under stress)
- Mughal miniature painting (narrative density, multiple focal points)
- 1970s Japanese electronics (Technics precision)

### Games to Study
- Dwarf Fortress (information density done right)
- EVE Online (spreadsheets in space, legible)
- Crusader Kings 3 (icon design, trait readability)
- Alien: Isolation (cassette futurism in practice)

---

## Implementation Checklist

- [ ] CSS custom properties (design tokens)
- [ ] Typography scale and font loading
- [ ] Color palette implementation
- [ ] Panel component with border hierarchy
- [ ] Button component with industrial states
- [ ] Icon set (silhouette-based)
- [ ] Table component with ledger styling
- [ ] PixiJS star map foundation
- [ ] Animation system
- [ ] Responsive breakpoints (desktop-first)

---

*"The interface should feel like an heirloom instrument - something your grandfather might have used to navigate these same stars, maintained and improved but never replaced."*
