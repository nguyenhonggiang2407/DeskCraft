# Acceptance record — 06/12/2026

This record supersedes the initial prototype's 05/12 run. That prototype had 3 model tests and browser tests that bypassed some mobile interactions. The current suite uses visible controls and native pointer, touch and keyboard input; it exposed and verified fixes for pointer-capture deselection and modal initial focus.

## Completed local checks

| Check                          | Result                                                                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit tests                     | **14 passed**, no failures/skips                                                                                                                             |
| Chromium browser acceptance    | **20 passed**, no failures/skips; ten scenarios each at 1440px desktop and 390px touch emulation                                                             |
| Narrow viewport/reduced motion | Both projects additionally switch to 360px and emulate reduced motion; drawers, focus loops, Escape, gesture cancellation and no horizontal overflow checked |
| Screenshot refresh             | Four capture cases passed after waiting for saved state; screenshot writes require `CAPTURE_EVIDENCE=1`                                                      |

The 14 unit cases cover grid snapping, collision/boundary geometry (including rotated separation and touching edges), resize limits/local axes/center, import schema and ID/color/size validation, undo/redo limits/branching, localStorage roundtrips, corrupt data retention and quota failure results.

The 20 browser cases cover:

1. Both templates and content-preserving undo/redo.
2. Empty room, all five library types and filters.
3. Selection, name/size edits, duplicate, delete and autosave reload.
4. Direct pointer tracking **before** release, grid snap **after** release, rendered position and one-step undo/redo.
5. A real lower-right resize handle, fixed center, unsnapped live size and final grid size.
6. Pointer rotation and inspector angle controls.
7. Keyboard focus, movement, rotation, deletion and history shortcuts.
8. Downloaded JSON equality and reimport; PNG signature, 2000×1280 IHDR, IDAT and IEND chunks.
9. Overlap/boundary warnings and four invalid import categories without losing the existing layout. 10. 360px drawers, trapped focus, initial focus/return, Escape cancellation and reduced-motion settings.

All layouts are fictional test data. The tests edit only their isolated browser context and use no backend. Mobile input is Chromium device/touch emulation, not a physical phone or Safari certification.

## Screenshots

- `docs/screenshots/deskcraft-desktop.png`: 1440px Calm corner after both template/history flows.
- `docs/screenshots/deskcraft-mobile.png`: 390px workspace with real object controls.
- `docs/screenshots/deskcraft-library-mobile.png`: real library drawer.
- `docs/screenshots/deskcraft-blank-mobile.png`: blank room and first-action guidance.

All four are original captures of the running app, not mockups. Furniture is original SVG artwork, not external product photography.

## Publication verification

The initial app was deployed at `d3316ab` through [CI47498409008](https://github.com/nguyenhonggiang2407/DeskCraft/actions/runs/47498409008) and [Pages47498408999](https://github.com/nguyenhonggiang2407/DeskCraft/actions/runs/47498408999). That historical run does not prove the current implementation.

The completed implementation's final CI, Pages commit, public asset hashes and read-only/live browser smoke will be recorded here after publication. Deployment now depends on the successful check job in `ci.yml`, so build/unit/browser failure blocks publication.

### Cross-platform follow-up

[Linux run 47666575873](https://github.com/nguyenhonggiang2407/DeskCraft/actions/runs/47666575873) passed 18 browser cases and failed 2 mobile cases after custom touch gestures. The retained trace showed selected objects remained valid, but the next header tap never activated a drawer. The test driver had detached its DevTools input session immediately after touch-end. It now retains one protocol session per page and waits for the application to finish the gesture before the next native tap. Click/tap assertions, focus checks and exported-file checks remain in place. This run blocked Pages publication as intended; a successful follow-up is required before final delivery.
