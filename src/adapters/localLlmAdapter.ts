import { smartFetch } from '../store/persistence';
import { RepairGuide } from '../types/repair';
import { normalizeImportedGuide } from './index';

export interface LocalLlmConfig {
  provider: 'ollama' | 'openai-compatible';
  endpoint: string; // e.g. http://localhost:11434/api/chat or http://localhost:1234/v1/chat/completions
  model: string;    // e.g. llama3.2, qwen2.5:7b, mistral
  apiKey?: string;
}

const SYSTEM_PROMPT = `You are a precision electronics repair schema converter for Tear3D.
Convert the user's pasted repair guide text into a strict JSON object matching this schema:
{
  "title": "string",
  "difficulty": "Easy" | "Moderate" | "Difficult" | "Very Difficult",
  "estimatedTime": "string",
  "device": { "manufacturer": "string", "name": "string", "modelId": "string", "category": "string" },
  "screws": [
    { "id": "scr_1", "label": "S1", "group": "4.0 mm PH00", "driver": "Phillips #00", "lengthMm": 4.0, "color": "#f59e0b", "position": [0, 1.2, 0], "explodedOffset": [0, 3.0, 0], "stepId": "step_1" }
  ],
  "steps": [
    {
      "id": "step_1",
      "index": 0,
      "phase": "Outer Casing",
      "title": "string",
      "instructions": ["step bullet 1", "step bullet 2"],
      "reassemblyNotes": ["optional reassembly tip"],
      "targetIds": ["part_back_cover"],
      "screwIds": ["scr_1"],
      "tools": ["Phillips #00", "Spudger"],
      "warnings": [{ "severity": "danger" | "caution" | "info", "category": "zif-clip" | "hidden-screw" | "ribbon-tear" | "polarity" | "insulation" | "adhesive" | "general", "message": "string" }],
      "explosionFactor": 0.2
    }
  ]
}
Rules:
- NEVER invent exact millimeter screw specs not present in the source text; mark uncertain lengths clearly.
- Output ONLY valid JSON with no markdown prose outside the JSON object.`;

function extractJsonBlock(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return text.slice(firstBrace, lastBrace + 1);
  }
  return text.trim();
}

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

  let bodyObj: Record<string, unknown>;
  if (config.provider === 'ollama') {
    bodyObj = {
      model: config.model.trim() || 'llama3.2',
      stream: false,
      format: 'json',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: pastedGuideText.slice(0, 14000) },
      ],
    };
  } else {
    bodyObj = {
      model: config.model.trim() || 'local-model',
      temperature: 0.1,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: pastedGuideText.slice(0, 14000) },
      ],
    };
  }

  const resp = await smartFetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(bodyObj),
  });

  if (resp.status < 200 || resp.status >= 300) {
    throw new Error(`Local LLM endpoint returned HTTP ${resp.status}: ${resp.body.slice(0, 220)}`);
  }

  const parsedResp = JSON.parse(resp.body);
  const content: string =
    config.provider === 'ollama'
      ? parsedResp?.message?.content ?? parsedResp?.response ?? ''
      : parsedResp?.choices?.[0]?.message?.content ?? '';

  if (!content) {
    throw new Error('Local LLM returned an empty response.');
  }

  const draftRaw = JSON.parse(extractJsonBlock(content)) as Partial<RepairGuide>;
  return normalizeImportedGuide({
    ...draftRaw,
    geometryAccuracy: 'schematic',
    sources: [
      ...(draftRaw.sources ?? []),
      {
        title: `Local LLM Draft (${config.provider}: ${config.model}) — Review Required`,
        type: 'local-llm',
        verified: false,
        notes: 'Draft generated locally from pasted guide text. Review all screw lengths and ZIF cautions before repair.',
      },
    ],
  });
}
