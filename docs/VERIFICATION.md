# DeskCraft verification — 05/12/2026

The evidence in this file is from the local application at `http://127.0.0.1:4178` and from the checked-in Playwright screenshots. No external product feed, occupancy statistic or generated screenshot was used.

| Check | Result |
| --- | --- |
| TypeScript typecheck | passed |
| Vitest model tests | 3 passed |
| Vite production build | passed (`dist` generated) |
| Playwright desktop | passed: template, add, drag, grid snap, resize, keyboard rotate/nudge, undo/redo, JSON export/import, PNG export, template switch and localStorage reload |
| Playwright mobile (390px) | passed: library drawer, blank room, same interaction/export flow |
| Playwright suite total | 3 passed, 1 intentional desktop skip for the mobile drawer-only case |
| npm audit | 0 high vulnerabilities |

Screenshots are captured from those runs:

- `docs/screenshots/deskcraft-desktop.png` — 1440px studio after template switch.
- `docs/screenshots/deskcraft-library-mobile.png` — 390px library drawer with the real SVG objects.
- `docs/screenshots/deskcraft-blank-mobile.png` — 390px blank-room state.
- `docs/screenshots/deskcraft-mobile.png` — 390px inspector view after a real selection flow.

The browser test uses fictional local layout data and only the browser's `localStorage`; it does not call a backend or mutate a remote service.
