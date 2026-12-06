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

The completed implementation is deployed from **`f7df33ae42b965bcf31b846971b03c54c20a3635`**. [CI 47667497174](https://github.com/nguyenhonggiang2407/DeskCraft/actions/runs/47667497174) completed successfully: formatting/typecheck, 14 unit tests, 20 browser tests and production build all passed. [Checks](https://github.com/nguyenhonggiang2407/DeskCraft/actions/runs/47667497174/job/146138722449) and [Pages deployment](https://github.com/nguyenhonggiang2407/DeskCraft/actions/runs/47667497174/job/146139155963) both succeeded. The browser report/JSON are retained as Actions artifacts.

Deployment depends on the successful check job in `ci.yml`; the independent deployment workflow from the prototype was consolidated so a test failure blocks publication.

## Public verification — 06 December 2026

[Open DeskCraft](https://nguyenhonggiang2407.github.io/DeskCraft/) · [Machine-readable checks and hashes](evidence/public-verification-20261206.json)

Two fresh Chromium contexts (desktop 1440×1000 and emulated-touch 390×844) opened the actual public URL with HTTP 200 and completed blank-room creation, add/select, width edit, rotation, undo/redo, JSON contents, PNG contents, localStorage reload and template switching. Both had no observed JavaScript errors, failed HTTP resource responses or horizontal overflow.

The downloaded PNGs had a valid PNG signature and 2000×1280 dimensions. Public JS, CSS, favicon and shipped React/Lucide license notices matched the local production output **byte for byte**. These assertions and SHA-256 values are recorded in the linked JSON.

Actual public captures after these interactions:

- [Live desktop](screenshots/deskcraft-live.png)
- [Live mobile](screenshots/deskcraft-live-mobile.png)

The contexts used only fictional local layouts and were closed after verification. There is no backend or production user data to mutate. These checks do not establish real-device, Safari/Firefox, cloud-collaboration or physical room-measurement support.

### Cross-platform follow-up

[Linux run 47666575873](https://github.com/nguyenhonggiang2407/DeskCraft/actions/runs/47666575873) passed 18 browser cases and failed 2 mobile cases after custom touch gestures. The retained trace showed selected objects remained valid, but the next header tap never activated a drawer. The test driver had detached its DevTools input session immediately after touch-end. It now retains one protocol session per page and waits for the application to finish the gesture before the next native tap. Click/tap assertions, focus checks and exported-file checks remain in place. The failed run blocked Pages publication. Follow-up run 47667497174 at `f7df33a` confirmed all 20 Chromium cases passing on Linux with no skips/failures; the associated Pages deployment also succeeded.
