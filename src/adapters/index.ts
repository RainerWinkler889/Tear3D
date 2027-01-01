import { RepairGuide, RepairPart, RepairScrew, RepairStep, StepWarning } from '../types/repair';

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 48) || `guide-${Date.now()}`
  );
}

/**
 * Generates clean schematic layered assembly blocks for newly imported text/URL/video guides
 * so the 3D viewport is immediately interactive and ready for custom mesh or hotspot placement.
 */
export function buildDefaultSchematicParts(): RepairPart[] {
  return [
    {
      id: 'part_back_cover',
      name: 'Back Cover / Rear Shell',
      kind: 'shell',
      layer: 4,
      position: [0, 1.3, 0],
      explodedOffset: [0, 3.6, 0],
      size: [14.0, 0.35, 8.6],
      color: '#334155',
      description: 'Schematic outer rear cover.',
      schematicNote: 'Auto-generated schematic placeholder.',
    },
    {
      id: 'part_battery',
      name: 'Battery Pack',
      kind: 'battery',
      layer: 3,
      position: [-3.2, 0.85, 0.5],
      explodedOffset: [-0.5, 2.5, 0.2],
      size: [4.6, 0.45, 3.6],
      color: '#1e293b',
      description: 'Schematic battery pack.',
      schematicNote: 'Auto-generated schematic placeholder.',
    },
    {
      id: 'part_pcb',
      name: 'Main PCB / Motherboard',
      kind: 'pcb',
      layer: 2,
      position: [0, 0.35, 0],
      explodedOffset: [0, 1.2, 0],
      size: [13.0, 0.3, 7.6],
      color: '#0f4c5c',
      description: 'Schematic motherboard layer.',
      schematicNote: 'Auto-generated schematic placeholder.',
    },
    {
      id: 'part_ribbon_main',
      name: 'Primary Display / ZIF Ribbon',
      kind: 'zif',
      layer: 2,
      position: [2.2, 0.55, -1.2],
      explodedOffset: [0.3, 1.5, -0.2],
      size: [1.8, 0.08, 0.7],
      color: '#f59e0b',
      latchSide: 'flip-up',
      fragile: true,
      description: 'Schematic flex ribbon & ZIF connector.',
    },
    {
      id: 'part_display',
      name: 'Display / Front Assembly',
      kind: 'lcd',
      layer: 1,
      position: [0, -0.35, 0],
      explodedOffset: [0, -0.8, 0],
      size: [13.6, 0.42, 8.2],
      color: '#64748b',
      description: 'Schematic display / front chassis layer.',
    },
  ];
}

export function extractWarningsFromText(text: string): StepWarning[] {
  const warnings: StepWarning[] = [];
  const lower = text.toLowerCase();
  const isDe =
    /\b(schraube|schrauben|akku|gehäuse|bodenplatte|entfernen|abheben|lösen|vorsichtig|flachbandkabel|stecker|kante|scharnier|rückseite|öffnen|umdrehen|gummifuß|klebestreifen)\b/.test(
      lower
    );

  if (/(zif|latch|flap|bail|connector clip|verriegelung|klappe|bügel)/.test(lower)) {
    warnings.push({
      severity: 'danger',
      category: 'zif-clip',
      message: isDe
        ? 'Empfindliche ZIF-Verriegelung erkannt — Klappe behutsam mit einem flachen Kunststoff-Spudger anheben.'
        : 'Fragile ZIF connector latch mentioned — lift gently with a flat plastic spudger.',
    });
  }
  if (/(ribbon|flex cable|tear|rip|shear|hinge cable|flachbandkabel|abreiß|reiß|knick)/.test(lower)) {
    warnings.push({
      severity: 'danger',
      category: 'ribbon-tear',
      message: isDe
        ? 'Abrissgefahr bei Flachbandkabeln — Gehäuse langsam öffnen und Kabel spannungsfrei trennen.'
        : 'Delicate flex ribbon hazard — open slowly and disconnect before pulling parts clear.',
    });
  }
  if (/(hidden|rubber|bumper|underneath|sticker|foot|gummifuß|versteckt|unter)/.test(lower) && /(screw|schraube)/.test(lower)) {
    warnings.push({
      severity: 'caution',
      category: 'hidden-screw',
      message: isDe
        ? 'Versteckte Schraube erkannt — unter Gummifüßen, Abdeckungen oder Aufklebern prüfen.'
        : 'Hidden screw detected — check under rubber bumpers, feet, or labels.',
    });
  }
  if (/(adhesive|heat|glue|pry|tape|klebestreifen|kleber|erwärm|hebeln)/.test(lower)) {
    warnings.push({
      severity: 'caution',
      category: 'adhesive',
      message: isDe
        ? 'Klebeverbindung erkannt — langsam und gleichmäßig lösen, um Glasbruch oder Kabelrisse zu vermeiden.'
        : 'Adhesive bond noted — work slowly around corners to avoid cracking glass or tearing flex cables.',
    });
  }
  if (/(upside-down|orientation|polarity|short|insulation|kapton|kurzschluss|polung|ausrichtung|isolier)/.test(lower)) {
    warnings.push({
      severity: 'danger',
      category: 'polarity',
      message: isDe
        ? 'Ausrichtungs- oder Isolationshinweis — exakte Orientierung vor dem Ausbau dokumentieren.'
        : 'Orientation or electrical insulation warning — document orientation before removal.',
    });
  }
  return warnings;
}

