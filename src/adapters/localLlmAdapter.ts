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
  canRemovePartAtStep,
  classifyStepAction,
  DeviceArchetype,
  extractScrewSpecFromStep,
  getArchetypeDimensions,
  placeScrewsByGroups,
  resolveArchetypePartId,
  ScrewGroupSpec,
  ScrewZone,
  StepActionType,
} from '../utils/deviceArchetypes';
import { normalizeImportedGuide } from './index';
import {
  buildGlobalTimelineUserPrompt,
  buildSingleStepVisionUserPrompt,
  GLOBAL_TIMELINE_SYSTEM_PROMPT,
  SINGLE_STEP_VISION_SYSTEM_PROMPT,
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

const VALID_ZONES = new Set<ScrewZone>([
  'back_edge',
  'front_edge',
  'left_edge',
  'right_edge',
  'center_board',
  'battery_connector',
  'trackpad_bracket',
  'corners',
]);

const VALID_ACTIONS = new Set<StepActionType>([
  'unscrew',
  'pry_clips',
  'unplug_cable',
  'remove_bracket',
  'peel_adhesive',
  'lift_part',
  'flip_device',
  'info_only',
]);

/**
 * Strips `<think>...</think>` blocks (including unclosed reasoning prefixes),
 * strips markdown code fences, extracts the outermost balanced JSON object/array,
 * and repairs minor trailing-comma formatting glitches common in local GGUF models.
 */
export function extractCleanJsonString(raw: string): { text: string; seemsTruncated: boolean } {
  let text = raw || '';
  text = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (/<think>/i.test(text)) {
    const braceIdx = text.indexOf('{');
    if (braceIdx >= 0) {
      text = text.slice(braceIdx);
    } else {
      return { text: '', seemsTruncated: true };
    }
  }
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    text = fenced[1].trim();
  }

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

  let closed = false;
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
            closed = true;
            break;
          }
        }
      }
    }
  }

  const cleaned = text.replace(/,\s*([}\]])/g, '$1').trim();
  const seemsTruncated = start >= 0 && !closed;
  return { text: cleaned, seemsTruncated };
}

export function parseLlmJsonSafely<T>(
  rawContent: string,
  reasoningContent?: string
): { data: T | null; seemsTruncated: boolean } {
  const candidates = [rawContent, reasoningContent].filter(
    (x): x is string => typeof x === 'string' && x.trim().length > 0
  );
  let sawTruncation = false;
  for (const cand of candidates) {
    const { text: cleaned, seemsTruncated } = extractCleanJsonString(cand);
    if (seemsTruncated) sawTruncation = true;
    if (!cleaned) continue;
    try {
      return { data: JSON.parse(cleaned) as T, seemsTruncated: false };
    } catch {
      try {
        const sanitized = cleaned.replace(/[\u0000-\u0019]+/g, ' ');
        return { data: JSON.parse(sanitized) as T, seemsTruncated: false };
      } catch {
        // try next candidate
      }
    }
  }
  return { data: null, seemsTruncated: sawTruncation };
}

/**
 * Downloads an image URL via the CORS-free Rust bridge and downscales it via Canvas
 * to <= maxDim (default 512px) JPEG for fast single-step Vision refinement.
 */
