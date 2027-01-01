import { DiscoveredAiModel } from '../store/localAi';
import { fetchImageBase64, smartFetch } from '../store/persistence';
import {
  HotspotPin,
  PartAnimationConfig,
  RepairGuide,
  RepairScrew,
  Vec3,
} from '../types/repair';
import {
  applyDeterministicSpatialLayout,
  DeviceArchetype,
  getArchetypeDimensions,
} from '../utils/deviceArchetypes';
import { normalizeImportedGuide } from './index';
import {
  buildStage1UserPrompt,
  buildStage2UserPrompt,
  STAGE1_SYSTEM_PROMPT,
  STAGE2_SYSTEM_PROMPT,
} from './prompts';

export interface LocalLlmConfig {
  provider: 'ollama' | 'openai-compatible';
  endpoint: string;
  model: string;
  apiKey?: string;
}

const VALID_ARCHETYPES = new Set<DeviceArchetype>([
  'laptop',
  'smartphone',
  'tablet',
  'controller',
  'handheld',
  'console',
  'generic_electronics',
]);

/**
 * Strips `<think>...</think>` blocks (including unclosed reasoning prefixes),
 * strips markdown code fences, extracts the outermost balanced JSON object/array,
 * and repairs minor trailing-comma formatting glitches common in local GGUF models.
 */
export function extractCleanJsonString(raw: string): string {
  let text = raw || '';
  // Remove complete <think>...</think> blocks (case-insensitive)
  text = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  // If model emitted an unclosed <think> before starting JSON, strip up to first `{`
  if (/<think>/i.test(text)) {
    const braceIdx = text.indexOf('{');
    if (braceIdx >= 0) text = text.slice(braceIdx);
  }
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    text = fenced[1].trim();
  }

  // Find outermost balanced JSON object or array
  const startObj = text.indexOf('{');
  const startArr = text.indexOf('[');
  let start = -1;
  let openCh = '{';
  let closeCh = '}';
  if (startObj >= 0 && (startArr < 0 || startObj < startArr)) {
    start = startObj;
  } else if (startArr >= 0) {
    start = startArr;
    openCh = '[';
    closeCh = ']';
  }

  if (start >= 0) {
    let depth = 0;
    let inStr = false;
    let escaped = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (inStr) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inStr = false;
        }
      } else {
        if (ch === '"') {
          inStr = true;
        } else if (ch === openCh) {
          depth++;
        } else if (ch === closeCh) {
          depth--;
          if (depth === 0) {
            text = text.slice(start, i + 1);
            break;
          }
        }
      }
    }
  }

  // Repair trailing commas before } or ]
  return text.replace(/,\s*([}\]])/g, '$1').trim();
}

export function parseLlmJsonSafely<T>(rawContent: string, reasoningContent?: string): T | null {
  const candidates = [rawContent, reasoningContent].filter(
    (x): x is string => typeof x === 'string' && x.trim().length > 0
  );
  for (const cand of candidates) {
    const cleaned = extractCleanJsonString(cand);
    if (!cleaned) continue;
    try {
      return JSON.parse(cleaned) as T;
    } catch {
      // Attempt single-line control-char cleanup fallback
      try {
        const sanitized = cleaned.replace(/[\u0000-\u0019]+/g, ' ');
        return JSON.parse(sanitized) as T;
      } catch {
        // try next candidate
      }
    }
  }
  return null;
}

/**
 * Downloads an image URL via the CORS-free Rust bridge and downscales it via Canvas
 * to <= maxDim (default 768px) JPEG so it stays comfortably inside llama-server's 1024 image-token budget.
 */
export async function fetchAndDownscaleImageForVision(
  url: string,
  maxDim = 768
): Promise<string | null> {
  try {
    const dataUrl = await fetchImageBase64(url);
    if (typeof document === 'undefined') return dataUrl;

    return await new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (!w || !h) {
            resolve(dataUrl);
            return;
          }
          if (w > maxDim || h > maxDim) {
            const scale = maxDim / Math.max(w, h);
            w = Math.max(1, Math.round(w * scale));
            h = Math.max(1, Math.round(h * scale));
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.8));
        } catch {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  } catch {
    return null;
  }
}

