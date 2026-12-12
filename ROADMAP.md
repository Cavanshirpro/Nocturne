# Nocturne · roadmap

## Proposed delivery order

Use the linked checks to identify gaps first. If the current implementation already passes, record the evidence and skip the change. These proposals carry no release commitment.

1. Pin deterministic progression across visual quality and audio modes. [Checks 1.1 and 1.2](ARCHITECTURE.md#L15-L27)
2. Remove lingering transition effects without changing game state. [Checks 2.1 and 2.2](ARCHITECTURE.md#L29-L41)
3. Verify migration and offline entry before updating release notes. [Checks 3.1 and 3.2](ARCHITECTURE.md#L43-L55)

## Verification plan

Baseline `33ec9d7d52`. Read the [architecture preamble](ARCHITECTURE.md#system-boundary) and [agent rules](AGENTS.md). These proposed checks track evidence separately from feature delivery. Existing release plans and policies retain their priority.

Start with 1.1. Use its baseline for downstream comparisons. Within each group establish the normal case before the edge case. Record revision, environment, path, input and observed result beside each completed leaf. Keep partial work open and add child IDs without renumbering. Recheck parents after every change.

- [ ] 1.0 Simulation and effects — [contract](ARCHITECTURE.md#L15-L19)
  - [ ] 1.1 Replay a fixed scenario with sound enabled and disabled and compare gameplay state. [Evidence criteria](ARCHITECTURE.md#L21-L23)
  - [ ] 1.2 Repeat under reduced motion and low quality and check identical progression. [Evidence criteria](ARCHITECTURE.md#L25-L27)

- [ ] 2.0 Wave transition — [contract](ARCHITECTURE.md#L29-L33)
  - [ ] 2.1 Complete a wave and check the next wave starts with the earned progression. [Evidence criteria](ARCHITECTURE.md#L35-L37)
  - [ ] 2.2 Finish while shake is active and check the camera returns to its resting position. [Evidence criteria](ARCHITECTURE.md#L39-L41)

- [ ] 3.0 Snapshot compatibility — [contract](ARCHITECTURE.md#L43-L47)
  - [ ] 3.1 Import a backed-up older snapshot and compare restored progress. [Evidence criteria](ARCHITECTURE.md#L49-L51)
  - [ ] 3.2 Try a damaged copy and verify the previous working save remains available. [Evidence criteria](ARCHITECTURE.md#L53-L55)