export async function fetchAndDownscaleImageForVision(
  url: string,
  maxDim = 512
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
          resolve(canvas.toDataURL('image/jpeg', 0.78));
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

export interface LlmJsonCallResult<T> {
  data: T | null;
  elapsedMs: number;
  truncated: boolean;
  finishReason?: string;
  errorReason?: 'aborted' | 'timeout' | 'http_error' | 'truncated_json' | 'invalid_json' | 'network_error';
  httpStatus?: number;
}

/**
 * Unified JSON LLM caller with 0-thinking overrides (`chat_template_kwargs.enable_thinking=false`,
 * `reasoning_effort="none"`), `temperature=0.1`, `response_format={ type: "json_object" }`,
 * `max_tokens=4096` safety ceiling, and clean HTTP 400 fallback if a server rejects extra params.
 */
async function callLlmJson<T>(params: {
  model: DiscoveredAiModel;
  systemPrompt: string;
  userText: string;
  images?: string[];
  signal?: AbortSignal;
  maxTokens?: number;
  timeoutSecs?: number;
}): Promise<LlmJsonCallResult<T>> {
  const startedAt = Date.now();
  if (params.signal?.aborted) {
    return { data: null, elapsedMs: 0, truncated: false, errorReason: 'aborted' };
  }

  const imgs = (params.images ?? []).filter(Boolean);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const maxTokens = params.maxTokens ?? 4096;
  const timeoutSecs = params.timeoutSecs ?? 60;

  const buildPayloads = (): Record<string, unknown>[] => {
    if (params.model.provider === 'ollama') {
      const bareBase64s = imgs.map((d) => d.replace(/^data:image\/[^;]+;base64,/, ''));
      const userMsg: Record<string, unknown> = {
        role: 'user',
        content: params.userText,
        ...(bareBase64s.length > 0 && params.model.supportsVision ? { images: bareBase64s } : {}),
      };
      const base = {
        model: params.model.id,
        stream: false,
        format: 'json',
        options: { temperature: 0.1, num_predict: maxTokens },
        messages: [
          { role: 'system', content: params.systemPrompt },
          userMsg,
        ],
      };
      return [{ ...base, think: false }, base];
    }

    const userContent: unknown =
      imgs.length > 0 && params.model.supportsVision
        ? [
            { type: 'text', text: params.userText },
            ...imgs.map((url) => ({ type: 'image_url', image_url: { url } })),
          ]
        : params.userText;

    const baseMessages = [
      { role: 'system', content: params.systemPrompt },
      { role: 'user', content: userContent },
    ];

    return [
      // Attempt 1: Full fast-JSON + zero-thinking payload (covers both Qwen/DeepSeek enable_thinking and Inkling reasoning_effort)
      {
        model: params.model.id,
        temperature: 0.1,
        max_tokens: maxTokens,
        chat_template_kwargs: { enable_thinking: false, reasoning_effort: 'none' },
        reasoning_effort: 'none',
        response_format: { type: 'json_object' },
        messages: baseMessages,
      },
      // Attempt 2: Fallback without reasoning_effort / chat_template_kwargs if server rejects HTTP 400
      {
        model: params.model.id,
        temperature: 0.1,
        max_tokens: maxTokens,
        response_format: { type: 'json_object' },
        messages: baseMessages,
      },
      // Attempt 3: Bare OpenAI-compatible payload
      {
        model: params.model.id,
        temperature: 0.1,
        max_tokens: maxTokens,
        messages: baseMessages,
      },
    ];
  };

  const payloads = buildPayloads();
  let lastResp: { status: number; body: string } | null = null;

  try {
    for (let i = 0; i < payloads.length; i++) {
      if (params.signal?.aborted) {
        return {
          data: null,
          elapsedMs: Date.now() - startedAt,
          truncated: false,
          errorReason: 'aborted',
        };
      }
      const resp = await smartFetch(params.model.chatEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(payloads[i]),
        timeoutSecs,
        signal: params.signal,
      });
      lastResp = resp;
      if (resp.status >= 200 && resp.status < 300) {
        break;
      }
      // Only auto-retry on HTTP 400 / 422 parameter-rejection errors
      if (resp.status !== 400 && resp.status !== 422) {
        return {
          data: null,
          elapsedMs: Date.now() - startedAt,
          truncated: false,
          errorReason: 'http_error',
          httpStatus: resp.status,
        };
      }
    }
  } catch (err) {
    const userAborted = Boolean(params.signal?.aborted);
    const isTimeout =
      !userAborted &&
      ((err instanceof Error && (err.name === 'AbortError' || /timeout|timed out/i.test(err.message))) ||
        String(err).includes('REQUEST_TIMEOUT'));
    return {
      data: null,
      elapsedMs: Date.now() - startedAt,
      truncated: false,
      errorReason: userAborted ? 'aborted' : isTimeout ? 'timeout' : 'network_error',
    };
  }

  const elapsedMs = Date.now() - startedAt;
  if (!lastResp || lastResp.status < 200 || lastResp.status >= 300) {
    return {
      data: null,
      elapsedMs,
      truncated: false,
      errorReason: 'http_error',
      httpStatus: lastResp?.status,
    };
  }

  try {
    const parsedResp = JSON.parse(lastResp.body) as {
      message?: { content?: string; thinking?: string };
      response?: string;
      done_reason?: string;
      choices?: {
        finish_reason?: string;
        message?: { content?: string; reasoning_content?: string };
      }[];
    };

    const finishReason =
      params.model.provider === 'ollama'
        ? parsedResp.done_reason
        : parsedResp.choices?.[0]?.finish_reason;
    const content =
      params.model.provider === 'ollama'
        ? parsedResp.message?.content ?? parsedResp.response ?? ''
        : parsedResp.choices?.[0]?.message?.content ?? '';
    const reasoning =
      params.model.provider === 'ollama'
        ? parsedResp.message?.thinking
        : parsedResp.choices?.[0]?.message?.reasoning_content;

    const { data, seemsTruncated } = parseLlmJsonSafely<T>(content, reasoning);
    const truncated = finishReason === 'length' || (!data && seemsTruncated);

    if (!data) {
      return {
        data: null,
        elapsedMs,
        truncated,
        finishReason,
        errorReason: truncated ? 'truncated_json' : 'invalid_json',
      };
    }

    return { data, elapsedMs, truncated: false, finishReason };
  } catch {
    return {
      data: null,
      elapsedMs,
      truncated: false,
      errorReason: 'invalid_json',
    };
  }
}

