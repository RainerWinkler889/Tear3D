import { smartFetch } from '../store/persistence';
import { RepairGuide, RepairStep } from '../types/repair';
import {
  applyDeterministicSpatialLayout,
  detectTextLanguage,
} from '../utils/deviceArchetypes';
import {
  extractToolsFromText,
  extractWarningsFromText,
  normalizeImportedGuide,
  slugify,
} from './index';

interface IFixitLine {
  bullet?: string;
  level?: number;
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
  locale?: string;
  title?: string;
  summary?: string;
  url?: string;
  category?: string;
  difficulty?: string;
  time_required?: string;
  tools?: { text?: string }[];
  steps?: IFixitStep[];
}

export interface ParsedIFixitTarget {
  subdomain: string;
  guideId: string;
}

/**
 * Accepts ANY iFixit regional domain & localized URL:
 *   - https://de.ifixit.com/Anleitung/MacBook+Pro+.../917643
 *   - https://fr.ifixit.com/Tutoriel/.../12345
 *   - https://www.ifixit.com/Guide/.../25071
 *   - https://ifixit.com/Teardown/.../99999
 *   - https://de.ifixit.com/api/2.0/guides/917643
 *   - bare numeric ID: "917643"
 */
export function parseIFixitUrl(input: string): ParsedIFixitTarget | null {
  const trimmed = input.trim();
  if (/^\d+$/.test(trimmed)) {
    return { subdomain: 'www', guideId: trimmed };
  }
  const urlMatch = trimmed.match(
    /https?:\/\/(?:([a-z]{2,3}|www)\.)?ifixit\.com\/[^\s?#]*\/(\d+)(?:[/?#]|$)/i
  );
  if (urlMatch) {
    return {
      subdomain: (urlMatch[1] || 'www').toLowerCase(),
      guideId: urlMatch[2],
    };
  }
  const apiMatch = trimmed.match(/\/guides\/(\d+)(?:[/?#]|$)/i);
  if (apiMatch) {
    return { subdomain: 'www', guideId: apiMatch[1] };
  }
  return null;
}

export function extractIFixitGuideId(input: string): string | null {
  return parseIFixitUrl(input)?.guideId ?? null;
}

export function isGermanIFixitInput(input: string): boolean {
  const parsed = parseIFixitUrl(input);
  if (parsed?.subdomain === 'de') return true;
  return /de\.ifixit\.com|\/Anleitung\//i.test(input);
}

function mapDifficulty(raw?: string): RepairGuide['difficulty'] {
  const l = (raw || '').toLowerCase();
  if (l.includes('very') || l.includes('sehr')) return 'Very Difficult';
  if (l.includes('difficult') || l.includes('hard') || l.includes('schwierig')) return 'Difficult';
  if (l.includes('easy') || l.includes('einfach')) return 'Easy';
  return 'Moderate';
}

export function parseIFixitJsonPayload(
  payload: IFixitGuidePayload,
  sourceSubdomain?: string
): RepairGuide {
  const guideTools = (payload.tools ?? [])
    .map((t) => t.text)
    .filter((x): x is string => Boolean(x));
  const rawSteps = payload.steps ?? [];
  const isGerman =
    sourceSubdomain === 'de' ||
    (payload.locale || '').toLowerCase().startsWith('de') ||
    detectTextLanguage(
      `${payload.title || ''} ${rawSteps
        .slice(0, 3)
        .map((s) => (s.lines ?? []).map((l) => l.text_raw || '').join(' '))
        .join(' ')}`
    ) === 'de';

  const steps: RepairStep[] = rawSteps.map((s, idx) => {
    const lines = s.lines ?? [];
    const instructions: string[] = [];
    const warnings = [];
    const reassemblyNotes: string[] = [];

    let inReassemblyBlock = false;

    for (const line of lines) {
      const clean = (line.text_raw || '')
        .replace(/\[product\|[^|]+\|([^|\]]+)(?:\|[^\]]+)?\]/g, '$1')
        .replace(/\[guide\|[^|]+\|([^|\]]+)(?:\|[^\]]+)?\]/g, '$1')
        .replace(/\[link\|[^|]+\|([^|\]]+)(?:\|[^\]]+)?\]/g, '$1')
        .trim();
      if (!clean) continue;

      const isReassemblyHeader =
        /(um\s+.*wieder\s+einzubauen|zum\s+wiedereinbau|beim\s+zusammenbau|to\s+reassemble|during\s+reassembly|when\s+reassembling|reassembly\s*:)/i.test(
          clean
        );

      if (line.bullet === 'icon_caution') {
        warnings.push({
          severity: 'danger' as const,
          category: 'general' as const,
          message: clean,
        });
      } else if (line.bullet === 'icon_reminder' || isReassemblyHeader) {
        reassemblyNotes.push(clean);
        if (isReassemblyHeader || clean.endsWith(':')) {
          inReassemblyBlock = true;
        }
      } else if (inReassemblyBlock) {
        // Nested or trailing bullet lines under a reassembly reminder belong in reassemblyNotes, NOT teardown instructions!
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

    const stepTools = extractToolsFromText(combined);
    const refPhoto =
      s.media?.data?.[0]?.medium ||
      s.media?.data?.[0]?.standard ||
      s.media?.data?.[0]?.large;

    const phaseLabel = isGerman
      ? idx < rawSteps.length / 3
        ? 'Gehäuseöffnung'
        : idx < (rawSteps.length * 2) / 3
          ? 'Interne Baugruppen'
          : 'Kernkomponenten'
      : idx < rawSteps.length / 3
        ? 'Outer Disassembly'
        : idx < (rawSteps.length * 2) / 3
          ? 'Internal Modules'
          : 'Core Access';

    return {
      id: stepId,
      index: idx,
      phase: phaseLabel,
      title: s.title?.trim() || (isGerman ? `Schritt ${idx + 1}` : `Step ${idx + 1}`),
      instructions:
        instructions.length > 0
          ? instructions
          : [isGerman ? 'Bauteil sorgfältig prüfen und fortfahren.' : 'Inspect and proceed carefully.'],
      reassemblyNotes,
      targetIds: [],
      screwIds: [],
      cameraPose: { position: [5.5, 14.8, 13.5], target: [0, 0.3, 0] },
      explosionFactor: 0,
      tools: stepTools.length > 0 ? stepTools : guideTools.slice(0, 3),
      warnings,
      sourceRef: payload.url
        ? {
            label: `iFixit #${payload.guideid ?? ''} ${isGerman ? 'Schritt' : 'Step'} ${idx + 1}`,
            url: payload.url,
          }
        : undefined,
      referenceImageUrl: refPhoto,
    };
  });

  const normalized = normalizeImportedGuide({
    id: `ifixit-${payload.guideid || slugify(payload.title || 'guide')}`,
    title: payload.title || 'iFixit Imported Guide',
    summary:
      payload.summary ||
      (isGerman
        ? `Importiert über iFixit REST API v2 (Anleitung #${payload.guideid ?? 'manuell'}).`
        : `Imported from iFixit REST API v2 (Guide #${payload.guideid ?? 'manual'}).`),
    difficulty: mapDifficulty(payload.difficulty),
    estimatedTime: payload.time_required || '30 – 90 min',
    geometryAccuracy: 'hybrid-schematic',
    device: {
      manufacturer: (payload.category || 'Unknown').split(' ')[0] || 'Unknown',
      name: payload.category || payload.title || 'Device',
      modelId: `iFixit #${payload.guideid ?? 'manual'}`,
      category: payload.category || 'Electronics',
      notes: isGerman
        ? `Originaltext von ${sourceSubdomain || 'www'}.ifixit.com importiert.`
        : `Imported from ${sourceSubdomain || 'www'}.ifixit.com.`,
    },
    sources: [
      {
        title: payload.title ? `iFixit: ${payload.title}` : 'iFixit Guide',
        url: payload.url,
        type: 'ifixit',
        verified: Boolean(payload.guideid),
      },
    ],
    parts: [],
    screws: [],
    steps,
  });

  return applyDeterministicSpatialLayout(normalized, undefined, {
    locale: isGerman ? 'de' : 'en',
  });
}

