import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSetting,
  launchLocalLlmTerminal,
  setSetting,
  smartFetch,
} from './persistence';

export const LAUNCH_CMD_SETTING_KEY = 'local_llm_launch_command';

const LEGACY_INKLING_LAUNCH_CMDS = new Set([
  '([ -x /opt/homebrew/bin/llama-server ] && /opt/homebrew/bin/llama-server || llama-server) -hf AtomicChat/Inkling-2-Mini-GGUF:AD-IQ3_S --port 8080 --host 127.0.0.1 -c 16384 -fa on --jinja --no-reasoning-preserve',
  '([ -x /opt/homebrew/bin/llama-server ] && /opt/homebrew/bin/llama-server || llama-server) -hf AtomicChat/Inkling-2-Mini-GGUF:AD-IQ3_S --port 8080 --host 127.0.0.1 -c 8192 -np 1 -fa on --jinja --reasoning-budget 0 --no-reasoning-preserve',
]);

export const DEFAULT_INKLING_LAUNCH_CMD =
  '([ -x /opt/homebrew/bin/llama-server ] && /opt/homebrew/bin/llama-server || llama-server) -hf AtomicChat/Inkling-2-Mini-GGUF:AD-IQ3_S --port 8080 --host 127.0.0.1 -c 8192 -np 1 -fa on --jinja --reasoning-effort none --no-reasoning-preserve';

export const FAST_TEXT_JSON_LAUNCH_CMD =
  '([ -x /opt/homebrew/bin/llama-server ] && /opt/homebrew/bin/llama-server || llama-server) -hf Qwen/Qwen2.5-3B-Instruct-GGUF:q4_k_m --port 8080 --host 127.0.0.1 -c 8192 -np 1 -fa on --jinja';

export interface LaunchCommandPreset {
  id: string;
  labelDe: string;
  labelEn: string;
  command: string;
}

export const LOCAL_AI_LAUNCH_PRESETS: LaunchCommandPreset[] = [
  {
    id: 'inkling-vision',
    labelDe: 'Inkling 2 Mini Vision (Standard)',
    labelEn: 'Inkling 2 Mini Vision (Default)',
    command: DEFAULT_INKLING_LAUNCH_CMD,
  },
  {
    id: 'fast-text-json',
    labelDe: 'Fast Text-JSON (Qwen 3B)',
    labelEn: 'Fast Text-JSON (Qwen 3B)',
    command: FAST_TEXT_JSON_LAUNCH_CMD,
  },
];

export interface DiscoveredAiModel {
  key: string;
  id: string;
  displayName: string;
  provider: 'llama-server' | 'ollama';
  chatEndpoint: string;
  baseUrl: string;
  supportsVision: boolean;
}

export interface LocalAiState {
  status: 'checking' | 'offline' | 'starting' | 'online';
  models: DiscoveredAiModel[];
  selectedModelKey: string;
  activeModel: DiscoveredAiModel | null;
  launchCommand: string;
  launchNotice: string | null;
  refresh: () => Promise<DiscoveredAiModel[]>;
  selectModel: (key: string) => void;
  saveLaunchCommand: (cmd: string) => Promise<void>;
  resetLaunchCommand: () => Promise<void>;
  startServer: () => Promise<void>;
}

function formatModelDisplayName(rawId: string): string {
  // Clean up llama.cpp / HuggingFace cache paths or repo tags like "AtomicChat_Inkling-2-Mini-GGUF_Inkling-2-Mini-AD-IQ3_S.gguf"
  let name = rawId.trim();
  if (name.includes('/')) {
    name = name.split('/').pop() || name;
  }
  name = name.replace(/\.gguf$/i, '');
  name = name.replace(/^AtomicChat[_-]/i, '');
  name = name.replace(/Inkling-2-Mini-GGUF[_:]/i, 'Inkling-2-Mini-');
  if (name.length > 34) {
    name = name.slice(0, 31) + '…';
  }
  return name || rawId;
}