type CompactScrewGroupTuple = [number, number?, string?, string?];

interface GlobalTimelineStepPlan {
  stepNumber?: number;
  n?: number;
  actionType?: string;
  a?: string;
  targetPartId?: string;
  p?: string;
  exactScrewCount?: number;
  s?: number;
  screwGroups?: {
    count?: number;
    lengthMm?: number;
    driver?: string;
    zone?: string;
  }[];
  g?: (
    | CompactScrewGroupTuple
    | { count?: number; lengthMm?: number; driver?: string; zone?: string }
  )[];
  connectorZone?: string;
  c?: string;
  titleDe?: string;
}

interface GlobalTimelinePlan {
  archetype?: string;
  chassisColor?: string;
  partSchedule?: Record<string, number | null | undefined>;
  steps?: GlobalTimelineStepPlan[];
}

export interface GlobalPlanProgress {
  stage: 'fetching' | 'planning';
  message: string;
  completed: number;
  total: number;
}

export interface GlobalPlanResult {
  guide: RepairGuide;
  status: 'ok' | 'fallback' | 'cancelled';
  diagnostic: string;
  elapsedMs: number;
}

function formatSeconds(ms: number): string {
  const s = ms / 1000;
  return s >= 10 ? `${Math.round(s)}s` : `${s.toFixed(1)}s`;
}

/**
 * Fast 1-pass Global-Timeline LLM planner (text-only, single request for the entire guide!).
 * - Completes in ~10-30s instead of 25-minute 28-photo loops.
 * - Strictly enforces physical-causality removal guardrails (`canRemovePartAtStep`) and
 *   NEVER merges/duplicates screws (cleanly replaces step screws when valid).
 * - Reports explicit diagnostics ("Globaler 3D-Plan: OK (14s)" vs "Fallback aktiv (JSON abgeschnitten)").
 */
