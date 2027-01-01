# Tear3D Handoff

## Stack, Commands & Toolchain
- Stack: Tauri v2 + React 18 + TypeScript + Vite 6 + Three.js / `@react-three/fiber` + `@react-three/drei` + `lucide-react`; local SQLite (`rusqlite` bundled) + CORS-free HTTP/image bridge (`ureq`) + native macOS Terminal launcher (`osascript`).
- Repo: `/Users/paulrau/Desktop/Tear3D` (`origin`: `https://github.com/RainerWinkler889/Tear3D.git`, branch `main`).
- Commands: `npm run dev` (Vite web, port `1420`, dev `/__tear3d_img_proxy` + localStorage fallback), `npm run build` (`tsc && vite build`), `npm run tauri:dev`, `npm run tauri:build` (`src-tauri/target/release/bundle/macos/Tear3D.app`).
- Verified binaries: `node` v20.20.2 (`/Users/paulrau/.nvm/versions/node/v20.20.2/bin/node`), `npm` 10.8.2, `rustc`/`cargo` 1.100.1 (`/Users/paulrau/.cargo/bin`), `python3` 3.13.2, `gh` 2.106.1 (`RainerWinkler889`), `llama-server` (`/opt/homebrew/bin/llama-server`).

## File Map
- `src-tauri/src/lib.rs`: SQLite (`guides`, `progress`, `settings`), `fetch_url`, `fetch_image_base64`, and `launch_local_llm_terminal` (default Inkling 2 Mini command: `-c 8192 -np 1 -fa on --jinja --reasoning-effort none --no-reasoning-preserve`). Note: on llama.cpp 1.2.0, `--reasoning-budget 0` causes an infinite `<|message_model|><|content_thinking|><|end_message|>` loop on Inkling 2 Mini; `--reasoning-effort none` maps to Inkling's native Jinja `Thinking effort level: 0`.
- `src/store/localAi.ts` & `src/components/LocalAiBar.tsx`: Auto-discovers `:8080` (`llama-server`) & `:11434` (Ollama), 1-click Terminal launcher, auto-upgrades legacy launch cmds, and settings popover w/ 2 presets (`Inkling 2 Mini Vision (Standard)` & `Fast Text-JSON (Qwen 3B)`).
- `src/adapters/prompts.ts` & `src/adapters/localLlmAdapter.ts`: Replaced slow 28-photo batch loop with 1 fast text-only Global-Timeline LLM pass (`enhanceGuideWithGlobalTimelineLlm`, `enable_thinking: false`, `reasoning_effort: "none"`, `response_format: json_object` w/ HTTP 400 auto-retry, `max_tokens: 4096`, 55s timeout) + on-demand single-step Vision (`refineSingleStepWithVisionLlm`, `<=512px` JPEG, 45s timeout). Emits explicit UI diagnostics (`Globaler 3D-Plan: OK (Xs)` vs `Fallback aktiv (JSON abgeschnitten / Timeout)`).
- `src/utils/deviceArchetypes.ts` & `src/components/ArchetypePartMesh.tsx`: 7 PBR device archetypes + richer laptop sub-parts (`arch_laptop_ribbon_bat`, `arch_laptop_battery_bracket`, `arch_laptop_trackpad_flex`, `arch_laptop_trackpad_bracket`, glowing edge-clip markers on `pry_clips` steps, glowing pull-tab strips on `peel_adhesive` steps). Strict DE/EN screw-count parser (singular=1, no summary+breakdown double-count, ignores T3/T5/P5/PH00/mm, strict replacement never appends) and physical-causality `canRemovePartAtStep` guardrails.
- `src/adapters/ifixitAdapter.ts`: All-locale iFixit API v2 importer; routes all lines after `icon_reminder` / `"Um ... wieder einzubauen:"` into `reassemblyNotes` so reassembly bullets never leak into teardown step classification.
- `src/components/ImportModal.tsx`, `InspectorPanel.tsx`, `App.tsx`, `Viewport3D.tsx`, `vite.config.ts`, `src/store/persistence.ts`: 1-pass import flow + floating diagnostic toast banner; Inspector `"Positionen per Vision verfeinern"` button next to `Referenzfoto` persisting immediately to SQLite/localStorage; combined `AbortController` timeout fix in `smartFetch` + dev-only `/__tear3d_img_proxy`.
- `src/data/rigs/spr001-rig.ts`, `seed-spr001-*.ts`: 8 localized Old Nintendo 3DS XL (`SPR-001`) guides with Sculta `.glb` meshes in `assets/models/` & `public/assets/models/`.

## Sculta Export Command
- `for part in spr001_battery_cover spr001_lower_shell spr001_front_frame spr001_battery spr001_motherboard spr001_lower_lcd spr001_upper_lid; do (cat assets/models/spr001_parts.sculta; echo ""; echo "export_target = ${part}") | npx -y -p sculta-3d sculta eval --strict --out "assets/models/${part}.glb"; done && cp assets/models/*.glb public/assets/models/`

## Current Verified State
- Browser QA verified (zero JS/CORS errors) against German PS5 DualSense (`142053`) & MacBook Pro 14" (`150895`):
  - Local AI pill & settings popover presets verified; timeouts fire cleanly with explicit `Fallback aktiv (Timeout 55s / 45s)` diagnostics (no 25-min hangs or silent JSON truncation).
  - MacBook 14" (`150895`) screw mat strictly verified: Step 1 = 8 screws (4× 9.3mm + 4× 5mm), Step 10 = 2 (T3), Step 18 = 1 (T5), Step 20 = 10 (T5), Step 23 = 1 (T5).
  - Visual disassembly verified: Steps 3–5 keep bottom case seated w/ glowing clip markers; Step 6 lifts/removes bottom case; Steps 7–28 expose 6-cell battery, dual fans, heatpipe, logic board & sub-brackets; Step 25 highlights pull-tabs; Step 29 lifts/removes battery.
  - Step 18 `"Positionen per Vision verfeinern"` passed zero-CORS proxy (`HTTP 200`) and zero screw duplication.
- `npm run build` & `npm run tauri:build` green and pushed to `origin main`.
