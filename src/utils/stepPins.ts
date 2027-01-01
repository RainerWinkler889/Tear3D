import { RepairGuide, RepairStep } from '../types/repair';

/**
 * Computes a deterministic 1-based pin index map for the active step's focus parts,
 * ribbons, and screws so compact numbered 3D anchor pins (`1`, `2`, `3`...) in Viewport3D
 * synchronize 1-to-1 with numbered badges in InspectorPanel (eliminating overlapping text walls).
 */
export function computeStepPinMap(
  guide: RepairGuide,
  activeStep: RepairStep
): {
  partPinNumbers: Record<string, number>;
  screwPinNumbers: Record<string, number>;
} {
  const partPinNumbers: Record<string, number> = {};
  const screwPinNumbers: Record<string, number> = {};
  const stepNum = activeStep.index + 1;

  // Deterministic ordering: activeStep.targetIds first, then any other active parts
  let nextPin = 1;
  const targetOrder = [...(activeStep.targetIds ?? [])];
  for (const p of guide.parts) {
    if (p.removedAtStep === stepNum && !targetOrder.includes(p.id)) {
      targetOrder.push(p.id);
    }
  }

  for (const id of targetOrder) {
    const part = guide.parts.find((p) => p.id === id);
    if (!part) continue;
    // Skip reference-only non-active shells unless they are explicitly targeted
    if (activeStep.isolatedBenchView && !activeStep.targetIds.includes(id)) continue;
    partPinNumbers[id] = nextPin++;
  }

  // Assign sequential pin numbers to active step screws (kept separate from part pins if few, or continuing cleanly)
  const screwOrder = activeStep.screwIds ?? [];
  let screwPin = 1;
  for (const sid of screwOrder) {
    if (guide.screws.some((s) => s.id === sid)) {
      screwPinNumbers[sid] = screwPin++;
    }
  }

  return { partPinNumbers, screwPinNumbers };
}