export async function enhanceGuideWithGlobalTimelineLlm(
  baseGuide: RepairGuide,
  model: DiscoveredAiModel,
  options: {
    translateToGerman: boolean;
    locale: 'de' | 'en';
    signal?: AbortSignal;
    onProgress?: (p: GlobalPlanProgress) => void;
  }
): Promise<GlobalPlanResult> {
  const isDe = options.locale === 'de';
  const totalSteps = baseGuide.steps.length;

  options.onProgress?.({
    stage: 'planning',
    message: isDe
      ? `KI erstellt globalen 3D-Zeitplan (${totalSteps} Schritte, 1 Durchlauf)…`
      : `AI generating global 3D timeline (${totalSteps} steps, 1 fast pass)…`,
    completed: 1,
    total: 2,
  });

  const prompt = buildGlobalTimelineUserPrompt({
    title: baseGuide.title,
    deviceName: baseGuide.device.name,
    tools: Array.from(new Set(baseGuide.steps.flatMap((s) => s.tools))),
    translateToGerman: options.translateToGerman,
    steps: baseGuide.steps.map((s, idx) => ({
      stepNumber: idx + 1,
      title: s.title,
      instructions: s.instructions,
    })),
  });

  const callRes = await callLlmJson<GlobalTimelinePlan>({
    model,
    systemPrompt: GLOBAL_TIMELINE_SYSTEM_PROMPT,
    userText: prompt,
    signal: options.signal,
    maxTokens: 4096,
    timeoutSecs: 55,
  });

  if (callRes.errorReason === 'aborted' || options.signal?.aborted) {
    const diag = isDe
      ? 'Fallback aktiv (KI abgebrochen)'
      : 'Fallback active (AI cancelled)';
    return {
      guide: attachDiagnosticSource(baseGuide, model.displayName, diag),
      status: 'cancelled',
      diagnostic: diag,
      elapsedMs: callRes.elapsedMs,
    };
  }

  if (!callRes.data) {
    const reasonDe =
      callRes.errorReason === 'truncated_json'
        ? 'JSON abgeschnitten'
        : callRes.errorReason === 'timeout'
          ? 'Timeout 55s'
          : callRes.errorReason === 'http_error'
            ? `Server HTTP ${callRes.httpStatus ?? 'Fehler'}`
            : callRes.errorReason === 'network_error'
              ? 'Server nicht erreichbar'
              : 'Ungültiges JSON';
    const reasonEn =
      callRes.errorReason === 'truncated_json'
        ? 'JSON truncated'
        : callRes.errorReason === 'timeout'
          ? 'Timeout 55s'
          : callRes.errorReason === 'http_error'
            ? `Server HTTP ${callRes.httpStatus ?? 'error'}`
            : callRes.errorReason === 'network_error'
              ? 'Server unreachable'
              : 'Invalid JSON';
    const diag = isDe
      ? `Fallback aktiv (${reasonDe})`
      : `Fallback active (${reasonEn})`;
    return {
      guide: attachDiagnosticSource(baseGuide, model.displayName, diag),
      status: 'fallback',
      diagnostic: diag,
      elapsedMs: callRes.elapsedMs,
    };
  }

  const plan = callRes.data;

  // 1) Rebuild clean parametric archetype using LLM's archetype & chassis color
  let chosenArchetype: DeviceArchetype | undefined;
  if (plan.archetype && VALID_ARCHETYPES.has(plan.archetype as DeviceArchetype)) {
    chosenArchetype = plan.archetype as DeviceArchetype;
  }
  const validHex =
    typeof plan.chassisColor === 'string' && /^#[0-9a-f]{6}$/i.test(plan.chassisColor.trim())
      ? plan.chassisColor.trim()
      : undefined;

  let workingGuide = applyDeterministicSpatialLayout(baseGuide, chosenArchetype, {
    chassisColor: validHex,
    locale: options.translateToGerman ? 'de' : options.locale,
  });

  const noteArchMatch = workingGuide.device.notes?.match(/\[Archetype:\s*([a-z_]+)\]/i);
  const effectiveArchetype: DeviceArchetype =
    chosenArchetype ??
    (noteArchMatch && VALID_ARCHETYPES.has(noteArchMatch[1] as DeviceArchetype)
      ? (noteArchMatch[1] as DeviceArchetype)
      : 'generic_electronics');
  const dims = getArchetypeDimensions(effectiveArchetype);

  // 2) Validate & apply partSchedule with strict physical-causality guardrails
  const scheduleOverrides = new Map<string, number>();
  if (plan.partSchedule && typeof plan.partSchedule === 'object') {
    for (const [canonKey, rawStep] of Object.entries(plan.partSchedule)) {
      const partId = resolveArchetypePartId(workingGuide.parts, canonKey);
      if (!partId) continue;
      const part = workingGuide.parts.find((p) => p.id === partId);
      if (!part || (part.layer ?? 0) <= 1) continue;

      if (typeof rawStep === 'number' && Number.isFinite(rawStep) && rawStep >= 1 && rawStep <= totalSteps) {
        const stepNum = Math.round(rawStep);
        const stepObj = workingGuide.steps[stepNum - 1];
        if (
          stepObj &&
          canRemovePartAtStep({
            part,
            stepTitle: stepObj.title,
            stepInstructions: stepObj.instructions,
            stepNum,
            totalSteps,
            guideTitle: workingGuide.title,
          })
        ) {
          scheduleOverrides.set(partId, stepNum);
        }
      }
    }
  }

  const finalParts = workingGuide.parts.map((p) => {
    if ((p.layer ?? 0) <= 1) return { ...p, removedAtStep: 99 };
    const llmStep = scheduleOverrides.get(p.id);
    if (typeof llmStep === 'number') {
      return { ...p, removedAtStep: llmStep };
    }
    return p;
  });

  // 3) Apply step-level plan with STRICT SCREW REPLACEMENT (never merge/double-add!)
  const stepPlanByNumber = new Map<number, GlobalTimelineStepPlan>();
  if (Array.isArray(plan.steps)) {
    for (const item of plan.steps) {
      const sNum = typeof item.stepNumber === 'number' ? item.stepNumber : item.n;
      if (typeof sNum === 'number' && sNum >= 1 && sNum <= totalSteps) {
        stepPlanByNumber.set(Math.round(sNum), item);
      }
    }
  }

  const replacedStepIds = new Set<string>();
  const llmScrews: RepairScrew[] = [];
  const updatedHotspots: HotspotPin[] = [...(workingGuide.hotspots ?? [])];

  const updatedSteps = workingGuide.steps.map((curStep, idx) => {
    const stepNum = idx + 1;
    const sp = stepPlanByNumber.get(stepNum);
    if (!sp) return curStep;

    const rawTarget = sp.targetPartId ?? sp.p;
    const resolvedTarget = resolveArchetypePartId(finalParts, rawTarget);
    const finalTargets = resolvedTarget ? [resolvedTarget] : curStep.targetIds;
    const primaryPart = finalParts.find((p) => p.id === finalTargets[0]) ?? finalParts[0];
    const partTopY = primaryPart.position[1] + primaryPart.size[1] * 0.5;

    // Strict screw count authority: cross-check deterministic text parser so LLM never invents phantom screws or double-counts
    const textSpec = extractScrewSpecFromStep(curStep.title, curStep.instructions);
    let stepScrewIds = curStep.screwIds ?? [];
    const rawExactCount = typeof sp.exactScrewCount === 'number' ? sp.exactScrewCount : sp.s;

    if (typeof rawExactCount === 'number' && Number.isFinite(rawExactCount)) {
      const requestedCount = Math.max(0, Math.min(16, Math.round(rawExactCount)));

      // If text explicitly has 0 screws (e.g. clip or cable step) -> enforce 0 screws cleanly!
      if (requestedCount === 0 || textSpec.totalCount === 0) {
        replacedStepIds.add(curStep.id);
        stepScrewIds = [];
      } else {
        const authoritativeCount =
          textSpec.totalCount > 0 && requestedCount !== textSpec.totalCount
            ? textSpec.totalCount
            : requestedCount;

        const sourceGroups = Array.isArray(sp.screwGroups)
          ? sp.screwGroups
          : Array.isArray(sp.g)
            ? sp.g
            : [];

        const rawGroups: ScrewGroupSpec[] = sourceGroups
          .map((g): ScrewGroupSpec | null => {
            if (Array.isArray(g)) {
              const cnt = typeof g[0] === 'number' ? Math.round(g[0]) : 0;
              if (cnt <= 0) return null;
              const len = typeof g[1] === 'number' && g[1] > 0.4 && g[1] < 35 ? g[1] : textSpec.groups[0]?.lengthMm;
              const zoneRaw = typeof g[2] === 'string' ? g[2] : undefined;
              const driverRaw = typeof g[3] === 'string' ? g[3] : textSpec.driver;
              return {
                count: cnt,
                lengthMm: len,
                driver: driverRaw,
                zone: zoneRaw && VALID_ZONES.has(zoneRaw as ScrewZone) ? (zoneRaw as ScrewZone) : undefined,
              };
            }
            if (g && typeof g === 'object' && typeof g.count === 'number' && g.count > 0) {
              return {
                count: Math.round(g.count),
                lengthMm:
                  typeof g.lengthMm === 'number' && g.lengthMm > 0.4 && g.lengthMm < 35
                    ? g.lengthMm
                    : textSpec.groups[0]?.lengthMm,
                driver: g.driver || textSpec.driver,
                zone:
                  typeof g.zone === 'string' && VALID_ZONES.has(g.zone as ScrewZone)
                    ? (g.zone as ScrewZone)
                    : undefined,
              };
            }
            return null;
          })
          .filter((x): x is ScrewGroupSpec => x !== null);

        const groupSum = rawGroups.reduce((acc, g) => acc + g.count, 0);
        const groupsToUse: ScrewGroupSpec[] =
          rawGroups.length > 0 && groupSum === authoritativeCount
            ? rawGroups
            : textSpec.groups.length > 0
              ? textSpec.groups.map((tg, gIdx) => ({
                  ...tg,
                  zone: rawGroups[gIdx]?.zone ?? tg.zone,
                }))
              : [{ count: authoritativeCount, driver: textSpec.driver }];

        replacedStepIds.add(curStep.id);
        const generated = placeScrewsByGroups({
          groups: groupsToUse,
          stepId: curStep.id,
          stepIndex: idx,
          dims,
          partTopY,
          targetPartId: primaryPart.id,
          stepText: `${curStep.title} ${curStep.instructions.join(' ')}`,
          defaultDriver: textSpec.driver,
          idPrefix: 'llmscr',
        });
        llmScrews.push(...generated);
        stepScrewIds = generated.map((s) => s.id);
      }
    }

    const rawAction = sp.actionType ?? sp.a;
    const actionType: StepActionType =
      typeof rawAction === 'string' && VALID_ACTIONS.has(rawAction as StepActionType)
        ? (rawAction as StepActionType)
        : classifyStepAction(curStep.title, curStep.instructions, stepScrewIds.length);

    // Optional connector hotspot for unplug_cable steps
    const connZone = sp.connectorZone ?? sp.c;
    if (actionType === 'unplug_cable' && connZone) {
      const hasStepHs = updatedHotspots.some((h) => h.stepId === curStep.id);
      if (!hasStepHs) {
        const cx = connZone === 'trackpad_bracket' ? 1.75 : 0.35;
        const cz = connZone === 'trackpad_bracket' ? -dims.depth * 0.03 : -dims.depth * 0.05;
        updatedHotspots.push({
          id: `llmhs_conn_${stepNum}`,
          label: isDe ? 'Stecker / Flexkabel trennen' : 'Disconnect Flex / Connector',
          stepId: curStep.id,
          position: [Number(cx.toFixed(2)), Number((partTopY + 0.14).toFixed(2)), Number(cz.toFixed(2))],
          color: '#f59e0b',
          note: isDe ? 'Aus globalem 3D-Plan zugeordneter Anschluss.' : 'Connector localized by global 3D plan.',
        });
      }
    }

    const partAnimations: Record<string, PartAnimationConfig> = { ...(curStep.partAnimations ?? {}) };
    if (actionType === 'unscrew' || actionType === 'info_only') {
      // Never hinge/fly parts during unscrew or info steps
      delete partAnimations[primaryPart.id];
    }

    const ribbonIds = finalTargets.filter((id) => {
      const p = finalParts.find((x) => x.id === id);
      return p && (p.kind === 'zif' || p.kind === 'ribbon');
    });

    return {
      ...curStep,
      title:
        options.translateToGerman && sp.titleDe?.trim()
          ? sp.titleDe.trim()
          : curStep.title,
      targetIds: finalTargets,
      screwIds: stepScrewIds,
      ribbonIds,
      partAnimations: Object.keys(partAnimations).length > 0 ? partAnimations : undefined,
    };
  });

  // REPLACE screws for any step touched by LLM (NEVER merge/append onto deterministic fallback screws!)
  const preservedScrews = workingGuide.screws.filter(
    (s) => !s.stepId || !replacedStepIds.has(s.stepId)
  );
  const finalScrews = [...preservedScrews, ...llmScrews];

  const diag = isDe
    ? `Globaler 3D-Plan: OK (${formatSeconds(callRes.elapsedMs)})`
    : `Global 3D Plan: OK (${formatSeconds(callRes.elapsedMs)})`;

  const finalGuide: RepairGuide = attachDiagnosticSource(
    {
      ...workingGuide,
      parts: finalParts,
      screws: finalScrews,
      hotspots: updatedHotspots,
      steps: updatedSteps,
    },
    model.displayName,
    diag
  );

  return {
    guide: finalGuide,
    status: 'ok',
    diagnostic: diag,
    elapsedMs: callRes.elapsedMs,
  };
}

