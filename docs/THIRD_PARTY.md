# Third-party sources

Furniture illustrations, grid, templates and DeskCraft application code are original work in this repository, licensed under MIT. No external product photographs, generated screenshots, videos or room statistics are used.

Runtime libraries:

- React 19.3.1 and ReactDOM 19.3.1 — Meta Platforms, Inc. and affiliates; MIT. The original notices are retained in `public/licenses/react-MIT.txt` and `public/licenses/react-dom-MIT.txt`.
- Lucide React 1.87.0 — Lucide Icons and Contributors; ISC. The original notice is retained in `public/licenses/lucide-ISC.txt`. Icons are used for interface controls and the header mark.

System fonts are requested by family and are not redistributed. Google Fonts imports used in the initial prototype were removed; the app needs no font or image CDN. npm dependencies are pinned and the lockfile is committed. Tooling/dev dependency licenses are also retained in their npm packages; they are not bundled as application assets.

All README screenshots are captured by Playwright from the running DeskCraft application. Use `CAPTURE_EVIDENCE=1 npm run test:browser` to refresh them deliberately.