export function extractToolsFromText(text: string): string[] {
  const tools = new Set<string>();
  const checks: [RegExp, string][] = [
    [/pentalobe\s*p?5|\bp5\b/i, 'Pentalobe P5 Screwdriver'],
    [/pentalobe\s*p?2|\bp2\b/i, 'Pentalobe P2 Screwdriver'],
    [/jis\s*#?00|jis\s*00/i, 'JIS #00 Screwdriver'],
    [/phillips\s*#?000|ph000/i, 'Phillips #000 Screwdriver'],
    [/phillips\s*#?00|ph00|kreuzschlitz/i, 'Phillips #00 Screwdriver'],
    [/phillips\s*#?0\b|ph0\b/i, 'Phillips #0 Screwdriver'],
    [/tri-?point|tri-?wing|y000|y00/i, 'Tri-Point Y000 Screwdriver'],
    [/torx\s*t(\d+)|\bt([3-9])\b/i, 'Torx Precision Driver'],
    [/spudger|hebelwerkzeug/i, 'Plastic Spudger'],
    [/opening tool|pry tool|guitar pick|plectrum|öffnungswerkzeug|plektrum/i, 'Plastic Opening Tool'],
    [/tweezer|pinzette/i, 'Fine Tweezers'],
    [/heat gun|iOpener|hair dryer|heißluft|fön/i, 'Heat Source / iOpener'],
    [/suction|saugnapf|saugheber/i, 'Suction Handle'],
    [/isopropyl|ipa|alcohol|alkohol/i, 'Isopropyl Alcohol (90%+)'],
  ];
  for (const [re, label] of checks) {
    if (re.test(text)) tools.add(label);
  }
  return Array.from(tools);
}

export function inferTargetParts(text: string, parts: RepairPart[]): string[] {
  const lower = text.toLowerCase();
  const targets: string[] = [];
  if (/cover|case|shell|housing|back/.test(lower)) targets.push('part_back_cover');
  if (/battery|power/.test(lower)) targets.push('part_battery');
  if (/motherboard|logic board|pcb|board/.test(lower)) targets.push('part_pcb');
  if (/ribbon|zif|cable|flex|connector/.test(lower)) targets.push('part_ribbon_main');
  if (/lcd|screen|display|digitizer|touch/.test(lower)) targets.push('part_display');
  const validIds = new Set(parts.map((p) => p.id));
  const filtered = targets.filter((id) => validIds.has(id));
  return filtered.length > 0 ? filtered : parts[0] ? [parts[0].id] : [];
}

export function extractScrewsForStep(
  text: string,
  stepId: string,
  stepIndex: number
): RepairScrew[] {
  const screws: RepairScrew[] = [];
  const mmMatch = text.match(/(\d+(?:\.\d+)?)\s*mm/i);
  const countMatch = text.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(?:[\w.-]+\s+){0,3}screws?\b/i);
  const wordMap: Record<string, number> = {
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
  };
  let count = 0;
  if (countMatch) {
    const raw = countMatch[1].toLowerCase();
    count = wordMap[raw] ?? Math.min(12, parseInt(raw, 10) || 0);
  } else if (/screw/i.test(text)) {
    count = 2;
  }
  if (count <= 0) return [];

  const lengthMm = mmMatch ? parseFloat(mmMatch[1]) : 4.0;
  const palette = ['#ef4444', '#f59e0b', '#38bdf8', '#a855f7', '#ec4899', '#22c55e'];
  const color = palette[stepIndex % palette.length];
  const driver = /y000|tri-?point/i.test(text)
    ? 'Tri-Point Y000'
    : /torx|t\d/i.test(text)
      ? 'Torx'
      : 'Phillips #00';

  for (let i = 0; i < count; i++) {
    const angle = (i / Math.max(count, 1)) * Math.PI * 2;
    const rx = Math.cos(angle) * 5.2;
    const rz = Math.sin(angle) * 3.1;
    screws.push({
      id: `scr_${stepIndex + 1}_${i + 1}`,
      label: `S${stepIndex + 1}-${i + 1}`,
      group: `${lengthMm} mm Step ${stepIndex + 1} (${driver})`,
      driver,
      lengthMm,
      removedAtStep: stepIndex + 1,
      liftVector: [0, 0.9, 0],
      color,
      position: [Number(rx.toFixed(2)), 1.35 - stepIndex * 0.08, Number(rz.toFixed(2))],
      explodedOffset: [0, Math.max(0.8, 3.6 - stepIndex * 0.35), 0],
      stepId,
    });
  }
  return screws;
}

export function normalizeImportedGuide(raw: Partial<RepairGuide>): RepairGuide {
  const parts = raw.parts && raw.parts.length > 0 ? raw.parts : buildDefaultSchematicParts();
  const steps: RepairStep[] =
    raw.steps && raw.steps.length > 0
      ? raw.steps.map((s, idx) => ({
          id: s.id || `step_${idx + 1}`,
          index: idx,
          phase: s.phase || 'Teardown',
          title: s.title || `Step ${idx + 1}`,
          instructions: Array.isArray(s.instructions) && s.instructions.length > 0 ? s.instructions : ['Inspect component carefully.'],
          reassemblyNotes: s.reassemblyNotes ?? [],
          targetIds: s.targetIds && s.targetIds.length > 0 ? s.targetIds : inferTargetParts(s.title || '', parts),
          screwIds: s.screwIds ?? [],
          ribbonIds: s.ribbonIds ?? [],
          removedPartIds: s.removedPartIds ?? [],
          cameraPose: s.cameraPose ?? { position: [0, 11.5, 9.5], target: [0, 0.5, 0] },
          explosionFactor:
            typeof s.explosionFactor === 'number'
              ? Math.max(0, Math.min(1, s.explosionFactor))
              : Number((idx / Math.max(1, (raw.steps?.length ?? 1) - 1)).toFixed(2)),
          tools: s.tools ?? [],
          warnings: s.warnings ?? [],
          sourceRef: s.sourceRef,
          referenceImageUrl: s.referenceImageUrl,
          isolatedBenchView: s.isolatedBenchView,
        }))
      : [
          {
            id: 'step_1',
            index: 0,
            title: 'Inspect Device',
            instructions: ['Review device layout and power off completely before starting.'],
            targetIds: [parts[0].id],
            cameraPose: { position: [0, 11.5, 9.5], target: [0, 0.5, 0] },
            explosionFactor: 0.15,
            tools: ['Plastic Opening Tool'],
            warnings: [],
          },
        ];

  return {
    schemaVersion: '1.0.0',
    id: raw.id || slugify(raw.title || 'imported-guide') + '-' + Date.now().toString(36),
    title: raw.title || 'Imported Repair Guide',
    summary: raw.summary || 'Imported into Tear3D with schematic 3D assembly placeholders.',
    difficulty: raw.difficulty || 'Moderate',
    estimatedTime: raw.estimatedTime || '30 – 90 min',
    geometryAccuracy: raw.geometryAccuracy || 'schematic',
    device: {
      manufacturer: raw.device?.manufacturer || 'Unknown',
      name: raw.device?.name || raw.title || 'Electronic Device',
      modelId: raw.device?.modelId || 'Schematic / Unspecified Model',
      category: raw.device?.category || 'Electronics',
      notes: raw.device?.notes || 'Imported guide — 3D positions are schematic placeholders editable via Hotspot/Step Editor.',
    },
    sources: raw.sources && raw.sources.length > 0 ? raw.sources : [{ title: 'Manual Import', type: 'custom' }],
    parts,
    screws: raw.screws ?? [],
    hotspots: raw.hotspots ?? [],
    steps,
    updatedAt: new Date().toISOString(),
  };
}
