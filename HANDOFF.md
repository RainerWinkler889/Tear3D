# Tear3D Handoff

## Stack, Commands & Toolchain
- Stack: Tauri v2 + React 18 + TypeScript + Vite 6 + Three.js / `@react-three/fiber` + `@react-three/drei` + `lucide-react`; local SQLite (`rusqlite` bundled) + CORS-free HTTP (`ureq`).
- Repo: `/Users/paulrau/Desktop/Tear3D` (`origin`: `https://github.com/RainerWinkler889/Tear3D.git`, branch `main`).
- Commands: `npm run dev` (Vite web, port `1420`, localStorage fallback), `npm run build` (`tsc && vite build`), `npm run tauri:dev` (native macOS dev), `npm run tauri:build` (outputs `src-tauri/target/release/bundle/macos/Tear3D.app`).
- Verified binaries:
  - `node`: `/Users/paulrau/.nvm/versions/node/v20.20.2/bin/node` (v20.20.2)
  - `npm`: `/Users/paulrau/.nvm/versions/node/v20.20.2/bin/npm` (10.8.2)
  - `rustc` / `cargo`: `/Users/paulrau/.cargo/bin/{rustc,cargo}` (1.100.1)
  - `python3`: `/Library/Frameworks/Python.framework/Versions/3.13/bin/python3` (3.13.2; lacks certifi—use `curl` for HTTPS)
  - `gh`: `/opt/homebrew/bin/gh` (2.106.1, logged in as `RainerWinkler889`)

## File Map
- `schemas/repair-schema.json`: Normalized JSON Schema (`1.0.0`) with part/screw `removedAtStep` + `liftVector`, step `referenceImageUrl` + `isolatedBenchView`.
- `assets/models/spr001_parts.sculta`: Parametric Sculta source for 7 watertight Old 3DS XL (`SPR-001`) parts; compiled `.glb`s live here and mirrored in `public/assets/models/`.
- `src/types/repair.ts`: TypeScript interfaces matching `repair-schema.json` plus runtime progress/tracker state.
- `src/i18n/translations.ts`: Lightweight DE/EN i18n dictionary (default `de`, persisted in `localStorage`) + `localizeGuide()`.
- `src/data/seed-spr001-lower-lcd.ts` & `src/data/seed-spr001-de.ts`: Seed MVP guide — Old 3DS XL (`SPR-001`, NOT New 3DS XL) Lower LCD Replacement (12 steps, 21 screws, 9 ribbons/ZIFs, 4 hotspots, `removedAtStep`/`liftVector`, iFixit `#25071` `referenceImageUrl`s, full DE + EN copy).
- `src/utils/proceduralTextures.ts`: Cached HTML5 `CanvasTexture` PBR maps (matte shell grain, `SPR-003` battery label, Nintendo `#0f4c3a` PCB traces/silkscreen/gold vias, glossy LCD glass, translucent digitizer + adhesive frame, amber Kapton flex, rubber Circle Pad disc, brushed metal).
- `src/store/persistence.ts`: Tauri IPC bridge (`list_guides`, `save_guide`, `delete_guide`, `load_progress`, `save_progress`, `fetch_url`) with browser fallback + auto-upgrade of stale seed guides.
- `src/adapters/`: `index.ts`, `ifixitAdapter.ts` (extracts `media.data[0].medium` → `referenceImageUrl`), `genericAdapter.ts`, `youtubeAdapter.ts`, `localLlmAdapter.ts`.
- `src/components/Viewport3D.tsx`: Progressive disassembly (`removedAtStep < N` hidden or toggleable 6% ghost, `=== N` animated lift/unscrew + `<Edges>` outline + directional arrow), bounding-box `CameraRig` (`Auto-Focus`, safe `minDistance`, `Reset View (R)`, instant manual cancel), layered PBR sub-assemblies, offline `<Environment>` `<Lightformer>` studio + `<ContactShadows>`, current-step-only pill labels (`Labels` toggle).
- `src/components/InspectorPanel.tsx`: Localized instructions, collapsible `Referenzfoto` card (gracefully hidden if offline), warnings, tools, magnetic screw mat, ribbon checklist, sources.
- `src/components/{Sidebar,StepScrubber,StepEditorDrawer,ImportModal}.tsx` & `src/App.tsx`: Top header with `DE | EN` switcher, step change clears stale selection, `ArrowLeft`/`ArrowRight`/`R` shortcuts.
- `src/styles/workbench.css`: Dark electronics-workbench theme, top bar, 3D pill badges, collapsible photo card.
- `src-tauri/src/lib.rs` & `src-tauri/tauri.conf.json`: SQLite (`tear3d.sqlite3`), CORS-free `fetch_url` (`ureq`), macOS `.app` bundle config.

## Sculta Usage & Export Command
- MCP `sculta` is sandboxed outside this repo; always use CLI `npx -y -p sculta-3d sculta`.
- Coordinates: Sculta Z-up (`mm`, `+Y` = top edge: hinge, cart slot, L/R shoulders) → glTF Y-up (`m`, `x'=x, y'=z, z'=-y`); `meshScale: 100` maps meters → cm.
- Export all 7 parts (watertight `WT=ok NM=0 B=0`):
  - `for part in spr001_battery_cover spr001_lower_shell spr001_front_frame spr001_battery spr001_motherboard spr001_lower_lcd spr001_upper_lid; do (cat assets/models/spr001_parts.sculta; echo ""; echo "export_target = ${part}") | npx -y -p sculta-3d sculta eval --strict --out "assets/models/${part}.glb"; done && cp assets/models/*.glb public/assets/models/`

## Current Verified State
- All 4 previous P0 gaps resolved & visually verified in browser (Steps 1, 2, 6, 9, 12; zero console/network errors):
  - Progressive disassembly hides prior layers cleanly (optional 6% `Entfernte Teile` ghost toggle OFF by default); Step 12 isolates face-up LCD + rising translucent Touch Digitizer.
  - Bounding-box camera framing (~55–65% viewport height, safe `minDistance`, `Auto-Focus` toggle, `Reset View (R)`).
  - True PBR materials + procedural textures + `<Edges>` outlines (no solid orange wash); realistic JIS #00 screws & amber Kapton ZIF cables.
  - German default UI + instant `DE | EN` top-header toggle + collapsible iFixit `#25071` `Referenzfoto` preview card.
- Next optional ideas: code-split Three.js bundle chunk, add more seeded consoles (Switch Lite / Steam Deck), or interactive ZIF click-to-toggle in 3D.
