import { smartFetch } from '../store/persistence';
import { RepairGuide, RepairScrew, RepairStep } from '../types/repair';
import {
  buildDefaultSchematicParts,
  extractScrewsForStep,
  extractToolsFromText,
  extractWarningsFromText,
  inferTargetParts,
  normalizeImportedGuide,
  slugify,
} from './index';

interface IFixitLine {
  bullet?: string;
  text_raw?: string;
  text_rendered?: string;
}

interface IFixitMediaImage {
  medium?: string;
  standard?: string;
  large?: string;
}

interface IFixitStep {
  orderby?: number;
  title?: string;
  lines?: IFixitLine[];
  media?: {
    type?: string;
    data?: IFixitMediaImage[];
  };
}

interface IFixitGuidePayload {
  guideid?: number;
  title?: string;
  summary?: string;
  url?: string;
  category?: string;
  difficulty?: string;
  time_required?: string;
  tools?: { text?: string }[];
  steps?: IFixitStep[];
}

export function extractIFixitGuideId(input: string): string | null {
  const trimmed = input.trim();
  if (/^\d+$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/ifixit\.com\/(?:Guide|Teardown)\/[^/]+\/(\d+)/i) || trimmed.match(/\/guides\/(\d+)/i);
  return match ? match[1] : null;
}

function mapDifficulty(raw?: string): RepairGuide['difficulty'] {
  const l = (raw || '').toLowerCase();
  if (l.includes('very')) return 'Very Difficult';
  if (l.includes('difficult') || l.includes('hard')) return 'Difficult';
  if (l.includes('easy')) return 'Easy';
  return 'Moderate';
}

export function parseIFixitJsonPayload(payload: IFixitGuidePayload): RepairGuide {
  const parts = buildDefaultSchematicParts();
  const guideTools = (payload.tools ?? []).map((t) => t.text).filter((x): x is string => Boolean(x));
  const allScrews: RepairScrew[] = [];
  const rawSteps = payload.steps ?? [];

  const steps: RepairStep[] = rawSteps.map((s, idx) => {
    const lines = s.lines ?? [];
    const instructions: string[] = [];
    const warnings = [];
    const reassemblyNotes: string[] = [];

    for (const line of lines) {
      const clean = (line.text_raw || '').replace(/\[product\|[^|]+\|([^|\]]+)(?:\|[^\]]+)?\]/g, '$1').trim();
      if (!clean) continue;
      if (line.bullet === 'icon_caution') {
        warnings.push({ severity: 'danger' as const, category: 'general' as const, message: clean });
      } else if (line.bullet === 'icon_reminder') {
        reassemblyNotes.push(clean);
      } else {
        instructions.push(clean);
      }
    }

    const combined = `${s.title || ''} ${instructions.join(' ')}`;
    const stepId = `ifixit_step_${idx + 1}`;
    const detectedWarnings = extractWarningsFromText(combined);
    for (const w of detectedWarnings) {
      if (!warnings.some((existing) => existing.category === w.category && existing.message === w.message)) {
        warnings.push(w);
      }
    }

    const stepScrews = extractScrewsForStep(combined, stepId, idx);
    allScrews.push(...stepScrews);

    const stepTools = extractToolsFromText(combined);
    const total = Math.max(1, rawSteps.length - 1);
    const refPhoto = s.media?.data?.[0]?.medium || s.media?.data?.[0]?.standard;

    return {
      id: stepId,
      index: idx,
      phase: idx < rawSteps.length / 3 ? 'Outer Disassembly' : idx < (rawSteps.length * 2) / 3 ? 'Internal Modules' : 'Core Access',
      title: s.title?.trim() || `Step ${idx + 1}`,
      instructions: instructions.length > 0 ? instructions : ['Inspect and proceed carefully.'],
      reassemblyNotes,
      targetIds: inferTargetParts(combined, parts),
      screwIds: stepScrews.map((sc) => sc.id),
      cameraPose: {
        position: [idx % 2 === 0 ? 1.5 : -1.5, 11.5 - (idx / Math.max(1, rawSteps.length)) * 2.5, 8.8],
        target: [0, 0.5, 0],
      },
      explosionFactor: Number((0.1 + (idx / total) * 0.85).toFixed(2)),
      tools: stepTools.length > 0 ? stepTools : guideTools.slice(0, 3),
      warnings,
      sourceRef: payload.url
        ? { label: `iFixit #${payload.guideid ?? ''} Step ${idx + 1}`, url: payload.url }
        : undefined,
      referenceImageUrl: refPhoto,
    };
  });

  return normalizeImportedGuide({
    id: `ifixit-${payload.guideid || slugify(payload.title || 'guide')}`,
    title: payload.title || 'iFixit Imported Guide',
    summary: payload.summary || `Imported from iFixit public REST API v2 (Guide #${payload.guideid ?? 'manual'}).`,
    difficulty: mapDifficulty(payload.difficulty),
    estimatedTime: payload.time_required || '30 – 90 min',
    geometryAccuracy: 'schematic',
    device: {
      manufacturer: (payload.category || 'Unknown').split(' ')[0] || 'Unknown',
      name: payload.category || payload.title || 'Device',
      modelId: `iFixit #${payload.guideid ?? 'manual'}`,
      category: payload.category || 'Electronics',
      notes: 'Steps imported from iFixit; 3D assembly uses schematic placeholders.',
    },
    sources: [
      {
        title: payload.title ? `iFixit: ${payload.title}` : 'iFixit Guide',
        url: payload.url,
        type: 'ifixit',
        verified: Boolean(payload.guideid),
      },
    ],
    parts,
    screws: allScrews,
    steps,
  });
}

export async function importFromIFixit(urlOrId: string, manualFallbackText?: string): Promise<RepairGuide> {
  if (manualFallbackText && manualFallbackText.trim()) {
    const trimmed = manualFallbackText.trim();
    if (trimmed.startsWith('{')) {
      const parsed = JSON.parse(trimmed) as IFixitGuidePayload;
      return parseIFixitJsonPayload(parsed);
    }
    // Manual HTML / pasted iFixit text fallback
    const stripped = trimmed
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, '\n')
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 12);
    const stepChunks: IFixitStep[] = [];
    for (let i = 0; i < stripped.length; i += 3) {
      stepChunks.push({
        title: stripped[i].slice(0, 72),
        lines: stripped.slice(i, i + 3).map((text_raw) => ({ bullet: 'black', text_raw })),
      });
    }
    return parseIFixitJsonPayload({
      title: 'iFixit Manual Paste Import',
      url: urlOrId.startsWith('http') ? urlOrId : undefined,
      steps: stepChunks,
    });
  }

  const guideId = extractIFixitGuideId(urlOrId);
  if (!guideId) {
    throw new Error('Enter a valid iFixit guide URL (e.g. https://www.ifixit.com/Guide/.../25071) or numeric Guide ID, or paste JSON/HTML below.');
  }

  const apiUrl = `https://www.ifixit.com/api/2.0/guides/${guideId}`;
  const resp = await smartFetch(apiUrl);
  if (resp.status < 200 || resp.status >= 300) {
    throw new Error(
      `iFixit API returned HTTP ${resp.status}. You can paste the guide JSON from ${apiUrl} or raw step text into the offline fallback box.`
    );
  }
  const json = JSON.parse(resp.body) as IFixitGuidePayload;
  return parseIFixitJsonPayload(json);
}