export async function importFromIFixit(
  urlOrId: string,
  manualFallbackText?: string
): Promise<{ guide: RepairGuide; sourceLocale: 'de' | 'en' }> {
  if (manualFallbackText && manualFallbackText.trim()) {
    const trimmed = manualFallbackText.trim();
    if (trimmed.startsWith('{')) {
      const parsed = JSON.parse(trimmed) as IFixitGuidePayload;
      const sub = parseIFixitUrl(urlOrId)?.subdomain;
      const guide = parseIFixitJsonPayload(parsed, sub);
      return {
        guide,
        sourceLocale: sub === 'de' || detectTextLanguage(guide.title) === 'de' ? 'de' : 'en',
      };
    }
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
    const guide = parseIFixitJsonPayload({
      title: 'iFixit Manual Paste Import',
      url: urlOrId.startsWith('http') ? urlOrId : undefined,
      steps: stepChunks,
    });
    return { guide, sourceLocale: detectTextLanguage(trimmed) };
  }

  const parsed = parseIFixitUrl(urlOrId);
  if (!parsed) {
    throw new Error(
      'Bitte eine gültige iFixit-URL (z. B. https://de.ifixit.com/Anleitung/.../917643 oder ifixit.com/Guide/.../25071) oder Guide-ID eingeben.'
    );
  }

  // Try regional subdomain with ?langid={subdomain} first (preserves 100% native DE/FR/ES copy!), fallback to www
  const endpoints =
    parsed.subdomain !== 'www'
      ? [
          {
            sub: parsed.subdomain,
            url: `https://${parsed.subdomain}.ifixit.com/api/2.0/guides/${parsed.guideId}?langid=${encodeURIComponent(parsed.subdomain)}`,
          },
          {
            sub: parsed.subdomain,
            url: `https://${parsed.subdomain}.ifixit.com/api/2.0/guides/${parsed.guideId}`,
          },
          {
            sub: 'www',
            url: `https://www.ifixit.com/api/2.0/guides/${parsed.guideId}`,
          },
        ]
      : [{ sub: 'www', url: `https://www.ifixit.com/api/2.0/guides/${parsed.guideId}` }];

  let lastStatus = 0;
  let lastError = '';
  for (const ep of endpoints) {
    try {
      const resp = await smartFetch(ep.url, { timeoutSecs: 20 });
      lastStatus = resp.status;
      if (resp.status >= 200 && resp.status < 300) {
        const json = JSON.parse(resp.body) as IFixitGuidePayload;
        const guide = parseIFixitJsonPayload(json, ep.sub);
        const sourceLocale: 'de' | 'en' =
          ep.sub === 'de' ||
          (json.locale || '').toLowerCase().startsWith('de') ||
          detectTextLanguage(`${guide.title} ${guide.steps[0]?.instructions.join(' ') || ''}`) === 'de'
            ? 'de'
            : 'en';
        return { guide, sourceLocale };
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  throw new Error(
    `iFixit API konnte nicht geladen werden (HTTP ${lastStatus || 'Netzwerkfehler'}${lastError ? `: ${lastError}` : ''}). Alternativ JSON oder Text unten einfügen.`
  );
}