async function callVisionLlmJson<T>(params: {
  model: DiscoveredAiModel;
  systemPrompt: string;
  userText: string;
  images?: string[]; // data:image/jpeg;base64,...
  signal?: AbortSignal;
  maxTokens?: number;
}): Promise<T | null> {
  if (params.signal?.aborted) return null;

  const imgs = (params.images ?? []).filter(Boolean);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  let bodyObj: Record<string, unknown>;

  if (params.model.provider === 'ollama') {
    const bareBase64s = imgs.map((d) => d.replace(/^data:image\/[^;]+;base64,/, ''));
    bodyObj = {
      model: params.model.id,
      stream: false,
      format: 'json',
      options: { temperature: 0.1, num_predict: params.maxTokens ?? 1400 },
      messages: [
        { role: 'system', content: params.systemPrompt },
        {
          role: 'user',
          content: params.userText,
          ...(bareBase64s.length > 0 && params.model.supportsVision ? { images: bareBase64s } : {}),
        },
      ],
    };
  } else {
    // llama-server / OpenAI-compatible Vision payload
    const userContent: unknown =
      imgs.length > 0 && params.model.supportsVision
        ? [
            { type: 'text', text: params.userText },
            ...imgs.map((url) => ({
              type: 'image_url',
              image_url: { url },
            })),
          ]
        : params.userText;

    bodyObj = {
      model: params.model.id,
      temperature: 0.1,
      max_tokens: params.maxTokens ?? 1600,
      messages: [
        { role: 'system', content: params.systemPrompt },
        { role: 'user', content: userContent },
      ],
    };
  }

  const resp = await smartFetch(params.model.chatEndpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(bodyObj),
    timeoutSecs: 75,
    signal: params.signal,
  });

  if (params.signal?.aborted) return null;
  if (resp.status < 200 || resp.status >= 300) {
    return null;
  }

  const parsedResp = JSON.parse(resp.body) as {
    message?: { content?: string; thinking?: string };
    response?: string;
    choices?: { message?: { content?: string; reasoning_content?: string } }[];
  };

  const content =
    params.model.provider === 'ollama'
      ? parsedResp.message?.content ?? parsedResp.response ?? ''
      : parsedResp.choices?.[0]?.message?.content ?? '';
  const reasoning =
    params.model.provider === 'ollama'
      ? parsedResp.message?.thinking
      : parsedResp.choices?.[0]?.message?.reasoning_content;

  return parseLlmJsonSafely<T>(content, reasoning);
}

interface Stage1BlueprintResult {
  archetype?: string;
  chassisColor?: string;
  aspectRatio?: number;
  layers?: {
    partId?: string;
    removedAtStep?: number;
    hingeAngleDeg?: number;
    slideZ?: number;
  }[];
}

interface Stage2StepItem {
  stepIndex?: number;
  viewSide?: 'back' | 'front' | 'inside';
  actionType?:
    | 'unscrew'
    | 'pry'
    | 'unplug_cable'
    | 'lift_part'
    | 'fold_open'
    | 'flip_device'
    | 'adhesive';
  targetPartIds?: string[];
  screws?: {
    u?: number;
    v?: number;
    lengthMm?: number;
    driver?: string;
    color?: string;
  }[];
  connectors?: { u?: number; v?: number; label?: string }[];
  pryPoints?: { u?: number; v?: number; label?: string }[];
  titleDe?: string;
  instructionsDe?: string[];
}

interface Stage2BatchResult {
  steps?: Stage2StepItem[];
}

export interface VisionEnhanceProgress {
  stage: 'stage1' | 'stage2';
  message: string;
  completed: number;
  total: number;
}

/**
 * 2-Stage Vision-LLM 3D Spatial Pipeline (optimized for Inkling 2 Mini / llama-server 16K context).
 * Enhances a deterministically laid-out RepairGuide with real photo-derived 3D archetype,
 * chassis color, normalized [u, v] screw/connector/pry coordinates, animations, and optional DE translation.
 * Safely falls back per-step on parse errors or user cancellation without ever aborting the import.
 */
