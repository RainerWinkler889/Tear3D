import {
  HotspotPin,
  PartAnimationConfig,
  RepairGuide,
  RepairPart,
  RepairScrew,
  RepairStep,
  Vec3,
} from '../types/repair';

export type DeviceArchetype =
  | 'laptop'
  | 'smartphone'
  | 'tablet'
  | 'controller'
  | 'handheld'
  | 'console'
  | 'generic_electronics';

export type ScrewZone =
  | 'back_edge'
  | 'front_edge'
  | 'left_edge'
  | 'right_edge'
  | 'center_board'
  | 'battery_connector'
  | 'trackpad_bracket'
  | 'corners';

export type StepActionType =
  | 'unscrew'
  | 'pry_clips'
  | 'unplug_cable'
  | 'remove_bracket'
  | 'peel_adhesive'
  | 'lift_part'
  | 'flip_device'
  | 'info_only';

export interface ScrewGroupSpec {
  count: number;
  lengthMm?: number;
  driver?: string;
  zone?: ScrewZone;
}

export interface ArchetypeBuildOptions {
  chassisColor?: string;
  aspectRatio?: number;
  locale?: 'de' | 'en';
}

export interface ArchetypeDims {
  width: number;
  depth: number;
  topY: number;
}

export function detectDeviceArchetype(
  deviceName = '',
  title = '',
  category = ''
): DeviceArchetype {
  const text = `${deviceName} ${title} ${category}`.toLowerCase();

  if (
    /(macbook|thinkpad|ideapad|xps\s*\d|laptop|notebook|ultrabook|chromebook|surface\s+laptop|framework\s+\d|zenbook|vivobook|elitebook|probook|pavilion|inspiron|latitude|matebook|razer\s+blade|spectre|envy|legion\s+\d|rog\s+zephyrus|macbook\s+air|macbook\s+pro)/.test(
      text
    )
  ) {
    return 'laptop';
  }
  if (
    /(ipad|galaxy\s+tab|surface\s+pro|surface\s+go|tablet|kindle|fire\s+hd|xiaomi\s+pad|lenovo\s+tab|pixel\s+tablet)/.test(
      text
    )
  ) {
    return 'tablet';
  }
  if (
    /(iphone|galaxy\s+[sazm]\d|pixel\s*\d|smartphone|handy|oneplus|xiaomi|redmi|poco|xperia|fairphone|nothing\s+phone|huawei\s+[pm]\d|motorola|moto\s+g|nokia\s+\d|oppo|vivo|realme)/.test(
      text
    )
  ) {
    return 'smartphone';
  }
  if (
    /(dualsense|dualshock|joy-?con|xbox\s+(?:one|series|elite|wireless)?\s*controller|pro\s+controller|gamepad|controller|scuf|8bitdo)/.test(
      text
    )
  ) {
    return 'controller';
  }
  if (
    /(steam\s+deck|nintendo\s+switch|switch\s+lite|switch\s+oled|rog\s+ally|legion\s+go|game\s*boy|gba|psp|ps\s*vita|3ds|2ds|dsi|ds\s+lite|handheld|game\s+gear|retroid|anbernic|ayaneo|playdate)/.test(
      text
    )
  ) {
    return 'handheld';
  }
  if (
    /(playstation|ps5|ps4|ps3|ps2|xbox\s+(?:series|one|360)|nintendo\s+(?:wii|64|gamecube|snes|nes)|dreamcast|saturn|genesis|mega\s+drive|mac\s+mini|mac\s+studio|apple\s+tv|console|konsole)/.test(
      text
    )
  ) {
    return 'console';
  }
  return 'generic_electronics';
}

export function detectTextLanguage(text: string): 'de' | 'en' {
  const lower = text.toLowerCase();
  const deHits = (
    lower.match(
      /\b(schraube|schrauben|akku|gehäuse|bodenplatte|entfernen|abheben|lösen|vorsichtig|flachbandkabel|stecker|kante|scharnier|werkzeug|anleitung|tauschen|ersetzen|rückseite|öffnen|umdrehen)\b/g
    ) ?? []
  ).length;
  const enHits = (
    lower.match(
      /\b(screw|screws|battery|case|bottom|remove|lift|disconnect|carefully|ribbon|cable|connector|edge|hinge|tool|guide|replace|replacement|back|open|flip)\b/g
    ) ?? []
  ).length;
  return deHits >= Math.max(2, enHits) ? 'de' : 'en';
}

export function getArchetypeDimensions(
  archetype: DeviceArchetype,
  aspectRatio?: number
): ArchetypeDims {
  const clampRatio = (r: number, min: number, max: number) =>
    Math.max(min, Math.min(max, r));

  switch (archetype) {
    case 'laptop': {
      const ratio = clampRatio(aspectRatio ?? 1.44, 1.25, 1.65);
      const width = 18.2;
      return { width, depth: Number((width / ratio).toFixed(2)), topY: 1.08 };
    }
    case 'smartphone': {
      const ratio = clampRatio(aspectRatio ?? 0.5, 0.44, 0.6);
      const depth = 15.6;
      return { width: Number((depth * ratio).toFixed(2)), depth, topY: 0.96 };
    }
    case 'tablet': {
      const ratio = clampRatio(aspectRatio ?? 1.38, 1.2, 1.6);
      const width = 17.2;
      return { width, depth: Number((width / ratio).toFixed(2)), topY: 0.98 };
    }
    case 'controller':
      return { width: 15.4, depth: 10.6, topY: 1.35 };
    case 'handheld':
      return { width: 17.6, depth: 8.6, topY: 1.25 };
    case 'console':
      return { width: 16.4, depth: 13.8, topY: 1.75 };
    default:
      return { width: 14.8, depth: 9.8, topY: 1.25 };
  }
}