function attachDiagnosticSource(
  guide: RepairGuide,
  modelName: string,
  diagnostic: string
): RepairGuide {
  const existing = guide.sources.filter((s) => s.type !== 'local-llm');
  return {
    ...guide,
    sources: [
      ...existing,
      {
        title: `Lokale KI (${modelName})`,
        type: 'local-llm',
        verified: false,
        notes: diagnostic,
      },
    ],
  };
}

interface SingleStepVisionPayload {
  screws?: { u?: number; v?: number; lengthMm?: number; driver?: string }[];
  connectors?: { u?: number; v?: number; label?: string }[];
  pryPoints?: { u?: number; v?: number; label?: string }[];
}

export interface SingleStepVisionResult {
  guide: RepairGuide;
  status: 'ok' | 'fallback';
  diagnostic: string;
  elapsedMs: number;
}

/**
 * On-demand single-step Vision refinement (triggered from InspectorPanel next to Referenzfoto).
 * Sends ONLY that single step's downscaled photo (<= 512px JPEG) + step text + exact screwCount,
 * and replaces ONLY that step's [u, v] screw & connector coordinates (never duplicates screws).
 */
export async function refineSingleStepWithVisionLlm(
  guide: RepairGuide,
  stepId: string,
  model: DiscoveredAiModel,
  options: { locale: 'de' | 'en'; signal?: AbortSignal }
): Promise<SingleStepVisionResult> {
  const isDe = options.locale === 'de';
  const stepIdx = guide.steps.findIndex((s) => s.id === stepId);
  const step = stepIdx >= 0 ? guide.steps[stepIdx] : null;

  if (!step || !step.referenceImageUrl) {
    return {
      guide,
      status: 'fallback',
      diagnostic: isDe ? 'Kein Referenzfoto für diesen Schritt.' : 'No reference photo for this step.',
      elapsedMs: 0,
    };
  }

  const downscaled = await fetchAndDownscaleImageForVision(step.referenceImageUrl, 512);
  if (!downscaled) {
    return {
      guide,
      status: 'fallback',
      diagnostic: isDe ? 'Foto konnte nicht geladen werden.' : 'Failed downloading reference photo.',
      elapsedMs: 0,
    };
  }

  const noteArchMatch = guide.device.notes?.match(/\[Archetype:\s*([a-z_]+)\]/i);
  const archetype: DeviceArchetype =
    noteArchMatch && VALID_ARCHETYPES.has(noteArchMatch[1] as DeviceArchetype)
      ? (noteArchMatch[1] as DeviceArchetype)
      : 'generic_electronics';
  const dims = getArchetypeDimensions(archetype);

  const existingStepScrews = guide.screws.filter((s) => s.stepId === step.id);
  const expectedScrewCount = existingStepScrews.length;

  const userPrompt = buildSingleStepVisionUserPrompt({
    archetype,
    stepNumber: stepIdx + 1,
    title: step.title,
    instructions: step.instructions,
    expectedScrewCount,
  });

  const callRes = await callLlmJson<SingleStepVisionPayload>({
    model,
    systemPrompt: SINGLE_STEP_VISION_SYSTEM_PROMPT,
    userText: userPrompt,
    images: [downscaled],
    signal: options.signal,
    maxTokens: 1024,
    timeoutSecs: 45,
  });

  if (!callRes.data) {
    const reason =
      callRes.errorReason === 'truncated_json'
        ? isDe
          ? 'JSON abgeschnitten'
          : 'JSON truncated'
        : callRes.errorReason === 'timeout'
          ? 'Timeout 45s'
          : isDe
            ? 'Vision-Antwort ungültig'
            : 'Invalid Vision JSON';
    return {
      guide,
      status: 'fallback',
      diagnostic: isDe ? `Fallback aktiv (${reason})` : `Fallback active (${reason})`,
      elapsedMs: callRes.elapsedMs,
    };
  }

  const primaryPart =
    guide.parts.find((p) => p.id === step.targetIds[0]) ?? guide.parts[0];
  const partTopY = primaryPart
    ? primaryPart.position[1] + primaryPart.size[1] * 0.5 + 0.14
    : dims.topY;

  let nextScrews = [...guide.screws];
  let nextStepScrewIds = step.screwIds ?? [];
  let updatedScrewCoords = 0;

  // Replace ONLY this step's screw [u, v] positions — strictly honoring expectedScrewCount!
  if (
    expectedScrewCount > 0 &&
    Array.isArray(callRes.data.screws) &&
    callRes.data.screws.length > 0
  ) {
    const visionList = callRes.data.screws.slice(0, expectedScrewCount);
    const updatedStepScrews = existingStepScrews.map((oldScrew, idx) => {
      const vItem = visionList[idx];
      if (!vItem || typeof vItem.u !== 'number' || typeof vItem.v !== 'number') {
        return oldScrew;
      }
      const u = Math.max(0.04, Math.min(0.96, vItem.u));
      const v = Math.max(0.04, Math.min(0.96, vItem.v));
      const x = Number(((u - 0.5) * dims.width * 0.94).toFixed(2));
      const z = Number(((v - 0.5) * dims.depth * 0.94).toFixed(2));
      updatedScrewCoords++;
      return {
        ...oldScrew,
        position: [x, Number(partTopY.toFixed(2)), z] as Vec3,
      };
    });

    nextScrews = [
      ...guide.screws.filter((s) => s.stepId !== step.id),
      ...updatedStepScrews,
    ];
    nextStepScrewIds = updatedStepScrews.map((s) => s.id);
  }

  // Replace ONLY this step's Vision hotspots (never duplicate!)
  const preservedHotspots = (guide.hotspots ?? []).filter(
    (h) => !(h.stepId === step.id && h.id.startsWith('vhs_'))
  );
  const newHotspots: HotspotPin[] = [];

  (callRes.data.connectors ?? []).slice(0, 5).forEach((c, cIdx) => {
    if (typeof c.u !== 'number' || typeof c.v !== 'number') return;
    const x = Number(((Math.max(0.04, Math.min(0.96, c.u)) - 0.5) * dims.width * 0.94).toFixed(2));
    const z = Number(((Math.max(0.04, Math.min(0.96, c.v)) - 0.5) * dims.depth * 0.94).toFixed(2));
    newHotspots.push({
      id: `vhs_conn_${stepIdx + 1}_${cIdx + 1}`,
      label: (c.label || (isDe ? 'Stecker / Flex' : 'Flex Connector')).slice(0, 36),
      stepId: step.id,
      position: [x, Number((partTopY + 0.12).toFixed(2)), z],
      color: '#f59e0b',
      note: isDe ? 'Per Einzelbild-Vision verfeinert.' : 'Refined via single-step Vision.',
    });
  });

  (callRes.data.pryPoints ?? []).slice(0, 4).forEach((p, pIdx) => {
    if (typeof p.u !== 'number' || typeof p.v !== 'number') return;
    const x = Number(((Math.max(0.04, Math.min(0.96, p.u)) - 0.5) * dims.width * 0.94).toFixed(2));
    const z = Number(((Math.max(0.04, Math.min(0.96, p.v)) - 0.5) * dims.depth * 0.94).toFixed(2));
    newHotspots.push({
      id: `vhs_pry_${stepIdx + 1}_${pIdx + 1}`,
      label: (p.label || (isDe ? 'Raste / Hebelpunkt' : 'Clip / Pry Point')).slice(0, 32),
      stepId: step.id,
      position: [x, Number((partTopY + 0.12).toFixed(2)), z],
      color: '#38bdf8',
      note: isDe ? 'Per Einzelbild-Vision verfeinert.' : 'Refined via single-step Vision.',
    });
  });

  const nextGuide: RepairGuide = {
    ...guide,
    screws: nextScrews,
    hotspots: [...preservedHotspots, ...newHotspots],
    steps: guide.steps.map((s) =>
      s.id === step.id ? { ...s, screwIds: nextStepScrewIds } : s
    ),
  };

  const partsSummary = isDe
    ? `${updatedScrewCoords} Schrauben, ${newHotspots.length} Marker`
    : `${updatedScrewCoords} screws, ${newHotspots.length} markers`;
  const diag = isDe
    ? `Vision OK (${formatSeconds(callRes.elapsedMs)}): ${partsSummary}`
    : `Vision OK (${formatSeconds(callRes.elapsedMs)}): ${partsSummary}`;

  return {
    guide: nextGuide,
    status: 'ok',
    diagnostic: diag,
    elapsedMs: callRes.elapsedMs,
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
          think: false,
          options: { temperature: 0.1, num_predict: 4096 },
          messages: [
            { role: 'system', content: LEGACY_TEXT_PROMPT },
            { role: 'user', content: pastedGuideText.slice(0, 14000) },
          ],
        }
      : {
          model: config.model.trim() || 'local-model',
          temperature: 0.1,
          max_tokens: 4096,
          chat_template_kwargs: { enable_thinking: false },
          reasoning_effort: 'none',
          response_format: { type: 'json_object' },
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

  const { data: draftRaw } = parseLlmJsonSafely<Partial<RepairGuide>>(content, reasoning);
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