function inferVisionSupport(modelId: string, provider: 'llama-server' | 'ollama'): boolean {
  const lower = modelId.toLowerCase();
  if (
    /(inkling|vl\b|vision|llava|minicpm|pixtral|qwen2\.5-vl|qwen3-vl|qwen4|gemma-?3|internvl|moondream|omni|multimodal)/.test(
      lower
    )
  ) {
    return true;
  }
  // llama-server on port 8080 with --jinja is commonly serving a multimodal GGUF in Tear3D
  return provider === 'llama-server';
}

export async function probeLocalAiEndpoints(): Promise<DiscoveredAiModel[]> {
  const found: DiscoveredAiModel[] = [];

  const probeLlamaServer = async () => {
    try {
      const resp = await smartFetch('http://127.0.0.1:8080/v1/models', {
        method: 'GET',
        timeoutSecs: 2,
      });
      if (resp.status >= 200 && resp.status < 300) {
        const json = JSON.parse(resp.body) as {
          data?: { id?: string }[];
          models?: { name?: string; model?: string }[];
        };
        const list =
          json.data?.map((m) => m.id).filter((x): x is string => Boolean(x)) ??
          json.models?.map((m) => m.name || m.model).filter((x): x is string => Boolean(x)) ??
          [];
        const ids = list.length > 0 ? list : ['local-vision-model'];
        for (const id of ids) {
          found.push({
            key: `llama-server::${id}`,
            id,
            displayName: formatModelDisplayName(id),
            provider: 'llama-server',
            baseUrl: 'http://127.0.0.1:8080',
            chatEndpoint: 'http://127.0.0.1:8080/v1/chat/completions',
            supportsVision: inferVisionSupport(id, 'llama-server'),
          });
        }
      }
    } catch {
      // port 8080 offline
    }
  };

  const probeOllama = async () => {
    try {
      const resp = await smartFetch('http://127.0.0.1:11434/api/tags', {
        method: 'GET',
        timeoutSecs: 2,
      });
      if (resp.status >= 200 && resp.status < 300) {
        const json = JSON.parse(resp.body) as {
          models?: { name?: string; model?: string }[];
        };
        for (const m of json.models ?? []) {
          const id = m.name || m.model;
          if (!id) continue;
          found.push({
            key: `ollama::${id}`,
            id,
            displayName: formatModelDisplayName(id),
            provider: 'ollama',
            baseUrl: 'http://127.0.0.1:11434',
            chatEndpoint: 'http://127.0.0.1:11434/api/chat',
            supportsVision: inferVisionSupport(id, 'ollama'),
          });
        }
      }
    } catch {
      // Ollama offline
    }
  };

  await Promise.all([probeLlamaServer(), probeOllama()]);
  return found;
}