export function buildArchetypeParts(
  archetype: DeviceArchetype,
  options?: ArchetypeBuildOptions
): RepairPart[] {
  const isDe = options?.locale === 'de';
  const dims = getArchetypeDimensions(archetype, options?.aspectRatio);
  const w = dims.width;
  const d = dims.depth;

  if (archetype === 'laptop') {
    const shellCol = options?.chassisColor || '#4b5563'; // space-grey / silver aluminum
    const coverCol = options?.chassisColor || '#525c6b';
    return [
      {
        id: 'arch_laptop_lid',
        name: isDe ? 'Display-Deckel & Scharnier' : 'Display Lid & Hinge Assembly',
        kind: 'lcd',
        layer: 0,
        removedAtStep: 99,
        liftVector: [0, -1.2, -0.4],
        position: [0, -0.68, -0.1],
        explodedOffset: [0, -1.8, -0.5],
        size: [w, 0.34, d],
        color: shellCol,
        metalness: 0.72,
        roughness: 0.28,
        description: isDe
          ? 'Aluminium-Displaydeckel mit integriertem Scharnier an der Hinterkante (-Z).'
          : 'Brushed aluminum display lid attached along the rear hinge edge (-Z).',
        schematicNote: 'archetype:laptop:lid',
      },
      {
        id: 'arch_laptop_chassis',
        name: isDe ? 'Aluminium-Unibody-Topcase & Tastatur' : 'Aluminum Unibody Top Case & Keyboard',
        kind: 'shell',
        layer: 1,
        removedAtStep: 99,
        liftVector: [0, -0.5, 0],
        position: [0, -0.16, 0],
        explodedOffset: [0, -0.65, 0],
        size: [w, 0.52, d],
        color: shellCol,
        metalness: 0.7,
        roughness: 0.3,
        description: isDe
          ? 'Gefrästes Unibody-Chassis (Gerät liegt mit dem Gehäuseboden nach oben auf der Werkbank).'
          : 'CNC-milled aluminum unibody housing resting upside-down on the bench.',
        schematicNote: 'archetype:laptop:chassis',
      },
      {
        id: 'arch_laptop_trackpad',
        name: isDe ? 'Glas-Trackpad-Modul' : 'Glass Force-Touch Trackpad',
        kind: 'module',
        layer: 2,
        removedAtStep: 99,
        liftVector: [0, 1.3, 0.2],
        position: [0, 0.2, d * 0.28],
        explodedOffset: [0, 0.9, 0.4],
        size: [w * 0.34, 0.16, d * 0.34],
        color: '#2b3444',
        metalness: 0.35,
        roughness: 0.14,
        description: isDe
          ? 'Force-Touch-Glastrackpad mittig an der Vorderkante (+Z) unter dem Akku.'
          : 'Glass Force-Touch trackpad centered along the front edge (+Z).',
        schematicNote: 'archetype:laptop:trackpad',
      },
      {
        id: 'arch_laptop_speakers',
        name: isDe ? 'Stereo-Lautsprecher (Links & Rechts)' : 'Left & Right Stereo Speaker Modules',
        kind: 'module',
        layer: 2,
        removedAtStep: 99,
        liftVector: [0, 1.35, 0],
        position: [0, 0.28, d * 0.14],
        explodedOffset: [0, 1.3, 0],
        size: [w * 0.9, 0.34, d * 0.52],
        color: '#1b212c',
        metalness: 0.2,
        roughness: 0.58,
        description: isDe
          ? 'Linkes und rechtes Lautsprechergehäuse entlang der Außenkanten.'
          : 'Left and right acoustic speaker chambers flanking the battery.',
        schematicNote: 'archetype:laptop:speakers',
      },
      {
        id: 'arch_laptop_battery',
        name: isDe ? 'Mehrzellen-Li-Po-Akku & Klebestreifen' : 'Multi-Cell Li-Po Battery & Pull Tabs',
        kind: 'battery',
        layer: 3,
        removedAtStep: 99,
        liftVector: [0, 2.8, 0.4],
        position: [0, 0.34, d * 0.16],
        explodedOffset: [0, 2.25, 0.3],
        size: [w * 0.72, 0.36, d * 0.5],
        color: '#161b24',
        metalness: 0.12,
        roughness: 0.55,
        fragile: true,
        description: isDe
          ? 'Mattschwarzer Mehrzellen-Akku mit weißen Klebe-Ziehstreifen und zentralem BMU-Flachbandkabel.'
          : 'Matte-black multi-cell battery pack secured with white stretch-release adhesive pull tabs.',
        schematicNote: 'archetype:laptop:battery',
      },
      {
        id: 'arch_laptop_pcb',
        name: isDe ? 'Hauptplatine (Logic Board) & Heatpipe' : 'Main Logic Board PCB & Heatpipe',
        kind: 'pcb',
        layer: 4,
        removedAtStep: 99,
        liftVector: [0, 1.5, -0.2],
        position: [0, 0.32, -d * 0.24],
        explodedOffset: [0, 1.75, -0.25],
        size: [w * 0.88, 0.22, d * 0.34],
        color: '#11161f',
        metalness: 0.22,
        roughness: 0.34,
        fragile: true,
        description: isDe
          ? 'Schwarze Logic-Board-Platine im oberen Bereich mit SoC-Kühlkörper, Kupfer-Heatpipe und USB-C-Ports.'
          : 'Matte-black logic board PCB with processor die, copper heatpipe, and side I/O ports.',
        schematicNote: 'archetype:laptop:pcb',
      },
      {
        id: 'arch_laptop_fans',
        name: isDe ? 'Doppel-Kühllüfter (Links & Rechts)' : 'Dual Radial Cooling Fans (L & R)',
        kind: 'module',
        layer: 4,
        removedAtStep: 99,
        liftVector: [0, 1.45, -0.15],
        position: [0, 0.38, -d * 0.26],
        explodedOffset: [0, 2.35, -0.2],
        size: [w * 0.78, 0.34, d * 0.28],
        color: '#1e2430',
        metalness: 0.48,
        roughness: 0.34,
        description: isDe
          ? 'Zwei flache Radiallüfter links und rechts neben dem Kühlkörper an der Scharnierkante.'
          : 'Dual turbine blower fans flanking the central copper heatsink along the hinge edge.',
        schematicNote: 'archetype:laptop:fans',
      },
      {
        id: 'arch_laptop_ribbon_bat',
        name: isDe ? 'Akku-Datenkabel (BMU-Flex)' : 'Battery BMU Data Flex Cable',
        kind: 'zif',
        layer: 4,
        removedAtStep: 99,
        liftVector: [0, 0.9, 0],
        position: [-0.95, 0.52, -d * 0.06],
        explodedOffset: [-0.2, 2.0, 0],
        size: [1.55, 0.08, 0.72],
        color: '#d97706',
        latchSide: 'flip-up',
        ribbonEntryDir: 'bottom',
        fragile: true,
        description: isDe
          ? 'Schmales Akku-Datenkabel (BMU) zwischen Akkuplatine und Logic Board mit ZIF-Sicherungsbügel.'
          : 'Narrow Battery Management Unit (BMU) data flex cable with flip-up ZIF latch.',
        schematicNote: 'archetype:laptop:ribbon_bat',
      },
      {
        id: 'arch_laptop_battery_bracket',
        name: isDe ? 'Akkustecker & Akkuplatine (BMU-Abdeckung)' : 'Battery Power Connector & BMU Board',
        kind: 'module',
        layer: 4,
        removedAtStep: 99,
        liftVector: [0, 1.05, 0],
        position: [0.35, 0.5, -d * 0.05],
        explodedOffset: [0.1, 2.15, 0],
        size: [1.95, 0.16, 1.05],
        color: '#1f2937',
        metalness: 0.62,
        roughness: 0.3,
        fragile: true,
        description: isDe
          ? 'Zentraler Akkustecker mit Breitkopfschraube und kleiner BMU-Akkuplatine zwischen Akku und Logic Board.'
          : 'Central battery power connector with wide-head screw and BMU daughterboard.',
        schematicNote: 'archetype:laptop:battery_bracket',
      },
      {
        id: 'arch_laptop_trackpad_flex',
        name: isDe ? 'Trackpad-Flachbandkabel' : 'Trackpad Press-Fit Flex Cable',
        kind: 'zif',
        layer: 4,
        removedAtStep: 99,
        liftVector: [0, 0.88, 0.1],
        position: [1.75, 0.51, d * 0.03],
        explodedOffset: [0.3, 1.95, 0.15],
        size: [1.35, 0.07, 1.25],
        color: '#b45309',
        latchSide: 'press-fit',
        ribbonEntryDir: 'bottom',
        fragile: true,
        description: isDe
          ? 'Trackpad-Flachbandkabel mit Druckstecker (Press-fit) am Logic Board.'
          : 'Trackpad flex cable with press-fit board connector.',
        schematicNote: 'archetype:laptop:trackpad_flex',
      },
      {
        id: 'arch_laptop_trackpad_bracket',
        name: isDe ? 'Halterung des Trackpadkabels (Metallbügel)' : 'Trackpad Cable Retainer Bracket',
        kind: 'module',
        layer: 4,
        removedAtStep: 99,
        liftVector: [0, 1.15, 0],
        position: [1.75, 0.58, -d * 0.03],
        explodedOffset: [0.35, 2.35, 0],
        size: [1.55, 0.12, 0.68],
        color: '#94a3b8',
        metalness: 0.86,
        roughness: 0.24,
        description: isDe
          ? 'Kleiner Metallbügel über dem Trackpadkabel-Stecker, gesichert mit zwei Torx-T3-Schrauben.'
          : 'Small machined steel retainer cowling over the trackpad flex connector secured by two T3 screws.',
        schematicNote: 'archetype:laptop:trackpad_bracket',
      },
      {
        id: 'arch_laptop_bottom_plate',
        name: isDe ? 'Aluminium-Gehäuseboden (Bodenplatte)' : 'Aluminum Bottom Case Plate',
        kind: 'shell',
        layer: 5,
        removedAtStep: 99,
        liftVector: [0, 3.2, 0.5],
        position: [0, 0.82, 0],
        explodedOffset: [0, 4.4, 0],
        size: [w * 0.99, 0.2, d * 0.99],
        color: coverCol,
        metalness: 0.74,
        roughness: 0.26,
        description: isDe
          ? 'Abnehmbare Aluminium-Bodenplatte mit 4 Gummifüßen, Pentalobe-Schrauben und verdeckten Halteclips.'
          : 'Removable brushed aluminum bottom plate with 4 rubber feet and recessed edge retention clips.',
        schematicNote: 'archetype:laptop:bottom_plate',
      },
    ];
  }

  if (archetype === 'smartphone') {
    const shellCol = options?.chassisColor || '#334155';
    return [
      {
        id: 'arch_phone_display',
        name: isDe ? 'OLED-/LCD-Display-Einheit' : 'Front Glass OLED/LCD Display Assembly',
        kind: 'lcd',
        layer: 1,
        removedAtStep: 99,
        liftVector: [0, -1.4, 0],
        position: [0, -0.34, 0],
        explodedOffset: [0, -1.5, 0],
        size: [w, 0.24, d],
        color: '#0f172a',
        metalness: 0.3,
        roughness: 0.08,
        fragile: true,
        schematicNote: 'archetype:smartphone:display',
      },
      {
        id: 'arch_phone_midframe',
        name: isDe ? 'Metall-Mittelrahmen' : 'Anodized Metal Mid-Frame',
        kind: 'shell',
        layer: 2,
        removedAtStep: 99,
        liftVector: [0, 0.2, 0],
        position: [0, 0.02, 0],
        explodedOffset: [0, 0, 0],
        size: [w, 0.42, d],
        color: shellCol,
        metalness: 0.74,
        roughness: 0.28,
        schematicNote: 'archetype:smartphone:midframe',
      },
      {
        id: 'arch_phone_battery',
        name: isDe ? 'Li-Ion-Akku & Klebestreifen' : 'Li-Ion Battery Pack & Pull Tabs',
        kind: 'battery',
        layer: 3,
        removedAtStep: 99,
        liftVector: [0, 1.5, 0],
        position: [-w * 0.14, 0.26, d * 0.06],
        explodedOffset: [-0.3, 1.9, 0.1],
        size: [w * 0.56, 0.3, d * 0.52],
        color: '#171c26',
        metalness: 0.14,
        roughness: 0.5,
        fragile: true,
        schematicNote: 'archetype:smartphone:battery',
      },
      {
        id: 'arch_phone_pcb',
        name: isDe ? 'Hauptplatine & Kameramodul' : 'Logic Board & Camera Island Module',
        kind: 'pcb',
        layer: 4,
        removedAtStep: 99,
        liftVector: [0, 1.55, -0.2],
        position: [w * 0.14, 0.28, -d * 0.24],
        explodedOffset: [0.35, 2.35, -0.2],
        size: [w * 0.62, 0.24, d * 0.4],
        color: '#121822',
        metalness: 0.25,
        roughness: 0.35,
        fragile: true,
        schematicNote: 'archetype:smartphone:pcb',
      },
      {
        id: 'arch_phone_bottom_mod',
        name: isDe ? 'Lautsprecher-, Vibrations- & USB-C-Modul' : 'Speaker, Haptic Engine & USB-C Module',
        kind: 'module',
        layer: 3,
        removedAtStep: 99,
        liftVector: [0, 1.3, 0.3],
        position: [0, 0.26, d * 0.38],
        explodedOffset: [0, 1.75, 0.45],
        size: [w * 0.84, 0.26, d * 0.15],
        color: '#222a38',
        metalness: 0.3,
        roughness: 0.42,
        schematicNote: 'archetype:smartphone:bottom_mod',
      },
      {
        id: 'arch_phone_ribbon',
        name: isDe ? 'Akku- & Display-Flexkabel' : 'Battery & Display Flex Connectors',
        kind: 'zif',
        layer: 4,
        removedAtStep: 99,
        liftVector: [0, 0.85, 0],
        position: [w * 0.18, 0.44, 0.1],
        explodedOffset: [0.35, 2.1, 0],
        size: [1.1, 0.08, 0.72],
        color: '#d97706',
        latchSide: 'flip-up',
        fragile: true,
        schematicNote: 'archetype:smartphone:ribbon',
      },
      {
        id: 'arch_phone_back_glass',
        name: isDe ? 'Rückglas-Abdeckung' : 'Rear Glass Back Cover',
        kind: 'shell',
        layer: 5,
        removedAtStep: 99,
        liftVector: [0, 2.0, 0],
        position: [0, 0.68, 0],
        explodedOffset: [0, 4.1, 0],
        size: [w * 0.99, 0.18, d * 0.99],
        color: shellCol,
        metalness: 0.45,
        roughness: 0.18,
        schematicNote: 'archetype:smartphone:back_glass',
      },
    ];
  }

  if (archetype === 'tablet') {
    const shellCol = options?.chassisColor || '#475569';
    return [
      {
        id: 'arch_tablet_shell',
        name: isDe ? 'Aluminium-Rückgehäuse' : 'Aluminum Unibody Rear Housing',
        kind: 'shell',
        layer: 1,
        removedAtStep: 99,
        liftVector: [0, -0.8, 0],
        position: [0, -0.25, 0],
        explodedOffset: [0, -1.2, 0],
        size: [w, 0.36, d],
        color: shellCol,
        metalness: 0.72,
        roughness: 0.28,
        schematicNote: 'archetype:tablet:shell',
      },
      {
        id: 'arch_tablet_battery',
        name: isDe ? 'Zweizellen-Tablet-Akku' : 'Dual-Cell Tablet Battery Pack',
        kind: 'battery',
        layer: 2,
        removedAtStep: 99,
        liftVector: [0, 1.4, 0],
        position: [-w * 0.12, 0.14, 0],
        explodedOffset: [-0.3, 1.4, 0],
        size: [w * 0.64, 0.28, d * 0.76],
        color: '#171c26',
        metalness: 0.14,
        roughness: 0.5,
        fragile: true,
        schematicNote: 'archetype:tablet:battery',
      },
      {
        id: 'arch_tablet_pcb',
        name: isDe ? 'Logic-Board-Platine' : 'Main Logic Board Strip',
        kind: 'pcb',
        layer: 3,
        removedAtStep: 99,
        liftVector: [0, 1.5, 0],
        position: [w * 0.32, 0.18, 0],
        explodedOffset: [0.5, 2.0, 0],
        size: [w * 0.24, 0.22, d * 0.78],
        color: '#111827',
        metalness: 0.24,
        roughness: 0.35,
        fragile: true,
        schematicNote: 'archetype:tablet:pcb',
      },
      {
        id: 'arch_tablet_ribbon',
        name: isDe ? 'Display- & Digitizer-Flachbandkabel' : 'Display & Digitizer Flex Cables',
        kind: 'zif',
        layer: 4,
        removedAtStep: 99,
        liftVector: [0, 0.9, 0],
        position: [w * 0.22, 0.36, 0.2],
        explodedOffset: [0.3, 2.5, 0],
        size: [1.5, 0.08, 0.8],
        color: '#d97706',
        latchSide: 'flip-up',
        fragile: true,
        schematicNote: 'archetype:tablet:ribbon',
      },
      {
        id: 'arch_tablet_display',
        name: isDe ? 'Frontglas-Display & Digitizer' : 'Front Glass Display & Digitizer',
        kind: 'lcd',
        layer: 5,
        removedAtStep: 99,
        liftVector: [0, 2.1, 0],
        position: [0, 0.62, 0],
        explodedOffset: [0, 4.0, 0],
        size: [w * 0.98, 0.2, d * 0.98],
        color: '#0f172a',
        metalness: 0.25,
        roughness: 0.08,
        fragile: true,
        schematicNote: 'archetype:tablet:display',
      },
    ];
  }

  if (archetype === 'controller') {
    const shellCol = options?.chassisColor || '#e2e8f0';
    return [
      {
        id: 'arch_ctrl_front_shell',
        name: isDe ? 'Vorderschale & Analog-Sticks' : 'Front Shell & Analog Thumbsticks',
        kind: 'shell',
        layer: 1,
        removedAtStep: 99,
        liftVector: [0, -0.8, 0],
        position: [0, -0.35, 0],
        explodedOffset: [0, -1.2, 0],
        size: [w, 0.56, d],
        color: shellCol,
        metalness: 0.14,
        roughness: 0.44,
        schematicNote: 'archetype:controller:front_shell',
      },
      {
        id: 'arch_ctrl_pcb',
        name: isDe ? 'Controller-Platine & Analog-Module' : 'Main Controller PCB & Stick Modules',
        kind: 'pcb',
        layer: 2,
        removedAtStep: 99,
        liftVector: [0, 1.35, 0],
        position: [0, 0.18, -0.4],
        explodedOffset: [0, 1.15, 0],
        size: [w * 0.68, 0.22, d * 0.54],
        color: '#0f5c3a',
        metalness: 0.2,
        roughness: 0.36,
        schematicNote: 'archetype:controller:pcb',
      },
      {
        id: 'arch_ctrl_rumble',
        name: isDe ? 'Vibrationsmotoren (L & R)' : 'Dual Rumble Motors (L & R)',
        kind: 'module',
        layer: 2,
        removedAtStep: 99,
        liftVector: [0, 1.3, 0.2],
        position: [0, 0.22, 2.2],
        explodedOffset: [0, 1.5, 0.4],
        size: [w * 0.78, 0.48, 2.6],
        color: '#94a3b8',
        metalness: 0.78,
        roughness: 0.28,
        schematicNote: 'archetype:controller:rumble',
      },
      {
        id: 'arch_ctrl_battery',
        name: isDe ? 'Controller-Akku' : 'Rechargeable Li-Ion Battery Pack',
        kind: 'battery',
        layer: 3,
        removedAtStep: 99,
        liftVector: [0, 1.5, 0],
        position: [0, 0.56, 0.3],
        explodedOffset: [0, 2.4, 0],
        size: [5.2, 0.42, 3.4],
        color: '#1e293b',
        metalness: 0.16,
        roughness: 0.48,
        fragile: true,
        schematicNote: 'archetype:controller:battery',
      },
      {
        id: 'arch_ctrl_ribbon',
        name: isDe ? 'Trigger- & Touchpad-Flachbandkabel' : 'Trigger & Touchpad Flex Ribbon',
        kind: 'zif',
        layer: 3,
        removedAtStep: 99,
        liftVector: [0, 0.9, 0],
        position: [0, 0.45, -2.5],
        explodedOffset: [0, 2.0, -0.3],
        size: [1.5, 0.08, 0.75],
        color: '#d97706',
        latchSide: 'flip-up',
        fragile: true,
        schematicNote: 'archetype:controller:ribbon',
      },
      {
        id: 'arch_ctrl_back_shell',
        name: isDe ? 'Rückschale & Griffabdeckung' : 'Rear Grip Shell Cover',
        kind: 'shell',
        layer: 4,
        removedAtStep: 99,
        liftVector: [0, 2.0, 0],
        position: [0, 1.02, 0],
        explodedOffset: [0, 4.1, 0],
        size: [w * 0.98, 0.46, d * 0.98],
        color: shellCol,
        metalness: 0.14,
        roughness: 0.46,
        schematicNote: 'archetype:controller:back_shell',
      },
    ];
  }

  if (archetype === 'handheld') {
    const shellCol = options?.chassisColor || '#262d3b';
    return [
      {
        id: 'arch_hh_display',
        name: isDe ? 'Frontgehäuse & Display-Einheit' : 'Front Housing & Display Panel',
        kind: 'lcd',
        layer: 1,
        removedAtStep: 99,
        liftVector: [0, -0.9, 0],
        position: [0, -0.38, 0],
        explodedOffset: [0, -1.3, 0],
        size: [w, 0.44, d],
        color: '#171c26',
        metalness: 0.2,
        roughness: 0.36,
        schematicNote: 'archetype:handheld:display',
      },
      {
        id: 'arch_hh_pcb',
        name: isDe ? 'Hauptplatine & Steuerung' : 'Mainboard & Control Sub-PCBs',
        kind: 'pcb',
        layer: 2,
        removedAtStep: 99,
        liftVector: [0, 1.4, 0],
        position: [0, 0.16, 0],
        explodedOffset: [0, 1.25, 0],
        size: [w * 0.86, 0.24, d * 0.78],
        color: '#10593a',
        metalness: 0.2,
        roughness: 0.36,
        schematicNote: 'archetype:handheld:pcb',
      },
      {
        id: 'arch_hh_cooling',
        name: isDe ? 'Kühllüfter & Kupfer-Heatpipe' : 'Blower Fan & Copper Heatpipe',
        kind: 'module',
        layer: 3,
        removedAtStep: 99,
        liftVector: [0, 1.5, -0.2],
        position: [w * 0.12, 0.46, -d * 0.12],
        explodedOffset: [0.3, 2.2, -0.2],
        size: [5.6, 0.34, 4.2],
        color: '#252e3f',
        metalness: 0.56,
        roughness: 0.32,
        schematicNote: 'archetype:handheld:cooling',
      },
      {
        id: 'arch_hh_battery',
        name: isDe ? 'Li-Ion-Akkupack' : 'Li-Ion Battery Pack',
        kind: 'battery',
        layer: 3,
        removedAtStep: 99,
        liftVector: [0, 1.55, 0],
        position: [-w * 0.2, 0.46, d * 0.08],
        explodedOffset: [-0.4, 2.4, 0.2],
        size: [5.8, 0.4, 4.4],
        color: '#181e29',
        metalness: 0.16,
        roughness: 0.48,
        fragile: true,
        schematicNote: 'archetype:handheld:battery',
      },
      {
        id: 'arch_hh_ribbon',
        name: isDe ? 'Display- & Bedienfeld-Flachbandkabel' : 'Display & Controls Flex Cable',
        kind: 'zif',
        layer: 3,
        removedAtStep: 99,
        liftVector: [0, 0.9, 0],
        position: [0.5, 0.38, 1.4],
        explodedOffset: [0.2, 1.9, 0.2],
        size: [1.5, 0.08, 0.72],
        color: '#d97706',
        latchSide: 'flip-up',
        fragile: true,
        schematicNote: 'archetype:handheld:ribbon',
      },
      {
        id: 'arch_hh_back_shell',
        name: isDe ? 'Rückschale mit Lüftungsschlitzen' : 'Vented Rear Housing Shell',
        kind: 'shell',
        layer: 4,
        removedAtStep: 99,
        liftVector: [0, 2.0, 0],
        position: [0, 0.92, 0],
        explodedOffset: [0, 4.2, 0],
        size: [w * 0.99, 0.42, d * 0.99],
        color: shellCol,
        metalness: 0.18,
        roughness: 0.46,
        schematicNote: 'archetype:handheld:back_shell',
      },
    ];
  }

  if (archetype === 'console') {
    const shellCol = options?.chassisColor || '#2b3242';
    return [
      {
        id: 'arch_con_base',
        name: isDe ? 'Unteres Konsolengehäuse' : 'Lower Console Chassis',
        kind: 'shell',
        layer: 1,
        removedAtStep: 99,
        liftVector: [0, -0.9, 0],
        position: [0, -0.52, 0],
        explodedOffset: [0, -1.5, 0],
        size: [w, 0.52, d],
        color: shellCol,
        metalness: 0.2,
        roughness: 0.48,
        schematicNote: 'archetype:console:base',
      },
      {
        id: 'arch_con_pcb',
        name: isDe ? 'Hauptplatine & APU-Kühlblech' : 'Main Motherboard & Shield Plate',
        kind: 'pcb',
        layer: 2,
        removedAtStep: 99,
        liftVector: [0, 1.4, 0],
        position: [0, 0.12, 0],
        explodedOffset: [0, 1.2, 0],
        size: [w * 0.86, 0.3, d * 0.82],
        color: '#0e523a',
        metalness: 0.22,
        roughness: 0.36,
        schematicNote: 'archetype:console:pcb',
      },
      {
        id: 'arch_con_fan',
        name: isDe ? 'System-Kühllüfter & Kühlkörper' : 'System Cooling Fan & Heatsink',
        kind: 'module',
        layer: 3,
        removedAtStep: 99,
        liftVector: [0, 1.65, 0],
        position: [w * 0.2, 0.68, -d * 0.14],
        explodedOffset: [0.5, 2.5, -0.3],
        size: [5.4, 0.62, 5.4],
        color: '#1e2430',
        metalness: 0.54,
        roughness: 0.34,
        schematicNote: 'archetype:console:fan',
      },
      {
        id: 'arch_con_psu',
        name: isDe ? 'Netzteil- / Laufwerksmodul' : 'Power Supply / Drive Module',
        kind: 'battery',
        layer: 3,
        removedAtStep: 99,
        liftVector: [0, 1.6, 0],
        position: [-w * 0.2, 0.64, d * 0.1],
        explodedOffset: [-0.5, 2.35, 0.2],
        size: [5.8, 0.66, 6.8],
        color: '#181e29',
        metalness: 0.24,
        roughness: 0.44,
        schematicNote: 'archetype:console:psu',
      },
      {
        id: 'arch_con_ribbon',
        name: isDe ? 'Laufwerks- & Netzteilkabel' : 'Drive & Power Flex Cables',
        kind: 'zif',
        layer: 3,
        removedAtStep: 99,
        liftVector: [0, 0.9, 0],
        position: [0.4, 0.54, 2.2],
        explodedOffset: [0.2, 2.1, 0.2],
        size: [1.6, 0.08, 0.85],
        color: '#d97706',
        latchSide: 'flip-up',
        fragile: true,
        schematicNote: 'archetype:console:ribbon',
      },
      {
        id: 'arch_con_cover',
        name: isDe ? 'Obere Gehäuseabdeckung' : 'Top Enclosure Cover Panel',
        kind: 'shell',
        layer: 4,
        removedAtStep: 99,
        liftVector: [0, 2.1, 0],
        position: [0, 1.32, 0],
        explodedOffset: [0, 4.4, 0],
        size: [w * 0.99, 0.36, d * 0.99],
        color: shellCol,
        metalness: 0.22,
        roughness: 0.44,
        schematicNote: 'archetype:console:cover',
      },
    ];
  }

  // generic_electronics
  const shellCol = options?.chassisColor || '#2f3848';
  return [
    {
      id: 'arch_gen_front',
      name: isDe ? 'Frontgehäuse & Bedienmodul' : 'Front Enclosure & Interface Panel',
      kind: 'lcd',
      layer: 1,
      removedAtStep: 99,
      liftVector: [0, -0.8, 0],
      position: [0, -0.34, 0],
      explodedOffset: [0, -1.2, 0],
      size: [w, 0.42, d],
      color: '#1e2533',
      metalness: 0.22,
      roughness: 0.44,
      schematicNote: 'archetype:generic_electronics:front',
    },
    {
      id: 'arch_gen_pcb',
      name: isDe ? 'Hauptplatine (PCB)' : 'Main Circuit Board (PCB)',
      kind: 'pcb',
      layer: 2,
      removedAtStep: 99,
      liftVector: [0, 1.4, 0],
      position: [0, 0.16, 0],
      explodedOffset: [0, 1.3, 0],
      size: [w * 0.86, 0.24, d * 0.8],
      color: '#115e43',
      metalness: 0.2,
      roughness: 0.36,
      schematicNote: 'archetype:generic_electronics:pcb',
    },
    {
      id: 'arch_gen_battery',
      name: isDe ? 'Akku / Stromversorgungsmodul' : 'Battery / Power Module',
      kind: 'battery',
      layer: 3,
      removedAtStep: 99,
      liftVector: [0, 1.5, 0],
      position: [-w * 0.18, 0.5, 0.4],
      explodedOffset: [-0.4, 2.4, 0.2],
      size: [w * 0.42, 0.4, d * 0.52],
      color: '#181e29',
      metalness: 0.16,
      roughness: 0.48,
      fragile: true,
      schematicNote: 'archetype:generic_electronics:battery',
    },
    {
      id: 'arch_gen_ribbon',
      name: isDe ? 'Verbindungs- & Flachbandkabel' : 'Internal Flex & Connector Cable',
      kind: 'zif',
      layer: 3,
      removedAtStep: 99,
      liftVector: [0, 0.9, 0],
      position: [w * 0.18, 0.38, -0.8],
      explodedOffset: [0.3, 2.0, -0.2],
      size: [1.5, 0.08, 0.78],
      color: '#d97706',
      latchSide: 'flip-up',
      fragile: true,
      schematicNote: 'archetype:generic_electronics:ribbon',
    },
    {
      id: 'arch_gen_cover',
      name: isDe ? 'Rückseitige Gehäuseabdeckung' : 'Rear Enclosure Cover',
      kind: 'shell',
      layer: 4,
      removedAtStep: 99,
      liftVector: [0, 2.0, 0],
      position: [0, 0.96, 0],
      explodedOffset: [0, 4.1, 0],
      size: [w * 0.99, 0.3, d * 0.99],
      color: shellCol,
      metalness: 0.26,
      roughness: 0.42,
      schematicNote: 'archetype:generic_electronics:cover',
    },
  ];
}

