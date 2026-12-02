# Chauffeur Group Platform — CEO Dashboard

A CEO dashboard for a group of three chauffeur brands (PremiumTransfers, AnyCar, PremiumChauffeur), built with React, TypeScript, Tailwind CSS v4 and Framer Motion.

The sun/moon toggle switches between two designs with the same content:

- **Light** — lavender/pink cards with a sidebar (`src/layouts/ceo`)
- **Dark** — Apple-style glass dashboard (`src/layouts/glass`)

Motion follows Apple's fluid-interface guidelines (`.agents/skills/apple-design`): critically damped springs, interruptible animations, press feedback on pointer-down, and support for reduced motion / transparency / contrast.

## Getting started

```bash
npm install
npm run dev
```

Other scripts: `npm run build` (type-check + production build), `npm run preview`, `npm run lint`.

## Project layout

- `src/data/ceo.ts` — all dashboard figures (sample data; replace with real data)
- `src/layouts/ceo` — light theme layout
- `src/layouts/glass` — dark theme layout
- `src/layouts/shared` — map, icons and brand logos used by both
- `src/components` — UI primitives, charts, motion helpers
- `src/lib/motion.ts` — spring presets and momentum helpers
- `public/` — brand photos, avatars and flags (stock placeholders)
