import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cloneProjects,
  DEFAULT_PROJECTS,
  INITIAL_PROJECTS,
  normalizeWorkList,
  type WorkItem,
} from './works';

export type PersistenceMode = 'detecting' | 'local-file' | 'static-cache';
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const STATIC_STORAGE_KEY = 'aircrushin-projects-override-v1';

export interface ProjectsStore {
  projects: WorkItem[];
  persistenceMode: PersistenceMode;
  saveStatus: SaveStatus;
  saveError: string | null;
  lastSavedAt: string | null;
  hasLocalOverride: boolean;
  saveProjects: (next: WorkItem[]) => Promise<boolean>;
  resetToDefaults: () => Promise<boolean>;
  clearStaticOverride: () => void;
  uploadPreview: (file: File) => Promise<{ ok: true; path: string } | { ok: false; error: string }>;
  reloadFromServer: () => Promise<void>;
}

function readStaticOverride(): WorkItem[] | null {
  try {
    const raw = window.localStorage.getItem(STATIC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return normalizeWorkList(parsed);
  } catch {
    return null;
  }
}

function writeStaticOverride(list: WorkItem[]): void {
  try {
    window.localStorage.setItem(STATIC_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function useProjectsStore(): ProjectsStore {
  const [projects, setProjects] = useState<WorkItem[]>(() => {
    const override = readStaticOverride();
    return override ?? cloneProjects(INITIAL_PROJECTS);
  });

  const [persistenceMode, setPersistenceMode] = useState<PersistenceMode>('detecting');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [hasLocalOverride, setHasLocalOverride] = useState<boolean>(() => readStaticOverride() !== null);

  const modeRef = useRef<PersistenceMode>('detecting');
  const probePromiseRef = useRef<Promise<void>>(Promise.resolve());
  const saveSeqRef = useRef<number>(0);
  const pendingChainRef = useRef<Promise<void>>(Promise.resolve());

  const reloadFromServer = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/projects', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as {
          ok?: boolean;
          mode?: string;
          updatedAt?: string;
          projects?: unknown;
        };
        const normalized = normalizeWorkList(data.projects);
        if (normalized) {
          modeRef.current = 'local-file';
          setPersistenceMode('local-file');
          setProjects(normalized);
          setLastSavedAt(data.updatedAt ?? null);
          setSaveStatus('saved');
          setSaveError(null);
          // When local-file persistence is active, remove stale static cache so disk is canonical
          try {
            window.localStorage.removeItem(STATIC_STORAGE_KEY);
          } catch {
            // ignore
          }
          setHasLocalOverride(false);
          return;
        }
      }
    } catch {
      // Fallback to static cache mode below
    }

    modeRef.current = 'static-cache';
    setPersistenceMode('static-cache');
    const cached = readStaticOverride();
    if (cached) {
      setProjects(cached);
      setHasLocalOverride(true);
    } else {
      setProjects(cloneProjects(INITIAL_PROJECTS));
      setHasLocalOverride(false);
    }
    setSaveStatus('saved');
  }, []);

  useEffect(() => {
    probePromiseRef.current = reloadFromServer();
  }, [reloadFromServer]);

  const saveProjects = useCallback(async (next: WorkItem[]): Promise<boolean> => {
    const snapshot = cloneProjects(next);
    const seq = ++saveSeqRef.current;

    setProjects(snapshot);
    setSaveStatus('saving');
    setSaveError(null);

    let resultOk = false;

    const run = async () => {
      if (modeRef.current === 'detecting') {
        await probePromiseRef.current;
      }
      if (modeRef.current === 'local-file') {
        try {
          const res = await fetch('/api/admin/projects', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({ projects: snapshot }),
          });
          const contentType = res.headers.get('content-type') || '';
          if (res.ok && contentType.includes('application/json')) {
            const data = (await res.json()) as { ok?: boolean; updatedAt?: string; projects?: unknown };
            if (seq === saveSeqRef.current) {
              const normalized = normalizeWorkList(data.projects);
              if (normalized) setProjects(normalized);
              setLastSavedAt(data.updatedAt ?? new Date().toISOString());
              setSaveStatus('saved');
              setSaveError(null);
            }
            resultOk = true;
            return;
          }

          let errMsg = `HTTP ${res.status}`;
          if (contentType.includes('application/json')) {
            const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
            if (errJson?.error) errMsg = errJson.error;
          }
          if (seq === saveSeqRef.current) {
            setSaveStatus('error');
            setSaveError(errMsg);
          }
          resultOk = false;
          return;
        } catch (err) {
          if (seq === saveSeqRef.current) {
            setSaveStatus('error');
            setSaveError(err instanceof Error ? err.message : 'Network error while saving');
          }
          resultOk = false;
          return;
        }
      }

      // Static fallback mode -> persist to localStorage
      writeStaticOverride(snapshot);
      if (seq === saveSeqRef.current) {
        setHasLocalOverride(true);
        setLastSavedAt(new Date().toISOString());
        setSaveStatus('saved');
        setSaveError(null);
      }
      resultOk = true;
    };

    const chained = pendingChainRef.current.then(run);
    pendingChainRef.current = chained.catch(() => {});
    await chained;
    return resultOk;
  }, []);

  const resetToDefaults = useCallback(async (): Promise<boolean> => {
    const defaults = cloneProjects(DEFAULT_PROJECTS);
    if (modeRef.current === 'static-cache') {
      try {
        window.localStorage.removeItem(STATIC_STORAGE_KEY);
      } catch {
        // ignore
      }
      setProjects(defaults);
      setHasLocalOverride(false);
      setLastSavedAt(new Date().toISOString());
      setSaveStatus('saved');
      setSaveError(null);
      return true;
    }
    return saveProjects(defaults);
  }, [saveProjects]);

  const clearStaticOverride = useCallback(() => {
    try {
      window.localStorage.removeItem(STATIC_STORAGE_KEY);
    } catch {
      // ignore
    }
    setHasLocalOverride(false);
    setProjects(cloneProjects(INITIAL_PROJECTS));
    setSaveStatus('saved');
  }, []);

  const uploadPreview = useCallback(
    async (file: File): Promise<{ ok: true; path: string } | { ok: false; error: string }> => {
      if (modeRef.current !== 'local-file') {
        return {
          ok: false,
          error: 'Local upload requires the local Vite dev/preview server.',
        };
      }
      const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        return {
          ok: false,
          error: 'Only PNG, JPG/JPEG, and WebP images are supported.',
        };
      }
      if (file.size > 5 * 1024 * 1024) {
        return {
          ok: false,
          error: 'Image file size must be under 5 MB.',
        };
      }

      try {
        const dataUrl = await fileToDataUrl(file);
        const res = await fetch('/api/admin/upload-preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: file.name, dataUrl }),
        });
        const data = (await res.json()) as { ok?: boolean; path?: string; error?: string };
        if (!res.ok || !data.ok || !data.path) {
          return { ok: false, error: data.error || `Upload failed (HTTP ${res.status})` };
        }
        return { ok: true, path: data.path };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Upload failed',
        };
      }
    },
    []
  );

  return {
    projects,
    persistenceMode,
    saveStatus,
    saveError,
    lastSavedAt,
    hasLocalOverride,
    saveProjects,
    resetToDefaults,
    clearStaticOverride,
    uploadPreview,
    reloadFromServer,
  };
}