export function getArchetypePartIds(archetype: DeviceArchetype): string[] {
  return buildArchetypeParts(archetype).map((p) => p.id);
}

/**
 * Resolves either a canonical part name (from the Global-Timeline LLM, e.g. "bottom_case",
 * "battery_connector_bracket", "trackpad_bracket", "battery", "logic_board", "fans", "trackpad", "display_lid")
 * or an explicit archetype part ID onto an actual part ID in `parts`.
 */
export function resolveArchetypePartId(
  parts: RepairPart[],
  canonicalOrId: string | null | undefined
): string | null {
  if (!canonicalOrId) return null;
  const raw = canonicalOrId.trim().toLowerCase();
  if (!raw) return null;
  const exact = parts.find((p) => p.id.toLowerCase() === raw);
  if (exact) return exact.id;

  const findBy = (pred: (p: RepairPart) => boolean) => parts.find(pred)?.id ?? null;

  switch (raw) {
    case 'bottom_case':
    case 'back_cover':
    case 'rear_cover':
    case 'cover':
      return (
        findBy((p) => p.id.includes('bottom_plate') || p.id.includes('back_glass') || p.id.includes('back_shell') || p.id.includes('cover')) ||
        findBy((p) => p.kind === 'shell' && (p.layer ?? 0) >= 4)
      );
    case 'battery_connector_bracket':
    case 'battery_connector':
    case 'battery_board':
    case 'bmu':
      return (
        findBy((p) => p.id.includes('battery_bracket')) ||
        findBy((p) => p.id.includes('ribbon'))
      );
    case 'battery_flex':
    case 'battery_cable':
      return findBy((p) => p.id.includes('ribbon_bat')) || findBy((p) => p.id.includes('ribbon'));
    case 'trackpad_bracket':
    case 'cable_bracket':
      return (
        findBy((p) => p.id.includes('trackpad_bracket')) ||
        findBy((p) => p.id.includes('ribbon'))
      );
    case 'trackpad_flex':
    case 'trackpad_cable':
      return (
        findBy((p) => p.id.includes('trackpad_flex')) ||
        findBy((p) => p.id.includes('ribbon'))
      );
    case 'battery':
      return findBy((p) => p.kind === 'battery' || p.id.includes('battery'));
    case 'logic_board':
    case 'motherboard':
    case 'mainboard':
    case 'pcb':
      return findBy((p) => p.kind === 'pcb' || p.id.includes('pcb'));
    case 'fans':
    case 'fan':
    case 'cooling':
      return findBy((p) => p.id.includes('fan') || p.id.includes('cooling'));
    case 'trackpad':
    case 'touchpad':
      return findBy((p) => p.id.includes('trackpad') && p.kind !== 'zif' && !p.id.includes('bracket'));
    case 'speakers':
    case 'speaker':
      return findBy((p) => p.id.includes('speaker') || p.id.includes('bottom_mod') || p.id.includes('rumble'));
    case 'display_lid':
    case 'display':
    case 'screen':
      return findBy((p) => p.kind === 'lcd' || p.id.includes('lid') || p.id.includes('display'));
    default:
      return findBy((p) => p.id.toLowerCase().includes(raw));
  }
}

