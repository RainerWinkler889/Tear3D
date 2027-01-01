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
        liftVector: [0, 1.6, 0.2],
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
        name: isDe ? 'Akku-BMU- & Trackpad-Flachbandkabel' : 'Battery BMU & Trackpad Flex Cable',
        kind: 'zif',
        layer: 4,
        removedAtStep: 99,
        liftVector: [0, 0.9, 0],
        position: [0, 0.52, -d * 0.06],
        explodedOffset: [0, 2.0, 0],
        size: [1.8, 0.08, 0.85],
        color: '#d97706',
        latchSide: 'flip-up',
        ribbonEntryDir: 'bottom',
        fragile: true,
        description: isDe
          ? 'Zentraler Akku-Datenstecker (BMU) & Trackpad-ZIF-Kabel zwischen Akku und Logic Board.'
          : 'Central Battery Management Unit (BMU) & Trackpad ZIF flex connector.',
        schematicNote: 'archetype:laptop:ribbon',
      },
      {
        id: 'arch_laptop_bottom_plate',
        name: isDe ? 'Aluminium-Gehäuseboden (Bodenplatte)' : 'Aluminum Bottom Case Plate',
        kind: 'shell',
        layer: 5,
        removedAtStep: 99,
        liftVector: [0, 2.0, 0.35],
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

interface ScrewZoneSpec {
  positions: [number, number][];
}

/**
 * Generates clean, edge-aligned perimeter or zone screw positions (NEVER clumped in center!).
 */
function distributeScrewsInZone(
  text: string,
  count: number,
  dims: ArchetypeDims
): ScrewZoneSpec {
  const lower = text.toLowerCase();
  const hw = dims.width * 0.45;
  const hd = dims.depth * 0.45;
  const pts: [number, number][] = [];

  const hasBack = /(hintere\s*kante|rückkante|back\s*edge|rear\s*edge|scharnier|hinge|oben\b|top\s*edge)/.test(lower);
  const hasFront = /(vordere\s*kante|vorderkante|front\s*edge|unten\b|bottom\s*edge|trackpad)/.test(lower);
  const hasLeft = /(\blinks\b|linke\s*seite|left\s*edge|left\s*side)/.test(lower);
  const hasRight = /(\brechts\b|rechte\s*seite|right\s*edge|right\s*side)/.test(lower);
  const hasFan = /(lüfter|fan|kühler|heatsink)/.test(lower);
  const hasBattery = /(akku|battery|batterie)/.test(lower) && !/(bodenplatte|bottom\s*case|gehäuseboden|cover|deckel)/.test(lower);

  const linspace = (a: number, b: number, n: number): number[] => {
    if (n <= 1) return [(a + b) * 0.5];
    return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  };

  if (hasBack && !hasFront) {
    const xs = linspace(-hw * 0.86, hw * 0.86, count);
    xs.forEach((x) => pts.push([Number(x.toFixed(2)), Number((-hd).toFixed(2))]));
    return { positions: pts };
  }

  if (hasFront && !hasBack) {
    const xs = linspace(-hw * 0.86, hw * 0.86, count);
    xs.forEach((x) => pts.push([Number(x.toFixed(2)), Number(hd.toFixed(2))]));
    return { positions: pts };
  }

  if (hasLeft && !hasRight) {
    const zs = linspace(-hd * 0.82, hd * 0.82, count);
    zs.forEach((z) => pts.push([Number((-hw).toFixed(2)), Number(z.toFixed(2))]));
    return { positions: pts };
  }

  if (hasRight && !hasLeft) {
    const zs = linspace(-hd * 0.82, hd * 0.82, count);
    zs.forEach((z) => pts.push([Number(hw.toFixed(2)), Number(z.toFixed(2))]));
    return { positions: pts };
  }

  if (hasFan) {
    const basePts: [number, number][] = [
      [-hw * 0.62, -hd * 0.72],
      [-hw * 0.42, -hd * 0.35],
      [-hw * 0.72, -hd * 0.35],
      [hw * 0.62, -hd * 0.72],
      [hw * 0.42, -hd * 0.35],
      [hw * 0.72, -hd * 0.35],
    ];
    for (let i = 0; i < count; i++) {
      pts.push(basePts[i % basePts.length].map((n) => Number(n.toFixed(2))) as [number, number]);
    }
    return { positions: pts };
  }

  if (hasBattery) {
    const bx = hw * 0.72;
    const bzTop = hd * 0.04;
    const bzBot = hd * 0.72;
    const ring: [number, number][] = [
      [-bx, bzTop],
      [bx, bzTop],
      [-bx, bzBot],
      [bx, bzBot],
      [0, bzTop],
      [0, bzBot],
    ];
    for (let i = 0; i < count; i++) {
      pts.push(ring[i % ring.length].map((n) => Number(n.toFixed(2))) as [number, number]);
    }
    return { positions: pts };
  }

  // Default: crisp rectangular perimeter distribution (corners first, then evenly along rear/front/side edges)
  if (count === 1) {
    pts.push([0, Number((-hd * 0.88).toFixed(2))]);
  } else if (count === 2) {
    pts.push([Number((-hw * 0.78).toFixed(2)), Number((-hd).toFixed(2))]);
    pts.push([Number((hw * 0.78).toFixed(2)), Number((-hd).toFixed(2))]);
  } else if (count === 4) {
    pts.push([-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]);
  } else {
    // Distribute cleanly around rear & front edges (e.g., 8 MacBook Pro bottom-case Pentalobe screws: 4 rear + 4 front!)
    const rearCount = Math.ceil(count / 2);
    const frontCount = count - rearCount;
    linspace(-hw * 0.92, hw * 0.92, rearCount).forEach((x) =>
      pts.push([Number(x.toFixed(2)), Number((-hd).toFixed(2))])
    );
    linspace(-hw * 0.92, hw * 0.92, frontCount).forEach((x) =>
      pts.push([Number(x.toFixed(2)), Number(hd.toFixed(2))])
    );
  }
  return {
    positions: pts.map(([x, z]) => [Number(x.toFixed(2)), Number(z.toFixed(2))]),
  };
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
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
  ein: 1,
  eine: 1,
  einen: 1,
  zwei: 2,
  beiden: 2,
  beide: 2,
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
};

export function extractScrewsForArchetypeStep(
  text: string,
  stepId: string,
  stepIndex: number,
  dims: ArchetypeDims,
  partTopY?: number
): RepairScrew[] {
  const lower = text.toLowerCase();
  if (!/(screw|schraube|schrauben|pentalobe|torx|phillips|tri-?point|jis)/i.test(lower)) {
    return [];
  }
  // Avoid creating screws on steps that only mention "ohne Schrauben" or "already removed"
  if (/(keine\s+schrauben|no\s+screws|reinstall\s+the\s+screws)/i.test(lower)) {
    return [];
  }

  const mmMatch = text.match(/(\d+(?:[.,]\d+)?)\s*mm/i);
  const countRegex =
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|ein|eine|einen|zwei|beide|beiden|drei|vier|fünf|fuenf|sechs|sieben|acht|neun|zehn|elf|zwölf|zwoelf|\d+)\s+(?:[\wäöüß#.,-]+\s+){0,4}(?:screws?|schrauben?)\b/gi;

  let totalCount = 0;
  let m: RegExpExecArray | null;
  while ((m = countRegex.exec(text)) !== null) {
    const token = m[1].toLowerCase();
    const n = NUMBER_WORDS[token] ?? parseInt(token, 10);
    if (!Number.isNaN(n) && n > 0 && n <= 16) {
      totalCount += n;
    }
  }
  if (totalCount === 0) {
    if (/(entfern|lös|remove|unscrew|herausdreh)/i.test(lower) && /(screw|schraube)/i.test(lower)) {
      totalCount = 4;
    } else {
      return [];
    }
  }
  totalCount = Math.min(14, totalCount);

  const lengthMm = mmMatch ? parseFloat(mmMatch[1].replace(',', '.')) : 3.2;
  const driver = /p5|pentalobe/i.test(lower)
    ? 'Pentalobe P5'
    : /p2/i.test(lower)
      ? 'Pentalobe P2'
      : /t3\b/i.test(lower)
        ? 'Torx T3'
        : /t4\b/i.test(lower)
          ? 'Torx T4'
          : /t5\b/i.test(lower)
            ? 'Torx T5'
            : /t8\b/i.test(lower)
              ? 'Torx T8'
              : /torx/i.test(lower)
                ? 'Torx'
                : /y000|tri-?point/i.test(lower)
                  ? 'Tri-Point Y000'
                  : 'Phillips #00';

  const palette = ['#ef4444', '#f59e0b', '#38bdf8', '#a855f7', '#ec4899', '#10b981'];
  const color = palette[stepIndex % palette.length];
  const { positions } = distributeScrewsInZone(text, totalCount, dims);
  const yPos = typeof partTopY === 'number' ? partTopY + 0.14 : dims.topY;

  return positions.map(([rx, rz], idx) => ({
    id: `scr_${stepIndex + 1}_${idx + 1}`,
    label: `S${stepIndex + 1}-${idx + 1}`,
    group: `${lengthMm} mm ${driver} (Step ${stepIndex + 1})`,
    driver,
    lengthMm,
    removedAtStep: stepIndex + 1,
    liftVector: [0, 0.95, 0],
    color,
    position: [rx, Number(yPos.toFixed(2)), rz],
    explodedOffset: [0, Math.max(1.2, 4.4 - stepIndex * 0.3), 0],
    stepId,
  }));
}

function findPartByKeyword(parts: RepairPart[], text: string): string[] {
  const lower = text.toLowerCase();
  const matched: string[] = [];
  const hasId = (frag: string) => parts.find((p) => p.id.includes(frag))?.id;

  const coverId =
    hasId('bottom_plate') || hasId('back_glass') || hasId('back_shell') || hasId('cover') || parts[parts.length - 1]?.id;
  const batteryId = hasId('battery') || hasId('psu');
  const pcbId = hasId('pcb');
  const fanId = hasId('fan') || hasId('cooling');
  const trackpadId = hasId('trackpad');
  const speakerId = hasId('speaker') || hasId('bottom_mod') || hasId('rumble');
  const ribbonId = hasId('ribbon');
  const displayId = hasId('display') || hasId('lid') || hasId('front');

  if (/(bodenplatte|gehäuseboden|bottom\s*case|bottom\s*plate|rückseite|back\s*cover|rear\s*cover|pentalobe|abdeckung|deckel|gehäuse|shell|clips|saugnapf|suction)/.test(lower) && coverId) {
    matched.push(coverId);
  }
  if (/(akku|batterie|battery|klebestreifen|pull\s*tab|adhesive\s*strip|bmu)/.test(lower) && batteryId) {
    matched.push(batteryId);
  }
  if (/(kabel|stecker|connector|zif|flex|ribbon|flachband|trennen|abziehen|unplug|disconnect)/.test(lower) && ribbonId) {
    matched.push(ribbonId);
  }
  if (/(lüfter|fan|kühl|heatsink|heatpipe)/.test(lower) && fanId) {
    matched.push(fanId);
  }
  if (/(trackpad|touchpad)/.test(lower) && trackpadId) {
    matched.push(trackpadId);
  }
  if (/(lautsprecher|speaker|taptic|vibrat|rumble|usb-?c|ladebuchse|charging)/.test(lower) && speakerId) {
    matched.push(speakerId);
  }
  if (/(logic\s*board|mainboard|motherboard|hauptplatine|platine|pcb)/.test(lower) && pcbId) {
    matched.push(pcbId);
  }
  if (/(bildschirm|display|screen|lcd|oled|scharnier|hinge)/.test(lower) && !/(bodenplatte|bottom\s*case)/.test(lower) && displayId) {
    matched.push(displayId);
  }

  return Array.from(new Set(matched));
}

/**
 * Applies a rich, deterministic 3D archetype & smart DE/EN spatial mapping to any imported RepairGuide.
 * Guarantees realistic hardware layers, edge-aligned screws, progressive `removedAtStep`,
 * and realistic hinge/slide/lift animations even when Local AI is offline.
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
  const hotspots: HotspotPin[] = [...(guide.hotspots ?? [])];

  const steps: RepairStep[] = guide.steps.map((step, idx) => {
    const stepNum = idx + 1;
    const text = `${step.title} ${step.instructions.join(' ')}`;
    const lower = text.toLowerCase();
    let targets = findPartByKeyword(parts, text);
    if (targets.length === 0) {
      // Progressive default layer targeting based on step order
      const coverAlreadyOff = coverPart ? (partRemovedStepMap.get(coverPart.id) ?? 99) < stepNum : false;
      if (!coverAlreadyOff && coverPart) targets = [coverPart.id];
      else {
        const remaining = parts
          .filter((p) => (partRemovedStepMap.get(p.id) ?? 99) >= stepNum && (p.layer ?? 0) >= 2)
          .sort((a, b) => (b.layer ?? 0) - (a.layer ?? 0));
        targets = remaining[0] ? [remaining[0].id] : [parts[0].id];
      }
    }

    const primaryPart = parts.find((p) => p.id === targets[0]) ?? parts[0];
    const partTopY = primaryPart.position[1] + primaryPart.size[1] * 0.5;
    const stepScrews = extractScrewsForArchetypeStep(text, step.id, idx, dims, partTopY);
    allScrews.push(...stepScrews);

    const isScrewOnly =
      stepScrews.length > 0 &&
      !/(abheben|abnehmen|entfernen\s+sie\s+die\s+bodenplatte|lift\s+off|remove\s+the\s+bottom|remove\s+the\s+cover|aufhebeln|ausklipsen|slide\s+off|herausnehmen)/.test(
        lower
      );

    const isRemovalAction =
      !isScrewOnly &&
      /(abheben|abnehmen|entfernen|herausnehmen|ausbauen|lösen|trennen|abziehen|aufklappen|schieben|lift|remove|pull\s+off|pry|slide|disconnect|unplug|separate|peel)/.test(
        lower
      );

    const partAnimations: Record<string, PartAnimationConfig> = { ...(step.partAnimations ?? {}) };

    // Assign realistic animations & progressive removedAtStep
    for (const tid of targets) {
      const p = parts.find((x) => x.id === tid);
      if (!p) continue;
      if (isRemovalAction && !partRemovedStepMap.has(tid) && (p.layer ?? 0) >= 2) {
        partRemovedStepMap.set(tid, stepNum);
      }

      if (/(aufklappen|klappen|fold|hinge|scharnier|book)/.test(lower) && p.kind === 'shell') {
        partAnimations[tid] = {
          hingePivot: [0, 0, -p.size[2] * 0.5],
          hingeAxis: 'x',
          hingeAngleDeg: -95,
        };
      } else if (/(schieben|schieb|slide|nach\s+vorne|toward\s+the\s+front)/.test(lower) && p.kind === 'shell') {
        partAnimations[tid] = {
          slideVector: [0, 0.2, 2.2],
        };
      } else if (/(clips|klips|saugnapf|suction|hebeln|pry)/.test(lower) && p.kind === 'shell') {
        partAnimations[tid] = {
          hingePivot: [0, 0, -p.size[2] * 0.48],
          hingeAxis: 'x',
          hingeAngleDeg: -26,
        };
        // Add subtle edge pry hotspots
        hotspots.push(
          {
            id: `hs_pry_l_${stepNum}`,
            label: detectedLocale === 'de' ? 'Clip / Hebelpunkt links' : 'Left Edge Clip',
            stepId: step.id,
            position: [Number((-dims.width * 0.44).toFixed(2)), Number((partTopY + 0.15).toFixed(2)), Number((dims.depth * 0.35).toFixed(2))],
            color: '#38bdf8',
            note: detectedLocale === 'de' ? 'Halteclip vorsichtig lösen.' : 'Release retention clip carefully.',
          },
          {
            id: `hs_pry_r_${stepNum}`,
            label: detectedLocale === 'de' ? 'Clip / Hebelpunkt rechts' : 'Right Edge Clip',
            stepId: step.id,
            position: [Number((dims.width * 0.44).toFixed(2)), Number((partTopY + 0.15).toFixed(2)), Number((dims.depth * 0.35).toFixed(2))],
            color: '#38bdf8',
            note: detectedLocale === 'de' ? 'Halteclip vorsichtig lösen.' : 'Release retention clip carefully.',
          }
        );
      }
    }

    // Camera framing adjusted by view side / action zone
    const isFlippedFront = /(umdrehen|flip\s+over|vorderseite|display\s+öffnen|open\s+the\s+display)/.test(lower);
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
      notes: `${guide.device.notes || ''} [Archetype: ${archetype}]`.trim(),
    },
    parts: finalParts,
    screws: allScrews,
    hotspots,
    steps,
  };
}
