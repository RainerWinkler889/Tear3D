import { DeviceArchetype, stripGuideMarkup, stripReassemblyTail } from '../utils/deviceArchetypes';

export const GLOBAL_TIMELINE_SYSTEM_PROMPT = `You are Tear3D's fast 3D disassembly planner. Return ONLY ONE minimal valid JSON object (no markdown, no prose, no <think>):
{"archetype":"laptop|smartphone|tablet|handheld|controller|console|generic_electronics","chassisColor":"#4b5563","partSchedule":{"bottom_case":6,"trackpad_bracket":11,"battery":29},"steps":[{"n":1,"a":"unscrew","p":"bottom_case","s":8,"g":[[4,9.3,"back_edge"],[4,5.0,"front_edge"]]}]}
Rules:
1. partSchedule: ONLY include parts actually removed (1-based step integer). Omit unremoved parts.
   - bottom_case ONLY on lift_part step (NEVER unscrew/pry_clips).
   - battery ONLY on final battery-removal step (NEVER cable/connector/tape/info steps).
2. steps: ONLY list steps with screws (s>0), pry_clips, remove_bracket, or lift_part. Keep ultra-compact (~120-250 tokens total).
   - n=stepNumber, a=actionType(unscrew|pry_clips|unplug_cable|remove_bracket|peel_adhesive|lift_part|flip_device|info_only), p=targetPartId(bottom_case|battery_connector_bracket|trackpad_bracket|battery_flex|trackpad_flex|battery|logic_board|fans|trackpad|display_lid|speakers), s=exactScrewCount, g=[[count,lengthMm,zone]] where zone in back_edge|front_edge|left_edge|right_edge|center_board|battery_connector|trackpad_bracket|corners.
   - Singular screw=1. Never sum summary+breakdown (8=4+4, NOT 16). Never confuse T3/T5/P5/mm with screw counts.`;

export function buildGlobalTimelineUserPrompt(params: {
  title: string;
  deviceName: string;
  tools: string[];
  translateToGerman: boolean;
  steps: {
    stepNumber: number;
    title: string;
    instructions: string[];
  }[];
}): string {
  let lastTitle = '';
  const stepLines = params.steps
    .map((s) => {
      const cleanTitle = stripGuideMarkup(s.title);
      const effectiveTitle = cleanTitle || `(${lastTitle || 'cont.'})`;
      if (cleanTitle) lastTitle = cleanTitle;
      const bodyLines = stripReassemblyTail(s.instructions);
      const conciseBody = bodyLines.slice(0, 3).join(' | ').slice(0, 115);
      return `${s.stepNumber}. ${effectiveTitle}: ${conciseBody}`;
    })
    .join('\n');

  return [
    `Device: ${params.deviceName} | Guide: ${params.title}`,
    `Tools: ${params.tools.slice(0, 6).join(', ') || 'Toolkit'}`,
    params.translateToGerman ? 'Include concise German "titleDe" on listed steps.' : '',
    `Steps:\n${stepLines}`,
    'JSON only:',
  ]
    .filter(Boolean)
    .join('\n');
}

export const SINGLE_STEP_VISION_SYSTEM_PROMPT = `Locate screw holes, connectors, or clip pry points in this single repair photo in normalized [u,v] in 0..1 (u:0=left,1=right; v:0=top/rear,1=bottom/front).
Return ONLY compact JSON (no markdown, no <think>):
{"screws":[{"u":0.12,"v":0.08}],"connectors":[{"u":0.5,"v":0.42,"label":"Flex"}],"pryPoints":[]}
Rules: Return EXACTLY expectedScrewCount items in "screws" (0 -> []). Keep arrays minimal.`;

export function buildSingleStepVisionUserPrompt(params: {
  archetype: DeviceArchetype;
  stepNumber: number;
  title: string;
  instructions: string[];
  expectedScrewCount: number;
}): string {
  const cleanTitle = stripGuideMarkup(params.title);
  const body = stripReassemblyTail(params.instructions).slice(0, 3).join(' | ').slice(0, 160);
  return `Archetype:${params.archetype} | Step ${params.stepNumber}: ${cleanTitle} | expectedScrewCount:${params.expectedScrewCount}\n${body}\nJSON only:`;
}
