import { smartFetch } from '../store/persistence';
import { RepairGuide, RepairStep } from '../types/repair';
import { applyDeterministicSpatialLayout } from '../utils/deviceArchetypes';
import {
  extractToolsFromText,
  extractWarningsFromText,
  normalizeImportedGuide,
  slugify,
} from './index';

function htmlToStructuredText(html: string): { title: string; body: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : 'Web Repair Guide';
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<(h[1-4])[^>]*>([\s\S]*?)<\/\1>/gi, '\n## $2\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1')
    .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, '\n$1\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ');
  return { title, body };
}

/**
 * Lightweight local PDF text extractor for uncompressed/text-stream PDFs (offline, zero external APIs).
 * For scanned or heavily compressed PDFs, users can copy/paste text directly into the textarea.
 */
export async function extractTextFromUploadedFile(file: File): Promise<string> {
  if (!file.name.toLowerCase().endsWith('.pdf')) {
    return file.text();
  }
  const buf = await file.arrayBuffer();
  const raw = new TextDecoder('latin1').decode(buf);
  const chunks: string[] = [];
  const tjMatches = raw.matchAll(/\(([^()\\]{3,240})\)\s*Tj/g);
  for (const m of tjMatches) {
    chunks.push(m[1]);
  }
  if (chunks.length > 5) {
    return chunks.join('\n');
  }
  // Fallback readable ASCII run scan
  const asciiRuns = raw.match(/[A-Za-z0-9 ,.:;()\-/#]{24,}/g) ?? [];
  const cleaned = asciiRuns.filter((s) => !/^(obj|endobj|stream|endstream|xref|trailer|\/Type|\/Font)/i.test(s.trim()));
  if (cleaned.length === 0) {
    throw new Error('Could not extract plain text from this PDF (it may be compressed or scanned). Copy/paste the text from Preview into the notes field.');
  }
  return cleaned.slice(0, 200).join('\n');
}

export function parseMarkdownOrTextGuide(params: {
  title: string;
  deviceName?: string;
  modelId?: string;
  sourceUrl?: string;
  sourceType?: 'repair-wiki' | 'consolemods' | 'manual' | 'custom';
  rawText: string;
}): RepairGuide {
  const lines = params.rawText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  interface Section {
    title: string;
    bullets: string[];
  }

  const sections: Section[] = [];
  let current: Section | null = null;

  for (const line of lines) {
    const headingMatch =
      line.match(/^#{1,4}\s+(.+)$/) ||
      line.match(/^(?:(?:Step|Schritt)\s+\d+[:.-]?|\d+\.)\s+(.+)$/i);
    if (headingMatch) {
      if (current && current.bullets.length > 0) sections.push(current);
      current = { title: headingMatch[1].trim(), bullets: [] };
    } else {
      const cleaned = line.replace(/^[-*•]\s*/, '').trim();
      if (!cleaned) continue;
      if (!current) {
        current = { title: cleaned.slice(0, 64), bullets: [cleaned] };
      } else {
        current.bullets.push(cleaned);
        if (current.bullets.length >= 4 && !/^#{1,4}/.test(line)) {
          sections.push(current);
          current = null;
        }
      }
    }
  }
  if (current && (current.bullets.length > 0 || current.title)) {
    if (current.bullets.length === 0) current.bullets.push(current.title);
    sections.push(current);
  }

  const steps: RepairStep[] = sections.map((sec, idx) => {
    const stepId = `gen_step_${idx + 1}`;
    const combined = `${sec.title} ${sec.bullets.join(' ')}`;
    return {
      id: stepId,
      index: idx,
      title: sec.title,
      instructions: sec.bullets,
      targetIds: [],
      screwIds: [],
      cameraPose: { position: [5.2, 14.8, 13.4], target: [0, 0.3, 0] },
      explosionFactor: 0,
      tools: extractToolsFromText(combined),
      warnings: extractWarningsFromText(combined),
      sourceRef: params.sourceUrl
        ? { label: params.sourceType || 'Reference', url: params.sourceUrl }
        : undefined,
    };
  });

  const inferredSourceType =
    params.sourceType ??
    (params.sourceUrl?.includes('repair.wiki')
      ? 'repair-wiki'
      : params.sourceUrl?.includes('consolemods')
        ? 'consolemods'
        : 'manual');

  const normalized = normalizeImportedGuide({
    id: `${slugify(params.title)}-${Date.now().toString(36)}`,
    title: params.title || 'Imported Text Guide',
    geometryAccuracy: 'hybrid-schematic',
    device: {
      manufacturer: (params.deviceName || 'Unknown').split(' ')[0] || 'Unknown',
      name: params.deviceName || params.title || 'Device',
      modelId: params.modelId || 'Unspecified Model',
      category: 'Electronics',
    },
    sources: [
      {
        title: params.title || 'Imported Document',
        url: params.sourceUrl,
        type: inferredSourceType,
        verified: false,
      },
    ],
    parts: [],
    screws: [],
    steps,
  });

  return applyDeterministicSpatialLayout(normalized);
}

export async function importFromGenericUrl(params: {
  url?: string;
  title?: string;
  deviceName?: string;
  modelId?: string;
  pastedText?: string;
}): Promise<RepairGuide> {
  if (params.pastedText && params.pastedText.trim()) {
    return parseMarkdownOrTextGuide({
      title: params.title?.trim() || 'Markdown / Manual Guide',
      deviceName: params.deviceName?.trim(),
      modelId: params.modelId?.trim(),
      sourceUrl: params.url?.trim() || undefined,
      rawText: params.pastedText,
    });
  }

  if (!params.url?.trim()) {
    throw new Error('Provide a Repair.wiki / ConsoleMods / guide URL or paste Markdown/PDF text.');
  }

  const resp = await smartFetch(params.url.trim());
  if (resp.status < 200 || resp.status >= 300) {
    throw new Error(
      `Failed fetching URL (HTTP ${resp.status}). Copy/paste the guide text or Markdown into the offline text box instead.`
    );
  }
  const { title, body } = htmlToStructuredText(resp.body);
  return parseMarkdownOrTextGuide({
    title: params.title?.trim() || title,
    deviceName: params.deviceName?.trim(),
    modelId: params.modelId?.trim(),
    sourceUrl: params.url.trim(),
    rawText: body,
  });
}