export async function enhanceGuideWithVisionLlm(
  baseGuide: RepairGuide,
  model: DiscoveredAiModel,
  options: {
    translateToGerman: boolean;
    locale: 'de' | 'en';
    signal?: AbortSignal;
    onProgress?: (p: VisionEnhanceProgress) => void;
  }
): Promise<{ guide: RepairGuide; enhancedSteps: number; cancelled: boolean }> {
  const isDe = options.locale === 'de';
  let workingGuide = baseGuide;
  const totalSteps = workingGuide.steps.length;

  options.onProgress?.({
    stage: 'stage1',
    message: isDe ? 'KI analysiert Gerät & 3D-Bauplan…' : 'AI analyzing device & 3D blueprint…',
    completed: 0,
    total: totalSteps + 1,
  });

  // --- STAGE 1: Device Blueprint + 1–2 Key Overview Photos ---
  let chosenArchetype: DeviceArchetype = 'generic_electronics';
  const noteArchMatch = workingGuide.device.notes?.match(/\[Archetype:\s*([a-z_]+)\]/i);
  if (noteArchMatch && VALID_ARCHETYPES.has(noteArchMatch[1] as DeviceArchetype)) {
    chosenArchetype = noteArchMatch[1] as DeviceArchetype;
  }
  let chosenAspectRatio: number | undefined;

  try {
    const overviewUrls: string[] = [];
    if (workingGuide.steps[0]?.referenceImageUrl) {
      overviewUrls.push(workingGuide.steps[0].referenceImageUrl);
    }
    const midIdx = Math.min(workingGuide.steps.length - 1, Math.max(1, Math.floor(workingGuide.steps.length / 2)));
    if (workingGuide.steps[midIdx]?.referenceImageUrl && workingGuide.steps[midIdx].referenceImageUrl !== overviewUrls[0]) {
      overviewUrls.push(workingGuide.steps[midIdx].referenceImageUrl!);
    }

    const overviewImgs = (
      await Promise.all(overviewUrls.map((u) => fetchAndDownscaleImageForVision(u, 640)))
    ).filter((x): x is string => Boolean(x));

    const stage1Prompt = buildStage1UserPrompt({
      title: workingGuide.title,
      deviceName: workingGuide.device.name,
      tools: Array.from(new Set(workingGuide.steps.flatMap((s) => s.tools))),
      stepTitles: workingGuide.steps.map((s) => s.title),
    });

    const stage1 = await callVisionLlmJson<Stage1BlueprintResult>({
      model,
      systemPrompt: STAGE1_SYSTEM_PROMPT,
      userText: stage1Prompt,
      images: overviewImgs,
      signal: options.signal,
      maxTokens: 900,
    });

    if (stage1) {
      if (stage1.archetype && VALID_ARCHETYPES.has(stage1.archetype as DeviceArchetype)) {
        chosenArchetype = stage1.archetype as DeviceArchetype;
      }
      const validHex =
        typeof stage1.chassisColor === 'string' && /^#[0-9a-f]{6}$/i.test(stage1.chassisColor.trim())
          ? stage1.chassisColor.trim()
          : undefined;
      if (typeof stage1.aspectRatio === 'number' && stage1.aspectRatio > 0.35 && stage1.aspectRatio < 2.4) {
        chosenAspectRatio = stage1.aspectRatio;
      }

      // Rebuild clean parametric archetype with Stage 1 blueprint choices
      workingGuide = applyDeterministicSpatialLayout(workingGuide, chosenArchetype, {
        chassisColor: validHex,
        aspectRatio: chosenAspectRatio,
        locale: options.translateToGerman ? 'de' : options.locale,
      });

      // Apply Stage 1 layer removal timings & animations where valid
      if (Array.isArray(stage1.layers)) {
        const layerMap = new Map(stage1.layers.filter((l) => l.partId).map((l) => [l.partId!, l]));
        workingGuide = {
          ...workingGuide,
          parts: workingGuide.parts.map((p) => {
            const spec = layerMap.get(p.id);
            if (!spec) return p;
            const remStep =
              typeof spec.removedAtStep === 'number' && spec.removedAtStep >= 1 && spec.removedAtStep <= totalSteps
                ? Math.round(spec.removedAtStep)
                : p.removedAtStep;
            return {
              ...p,
              removedAtStep: (p.layer ?? 0) <= 1 ? 99 : remStep,
              ...(typeof spec.hingeAngleDeg === 'number' && Math.abs(spec.hingeAngleDeg) >= 15
                ? {
                    hingePivot: [0, 0, -p.size[2] * 0.48] as Vec3,
                    hingeAxis: 'x' as const,
                    hingeAngleDeg: Math.max(-120, Math.min(120, spec.hingeAngleDeg)),
                  }
                : {}),
              ...(typeof spec.slideZ === 'number' && Math.abs(spec.slideZ) >= 0.3
                ? { slideVector: [0, 0.1, Math.max(-3, Math.min(3, spec.slideZ))] as Vec3 }
                : {}),
            };
          }),
        };
      }
    }
  } catch {
    // Stage 1 fallback: keep deterministic layout cleanly
  }

  if (options.signal?.aborted) {
    return { guide: workingGuide, enhancedSteps: 0, cancelled: true };
  }

  // --- STAGE 2: Step-by-Step Vision + Spatial Mapping (batches of 2 steps) ---
  const dims = getArchetypeDimensions(chosenArchetype, chosenAspectRatio);
  const validPartIds = new Set(workingGuide.parts.map((p) => p.id));
  const partListIds = workingGuide.parts.map((p) => p.id);
  const updatedSteps = [...workingGuide.steps];
  const updatedHotspots: HotspotPin[] = [...(workingGuide.hotspots ?? [])];
  const replacedStepScrewIds = new Set<string>();
  const newVisionScrews: RepairScrew[] = [];
  let enhancedSteps = 0;

  const BATCH_SIZE = 2;
  for (let start = 0; start < totalSteps; start += BATCH_SIZE) {
    if (options.signal?.aborted) {
      break;
    }

    const slice = updatedSteps.slice(start, Math.min(totalSteps, start + BATCH_SIZE));
    options.onProgress?.({
      stage: 'stage2',
      message: isDe
        ? `KI scannt Foto & Schrauben: Schritt ${start + 1}/${totalSteps}…`
        : `AI scanning photo & screws: Step ${start + 1}/${totalSteps}…`,
      completed: start + 1,
      total: totalSteps + 1,
    });

    try {
      const batchImages: string[] = [];
      const batchMeta = await Promise.all(
        slice.map(async (step) => {
          let img: string | null = null;
          if (step.referenceImageUrl && model.supportsVision) {
            img = await fetchAndDownscaleImageForVision(step.referenceImageUrl, 768);
          }
          if (img) batchImages.push(img);
          return {
            stepIndex: step.index,
            title: step.title,
            instructions: step.instructions,
            hasPhoto: Boolean(img),
          };
        })
      );

      if (options.signal?.aborted) break;

      const stage2Prompt = buildStage2UserPrompt({
        archetype: chosenArchetype,
        partIds: partListIds,
        translateToGerman: options.translateToGerman,
        batch: batchMeta,
      });

      const batchResult = await callVisionLlmJson<Stage2BatchResult>({
        model,
        systemPrompt: STAGE2_SYSTEM_PROMPT,
        userText: stage2Prompt,
        images: batchImages,
        signal: options.signal,
        maxTokens: 1600,
      });

      if (!batchResult || !Array.isArray(batchResult.steps)) {
        continue; // Smooth per-batch fallback to deterministic layout!
      }

      for (const item of batchResult.steps) {
        const idx = typeof item.stepIndex === 'number' ? item.stepIndex : -1;
        if (idx < start || idx >= start + slice.length) continue;
        const curStep = updatedSteps[idx];
        if (!curStep) continue;

        const filteredTargets = (item.targetPartIds ?? []).filter((id) => validPartIds.has(id));
        const finalTargets = filteredTargets.length > 0 ? filteredTargets : curStep.targetIds;
        const primaryPart =
          workingGuide.parts.find((p) => p.id === finalTargets[0]) ?? workingGuide.parts[0];
        const partTopY = primaryPart ? primaryPart.position[1] + primaryPart.size[1] * 0.5 + 0.14 : dims.topY;

        // Map normalized [u, v] screws -> real 3D chassis coordinates
        let stepScrewIds = curStep.screwIds ?? [];
        if (Array.isArray(item.screws) && item.screws.length > 0) {
          replacedStepScrewIds.add(curStep.id);
          const palette = ['#ef4444', '#f59e0b', '#38bdf8', '#a855f7', '#ec4899', '#10b981'];
          const fallbackColor = palette[idx % palette.length];
          const mappedScrews: RepairScrew[] = item.screws.slice(0, 14).map((sc, sIdx) => {
            const u = Math.max(0.04, Math.min(0.96, typeof sc.u === 'number' ? sc.u : 0.1 + sIdx * 0.12));
            const v = Math.max(0.04, Math.min(0.96, typeof sc.v === 'number' ? sc.v : 0.08));
            const x = Number(((u - 0.5) * dims.width * 0.94).toFixed(2));
            const z = Number(((v - 0.5) * dims.depth * 0.94).toFixed(2));
            const len = typeof sc.lengthMm === 'number' && sc.lengthMm > 0.5 && sc.lengthMm < 30 ? sc.lengthMm : 3.2;
            const driver = (sc.driver || 'Phillips #00').slice(0, 24);
            const col =
              typeof sc.color === 'string' && /^#[0-9a-f]{6}$/i.test(sc.color)
                ? sc.color
                : fallbackColor;
            return {
              id: `vscr_${idx + 1}_${sIdx + 1}`,
              label: `S${idx + 1}-${sIdx + 1}`,
              group: `${len} mm ${driver} (Step ${idx + 1})`,
              driver,
              lengthMm: len,
              removedAtStep: idx + 1,
              liftVector: [0, 0.95, 0],
              color: col,
              position: [x, Number(partTopY.toFixed(2)), z],
              explodedOffset: [0, Math.max(1.2, 4.4 - idx * 0.28), 0],
              stepId: curStep.id,
            };
          });
          newVisionScrews.push(...mappedScrews);
          stepScrewIds = mappedScrews.map((s) => s.id);
        }

        // Map connectors & pryPoints into step 3D hotspots
        (item.connectors ?? []).slice(0, 5).forEach((c, cIdx) => {
          if (typeof c.u !== 'number' || typeof c.v !== 'number') return;
          const x = Number(((Math.max(0.04, Math.min(0.96, c.u)) - 0.5) * dims.width * 0.94).toFixed(2));
          const z = Number(((Math.max(0.04, Math.min(0.96, c.v)) - 0.5) * dims.depth * 0.94).toFixed(2));
          updatedHotspots.push({
            id: `vhs_conn_${idx + 1}_${cIdx + 1}`,
            label: (c.label || 'Flex / ZIF Connector').slice(0, 36),
            stepId: curStep.id,
            position: [x, Number((partTopY + 0.12).toFixed(2)), z],
            color: '#f59e0b',
            note: isDe ? 'Per Vision-KI lokalisierter Stecker / ZIF.' : 'Connector localized via Vision AI.',
          });
        });

        (item.pryPoints ?? []).slice(0, 4).forEach((p, pIdx) => {
          if (typeof p.u !== 'number' || typeof p.v !== 'number') return;
          const x = Number(((Math.max(0.04, Math.min(0.96, p.u)) - 0.5) * dims.width * 0.94).toFixed(2));
          const z = Number(((Math.max(0.04, Math.min(0.96, p.v)) - 0.5) * dims.depth * 0.94).toFixed(2));
          updatedHotspots.push({
            id: `vhs_pry_${idx + 1}_${pIdx + 1}`,
            label: (p.label || 'Pry / Clip').slice(0, 32),
            stepId: curStep.id,
            position: [x, Number((partTopY + 0.12).toFixed(2)), z],
            color: '#38bdf8',
            note: isDe ? 'Per Vision-KI lokalisierter Hebel-/Clippunkt.' : 'Pry/clip point localized via Vision AI.',
          });
        });

        // Action-driven animations & camera framing
        const partAnimations: Record<string, PartAnimationConfig> = { ...(curStep.partAnimations ?? {}) };
        if (primaryPart) {
          if (item.actionType === 'fold_open') {
            partAnimations[primaryPart.id] = {
              hingePivot: [0, 0, -primaryPart.size[2] * 0.48],
              hingeAxis: 'x',
              hingeAngleDeg: -102,
            };
          } else if (item.actionType === 'pry') {
            partAnimations[primaryPart.id] = {
              hingePivot: [0, 0, -primaryPart.size[2] * 0.48],
              hingeAxis: 'x',
              hingeAngleDeg: -28,
            };
          }
        }

        const camPos: Vec3 =
          item.viewSide === 'front'
            ? [3.4, 13.4, 15.6]
            : item.viewSide === 'inside'
              ? [4.6, 15.6, 12.0]
              : [5.6, 14.8, 13.6];

        updatedSteps[idx] = {
          ...curStep,
          title:
            options.translateToGerman && item.titleDe?.trim()
              ? item.titleDe.trim()
              : curStep.title,
          instructions:
            options.translateToGerman &&
            Array.isArray(item.instructionsDe) &&
            item.instructionsDe.length > 0
              ? item.instructionsDe.map((x) => String(x).trim()).filter(Boolean)
              : curStep.instructions,
          targetIds: finalTargets,
          screwIds: stepScrewIds,
          cameraPose: { position: camPos, target: [0, 0.3, 0] },
          partAnimations: Object.keys(partAnimations).length > 0 ? partAnimations : undefined,
        };
        enhancedSteps++;
      }
    } catch {
      // Smooth per-batch fallback: keep deterministic step mapping without aborting
    }
  }

  // Merge deterministic screws (for steps not replaced) + Vision-mapped screws
  const preservedScrews = workingGuide.screws.filter(
    (s) => !s.stepId || !replacedStepScrewIds.has(s.stepId)
  );
  const finalGuide: RepairGuide = {
    ...workingGuide,
    screws: [...preservedScrews, ...newVisionScrews],
    hotspots: updatedHotspots,
    steps: updatedSteps,
    sources: [
      ...workingGuide.sources,
      {
        title: `Vision-LLM 3D Layout (${model.displayName})`,
        type: 'local-llm',
        verified: false,
        notes: isDe
          ? `${enhancedSteps}/${totalSteps} Schritte per lokaler Vision-KI räumlich zugeordnet.`
          : `${enhancedSteps}/${totalSteps} steps spatially refined via local Vision AI.`,
      },
    ],
  };

  return {
    guide: finalGuide,
    enhancedSteps,
    cancelled: Boolean(options.signal?.aborted),
  };
}

