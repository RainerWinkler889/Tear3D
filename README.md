# Tear3D

Local-first macOS interactive 3D electronics repair-guide workbench built with **Tauri v2**, **React**, **TypeScript**, **Vite**, and **Three.js / React Three Fiber**. Zero telemetry, no mandatory cloud or paid APIs, and local SQLite/JSON persistence.

## Architecture

### Hybrid 3D Assembly Engine (No Fake CAD)
Tear3D never hallucinates millimeter-exact CAD from 2D teardown photos. Instead, it uses a layered hybrid engine:
- **Schematic 3D Assembly (`assets/models/` + Procedural Primitives):** Watertight schematic device shells and module blocks generated with **Sculta** (`.glb` exported from `assets/models/spr001_parts.sculta`), paired with schema-driven procedural flex ribbons, color-coded ZIF latch bars (highlighting white-side vs. black-side flip edges), and length-coded 3D screws.
- **Interactive Controls:** Smooth exploded-view interpolation, per-step camera fly-to target, active-part highlight, Ghost/X-Ray mode for inactive layers, and click-to-inspect.
- **Optional Custom Mesh Import:** Drop in your own `.glb`, `.gltf`, `.stl`, or `.obj` mesh and anchor draggable 3D hotspot pins to any repair step using the built-in Editor (`TransformControls` + numeric XYZ nudging).

### Seed Demo: Old Nintendo 3DS XL (`SPR-001`, NOT New 3DS XL) — Lower LCD Replacement
Bundled out of the box using verified teardown sequence, screw counts/lengths, and ZIF latch cautions from [iFixit Guide #25071](https://www.ifixit.com/Guide/Nintendo+3DS+XL+Lower+LCD+Replacement/25071):
- **21 tracked color-coded screws** on the interactive Magnetic Screw Mat (`2× 4.2 mm` captive JIS #00, `6× 6.2 mm` lower case incl. 2 hidden under top rubber bumpers, `1× 2.3 mm` short cartridge-slot screw, `2× 7.5 mm` Circle Pad, `10× 3.0 mm` motherboard).
- **9 tracked flex ribbons & ZIF connectors** (L/R shoulder ribbons, Circle Pad, Volume board, top/bottom-right micro-ZIFs, white-side wide latches, black-stripe wide ribbon, and the underside upper-right hinge ribbon).
- **Reassembly Mode** reversing all 12 steps with per-screw/per-ribbon verification checklists and critical reminders (IR board orientation, loose Circle Pad washer, black-stripe ribbon layer, lower LCD rear Kapton insulation film).

### Data Schema & Multi-Source Importers
All guides normalize to [`schemas/repair-schema.json`](schemas/repair-schema.json):
- **iFixit Adapter:** Live public REST API v2 (`/api/2.0/guides/{id}`) via Tauri's CORS-free native HTTP command, plus offline JSON/HTML paste fallback.
- **Generic URL / Markdown / PDF-Text Adapter:** Import from Repair.wiki, ConsoleMods, service manuals, or local `.md`/`.txt`/`.pdf` text.
- **YouTube Notes Adapter:** Parse `mm:ss` / `hh:mm:ss` chapters or transcripts into timestamped repair steps with deep video links.
- **Optional Local LLM Hook:** Connect to local **Ollama** (`http://localhost:11434/api/chat`) or any **OpenAI-compatible** local endpoint (LM Studio, llama.cpp) to draft `repair-schema.json` for user review before saving.

## Prerequisites (macOS / Apple Silicon)
- Node.js 20+ & npm
- Rust & Cargo (`rustc`, `cargo`)
- Xcode Command Line Tools

## Setup & Run

```bash
# Install frontend dependencies
npm install

# Run web preview in browser (uses localStorage fallback)
npm run dev

# Run native macOS desktop app with SQLite persistence & CORS-free importers
npm run tauri:dev
```

## Production Build (macOS `.app`)

```bash
# Build frontend bundle (TypeScript check + Vite)
npm run build

# Build native macOS desktop app bundle (src-tauri/target/release/bundle/macos/Tear3D.app)
npm run tauri:build
```

## Regenerating Schematic 3D Assets (Optional, Sculta)

```bash
for part in spr001_battery_cover spr001_lower_shell spr001_front_frame spr001_battery spr001_motherboard spr001_lower_lcd spr001_upper_lid; do
  (cat assets/models/spr001_parts.sculta; echo ""; echo "export_target = ${part}") | npx -y -p sculta-3d sculta eval --strict --out "assets/models/${part}.glb"
done
cp assets/models/*.glb public/assets/models/
```
