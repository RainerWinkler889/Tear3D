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

export function extractYouTubeVideoId(url: string): string | null {
  const m =
    url.match(/[?&]v=([a-zA-Z0-9_-]{11})/) ||
    url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/) ||
    url.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function parseTimestampToSeconds(ts: string): number {
  const parts = ts.split(':').map((n) => parseInt(n, 10) || 0);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function importFromYouTubeNotes(params: {
  url: string;
  title: string;
  deviceName?: string;
  modelId?: string;
  transcriptOrNotes: string;
}): RepairGuide {
  const videoId = extractYouTubeVideoId(params.url.trim());
  const parts = buildDefaultSchematicParts();
  const lines = params.transcriptOrNotes
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  interface TimedEntry {
    sec: number;
    text: string;
  }

  const entries: TimedEntry[] = [];
  const tsRegex = /^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*[-–—:]?\s*(.+)$/;

  for (const line of lines) {
    const match = line.match(tsRegex);
    if (match) {
      entries.push({ sec: parseTimestampToSeconds(match[1]), text: match[2].trim() });
    } else if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(line)) {
      entries.push({ sec: parseTimestampToSeconds(line), text: '' });
    } else if (entries.length > 0 && entries[entries.length - 1].text === '') {
      entries[entries.length - 1].text = line;
    } else if (entries.length > 0) {
      entries[entries.length - 1].text += ` ${line}`;
    } else {
      entries.push({ sec: 0, text: line });
    }
  }

  const filtered = entries.filter((e) => e.text.length > 0);
  if (filtered.length === 0) {
    throw new Error('Paste YouTube timestamps or transcript lines (e.g. "01:15 Remove back cover screws").');
  }

  // Group dense raw transcripts (~1 line every 3s) into logical steps if > 20 entries
  const grouped: { sec: number; lines: string[] }[] = [];
  if (filtered.length > 20) {
    for (let i = 0; i < filtered.length; i += 4) {
      const slice = filtered.slice(i, i + 4);
      grouped.push({ sec: slice[0].sec, lines: slice.map((x) => x.text) });
    }
  } else {
    for (const e of filtered) {
      grouped.push({ sec: e.sec, lines: [e.text] });
    }
  }

  const allScrews: RepairScrew[] = [];
  const total = Math.max(1, grouped.length - 1);

  const steps: RepairStep[] = grouped.map((g, idx) => {
    const stepId = `yt_step_${idx + 1}`;
    const combined = g.lines.join(' ');
    const stepScrews = extractScrewsForStep(combined, stepId, idx);
    allScrews.push(...stepScrews);
    const deepUrl = videoId
      ? `https://youtu.be/${videoId}?t=${g.sec}`
      : params.url.trim() || undefined;

    return {
      id: stepId,
      index: idx,
      phase: `Video @ ${formatSeconds(g.sec)}`,
      title: `[${formatSeconds(g.sec)}] ${g.lines[0].slice(0, 68)}`,
      instructions: g.lines,
      targetIds: inferTargetParts(combined, parts),
      screwIds: stepScrews.map((s) => s.id),
      cameraPose: { position: [0, 11.4, 9.0], target: [0, 0.5, 0] },
      explosionFactor: Number((0.1 + (idx / total) * 0.85).toFixed(2)),
      tools: extractToolsFromText(combined),
      warnings: extractWarningsFromText(combined),
      sourceRef: {
        label: `YouTube @ ${formatSeconds(g.sec)}`,
        url: deepUrl,
        timestampSec: g.sec,
      },
    };
  });

  return normalizeImportedGuide({
    id: `yt-${videoId || slugify(params.title)}-${Date.now().toString(36)}`,
    title: params.title.trim() || 'YouTube Teardown Notes',
    summary: 'Imported from YouTube video transcript / chapter timestamps.',
    geometryAccuracy: 'schematic',
    device: {
      manufacturer: (params.deviceName || 'Unknown').split(' ')[0] || 'Unknown',
      name: params.deviceName?.trim() || params.title.trim() || 'Device',
      modelId: params.modelId?.trim() || (videoId ? `YouTube:${videoId}` : 'Video Guide'),
      category: 'Electronics',
    },
    sources: [
      {
        title: params.title.trim() || 'YouTube Repair Video',
        url: videoId ? `https://www.youtube.com/watch?v=${videoId}` : params.url.trim() || undefined,
        type: 'youtube',
        verified: false,
      },
    ],
    parts,
    screws: allScrews,
    steps,
  });
}
