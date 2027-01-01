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
- `schemas/repair-schema.json` & `src/types/repair.ts`: Schema `1.0.0` with `removedAtStep`, `liftVector`, `hingePivot`, `hingeAxis`, `hingeAngleDeg`, `slideVector`, `ribbonEntryDir`, step `partAnimations`, `referenceImageUrl`, and `isolatedBenchView`.
- `assets/models/spr001_parts.sculta`: Parametric Sculta source for 7 watertight Old 3DS XL (`SPR-001`) meshes calibrated to real iFixit `#25071` rear-view photos (63.5×38 mm centered-lower battery bay, rear-left SD slot/stylus, right-side Circle Pad cutout in front frame + PCB); `.glb`s live here and in `public/assets/models/`.
- `src/data/rigs/spr001-rig.ts`: Shared reusable `SPR-001` 3D rig (`buildSpr001Rig()`, `SPR001_MB_SCREW_XZ`, `SPR001_ANIM_PRESETS`) including extra sub-assemblies (SD card, L/R bumper brackets, outer blue upper lid cover, upper LCD, stereo speakers, camera flex, power/ABXY membranes, charging port).
- `src/data/seed-spr001-lower-lcd.ts`, `src/data/seed-spr001-suite.ts` & `src/data/seed-spr001-de.ts`: Complete library of **8 authentic Old Nintendo 3DS XL (SPR-001) guides** (Lower LCD `#25071`, Battery `#25068`, Circle Pad `#25074`, L/R Shoulder Buttons `#145933`, Wi-Fi & IR `#25078`, Motherboard `#25399`, Upper LCD `#25070`, Power/ABXY/Charging `#25069`) — all localized in DE (default) + EN.
- `src/utils/proceduralTextures.ts`: Cached PBR `CanvasTexture` maps (emerald `PWB/CPU/AU-C/SPR-01` PCB traces/test-grid/silkscreen/10 brass screw rings, authentic `SPR-003` battery label w/ blue Li-ion badge, realistic brushed-gold LCD backplate w/ white windows & serial text, Kapton flex, glossy LCD glass, translucent digitizer).
- `src/utils/stepPins.ts`: Deterministic 1-based pin index map syncing compact numbered 3D anchor pins (`1`, `2`, `3`…) with `InspectorPanel`.
- `src/components/Viewport3D.tsx`: Pivot-based hinge/book-fold & slide animations (Step 2 battery tilt + SD slide, Step 4 ~108° book-folded lower shell + dynamic curved L/R shoulder cables, Step 6 IR tilt + Wi-Fi pivot w/ dynamic green coax, Step 10 ~52° motherboard flip + dynamic underside hinge ribbon, Upper LCD Step 12 blue lid cover slide), detailed 3D PCB shields/IC pins/ZIF housings, beveled Step 7 corner bumpers, non-overlapping numbered anchor pins w/ hover-expand pills, bounding-box `CameraRig`.
- `src/components/InspectorPanel.tsx`: Synchronized numbered component/ribbon badges, collapsible `Referenzfoto`, warnings, magnetic screw mat, ribbon checklist.
- `src/components/Sidebar.tsx`: Collapsible device folders (`Old Nintendo 3DS XL (SPR-001)` -> 8 guides with difficulty badge, step & screw counts).
- `src/store/persistence.ts`: Non-destructive SQLite + localStorage seeding/upgrade for all 8 built-in SPR-001 guides preserving user-imported guides.
- `src/i18n/translations.ts`, `src/App.tsx`, `src/styles/workbench.css`, `src-tauri/src/lib.rs`.

## Sculta Export Command
- Always use CLI `npx -y -p sculta-3d sculta` (MCP `sculta` is sandboxed outside repo).
- `for part in spr001_battery_cover spr001_lower_shell spr001_front_frame spr001_battery spr001_motherboard spr001_lower_lcd spr001_upper_lid; do (cat assets/models/spr001_parts.sculta; echo ""; echo "export_target = ${part}") | npx -y -p sculta-3d sculta eval --strict --out "assets/models/${part}.glb"; done && cp assets/models/*.glb public/assets/models/`

## Current Verified State
- All 5 precision polish goals implemented & side-by-side browser QA verified (Lower LCD Steps 2, 4, 6, 7, 8, 10, 11 + Wi-Fi/IR Step 6 + Upper LCD Step 12 DE & EN; zero console errors):
  - Realistic pivot-based fold/tilt/slide animations with live dynamic L/R shoulder ribbons, Wi-Fi green coax, and underside hinge ribbon.
  - Exact rear-view spatial calibration against iFixit `#25071` photos (all 5 Step 8 ZIF connectors + true entry directions, 10 brass-ring MB screw coords, visible labeled Step 7 beveled corner bumpers, realistic brushed-gold LCD backside).
  - Compact non-overlapping numbered 3D anchor pins (`1..N`) with radially fanned leaders & hover-expand pills synced to `InspectorPanel`.
  - Reusable `spr001-rig.ts` powering 8 localized SPR-001 guides grouped in collapsible `Sidebar` folders; `npm run build` & `npm run tauri:build` verified green.
- Next optional ideas: code-split Three.js chunk, add a second console family rig (Switch Lite / Game Boy Advance SP), or add interactive 3D ZIF click-to-unlock.