export function useLocalAiStatus(): LocalAiState {
  const [status, setStatus] = useState<LocalAiState['status']>('checking');
  const [models, setModels] = useState<DiscoveredAiModel[]>([]);
  const [selectedModelKey, setSelectedModelKey] = useState<string>('');
  const [launchCommand, setLaunchCommand] = useState<string>(DEFAULT_INKLING_LAUNCH_CMD);
  const [launchNotice, setLaunchNotice] = useState<string | null>(null);
  const startingTimerRef = useRef<number | null>(null);
  const startingDeadlineRef = useRef<number>(0);

  const stopPolling = useCallback(() => {
    if (startingTimerRef.current !== null) {
      window.clearInterval(startingTimerRef.current);
      startingTimerRef.current = null;
    }
  }, []);

  const refresh = useCallback(async (): Promise<DiscoveredAiModel[]> => {
    const discovered = await probeLocalAiEndpoints();
    setModels(discovered);
    if (discovered.length > 0) {
      stopPolling();
      setStatus('online');
      setLaunchNotice(null);
      setSelectedModelKey((prev) =>
        discovered.some((m) => m.key === prev) ? prev : discovered[0].key
      );
    } else {
      setStatus((prev) => (prev === 'starting' ? 'starting' : 'offline'));
    }
    return discovered;
  }, [stopPolling]);

  // Initial load of persisted launch command + initial auto-discovery probe
  useEffect(() => {
    let alive = true;
    void (async () => {
      const saved = await getSetting(LAUNCH_CMD_SETTING_KEY);
      if (alive && saved && saved.trim()) {
        const trimmed = saved.trim();
        // Auto-upgrade legacy 16384/4-slot or looping --reasoning-budget 0 defaults to --reasoning-effort none
        if (LEGACY_INKLING_LAUNCH_CMDS.has(trimmed)) {
          setLaunchCommand(DEFAULT_INKLING_LAUNCH_CMD);
          await setSetting(LAUNCH_CMD_SETTING_KEY, DEFAULT_INKLING_LAUNCH_CMD);
        } else {
          setLaunchCommand(trimmed);
        }
      }
      if (alive) {
        await refresh();
      }
    })();

    // Gentle background re-probe every 15s so starting/stopping externally updates the status pill
    const bgInterval = window.setInterval(() => {
      void refresh();
    }, 15000);

    return () => {
      alive = false;
      window.clearInterval(bgInterval);
      stopPolling();
    };
  }, [refresh, stopPolling]);

  const saveLaunchCommand = useCallback(async (cmd: string) => {
    const cleaned = cmd.trim() || DEFAULT_INKLING_LAUNCH_CMD;
    setLaunchCommand(cleaned);
    await setSetting(LAUNCH_CMD_SETTING_KEY, cleaned);
  }, []);

  const resetLaunchCommand = useCallback(async () => {
    setLaunchCommand(DEFAULT_INKLING_LAUNCH_CMD);
    await setSetting(LAUNCH_CMD_SETTING_KEY, DEFAULT_INKLING_LAUNCH_CMD);
  }, []);

  const startServer = useCallback(async () => {
    setLaunchNotice(null);
    stopPolling();
    setStatus('starting');

    try {
      const res = await launchLocalLlmTerminal(launchCommand);
      if (res.alreadyRunning) {
        await refresh();
        return;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'BROWSER_MODE_NO_TERMINAL') {
        try {
          await navigator.clipboard?.writeText(launchCommand);
          setLaunchNotice('Web-Vorschau: Startbefehl in Zwischenablage kopiert (in Tauri-App startet Terminal direkt).');
        } catch {
          setLaunchNotice('Web-Vorschau: Startbefehl im Terminal ausführen (in Tauri-App 1-Klick-Start).');
        }
      } else {
        setLaunchNotice(msg);
      }
    }

    // Auto-poll port 8080 every 2s for up to 90s until online
    startingDeadlineRef.current = Date.now() + 90_000;
    startingTimerRef.current = window.setInterval(() => {
      void (async () => {
        const discovered = await probeLocalAiEndpoints();
        if (discovered.length > 0) {
          stopPolling();
          setModels(discovered);
          setSelectedModelKey((prev) =>
            discovered.some((m) => m.key === prev) ? prev : discovered[0].key
          );
          setStatus('online');
          setLaunchNotice(null);
        } else if (Date.now() >= startingDeadlineRef.current) {
          stopPolling();
          setStatus('offline');
          setLaunchNotice('Server noch nicht erreichbar (90s Timeout). Terminal prüfen & erneut testen.');
        }
      })();
    }, 2000);
  }, [launchCommand, refresh, stopPolling]);

  const activeModel =
    models.find((m) => m.key === selectedModelKey) ?? models[0] ?? null;

  return {
    status,
    models,
    selectedModelKey,
    activeModel,
    launchCommand,
    launchNotice,
    refresh,
    selectModel: setSelectedModelKey,
    saveLaunchCommand,
    resetLaunchCommand,
    startServer,
  };
}
