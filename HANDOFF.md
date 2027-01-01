# Tear3D Handoff

## Stack, Commands & Toolchain
- Stack: Tauri v2 + React 18 + TypeScript + Vite 6 + Three.js / `@react-three/fiber` + `@react-three/drei` + `lucide-react`; local SQLite (`rusqlite` bundled) + CORS-free HTTP/image bridge (`ureq`) + native macOS Terminal launcher (`osascript`).
- Repo: `/Users/paulrau/Desktop/Tear3D` (`origin`: `https://github.com/RainerWinkler889/Tear3D.git`, branch `main`).
- Commands: `npm run dev` (Vite web, port `1420`, localStorage fallback), `npm run build` (`tsc && vite build`), `npm run tauri:dev` (native macOS dev), `npm run tauri:build` (outputs `src-tauri/target/release/bundle/macos/Tear3D.app`).
- Verified binaries:
  - `node`: `/Users/paulrau/.nvm/versions/node/v20.20.2/bin/node` (v20.20.2)
  - `npm`: `/Users/paulrau/.nvm/versions/node/v20.20.2/bin/npm` (10.8.2)
  - `rustc` / `cargo`: `/Users/paulrau/.cargo/bin/{rustc,cargo}` (1.100.1)
  - `python3`: `/Library/Frameworks/Python.framework/Versions/3.13/bin/python3` (3.13.2; lacks certifi—use `curl` for HTTPS)
  - `gh`: `/opt/homebrew/bin/gh` (2.106.1, logged in as `RainerWinkler889`)

## File Map
- `src-tauri/src/lib.rs`: SQLite (`guides`, `progress`, `settings`), CORS-free `fetch_url` (configurable timeout), `fetch_image_base64` (pure-Rust Base64 for Vision-LLM), and `launch_local_llm_terminal` (probes `127.0.0.1:8080/v1/models` first, then opens macOS `Terminal.app` with Inkling 2 Mini `llama-server`).
- `src/store/localAi.ts` & `src/components/LocalAiBar.tsx`: Live auto-discovery polling `127.0.0.1:8080/v1/models` (llama-server/Inkling 2 Mini) & `127.0.0.1:11434/api/tags` (Ollama), 1-click "Inkling 2 Mini starten" button w/ 2s/90s startup polling, model selector dropdown, and collapsible launch-command settings popover (SQLite + localStorage persisted) w/ "Reset auf Inkling 2 Mini".
- `src/utils/deviceArchetypes.ts` & `src/components/ArchetypePartMesh.tsx`: 7 multi-layer PBR parametric 3D device archetypes (`laptop`, `smartphone`, `tablet`, `controller`, `handheld`, `console`, `generic_electronics`) + DE/EN deterministic spatial layout & edge-aligned screw distributor (replaces 3-slab placeholders, zero 3DS texture reuse).
- `src/adapters/ifixitAdapter.ts`: All-locale iFixit URL parser (`de.ifixit.com/Anleitung/...`, `fr.ifixit.com/Tutoriel/...`, `ifixit.com/Guide/...`, bare ID) fetching regional `?langid={sub}` API first (preserving native DE copy) with `www` fallback + per-step `referenceImageUrl`.
- `src/adapters/prompts.ts` & `src/adapters/localLlmAdapter.ts`: 2-stage Vision-LLM pipeline (`Stage 1` device blueprint + `Stage 2` batched 2-step `<=768px` Canvas-downscaled JPEG vision -> normalized `[u,v]` screws/connectors/pry points/actions), hardened `<think>` stripping & `reasoning_content` fallback, per-batch deterministic recovery, and `AbortSignal` cancel support.
- `src/components/ImportModal.tsx`: 1-click "URL -> 3D-Workbench" default flow with embedded `LocalAiBar`, Auto-3D Vision toggle, auto-disabled EN->DE translation toggle for native `de.ifixit.com` links, live progress bar + Cancel, and verified sample chips (`150895`, `166394`, `149070`).
- `src/data/rigs/spr001-rig.ts`, `seed-spr001-lower-lcd.ts`, `seed-spr001-suite.ts`, `seed-spr001-de.ts`: 8 localized Old Nintendo 3DS XL (`SPR-001`) guides with Sculta `.glb` meshes in `assets/models/` & `public/assets/models/`.
- `src/components/Viewport3D.tsx`: Action-gated animations (`shouldAnimateAction` keeps shells/boards flat on screw-only steps), Step 4 ~110° book-fold + dynamic L/R shoulder cables, Upper LCD Step 11 animated open clamshell bezel + 4 corner pads/screws facing camera, Step 12 two-phase parallel cover slide, Steps 13–14 detailed upper-lid cavity (L/R speakers, 3D slider, camera PCB, LCD backlight cutout, coiled hinge-barrel ribbon), plus `ArchetypePartMesh`.
- `src/components/InspectorPanel.tsx`, `Sidebar.tsx`, `StepScrubber.tsx`, `StepEditorDrawer.tsx`, `src/utils/proceduralTextures.ts`, `stepPins.ts`, `src/store/persistence.ts`, `src/i18n/translations.ts`, `src/App.tsx`, `src/styles/workbench.css`.

## Sculta Export Command
- `for part in spr001_battery_cover spr001_lower_shell spr001_front_frame spr001_battery spr001_motherboard spr001_lower_lcd spr001_upper_lid; do (cat assets/models/spr001_parts.sculta; echo ""; echo "export_target = ${part}") | npx -y -p sculta-3d sculta eval --strict --out "assets/models/${part}.glb"; done && cp assets/models/*.glb public/assets/models/`

## Current Verified State
- Browser QA verified (zero uncaught JS/JSON errors):
  - SPR-001 Lower LCD Step 3 stays closed/flat during 7-screw removal; Step 4 folds ~110° with dynamic L/R shoulder ribbons.
  - SPR-001 Upper 3D LCD Steps 11–14: Step 11 opens clamshell facing camera w/ 4 corner rubber pads + screws; Step 12 parallel-slides blue cover; Steps 13–14 show L/R speakers, 3D slider, camera PCB, backlight window & coiled right-hinge ribbon.
  - Header & ImportModal auto-detected live `Inkling-2-Mini-AD-IQ3_S · Vision` on `:8080` + Ollama on `:11434`, with settings popover & zero header overlap.
  - Live import of German MacBook Pro 14" (`de.ifixit.com/.../150895`) preserved native German copy, auto-disabled EN->DE translation, rendered multi-layer `laptop` PBR archetype (6-cell battery, dual fans, copper heatpipe, PCB, edge-aligned screws), and handled Vision-LLM progress + cancel cleanly.
- `npm run build` & `npm run tauri:build` verified green and pushed to `origin main`.
