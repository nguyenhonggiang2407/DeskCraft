# DeskCraft

DeskCraft is a small, local-first 2D workspace planner. It turns the question “what should this corner feel like?” into a tactile layout exercise: choose a room, add furniture, drag it onto a 20px grid, then save or share the resulting JSON/PNG.

**[Try the live demo](https://nguyenhonggiang2407.github.io/DeskCraft/)** · **[View the source](https://github.com/nguyenhonggiang2407/DeskCraft)**

![DeskCraft workspace canvas](docs/screenshots/deskcraft-desktop.png)

| Desktop studio | Mobile library drawer | Mobile blank room |
| --- | --- | --- |
| ![Desktop](docs/screenshots/deskcraft-desktop.png) | ![Library](docs/screenshots/deskcraft-library-mobile.png) | ![Blank room](docs/screenshots/deskcraft-blank-mobile.png) |

## What is here

- Two starting layouts plus a blank room.
- Desk, chair, shelf, plant and lamp library with filters.
- Pointer/touch drag, 20px snapping, rotation, resize, rename, duplicate and delete.
- Collision and room-boundary warnings with a short explanation.
- Local autosave, JSON import/export and SVG-to-PNG export.
- Undo/redo history and keyboard controls: arrows nudge, `Shift + arrows` snap, `R` rotates and `Delete` removes.
- Responsive mobile drawers for the library and inspector.
- Short transitions with `prefers-reduced-motion` support.

This first version deliberately has no backend. Layouts stay in the current browser through `localStorage`; JSON is the portable format. There are no external product photos or invented occupancy metrics—the objects are simple SVG shapes created in the app.

## Run locally

```bash
npm ci
npm run dev
```

Open the URL printed by Vite. The quality checks are:

```bash
npm run typecheck
npm test
npm run build
npx playwright install --with-deps chromium
npm run test:browser
```

GitHub Actions runs the same checks and deploys `dist` to GitHub Pages on every `main` push.

The first local acceptance run passed typecheck, 3 Vitest model tests, the Vite build, 3 Playwright cases across desktop/390px mobile, and npm audit with 0 high vulnerabilities. See the [verification record](docs/VERIFICATION.md) and the checked-in [real run screenshots](docs/screenshots/).

## Interaction notes

Select an object to reveal the inspector. Dragging releases onto the nearest grid point. A red dashed outline means the object is outside the room or overlaps another object; move it until the green selection outline returns. On a phone, use the two header buttons to open the library and inspector drawers.

## Portfolio evidence

The screenshots in `docs/screenshots` are captured from the running app by Playwright. Test evidence and the final commit are linked from the GitHub Actions run after publication.

## Limits

The canvas is intentionally 2D and local-only. It does not calculate real ergonomics, room dimensions, material cost, or collision-free automatic rearrangement. PNG export captures the room board; browser storage can be cleared by the user or browser settings.

## License

MIT. See [LICENSE](LICENSE).
