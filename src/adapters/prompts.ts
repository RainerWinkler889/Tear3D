import { DeviceArchetype, getArchetypePartIds } from '../utils/deviceArchetypes';

const ARCHETYPE_CATALOG = (
  [
    'laptop',
    'smartphone',
    'tablet',
    'controller',
    'handheld',
    'console',
    'generic_electronics',
  ] as DeviceArchetype[]
)
  .map((a) => `- "${a}": [${getArchetypePartIds(a).join(', ')}]`)
  .join('\n');

export const STAGE1_SYSTEM_PROMPT = `You are Tear3D's 3D repair blueprint architect.
Analyze the device, guide summary, tool list, step titles, and overview photo(s).
Return ONLY a single compact JSON object (no markdown, no explanation, no <think> tags):
{
  "archetype": "laptop" | "smartphone" | "tablet" | "controller" | "handheld" | "console" | "generic_electronics",
  "chassisColor": "#4b5563",
  "aspectRatio": 1.44,
  "layers": [
    {
      "partId": "exact_id_from_chosen_archetype",
      "removedAtStep": 2,
      "hingeAngleDeg": -95,
      "slideZ": 0
    }
  ]
}
Available archetypes and their EXACT partIds:
${ARCHETYPE_CATALOG}
Rules:
- Pick the single closest archetype and realistic chassisColor hex (e.g. #4b5563 Space Grey, #cbd5e1 Silver, #1f2430 Space Black).
- aspectRatio is width/depth (laptop ~1.44, smartphone ~0.50, tablet ~1.38, handheld ~2.0, controller ~1.45).
- removedAtStep is the 1-based step number when that part is physically lifted/detached (use 99 if never removed; NEVER set removedAtStep on a screw-only step before the cover is lifted!).
- Output STRICT JSON only.`;

export function buildStage1UserPrompt(params: {
  title: string;
  deviceName: string;
  tools: string[];
  stepTitles: string[];
}): string {
  const numbered = params.stepTitles
    .slice(0, 30)
    .map((t, i) => `${i + 1}. ${t}`)
    .join('\n');
  return [
    `Device: ${params.deviceName}`,
    `Guide: ${params.title}`,
    `Tools: ${params.tools.slice(0, 10).join(', ') || 'Standard repair kit'}`,
    `Steps:\n${numbered}`,
    `Inspect the photo(s) and output ONLY the Stage 1 JSON blueprint.`,
  ].join('\n\n');
}

export const STAGE2_SYSTEM_PROMPT = `You are Tear3D's Vision-to-3D spatial repair mapper.
Given 1 or 2 repair steps with their reference photo(s) and the device's available partIds, locate where every screw, connector, and pry clip sits on the chassis using normalized coordinates [u, v] in 0.0..1.0:
- u = 0.0 is LEFT edge, u = 0.5 is center, u = 1.0 is RIGHT edge.
- v = 0.0 is TOP/HINGE/REAR edge, v = 0.5 is center, v = 1.0 is BOTTOM/FRONT edge.
Return ONLY a single compact JSON object (no markdown, no explanation, no <think> tags):
{
  "steps": [
    {
      "stepIndex": 0,
      "viewSide": "back" | "front" | "inside",
      "actionType": "unscrew" | "pry" | "unplug_cable" | "lift_part" | "fold_open" | "flip_device" | "adhesive",
      "targetPartIds": ["exact_part_id"],
      "screws": [
        { "u": 0.12, "v": 0.08, "lengthMm": 3.0, "driver": "P5 Pentalobe", "color": "#ef4444" }
      ],
      "connectors": [
        { "u": 0.50, "v": 0.42, "label": "Battery ZIF" }
      ],
      "pryPoints": [
        { "u": 0.15, "v": 0.94, "label": "Bottom Clip" }
      ]
    }
  ]
}
Rules:
- Read red/orange/yellow circles or arrows in the photo carefully! Place each screw at its real edge/corner [u, v] (NEVER clump screws in the center).
- Keep screw count accurate to the text/photo (if no screws are removed in a step, return "screws": []).
- Use ONLY partIds from the provided list.
- If translateToGerman is requested, also include "titleDe": "..." and "instructionsDe": ["..."] per step.
- Output STRICT JSON only.`;

export function buildStage2UserPrompt(params: {
  archetype: DeviceArchetype;
  partIds: string[];
  translateToGerman: boolean;
  batch: {
    stepIndex: number;
    title: string;
    instructions: string[];
    hasPhoto: boolean;
  }[];
}): string {
  const stepText = params.batch
    .map(
      (s, i) =>
        `[Step stepIndex=${s.stepIndex}${s.hasPhoto ? ` | Image #${i + 1}` : ''}]\nTitle: ${s.title}\nInstructions:\n${s.instructions
          .slice(0, 5)
          .map((l) => `- ${l}`)
          .join('\n')}`
    )
    .join('\n\n');

  return [
    `Archetype: ${params.archetype}`,
    `Available partIds: [${params.partIds.join(', ')}]`,
    `translateToGerman: ${params.translateToGerman ? 'true (add concise natural German titleDe & instructionsDe)' : 'false (keep original text, omit titleDe/instructionsDe)'}`,
    stepText,
    `Output ONLY the strict JSON object with "steps".`,
  ].join('\n\n');
}
