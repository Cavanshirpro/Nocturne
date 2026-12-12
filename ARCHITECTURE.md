# Nocturne · architecture

Inspected [33ec9d7d52](https://github.com/Cavanshirpro/Nocturne/commit/33ec9d7d523ed1c207b94d9c049adc4f65777465) on main. Read [agent rules](AGENTS.md) before editing. Use the IDs in the [roadmap](ROADMAP.md#verification-plan) to select the relevant section.

## System boundary

The offline Canvas edition boots from local files. Game state drives simulation and presentation. Snapshot storage and migration preserve progress across releases independently of VERSION.

**Local references** — [VERSIONING.md](VERSIONING.md), [JSCanvasEdition/docs/ARCHITECTURE.md](JSCanvasEdition/docs/ARCHITECTURE.md), [JSCanvasEdition/VALIDATION.md](JSCanvasEdition/VALIDATION.md).

**Verification entry point** — Run node JSCanvasEdition/tests/run.mjs, the asset tests and both root policy scripts. Record browser and touch checks separately.

Each section identifies the implementation or distribution surface and the behavior to preserve. The two checks are acceptance criteria. They do not certify the baseline.

## 1. Simulation and effects

[JSCanvasEdition/src/core/game.js](JSCanvasEdition/src/core/game.js) · [JSCanvasEdition/src/systems/audio.js](JSCanvasEdition/src/systems/audio.js)

Cosmetic randomness and sound cues must leave gameplay outcomes unchanged.

### 1.1 Baseline

Replay a fixed scenario with sound enabled and disabled and compare gameplay state.

### 1.2 Boundary case

Repeat under reduced motion and low quality and check identical progression.

## 2. Wave transition

[JSCanvasEdition/src/systems/wave-cycle.js](JSCanvasEdition/src/systems/wave-cycle.js) · [JSCanvasEdition/src/rendering](JSCanvasEdition/src/rendering)

Wave completion must clear transient camera effects while retaining player progression.

### 2.1 Baseline

Complete a wave and check the next wave starts with the earned progression.

### 2.2 Boundary case

Finish while shake is active and check the camera returns to its resting position.

## 3. Snapshot compatibility

[JSCanvasEdition/src/systems/migration.js](JSCanvasEdition/src/systems/migration.js) · [JSCanvasEdition/src/systems/storage.js](JSCanvasEdition/src/systems/storage.js)

The nocturne.coven.v3 key and migration behavior remain independent of release numbering.

### 3.1 Baseline

Import a backed-up older snapshot and compare restored progress.

### 3.2 Boundary case

Try a damaged copy and verify the previous working save remains available.
