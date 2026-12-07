# Hostile combat visual effects

Hostile shots retain the original radius, velocity, damage and lifetime. The visual identity is optional checkpoint metadata; legacy snapshots use the default hostile shape. Every visible projectile draws its collision-centered head, while decorative trails are limited to 20 low-quality or 48 high-quality shots per draw.

Hostile fields keep the existing warning time, active duration, collision shape and ring gap. Interior decoration is clipped to that shape. Meteor descent, seal runes, reaper crescents and shockwave movement are driven by the existing attack clocks. Impact feedback transitions to a muted, non-damaging afterimage. No new damage events or enemy AI decisions are introduced.

Guardian cleaves, lances, rift portals, Aegis and crossfire gates use a dedicated 64-entry cosmetic pool. This pool is independent of player spell effects, cleared on retry and excluded from checkpoint state. A saturated pool can suppress decoration but never hazard outlines or projectile heads. Reduced motion removes decorative trails, oscillation and sweeping motion; essential countdowns and hit geometry remain visible.

Tests: `node JSCanvasEdition/tests/run.mjs`. The hostile VFX tests cover legacy saves, dense scenes, finite Canvas geometry, balanced drawing state, activation timing, world rebasing and cosmetic pool bounds. Actual browser frame-time and aesthetic quality must be assessed separately.
