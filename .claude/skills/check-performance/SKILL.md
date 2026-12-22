---
name: check-performance
description: Measure and fix slow frames or stutter. Use after any change in site/world, or when someone says it is slow, laggy, choppy or hot.
---
1. Baseline: `npm run perf -- 0 3 5`, nothing else running. Note `ms`, `calls`, `tris`.
2. High `ms`: `npm run ablate -- <stop>` shows which part costs it. Usual suspects, in order: too much geometry in shadows, overdraw from grass and trees, full-screen passes.
3. Stutter: `npm run hitch -- <stop>`. `getProgramInfoLog` or `getProgramParameter` near the top means shaders are being rebuilt. Find what changed: a light's `castShadow`, a new light, a new material feature. Stage building must yield through `breathe()`.
   For flights use `npm run flight -- <stop>`: it lists the frames that came late. One late frame at the same moment every time is work done in one go; many are too many pixels.
4. Fix, measure again, and report both numbers. Never quote a frame rate from a browser that is capped by the screen.
5. `TIER=1 npm run perf` checks the setting weaker machines fall back to.