/**
 * Strips iFixit wiki markup (`[product|ID|Label]`, `[link|URL|Label]`, `[guide|ID|Label]`)
 * so parser regexes see clean human text without IDs like `IF145-491`.
 */
export function stripGuideMarkup(text: string): string {
  return (text || '')
    .replace(/\[(?:product|link|guide)\|[^|\]]+\|([^|\]]+)(?:\|[^\]]+)?\]/gi, '$1')
    .replace(/\[https?:\/\/[^|\]]+\|(?:new_window=true\|)?([^\]]+)\]/gi, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  single: 1,
  two: 2,
  both: 2,
  pair: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  ein: 1,
  eine: 1,
  einen: 1,
  einer: 1,
  einzelne: 1,
  einzelnen: 1,
  zwei: 2,
  beide: 2,
  beiden: 2,
  drei: 3,
  vier: 4,
  fünf: 5,
  fuenf: 5,
  sechs: 6,
  sieben: 7,
  acht: 8,
  neun: 9,
  zehn: 10,
  elf: 11,
  zwölf: 12,
  zwoelf: 12,
  dreizehn: 13,
  vierzehn: 14,
};

function parseCountToken(raw: string): number | null {
  const token = raw.trim().toLowerCase().replace(/x$/i, '');
  if (token in NUMBER_WORDS) return NUMBER_WORDS[token];
  if (/^\d+$/.test(token)) {
    const n = parseInt(token, 10);
    if (n >= 1 && n <= 20) return n;
  }
  return null;
}

