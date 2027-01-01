import { GuideProgress, RepairGuide } from '../types/repair';
import { SEED_GUIDE_IDS, SEED_SPR001_GUIDES } from '../data/seed-spr001-suite';

const LS_GUIDES_KEY = 'tear3d.guides.v1';
const LS_PROGRESS_PREFIX = 'tear3d.progress.v1.';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(cmd, args);
}

export async function getStorageLabel(): Promise<string> {
  if (isTauriRuntime()) {
    try {
      const path = await tauriInvoke<string>('db_info');
      return `SQLite (${path.split('/').slice(-2).join('/')})`;
    } catch {
      return 'SQLite (local)';
    }
  }
  return 'Local JSON (Browser Storage)';
}

export async function loadAllGuides(): Promise<RepairGuide[]> {
  let guides: RepairGuide[] = [];

  if (isTauriRuntime()) {
    try {
      const rawList = await tauriInvoke<string[]>('list_guides');
      guides = rawList
        .map((raw) => {
          try {
            return JSON.parse(raw) as RepairGuide;
          } catch {
            return null;
          }
        })
        .filter((g): g is RepairGuide => g !== null);
    } catch (err) {
      console.warn('Tauri SQLite load fallback to localStorage:', err);
    }
  }

  if (guides.length === 0) {
    try {
      const raw = localStorage.getItem(LS_GUIDES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as RepairGuide[];
        if (Array.isArray(parsed)) guides = parsed;
      }
    } catch {
      // ignore malformed localStorage
    }
  }

  // Cleanly seed and upgrade all built-in SPR-001 guides WITHOUT wiping user-imported guides
  const existingMap = new Map<string, RepairGuide>(guides.map((g) => [g.id, g]));
  const userGuides = guides.filter((g) => !SEED_GUIDE_IDS.has(g.id));
  const resolvedSeeds: RepairGuide[] = [];

  for (const seed of SEED_SPR001_GUIDES) {
    const existing = existingMap.get(seed.id);
    if (!existing) {
      resolvedSeeds.push(seed);
      await saveGuide(seed);
    } else {
      const needsUpgrade =
        !existing.parts.some((p) => typeof p.removedAtStep === 'number') ||
        !existing.steps.some((s) => Boolean(s.referenceImageUrl)) ||
        (seed.updatedAt && (!existing.updatedAt || existing.updatedAt < seed.updatedAt));
      if (needsUpgrade) {
        const upgraded: RepairGuide = {
          ...seed,
          customMesh: existing.customMesh,
        };
        resolvedSeeds.push(upgraded);
        await saveGuide(upgraded);
      } else {
        resolvedSeeds.push(existing);
      }
    }
  }

  return [...resolvedSeeds, ...userGuides];
}

export async function saveGuide(guide: RepairGuide): Promise<void> {
  const stamped: RepairGuide = {
    ...guide,
    updatedAt: new Date().toISOString(),
  };
  const serialized = JSON.stringify(stamped);

  if (isTauriRuntime()) {
    try {
      await tauriInvoke('save_guide', {
        id: stamped.id,
        json: serialized,
        updatedAt: stamped.updatedAt,
      });
    } catch (err) {
      console.warn('Tauri save_guide error:', err);
    }
  }

  try {
    const raw = localStorage.getItem(LS_GUIDES_KEY);
    const list: RepairGuide[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((g) => g.id === stamped.id);
    if (idx >= 0) list[idx] = stamped;
    else list.unshift(stamped);
    localStorage.setItem(LS_GUIDES_KEY, JSON.stringify(list));
  } catch {
    // ignore quota error
  }
}

export async function deleteGuide(id: string): Promise<void> {
  if (isTauriRuntime()) {
    try {
      await tauriInvoke('delete_guide', { id });
    } catch (err) {
      console.warn('Tauri delete_guide error:', err);
    }
  }

  try {
    const raw = localStorage.getItem(LS_GUIDES_KEY);
    const list: RepairGuide[] = raw ? JSON.parse(raw) : [];
    localStorage.setItem(LS_GUIDES_KEY, JSON.stringify(list.filter((g) => g.id !== id)));
    localStorage.removeItem(LS_PROGRESS_PREFIX + id);
  } catch {
    // ignore
  }
}

export async function loadProgress(guideId: string): Promise<GuideProgress> {
  const fallback: GuideProgress = {
    guideId,
    currentStepIndex: 0,
    reassemblyMode: false,
    screwStates: {},
    ribbonStates: {},
  };

  if (isTauriRuntime()) {
    try {
      const raw = await tauriInvoke<string | null>('load_progress', { guideId });
      if (raw) return { ...fallback, ...JSON.parse(raw) };
    } catch {
      // fallback
    }
  }

  try {
    const raw = localStorage.getItem(LS_PROGRESS_PREFIX + guideId);
    if (raw) return { ...fallback, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return fallback;
}

export async function saveProgress(progress: GuideProgress): Promise<void> {
  const serialized = JSON.stringify(progress);
  if (isTauriRuntime()) {
    try {
      await tauriInvoke('save_progress', {
        guideId: progress.guideId,
        json: serialized,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // fallback
    }
  }
  try {
    localStorage.setItem(LS_PROGRESS_PREFIX + progress.guideId, serialized);
  } catch {
    // ignore
  }
}

export interface HttpFetchResult {
  status: number;
  body: string;
  contentType: string;
}

/**
 * Performs HTTP GET/POST via Tauri's native Rust `fetch_url` command (no CORS restrictions)
 * when running in the desktop app, or falls back to browser `fetch()` in web dev mode.
 */
export async function smartFetch(
  url: string,
  options?: { method?: 'GET' | 'POST'; body?: string; headers?: Record<string, string> }
): Promise<HttpFetchResult> {
  if (isTauriRuntime()) {
    const res = await tauriInvoke<{ status: number; body: string; content_type: string }>('fetch_url', {
      url,
      method: options?.method ?? 'GET',
      body: options?.body ?? null,
      headers: options?.headers ?? null,
    });
    return { status: res.status, body: res.body, contentType: res.content_type };
  }

  const resp = await fetch(url, {
    method: options?.method ?? 'GET',
    headers: options?.headers,
    body: options?.body,
  });
  return {
    status: resp.status,
    body: await resp.text(),
    contentType: resp.headers.get('content-type') ?? '',
  };
}
