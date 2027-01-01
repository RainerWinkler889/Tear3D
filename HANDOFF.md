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
- `schemas/repair-schema.json`: Normalized JSON Schema (`1.0.0`) for devices, schematic parts, screws, hotspots, steps, and sources.
- `assets/models/spr001_parts.sculta`: Parametric Sculta source for 7 schematic Old 3DS XL (`SPR-001`) parts; compiled `.glb`s live here and mirrored in `public/assets/models/`.
- `src/types/repair.ts`: TypeScript interfaces matching `repair-schema.json` plus runtime progress/tracker state.
- `src/data/seed-spr001-lower-lcd.ts`: Seed MVP guide — Old 3DS XL (`SPR-001`, NOT New 3DS XL) Lower LCD Replacement (12 steps, 21 screws, 9 ribbons/ZIFs, 4 hotspots).
- `src/store/persistence.ts`: Tauri IPC bridge (`list_guides`, `save_guide`, `delete_guide`, `load_progress`, `save_progress`, `fetch_url`) with browser `localStorage`/`fetch` fallback.
- `src/adapters/index.ts`: Normalization helpers, default schematic parts, regex tool/screw/warning extractors.
- `src/adapters/ifixitAdapter.ts`: Live iFixit REST API v2 (`/api/2.0/guides/{id}`) importer + offline JSON/HTML paste fallback.
- `src/adapters/genericAdapter.ts`: URL/Markdown/PDF-text importer (Repair.wiki, ConsoleMods, manuals).
- `src/adapters/youtubeAdapter.ts`: YouTube URL + timestamp/transcript parser with deep `?t=` links.
- `src/adapters/localLlmAdapter.ts`: Optional Ollama (`/api/chat`) / OpenAI-compatible (`/v1/chat/completions`) draft converter.
- `src/components/Viewport3D.tsx`: Hybrid R3F scene (Sculta `.glb` + procedural ZIF/ribbons/screws, explosion lerp, `CameraRig`, X-Ray, custom `.glb/.gltf/.stl/.obj` loader, `TransformControls`).
- `src/components/Sidebar.tsx`: Device/guide library, New/Import trigger, JSON export, local storage indicator.
- `src/components/InspectorPanel.tsx`: Step instructions, cautions, tools, magnetic screw-mat tracker, ribbon checklist, sources.
- `src/components/StepScrubber.tsx`: Bottom step timeline + Reassembly Mode toggle.
- `src/components/StepEditorDrawer.tsx`: Edit step notes/tools, add/delete/nudge 3D hotspot pins and parts.
- `src/components/ImportModal.tsx`: Native `<dialog>` multi-source import modal (iFixit, URL/MD/PDF, YouTube, Local LLM, JSON).
- `src/App.tsx`: Root state orchestration, step reversal in Reassembly Mode, `ArrowLeft`/`ArrowRight` shortcuts.
- `src/styles/workbench.css`: Dark electronics-workbench theme & layout.
- `src-tauri/src/lib.rs`: SQLite init (`app_data_dir()/tear3d.sqlite3`, tables `guides` & `progress`) + `fetch_url` (`ureq`, 20s timeout, GET/POST).
- `src-tauri/tauri.conf.json`: Tauri v2 window config, `csp: null`, macOS `.app` bundling, icons under `src-tauri/icons/`.

## Sculta Usage, Quirks & Export Commands
- MCP server `sculta` (`eval`/`export`) is sandboxed to `--root /Users/paulrau/Desktop/Roblox Game/IdleMinerTycoon3D`; do NOT write outside it. Use CLI `npx -y -p sculta-3d sculta` inside this repo instead.
- CLI quirk: `--part` flag does NOT exist; without `--scene`, `sculta eval` exports only the **last assigned part**. Pipe a trailing `export_target = <part>` line to export individual parts.
- Coordinates: Sculta is Z-up in `units("mm")` (`box`, `fillet2d`, `extrude2d`, `align(z, center, 0)`); exported `.glb` is glTF Y-up in **meters** (`x' = x, y' = z, z' = -y`). In `Viewport3D.tsx`, `meshScale: 100` maps meters → cm (1 Three.js unit = 1 cm; 156 mm width = `15.6` units).
- Working export command (all 7 parts, watertight `WT=ok NM=0 B=0`):
  - `for part in spr001_battery_cover spr001_lower_shell spr001_front_frame spr001_battery spr001_motherboard spr001_lower_lcd spr001_upper_lid; do (cat assets/models/spr001_parts.sculta; echo ""; echo "export_target = ${part}") | npx -y -p sculta-3d sculta eval --strict --out "assets/models/${part}.glb"; done && cp assets/models/*.glb public/assets/models/`

## Data & API Notes
- Live iFixit REST API v2 works without auth: `https://www.ifixit.com/api/2.0/guides/25071` (Old Nintendo 3DS XL Lower LCD Replacement; 26 raw steps condensed to 12 workbench steps; prerequisites `#25068`, `#25074`, `#25078`, `#25399`).
- Verified `SPR-001` screw counts from `#25071`: `2× 4.2 mm` captive JIS #00 (back cover), `6× 6.2 mm` PH00 (lower case, 2 under top rubber bumpers), `1× 2.3 mm` PH00 (above cart slot), `2× 7.5 mm` PH00 (Circle Pad), `10× 3.0 mm` PH00 (motherboard).
- ZIF cautions from `#25071`: wide latches lift from **white side**, black-stripe wide ribbon lifts from **black side** (goes on upper side on reassembly), underside upper-right motherboard ribbon lifts from **white side**, IR board orientation critical, lower LCD rear Kapton insulation required.
- `lib.rs` `fetch_url` bypasses WebView CORS for iFixit, generic URLs, and local Ollama/LM Studio endpoints; returns `{ status, body, content_type }` even on HTTP error status codes.

## Known Bugs & Gaps (Next Session Priorities)
- Removed parts stay visible: `Viewport3D.tsx` renders `removedPartIds` lifted with `opacity: 0.14` instead of hiding them (or providing a hide/ghost toggle), cluttering deeper steps.
- Camera clips too close: `OrbitControls` (`minDistance={3.5}`) + `near: 0.1` and tight `cameraPose` distances on steps like `step_10_mb_flip_underside` / `step_12_separate_digitizer` can clip meshes or sit too close when exploded.
- Flat orange selection look: `SchematicGlbMesh` & procedural parts tint the whole material with uniform `#f59e0b` emissive (`0.42`), washing out shading; needs crisp edge outline / rim highlight or fresnel selection pass.
- English-only UI: All labels, HUD badges, warnings, and seed guide strings are hardcoded in English with no i18n layer.