function detectDriverFromText(text: string): string {
  const lower = text.toLowerCase();
  if (/\bp5\b|pentalobe\s*p?5/i.test(lower)) return 'Pentalobe P5';
  if (/\bp2\b|pentalobe\s*p?2/i.test(lower)) return 'Pentalobe P2';
  if (/pentalobe/i.test(lower)) return 'Pentalobe';
  if (/\bt3\b|torx\s*t?3\b/i.test(lower)) return 'Torx T3';
  if (/\bt4\b|torx\s*t?4\b/i.test(lower)) return 'Torx T4';
  if (/\bt5\b|torx\s*t?5\b/i.test(lower)) return 'Torx T5';
  if (/\bt6\b|torx\s*t?6\b/i.test(lower)) return 'Torx T6';
  if (/\bt8\b|torx\s*t?8\b/i.test(lower)) return 'Torx T8';
  if (/torx/i.test(lower)) return 'Torx';
  if (/y000|tri-?point/i.test(lower)) return 'Tri-Point Y000';
  if (/ph000|#000/i.test(lower)) return 'Phillips #000';
  if (/ph00|#00/i.test(lower)) return 'Phillips #00';
  return 'Phillips #00';
}

function isReassemblyOrInfoLine(line: string): boolean {
  const lower = line.toLowerCase();
  return (
    /^(um\s+.*wieder\s+einzubauen|zum\s+wiedereinbau|beim\s+zusammenbau|achte\s+während\s+der\s+gesamten\s+reparatur|achte\s+beim\s+zusammenbau|setze\s+die\s+schrauben\s+zuerst|wenn\s+du\s+etwas\s+blaue\s+schraubensicherung|bevor\s+du\s+irgendwelche\s+schutzfolien|to\s+reassemble|during\s+reassembly|when\s+reassembling|reinstall\s+the\s+screws|keep\s+track\s+of\s+each\s+screw)/.test(
      lower.trim()
    ) ||
    /(keine\s+schrauben|no\s+screws|unterlegscheiben|schraubenpfosten|washers\s+on\s+the\s+screw\s+posts|um\s+die\s+schieberasten\s+zu\s+befestigen|um\s+.*wieder\s+einzubauen)/.test(
      lower
    )
  );
}

/**
 * Strips any trailing reassembly instructions from a step (e.g. everything starting from
 * "Um das untere Gehäuse wieder einzubauen:" / "To reassemble:") so reassembly tips never
 * trigger clip/screw keywords during teardown classification.
 */
export function stripReassemblyTail(instructions: string[]): string[] {
  const out: string[] = [];
  for (const raw of instructions) {
    const clean = stripGuideMarkup(raw);
    if (!clean) continue;
    const lower = clean.toLowerCase().trim();
    if (
      /^(um\s+.*wieder\s+einzubauen|zum\s+wiedereinbau|beim\s+zusammenbau|to\s+reassemble|during\s+reassembly|reassembly\s*:)/i.test(
        lower
      )
    ) {
      break;
    }
    if (!isReassemblyOrInfoLine(clean)) {
      out.push(clean);
    }
  }
  return out;
}

/**
 * Strips tool-bit designations (`T3`, `T5`, `P5`, `PH00`, `Y000`) and mm dimensions
 * so numbers inside them are never mistaken for screw counts.
 */
function stripToolBitsAndLengths(text: string): string {
  return text
    .replace(/\b(?:torx|pentalobe|phillips|tri-?point)\s*[tpjyh#]*\d+\b/gi, ' ')
    .replace(/\b(?:t\d+|p\d+|ph\d+|y\d+|#\d+)\b/gi, ' ')
    .replace(/\b\d+(?:[.,]\d+)?\s*mm\b/gi, ' ');
}

/**
 * Strict DE/EN screw specification extractor:
 * - Correctly handles singular ("eine Torx T3 Schraube", "die 3,8 mm Breitkopfschraube",
 *   "die einzelne 4,0 mm lange Schraube", "1x") -> strictly 1 screw.
 * - Never double-counts summary + breakdown ("die acht Schrauben: Vier 9,3 mm Schrauben / Vier 5 mm Schrauben" -> strictly 8!).
 * - Never mistakes tool bits (T3, T5, P5, PH00) or mm lengths for screw counts.
 */
export function extractScrewSpecFromStep(
  title: string,
  instructions: string[]
): { totalCount: number; driver: string; groups: ScrewGroupSpec[] } {
  const cleanTitle = stripGuideMarkup(title);
  const activeLines = stripReassemblyTail(instructions);
  const fullClean = [cleanTitle, ...activeLines].join(' ');
  const lowerFull = fullClean.toLowerCase();

  // Reject info-only steps cleanly
  if (
    /^(informationen\s+zum\s+ausbau|hinweis|vorbereitung|information\s+about|for\s+your\s+information|before\s+you\s+begin)/i.test(
      cleanTitle.trim()
    )
  ) {
    return { totalCount: 0, driver: 'Phillips #00', groups: [] };
  }

  // Must mention actual screw nouns (not screwdriver / Schraubenpfosten / Schraubensicherung / Schraubenlöcher)
  const sanitizedForNounCheck = lowerFull.replace(
    /\b(schraubenzieher|schraubendreher|schraubenpfosten|schraubensicherung|schraubenloch|schraubenlöcher|schraubenlöchern|screwdriver|screwdrivers|screw\s*hole|screw\s*holes|screw\s*post|screw\s*posts)\b/g,
    ' '
  );
  const hasScrewNoun =
    /\b(screw|screws|[\wäöüß-]*schraube|[\wäöüß-]*schrauben)\b/i.test(sanitizedForNounCheck);
  if (!hasScrewNoun) {
    return { totalCount: 0, driver: 'Phillips #00', groups: [] };
  }

  // Must have a screw-removal context verb (or title "losschrauben" / "screws")
  const hasRemovalContext =
    /(losschraub|entfern|lös|herausdreh|rausdreh|remove|unscrew|loosen|take\s+out)/i.test(
      lowerFull
    ) ||
    activeLines.some((l) => /^\s*(?:ein|eine|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|one|two|three|four|five|six|seven|eight|nine|ten|\d+x?)\s+\d+(?:[.,]\d+)?\s*mm/i.test(l));

  if (!hasRemovalContext) {
    return { totalCount: 0, driver: 'Phillips #00', groups: [] };
  }

  const driver = detectDriverFromText(fullClean);
  const countWordPat =
    '(?:one|single|two|both|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|ein|eine|einen|einzelne|einzelnen|zwei|beide|beiden|drei|vier|fünf|fuenf|sechs|sieben|acht|neun|zehn|elf|zwölf|zwoelf|dreizehn|vierzehn|\\d+x?)';

  // 1) Extract explicit length-annotated groups across lines (e.g. "Vier 9,3 mm Schrauben", "die beiden 2,1 mm langen Schrauben", "die 3,8 mm Breitkopfschraube", "die einzelne 4,0 mm lange Schraube")
  const lengthGroups: ScrewGroupSpec[] = [];
  const lengthCountRe = new RegExp(
    `\\b(${countWordPat})\\s+(?:[\\wäöüß-]+\\s+){0,2}?(\\d+(?:[.,]\\d+)?)\\s*mm(?:\\s+[\\wäöüß-]+){0,3}?\\s+(?:[\\wäöüß-]*schrauben?|screws?)\\b`,
    'gi'
  );
  const singularLengthRe =
    /\b(?:die|eine|einen|the|a|an)\s+(?:einzelne\s+|single\s+)?(\d+(?:[.,]\d+)?)\s*mm(?:\s+[\wäöüß-]+){0,2}?\s+(?:[\wäöüß-]*schraube|screw)\b(?!n|s)/gi;

  for (const line of activeLines) {
    let matchedLine = false;
    lengthCountRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = lengthCountRe.exec(line)) !== null) {
      const cnt = parseCountToken(m[1]);
      const mm = parseFloat(m[2].replace(',', '.'));
      if (cnt && cnt >= 1 && cnt <= 20 && !Number.isNaN(mm) && mm > 0.4 && mm < 35) {
        lengthGroups.push({ count: cnt, lengthMm: mm, driver });
        matchedLine = true;
      }
    }
    if (!matchedLine) {
      singularLengthRe.lastIndex = 0;
      while ((m = singularLengthRe.exec(line)) !== null) {
        const mm = parseFloat(m[1].replace(',', '.'));
        if (!Number.isNaN(mm) && mm > 0.4 && mm < 35) {
          lengthGroups.push({ count: 1, lengthMm: mm, driver });
          matchedLine = true;
        }
      }
    }
  }

  if (lengthGroups.length > 0) {
    const total = Math.min(16, lengthGroups.reduce((acc, g) => acc + g.count, 0));
    return { totalCount: total, driver, groups: lengthGroups };
  }

  // 2) No length-annotated breakdown lines: extract count from tool-bit-stripped text
  const stripped = stripToolBitsAndLengths(
    sanitizedForNounCheck
  );
  const plainCountRe = new RegExp(
    `\\b(${countWordPat})\\s+(?:[\\wäöüß-]+\\s+){0,3}?(?:[\\wäöüß-]*schrauben?|screws?)\\b`,
    'gi'
  );
  const firstMmMatch = fullClean.match(/(\d+(?:[.,]\d+)?)\s*mm/i);
  const defaultLen = firstMmMatch ? parseFloat(firstMmMatch[1].replace(',', '.')) : 3.2;

  let total = 0;
  let m: RegExpExecArray | null;
  while ((m = plainCountRe.exec(stripped)) !== null) {
    const cnt = parseCountToken(m[1]);
    if (cnt && cnt >= 1 && cnt <= 20) {
      total += cnt;
    }
  }

  if (total > 0) {
    const clamped = Math.min(16, total);
    return {
      totalCount: clamped,
      driver,
      groups: [{ count: clamped, lengthMm: defaultLen, driver }],
    };
  }

  // 3) Check explicit singular screw noun ("die Schraube", "eine Torx T3 Schraube", "the screw", "a screw")
  const hasSingular =
    /\b(die|eine|einen|einzelne|the|a|an|single)\s+(?:[\wäöüß-]+\s+){0,3}(?:[\wäöüß-]*schraube|screw)\b(?!n|s)/i.test(
      stripped
    ) ||
    (!/\b(schrauben|screws)\b/i.test(sanitizedForNounCheck) &&
      /\b([\wäöüß-]*schraube|screw)\b/i.test(sanitizedForNounCheck));

  if (hasSingular) {
    return {
      totalCount: 1,
      driver,
      groups: [{ count: 1, lengthMm: defaultLen, driver }],
    };
  }

  // 4) Plural screws mentioned with explicit removal verb but zero numbers: conservative fallback of 2
  if (/(losschraub|entfern|remove|unscrew)/i.test(lowerFull)) {
    return {
      totalCount: 2,
      driver,
      groups: [{ count: 2, lengthMm: defaultLen, driver }],
    };
  }

  return { totalCount: 0, driver, groups: [] };
}

function linspace(a: number, b: number, n: number): number[] {
  if (n <= 1) return [(a + b) * 0.5];
  return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
}

function generateZonePositions(
  zone: ScrewZone,
  count: number,
  dims: ArchetypeDims
): [number, number][] {
  const hw = dims.width * 0.45;
  const hd = dims.depth * 0.45;
  const pts: [number, number][] = [];

  if (count <= 0) return pts;

  switch (zone) {
    case 'back_edge':
      linspace(-hw * 0.88, hw * 0.88, count).forEach((x) =>
        pts.push([Number(x.toFixed(2)), Number((-hd).toFixed(2))])
      );
      return pts;
    case 'front_edge':
      linspace(-hw * 0.88, hw * 0.88, count).forEach((x) =>
        pts.push([Number(x.toFixed(2)), Number(hd.toFixed(2))])
      );
      return pts;
    case 'left_edge':
      linspace(-hd * 0.82, hd * 0.82, count).forEach((z) =>
        pts.push([Number((-hw).toFixed(2)), Number(z.toFixed(2))])
      );
      return pts;
    case 'right_edge':
      linspace(-hd * 0.82, hd * 0.82, count).forEach((z) =>
        pts.push([Number(hw.toFixed(2)), Number(z.toFixed(2))])
      );
      return pts;
    case 'battery_connector': {
      const cx = 0.35;
      const cz = -dims.depth * 0.05;
      if (count === 1) {
        return [[Number(cx.toFixed(2)), Number(cz.toFixed(2))]];
      }
      linspace(cx - 0.65, cx + 0.65, count).forEach((x) =>
        pts.push([Number(x.toFixed(2)), Number(cz.toFixed(2))])
      );
      return pts;
    }
    case 'trackpad_bracket': {
      const cx = 1.75;
      const cz = -dims.depth * 0.03;
      if (count === 1) {
        return [[Number(cx.toFixed(2)), Number(cz.toFixed(2))]];
      }
      linspace(cx - 0.48, cx + 0.48, count).forEach((x) =>
        pts.push([Number(x.toFixed(2)), Number(cz.toFixed(2))])
      );
      return pts;
    }
    case 'center_board': {
      const bw = hw * 0.68;
      const bzTop = -hd * 0.56;
      const bzBot = -hd * 0.14;
      const topN = Math.ceil(count / 2);
      const botN = count - topN;
      linspace(-bw, bw, topN).forEach((x) =>
        pts.push([Number(x.toFixed(2)), Number(bzTop.toFixed(2))])
      );
      if (botN > 0) {
        linspace(-bw, bw, botN).forEach((x) =>
          pts.push([Number(x.toFixed(2)), Number(bzBot.toFixed(2))])
        );
      }
      return pts;
    }
    case 'corners':
    default: {
      if (count === 1) {
        return [[0, Number((-hd * 0.88).toFixed(2))]];
      }
      if (count === 2) {
        return [
          [Number((-hw * 0.78).toFixed(2)), Number((-hd).toFixed(2))],
          [Number((hw * 0.78).toFixed(2)), Number((-hd).toFixed(2))],
        ];
      }
      if (count === 4) {
        return [
          [Number((-hw).toFixed(2)), Number((-hd).toFixed(2))],
          [Number(hw.toFixed(2)), Number((-hd).toFixed(2))],
          [Number((-hw).toFixed(2)), Number(hd.toFixed(2))],
          [Number(hw.toFixed(2)), Number(hd.toFixed(2))],
        ];
      }
      const rearCount = Math.ceil(count / 2);
      const frontCount = count - rearCount;
      linspace(-hw * 0.9, hw * 0.9, rearCount).forEach((x) =>
        pts.push([Number(x.toFixed(2)), Number((-hd).toFixed(2))])
      );
      linspace(-hw * 0.9, hw * 0.9, frontCount).forEach((x) =>
        pts.push([Number(x.toFixed(2)), Number(hd.toFixed(2))])
      );
      return pts;
    }
  }
}

/**
 * Places screws cleanly according to structured screw groups & zones (zero duplicates, exact count).
 * Handles MacBook 4-long + 4-short bottom-case screws (4 rear hinge edge + 4 front edge),
 * trackpad perimeter screws, and small bracket/connector screws.
 */
export function placeScrewsByGroups(params: {
  groups: ScrewGroupSpec[];
  stepId: string;
  stepIndex: number;
  dims: ArchetypeDims;
  partTopY: number;
  targetPartId?: string;
  stepText?: string;
  defaultDriver?: string;
  idPrefix?: string;
}): RepairScrew[] {
  const {
    groups,
    stepId,
    stepIndex,
    dims,
    partTopY,
    targetPartId = '',
    stepText = '',
    defaultDriver = 'Phillips #00',
    idPrefix = 'scr',
  } = params;

  const validGroups = groups.filter((g) => g.count > 0);
  if (validGroups.length === 0) return [];

  const lower = stepText.toLowerCase();
  const palette = ['#ef4444', '#f59e0b', '#38bdf8', '#a855f7', '#ec4899', '#10b981'];
  const yPos = Number((partTopY + 0.14).toFixed(2));
  const out: RepairScrew[] = [];
  let seq = 0;

  // Special case: MacBook / laptop bottom-case with 2 length groups (e.g. 4 long + 4 short) without explicit zones
  const isTwoGroupBottomCase =
    validGroups.length === 2 &&
    !validGroups[0].zone &&
    !validGroups[1].zone &&
    (targetPartId.includes('bottom_plate') || targetPartId.includes('back_shell') || targetPartId.includes('cover'));

  const sortedForTwoGroup = isTwoGroupBottomCase
    ? [...validGroups].sort((a, b) => (b.lengthMm ?? 0) - (a.lengthMm ?? 0))
    : validGroups;

  sortedForTwoGroup.forEach((grp, gIdx) => {
    const count = Math.min(16, Math.max(1, Math.round(grp.count)));
    const len = typeof grp.lengthMm === 'number' && grp.lengthMm > 0.4 && grp.lengthMm < 35 ? grp.lengthMm : 3.2;
    const driver = (grp.driver || defaultDriver).slice(0, 24);
    const color = palette[(stepIndex + gIdx) % palette.length];

    let positions: [number, number][] = [];

    if (grp.zone) {
      positions = generateZonePositions(grp.zone, count, dims);
    } else if (isTwoGroupBottomCase) {
      positions = generateZonePositions(gIdx === 0 ? 'back_edge' : 'front_edge', count, dims);
    } else if (targetPartId.includes('trackpad_bracket')) {
      positions = generateZonePositions('trackpad_bracket', count, dims);
    } else if (targetPartId.includes('battery_bracket') || /(akkustecker|akkuplatine|battery\s+connector|battery\s+board)/i.test(lower)) {
      positions = generateZonePositions('battery_connector', count, dims);
    } else if (targetPartId.includes('trackpad')) {
      // Distribute around the glass trackpad perimeter cleanly
      const tw = dims.width * 0.19;
      const tzTop = dims.depth * 0.12;
      const tzBot = dims.depth * 0.44;
      const topN = Math.ceil(count / 2);
      const botN = count - topN;
      linspace(-tw, tw, topN).forEach((x) =>
        positions.push([Number(x.toFixed(2)), Number(tzTop.toFixed(2))])
      );
      if (botN > 0) {
        linspace(-tw, tw, botN).forEach((x) =>
          positions.push([Number(x.toFixed(2)), Number(tzBot.toFixed(2))])
        );
      }
    } else if (/(hintere\s*kante|rückkante|back\s*edge|rear\s*edge|scharnier|hinge)/i.test(lower)) {
      positions = generateZonePositions('back_edge', count, dims);
    } else if (/(vordere\s*kante|vorderkante|front\s*edge)/i.test(lower)) {
      positions = generateZonePositions('front_edge', count, dims);
    } else if (/(linke\s*seite|left\s*edge|left\s*side)/i.test(lower)) {
      positions = generateZonePositions('left_edge', count, dims);
    } else if (/(rechte\s*seite|right\s*edge|right\s*side)/i.test(lower)) {
      positions = generateZonePositions('right_edge', count, dims);
    } else if (targetPartId.includes('pcb') || targetPartId.includes('fan')) {
      positions = generateZonePositions('center_board', count, dims);
    } else {
      positions = generateZonePositions('corners', count, dims);
    }

    for (const [rx, rz] of positions) {
      seq++;
      out.push({
        id: `${idPrefix}_${stepIndex + 1}_${seq}`,
        label: `S${stepIndex + 1}-${seq}`,
        group: `${len} mm ${driver} (Step ${stepIndex + 1})`,
        driver,
        lengthMm: len,
        removedAtStep: stepIndex + 1,
        liftVector: [0, 0.95, 0],
        color,
        position: [rx, yPos, rz],
        explodedOffset: [0, Math.max(1.2, 4.4 - stepIndex * 0.25), 0],
        stepId,
      });
    }
  });

  return out;
}

export function extractScrewsForArchetypeStep(
  title: string,
  instructions: string[],
  stepId: string,
  stepIndex: number,
  dims: ArchetypeDims,
  partTopY?: number,
  targetPartId?: string
): RepairScrew[] {
  const spec = extractScrewSpecFromStep(title, instructions);
  if (spec.totalCount === 0 || spec.groups.length === 0) return [];
  return placeScrewsByGroups({
    groups: spec.groups,
    stepId,
    stepIndex,
    dims,
    partTopY: typeof partTopY === 'number' ? partTopY : dims.topY - 0.14,
    targetPartId,
    stepText: `${title} ${instructions.join(' ')}`,
    defaultDriver: spec.driver,
  });
}

export function classifyStepAction(
  title: string,
  instructions: string[],
  screwCount: number
): StepActionType {
  const cleanTitle = stripGuideMarkup(title).toLowerCase();
  const cleanBody = stripReassemblyTail(instructions).join(' ').toLowerCase();
  const full = `${cleanTitle} ${cleanBody}`;

  if (
    /^(informationen\s+zum\s+ausbau|hinweis|vorbereitung|information\s+about|for\s+your\s+information|before\s+you\s+begin)/i.test(
      cleanTitle.trim()
    ) ||
    /(der\s+akku\s+ist\s+mit\s+insgesamt|die\s+nächsten\s+beiden\s+schritte\s+sind\s+nur\s+notwendig)/i.test(
      cleanBody
    )
  ) {
    if (/(isopropyl|kunststoffkarte|klebestreifen|pull\s*tab)/i.test(full)) {
      return 'peel_adhesive';
    }
    return 'info_only';
  }

  if (screwCount > 0) {
    return 'unscrew';
  }

  if (
    /(rasten\s+lösen|schieberasten|versteckte[n]?\s+rasten|clips?\s+lösen|release\s+the\s+clips|unclip|plektrum|opening\s+pick|saugnapf|suction\s+cup|öffne\s+das\s+untere\s+gehäuse|spalt\s+unter\s+dem)/i.test(
      full
    )
  ) {
    return 'pry_clips';
  }

  if (
    /(klebestreifen|akkuklebestreifen|zuglasche|pull\s*tab|stretch-?release|adhesive\s+strip|isopropyl|kunststoffkarte|plastic\s+card|klebeverbindung\s+zum\s+rahmen)/i.test(
      full
    ) &&
    !/(datenkabel|trackpadkabel|data\s+cable|flex\s+cable)/i.test(full)
  ) {
    return 'peel_adhesive';
  }

  if (
    /(halterung.*entfernen|remove\s+the.*bracket|retainer\s+bracket|cowling|shield\s+bracket)/i.test(
      full
    )
  ) {
    return 'remove_bracket';
  }

  if (
    /(abtrennen|datenkabel|trackpadkabel|akkustecker|zif-?anschluss|sicherungsbügel|druckstecker|press-?fit|wegbiegen|flachbandkabel|disconnect|unplug|flex\s+cable|ribbon\s+cable)/i.test(
      full
    )
  ) {
    return 'unplug_cable';
  }

  if (/(umdrehen|flip\s+over|flip\s+the\s+device)/i.test(cleanTitle)) {
    return 'flip_device';
  }

  if (
    /(entferne|entfernen|herausnehmen|abheben|abnehmen|ausbauen|remove|lift\s+out|lift\s+off|take\s+out|pull\s+out)/i.test(
      full
    )
  ) {
    return 'lift_part';
  }

  return 'info_only';
}

/**
 * Strict physical-causality guardrail for part removal timing.
 * Used by BOTH the deterministic parser AND to validate/sanitize Global-Timeline LLM schedules!
 * Prevents bottom_case vanishing on screw/clip steps and battery vanishing on cable/tape/info steps.
 */
export function canRemovePartAtStep(params: {
  part: RepairPart;
  stepTitle: string;
  stepInstructions: string[];
  stepNum: number;
  totalSteps: number;
  guideTitle: string;
  actionType?: StepActionType;
}): boolean {
  const { part, stepTitle, stepInstructions, stepNum, totalSteps, guideTitle, actionType } = params;
  if ((part.layer ?? 0) <= 1) return false;

  const cleanTitle = stripGuideMarkup(stepTitle).toLowerCase();
  const activeBody = stripReassemblyTail(stepInstructions).join(' ').toLowerCase();
  const full = `${cleanTitle} ${activeBody}`;

  // Never remove on info-only, screw-only, or clip-prying steps
  if (actionType === 'info_only' || actionType === 'unscrew' || actionType === 'pry_clips' || actionType === 'peel_adhesive') {
    return false;
  }

  if (
    /^(informationen\s+zum\s+ausbau|hinweis|vorbereitung|information\s+about|for\s+your\s+information)/i.test(
      cleanTitle.trim()
    )
  ) {
    return false;
  }

  const hasGenuineRemoveVerb =
    /(entferne\b|entfernen\b|nimm\s+.*heraus|nimm\s+.*ab|heb[e]?\s+.*(?:ab|heraus)|schiebe\s+.*heraus|ausbauen|remove\b|lift\s+(?:off|out)|take\s+out|pull\s+out)/i.test(
      full
    );

  // Guard 1: Bottom case / outer cover
  const isOuterCover =
    part.id.includes('bottom_plate') ||
    part.id.includes('back_glass') ||
    part.id.includes('back_shell') ||
    part.id.includes('cover');

  if (isOuterCover) {
    // NEVER remove cover on screw, suction-cup, or clip/rasten steps
    if (
      /(rasten\s+lösen|schieberasten|versteckte[n]?\s+rasten|saugnapf|suction\s+cup|plektrum|opening\s+pick|clips?\s+lösen|release\s+the\s+clips|unclip|losschraub|pentalobe|schrauben,\s+mit\s+denen|halte\s+das\s+untere\s+gehäuse\s+flach)/i.test(
        full
      )
    ) {
      return false;
    }
    const targetsCover =
      /(untergehäuse|untere[sn]?\s+gehäuse|bodenplatte|rückseite|rückschale|rückglas|gehäuseboden|abdeckung|bottom\s*case|lower\s*case|bottom\s*plate|back\s*cover|rear\s*cover|back\s*glass|back\s*shell|cover\s*panel)/i.test(
        full
      );
    return hasGenuineRemoveVerb && targetsCover;
  }

  // Guard 2: Main Battery Assembly
  const isBattery = part.kind === 'battery' || part.id.includes('_battery');
  if (isBattery) {
    // NEVER remove battery on compound sub-parts, cables, tape, info, or brackets!
    if (
      /(akkuplatine|akkustecker|akkukabel|akkudatenkabel|datenkabel\s+zur\s+akkuplatine|battery\s*board|battery\s*connector|battery\s*cable|battery\s*flex|bmu|klebeband|klebestreifen|akkuklebestreifen|zuglasche|pull\s*tab|adhesive|isopropyl|kunststoffkarte|plastic\s+card|informationen\s+zum\s+ausbau|halterung|abdeckung|losschraub)/i.test(
        cleanTitle || full
      )
    ) {
      return false;
    }
    // Check body too for cable/tape/alcohol steps that have blank title
    if (
      /(datenkabel|zif-?anschluss|sicherungsbügel|klebestreifen|zuglasche|isopropyl|kunststoffkarte|akkustecker|spielkarte)/i.test(
        activeBody
      ) &&
      !/(akku\s+entfernen|schiebe\s+den\s+akku\s+aus\s+dem\s+rahmen|remove\s+the\s+battery|lift\s+the\s+battery\s+out)/i.test(
        full
      )
    ) {
      return false;
    }

    // Must explicitly target the actual battery (word-bounded so "akkuplatine"/"akkustecker" don't match!)
    const targetsActualBattery =
      /\b(akku|akkus|batterie|battery)\b/i.test(
        full.replace(/\b(akkuplatine|akkustecker|akkukabel|akkuklebestreifen|battery\s+connector|battery\s+board|battery\s+cable)\b/gi, ' ')
      );
    if (!targetsActualBattery || !hasGenuineRemoveVerb) return false;

    // Final-third guard: if guide title is about replacing the battery, don't vanish battery before final third unless step title explicitly says "Akku entfernen" / "Remove battery"
    const guideIsBatterySwap = /(akku|battery|batterie)/i.test(guideTitle);
    const explicitTitleRemoval = /^(akku\s+entfernen|batterie\s+entfernen|remove\s+(?:the\s+)?battery|battery\s+removal)/i.test(
      cleanTitle.trim()
    );
    if (guideIsBatterySwap && totalSteps >= 8 && stepNum < Math.floor(totalSteps * 0.6) && !explicitTitleRemoval) {
      return false;
    }
    return true;
  }

  // Guard 3: Logic Board / Display — never remove just because another part is attached "am Logic Board" or "Klappe das Display auf"
  if (part.kind === 'pcb' || part.id.includes('_pcb')) {
    if (/(am\s+logic\s+board|vom\s+logic\s+board|mit\s+dem\s+logic\s+board|on\s+the\s+logic\s+board|from\s+the\s+logic\s+board)/i.test(full)) {
      return false;
    }
    return (
      hasGenuineRemoveVerb &&
      /(logic\s*board|hauptplatine|motherboard|mainboard)/i.test(cleanTitle || activeBody)
    );
  }

  if (part.kind === 'lcd' || part.id.includes('display') || part.id.includes('_lid')) {
    if (/(klappe\s+das\s+display|open\s+the\s+display|displaykabel|display\s+cable)/i.test(full)) {
      return false;
    }
    return hasGenuineRemoveVerb && /\b(display|bildschirm|screen|lcd|oled)\b/i.test(cleanTitle);
  }

  // Guard 4: Trackpad (never remove on "Trackpadkabel" / "Halterung des Trackpadkabels" / "Trackpad losschrauben")
  if (part.id === 'arch_laptop_trackpad') {
    if (/(trackpadkabel|halterung|losschraub|bracket|cable|screw)/i.test(cleanTitle)) {
      return false;
    }
    return (
      hasGenuineRemoveVerb &&
      /(entferne\s+das\s+trackpad|trackpad\s+entfernen|remove\s+the\s+trackpad)/i.test(full)
    );
  }

  // Guard 5: Small removable sub-parts (brackets, flex cables, fans, speakers)
  if (part.id.includes('trackpad_bracket')) {
    return (
      hasGenuineRemoveVerb &&
      /(halterung.*trackpad|trackpad.*bracket)/i.test(full) &&
      !/(losschraub|screw)/i.test(cleanTitle)
    );
  }

  if (part.id.includes('ribbon_bat')) {
    return (
      /(entferne\s+das\s+datenkabel|datenkabel\s+entfernen|remove\s+the\s+battery\s+data\s+cable)/i.test(
        full
      )
    );
  }

  if (part.id.includes('trackpad_flex')) {
    return (
      /(trackpadkabel\s+wegbiegen|ziehe\s+das\s+trackpadkabel\s+vom\s+gerät\s+ab|remove\s+the\s+trackpad\s+cable)/i.test(
        full
      )
    );
  }

  if (part.id.includes('battery_bracket')) {
    // Battery connector stays hinged up during repair (removed only if explicitly removed as a board)
    return (
      hasGenuineRemoveVerb &&
      /(akkuplatine\s+entfernen|remove\s+the\s+battery\s+board|remove\s+the\s+battery\s+connector\s+bracket)/i.test(
        full
      )
    );
  }

  return hasGenuineRemoveVerb;
}

function findPartByKeyword(
  parts: RepairPart[],
  title: string,
  instructions: string[],
  coverAlreadyRemoved: boolean
): string[] {
  const cleanTitle = stripGuideMarkup(title).toLowerCase();
  const activeBody = stripReassemblyTail(instructions).join(' ').toLowerCase();
  const full = `${cleanTitle} ${activeBody}`;
  const hasId = (frag: string) => parts.find((p) => p.id.includes(frag))?.id;

  const coverId =
    hasId('bottom_plate') || hasId('back_glass') || hasId('back_shell') || hasId('cover') || parts[parts.length - 1]?.id;
  const batteryId = hasId('_battery') || hasId('psu');
  const batteryBracketId = hasId('battery_bracket');
  const batteryFlexId = hasId('ribbon_bat') || hasId('ribbon');
  const trackpadBracketId = hasId('trackpad_bracket');
  const trackpadFlexId = hasId('trackpad_flex');
  const trackpadId = parts.find((p) => p.id.includes('trackpad') && !p.id.includes('bracket') && !p.id.includes('flex'))?.id;
  const pcbId = hasId('_pcb');
  const fanId = hasId('fan') || hasId('cooling');
  const speakerId = hasId('speaker') || hasId('bottom_mod') || hasId('rumble');
  const displayId = hasId('display') || hasId('lid') || hasId('front');

  // 1) Specific sub-parts FIRST so compound German/English words never leak onto main assemblies!
  if (/(halterung\s+des\s+trackpadkabel|trackpad\s*cable\s*bracket|trackpad\s*bracket)/i.test(full) && trackpadBracketId) {
    return [trackpadBracketId];
  }
  if (/(trackpadkabel|trackpad\s*cable|trackpad\s*flex)/i.test(full) && trackpadFlexId) {
    return [trackpadFlexId];
  }
  if (
    /(datenkabel\s+zur\s+akkuplatine|datenkabel\s+entfernen|zif-?anschluss.*akkuplatine|battery\s*data\s*cable)/i.test(
      full
    ) &&
    batteryFlexId
  ) {
    return [batteryFlexId];
  }
  if (/(akkustecker|akkuplatine|battery\s*connector|battery\s*board|bmu)/i.test(full)) {
    if (/(zif|datenkabel|klebeband)/i.test(full) && batteryFlexId) {
      return [batteryFlexId];
    }
    if (batteryBracketId) return [batteryBracketId];
    if (batteryFlexId) return [batteryFlexId];
  }

  // 2) Outer cover / bottom case (prioritized before cover is removed, or when explicitly named)
  if (
    (/(untergehäuse|untere[sn]?\s+gehäuse|bodenplatte|gehäuseboden|bottom\s*case|lower\s*case|bottom\s*plate|rückseite|rückschale|rückglas|back\s*cover|rear\s*cover|pentalobe|rasten\s+lösen|schieberasten|saugnapf|suction\s+cup)/i.test(
      full
    ) ||
      (!coverAlreadyRemoved && /(clips|klips|plektrum|gehäuseteil)/i.test(full))) &&
    coverId
  ) {
    return [coverId];
  }

  // 3) Trackpad assembly (excluding bracket/cable handled above)
  if (/(trackpad|touchpad)/i.test(full) && trackpadId) {
    return [trackpadId];
  }

  // 4) Main battery & adhesive pull-tabs
  if (
    /(akku|batterie|battery|klebestreifen|pull\s*tab|adhesive\s*strip|zuglasche|isopropyl|kunststoffkarte)/i.test(
      full
    ) &&
    batteryId
  ) {
    return [batteryId];
  }

  // 5) Fans, speakers, general ribbons, PCB, display
  if (/(lüfter|fan|kühl|heatsink|heatpipe)/i.test(full) && fanId) {
    return [fanId];
  }
  if (/(lautsprecher|speaker|taptic|vibrat|rumble|usb-?c|ladebuchse|charging)/i.test(full) && speakerId) {
    return [speakerId];
  }
  if (/(kabel|stecker|connector|zif|flex|ribbon|flachband|trennen|abziehen|unplug|disconnect)/i.test(full) && batteryFlexId) {
    return [batteryFlexId];
  }
  if (
    /(logic\s*board|mainboard|motherboard|hauptplatine|platine|pcb)/i.test(cleanTitle) &&
    pcbId
  ) {
    return [pcbId];
  }
  if (/(bildschirm|display|screen|lcd|oled|scharnier|hinge)/i.test(cleanTitle) && displayId) {
    return [displayId];
  }

  return [];
}

/**
 * Applies a rich, deterministic 3D archetype & smart DE/EN spatial mapping to any imported RepairGuide.
 * Guarantees realistic hardware layers, exact screw counts, strict part-removal guardrails,
 * and glowing clip/pull-tab cues even when Local AI is offline.
 */
export function applyDeterministicSpatialLayout(
  guide: RepairGuide,
  forcedArchetype?: DeviceArchetype,
  options?: ArchetypeBuildOptions
): RepairGuide {
  const fullText = [
    guide.title,
    guide.device.name,
    guide.device.category,
    ...guide.steps.map((s) => `${s.title} ${s.instructions.join(' ')}`),
  ].join(' ');
  const detectedLocale = options?.locale ?? detectTextLanguage(fullText);
  const archetype =
    forcedArchetype ??
    detectDeviceArchetype(guide.device.name, guide.title, guide.device.category);
  const dims = getArchetypeDimensions(archetype, options?.aspectRatio);
  const parts = buildArchetypeParts(archetype, {
    chassisColor: options?.chassisColor,
    aspectRatio: options?.aspectRatio,
    locale: detectedLocale,
  });

  const coverPart =
    parts.find((p) => p.kind === 'shell' && (p.layer ?? 0) >= 4) ?? parts[parts.length - 1];
  const partRemovedStepMap = new Map<string, number>();
  const allScrews: RepairScrew[] = [];
  const hotspots: HotspotPin[] = [];
  const totalSteps = guide.steps.length;

  let lastKnownTitle = '';

  const steps: RepairStep[] = guide.steps.map((step, idx) => {
    const stepNum = idx + 1;
    // Inherit section title for untitled iFixit continuation steps (e.g. Steps 8-9 under Step 7 "Akkuplatine abtrennen")
    const effectiveTitle = step.title?.trim() ? step.title.trim() : lastKnownTitle;
    if (step.title?.trim()) {
      lastKnownTitle = step.title.trim();
    }

    const coverAlreadyOff = coverPart ? (partRemovedStepMap.get(coverPart.id) ?? 99) < stepNum : false;
    let targets = findPartByKeyword(parts, effectiveTitle, step.instructions, coverAlreadyOff);

    if (targets.length === 0) {
      if (!coverAlreadyOff && coverPart) {
        targets = [coverPart.id];
      } else {
        const remaining = parts
          .filter((p) => (partRemovedStepMap.get(p.id) ?? 99) >= stepNum && (p.layer ?? 0) >= 2)
          .sort((a, b) => (b.layer ?? 0) - (a.layer ?? 0));
        targets = remaining[0] ? [remaining[0].id] : [parts[0].id];
      }
    }

    const primaryPart = parts.find((p) => p.id === targets[0]) ?? parts[0];
    const partTopY = primaryPart.position[1] + primaryPart.size[1] * 0.5;
    const stepScrews = extractScrewsForArchetypeStep(
      effectiveTitle,
      step.instructions,
      step.id,
      idx,
      dims,
      partTopY,
      primaryPart.id
    );
    allScrews.push(...stepScrews);

    const actionType = classifyStepAction(effectiveTitle, step.instructions, stepScrews.length);
    const fullLower = `${stripGuideMarkup(effectiveTitle)} ${step.instructions.map(stripGuideMarkup).join(' ')}`.toLowerCase();
    const partAnimations: Record<string, PartAnimationConfig> = {};

    // Strictly apply physical-causality removal guardrails
    for (const tid of targets) {
      const p = parts.find((x) => x.id === tid);
      if (!p) continue;
      if (
        !partRemovedStepMap.has(tid) &&
        canRemovePartAtStep({
          part: p,
          stepTitle: step.title || effectiveTitle,
          stepInstructions: step.instructions,
          stepNum,
          totalSteps,
          guideTitle: guide.title,
          actionType,
        })
      ) {
        partRemovedStepMap.set(tid, stepNum);
      }

      // Animations: keep bottom case seated/visibly in place on pry_clips (subtle edge markers, NO vanishing!)
      if (actionType === 'pry_clips' && p.kind === 'shell') {
        const isLeftOnly = /(linke[n]?\s+rasten|left\s+clip|anderen\s+seite)/i.test(fullLower);
        const isRightOnly = /(rechte[n]?\s+rasten|right\s+clip)/i.test(fullLower);
        const isRearSlide = /(schieberasten|hinteren?\s+kante|rear\s+edge)/i.test(fullLower);

        if (isRearSlide) {
          partAnimations[tid] = { slideVector: [0, 0.08, 0.65] };
          hotspots.push(
            {
              id: `hs_clip_rl_${stepNum}`,
              label: detectedLocale === 'de' ? 'Schieberaste hinten links' : 'Rear Slide Clip L',
              stepId: step.id,
              position: [Number((-dims.width * 0.34).toFixed(2)), Number((partTopY + 0.16).toFixed(2)), Number((-dims.depth * 0.45).toFixed(2))],
              color: '#38bdf8',
              note: detectedLocale === 'de' ? 'Bodenplatte flach nach vorne ziehen.' : 'Pull cover flat away from rear edge.',
            },
            {
              id: `hs_clip_rr_${stepNum}`,
              label: detectedLocale === 'de' ? 'Schieberaste hinten rechts' : 'Rear Slide Clip R',
              stepId: step.id,
              position: [Number((dims.width * 0.34).toFixed(2)), Number((partTopY + 0.16).toFixed(2)), Number((-dims.depth * 0.45).toFixed(2))],
              color: '#38bdf8',
              note: detectedLocale === 'de' ? 'Bodenplatte flach nach vorne ziehen.' : 'Pull cover flat away from rear edge.',
            }
          );
        } else if (isRightOnly) {
          hotspots.push({
            id: `hs_clip_r_${stepNum}`,
            label: detectedLocale === 'de' ? 'Versteckte Raste rechts' : 'Right Edge Clip',
            stepId: step.id,
            position: [Number((dims.width * 0.46).toFixed(2)), Number((partTopY + 0.16).toFixed(2)), Number((dims.depth * 0.12).toFixed(2))],
            color: '#38bdf8',
            note: detectedLocale === 'de' ? 'Plektrum vorsichtig an der rechten Kante entlangführen.' : 'Slide opening pick along right edge.',
          });
        } else if (isLeftOnly) {
          hotspots.push({
            id: `hs_clip_l_${stepNum}`,
            label: detectedLocale === 'de' ? 'Versteckte Raste links' : 'Left Edge Clip',
            stepId: step.id,
            position: [Number((-dims.width * 0.46).toFixed(2)), Number((partTopY + 0.16).toFixed(2)), Number((dims.depth * 0.12).toFixed(2))],
            color: '#38bdf8',
            note: detectedLocale === 'de' ? 'Plektrum vorsichtig an der linken Kante entlangführen.' : 'Slide opening pick along left edge.',
          });
        } else {
          hotspots.push(
            {
              id: `hs_clip_fl_${stepNum}`,
              label: detectedLocale === 'de' ? 'Saugnapf / Vorderkante' : 'Suction Cup / Front Edge',
              stepId: step.id,
              position: [0, Number((partTopY + 0.18).toFixed(2)), Number((dims.depth * 0.42).toFixed(2))],
              color: '#38bdf8',
              note: detectedLocale === 'de' ? 'Leichten Spalt an der Vorderkante erzeugen.' : 'Create small gap along front edge.',
            }
          );
        }
      } else if (actionType === 'peel_adhesive' && (p.kind === 'battery' || p.id.includes('battery'))) {
        hotspots.push(
          {
            id: `hs_tab_l_${stepNum}`,
            label: detectedLocale === 'de' ? 'Klebestreifen-Zuglasche' : 'Adhesive Pull Tab',
            stepId: step.id,
            position: [Number((-dims.width * 0.22).toFixed(2)), Number((partTopY + 0.14).toFixed(2)), Number((dims.depth * 0.42).toFixed(2))],
            color: '#f59e0b',
            note: detectedLocale === 'de' ? 'Klebestreifen flach und langsam herausziehen.' : 'Pull stretch-release tab slowly at a flat angle.',
          },
          {
            id: `hs_tab_r_${stepNum}`,
            label: detectedLocale === 'de' ? 'Klebestreifen-Zuglasche' : 'Adhesive Pull Tab',
            stepId: step.id,
            position: [Number((dims.width * 0.22).toFixed(2)), Number((partTopY + 0.14).toFixed(2)), Number((dims.depth * 0.42).toFixed(2))],
            color: '#f59e0b',
            note: detectedLocale === 'de' ? 'Klebestreifen flach und langsam herausziehen.' : 'Pull stretch-release tab slowly at a flat angle.',
          }
        );
      } else if (actionType === 'lift_part' && p.kind === 'shell') {
        if (/(aufklappen|klappen|fold|hinge|scharnier|book)/i.test(fullLower)) {
          partAnimations[tid] = {
            hingePivot: [0, 0, -p.size[2] * 0.5],
            hingeAxis: 'x',
            hingeAngleDeg: -95,
          };
        }
      } else if (actionType === 'unplug_cable' && p.id.includes('battery_bracket')) {
        partAnimations[tid] = {
          hingePivot: [0, 0, -p.size[2] * 0.42],
          hingeAxis: 'x',
          hingeAngleDeg: -38,
        };
      }
    }

    const isFlippedFront = /(umdrehen|flip\s+over|vorderseite|display\s+öffnen|open\s+the\s+display)/i.test(fullLower);
    const camPos: Vec3 = isFlippedFront
      ? [3.5, 13.5, 15.5]
      : idx % 2 === 0
        ? [5.5, 15.2, 13.5]
        : [-5.2, 14.8, 13.8];

    const ribbonIds = targets.filter((id) => {
      const p = parts.find((x) => x.id === id);
      return p && (p.kind === 'zif' || p.kind === 'ribbon');
    });

    return {
      ...step,
      targetIds: targets,
      screwIds: stepScrews.map((s) => s.id),
      ribbonIds,
      cameraPose: { position: camPos, target: [0, 0.3, 0] },
      explosionFactor: 0,
      partAnimations: Object.keys(partAnimations).length > 0 ? partAnimations : undefined,
    };
  });

  // Commit removedAtStep onto parts (ensure base chassis/lid stay visible at 99)
  const finalParts = parts.map((p) => ({
    ...p,
    removedAtStep: (p.layer ?? 0) <= 1 ? 99 : partRemovedStepMap.get(p.id) ?? 99,
  }));

  return {
    ...guide,
    geometryAccuracy: 'hybrid-schematic',
    device: {
      ...guide.device,
      category: guide.device.category || archetype,
      notes: `${(guide.device.notes || '').replace(/\[Archetype:\s*[a-z_]+\]/gi, '').trim()} [Archetype: ${archetype}]`.trim(),
    },
    parts: finalParts,
    screws: allScrews,
    hotspots,
    steps,
  };
}