// Legacy raw-text to draft JSON converter (kept for Advanced Manual LLM usage)
const LEGACY_TEXT_PROMPT = `You are a precision electronics repair schema converter for Tear3D.
Convert the pasted repair guide text into a strict JSON object with: title, difficulty, estimatedTime, device { manufacturer, name, modelId, category }, steps [{ id, index, phase, title, instructions, reassemblyNotes, tools, warnings }].
Output ONLY valid JSON with no markdown or <think> tags.`;

export async function generateDraftWithLocalLlm(
  config: LocalLlmConfig,
  pastedGuideText: string
): Promise<RepairGuide> {
  if (!pastedGuideText.trim()) {
    throw new Error('Paste repair guide text or notes before calling your local LLM.');
  }

  const endpoint = config.endpoint.trim();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.apiKey?.trim()) {
    headers['Authorization'] = `Bearer ${config.apiKey.trim()}`;
  }

  const bodyObj: Record<string, unknown> =
    config.provider === 'ollama'
      ? {
          model: config.model.trim() || 'llama3.2',
          stream: false,
          format: 'json',
          messages: [
            { role: 'system', content: LEGACY_TEXT_PROMPT },
            { role: 'user', content: pastedGuideText.slice(0, 14000) },
          ],
        }
      : {
          model: config.model.trim() || 'local-model',
          temperature: 0.1,
          messages: [
            { role: 'system', content: LEGACY_TEXT_PROMPT },
            { role: 'user', content: pastedGuideText.slice(0, 14000) },
          ],
        };

  const resp = await smartFetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(bodyObj),
    timeoutSecs: 60,
  });

  if (resp.status < 200 || resp.status >= 300) {
    throw new Error(`Local LLM endpoint returned HTTP ${resp.status}: ${resp.body.slice(0, 220)}`);
  }

  const parsedResp = JSON.parse(resp.body);
  const content: string =
    config.provider === 'ollama'
      ? parsedResp?.message?.content ?? parsedResp?.response ?? ''
      : parsedResp?.choices?.[0]?.message?.content ?? '';
  const reasoning: string | undefined = parsedResp?.choices?.[0]?.message?.reasoning_content;

  const draftRaw = parseLlmJsonSafely<Partial<RepairGuide>>(content, reasoning);
  if (!draftRaw) {
    throw new Error('Local LLM did not return valid JSON.');
  }

  const normalized = normalizeImportedGuide({
    ...draftRaw,
    geometryAccuracy: 'hybrid-schematic',
    sources: [
      ...(draftRaw.sources ?? []),
      {
        title: `Local LLM Draft (${config.provider}: ${config.model})`,
        type: 'local-llm',
        verified: false,
      },
    ],
  });

  return applyDeterministicSpatialLayout(normalized);
}
