import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  cloneProjects,
  DEFAULT_PROJECTS,
  INITIAL_PROJECTS,
  normalizeWorkList,
  type WorkItem,
} from './works';

export type PersistenceMode =
  | 'detecting'
  | 'local-disk'
  | 'github'
  | 'github-unconfigured'
  | 'static-cache';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
export type PublishStatus = 'idle' | 'publishing' | 'published' | 'conflict' | 'error';

export interface PublishResult {
  commitSha: string;
  commitUrl: string;
  deployTriggered: boolean;
  savedAt: string;
}

export interface SessionInfo {
  authenticated: boolean;
  passcodeConfigured: boolean;
  repo: string;
  branch: string;
  filePath: string;
  deployHookConfigured: boolean;
}

const STATIC_STORAGE_KEY = 'aircrushin-projects-override-v1';

export interface ProjectsStore {
  projects: WorkItem[];
  persistenceMode: PersistenceMode;
  session: SessionInfo;
  sessionReady: boolean;
  saveStatus: SaveStatus;
  saveError: string | null;
  lastSavedAt: string | null;
  hasLocalOverride: boolean;
  // Draft & Publish state (used in GitHub / remote modes)
  dirtyCount: number;
  hasUnpublishedChanges: boolean;
  publishStatus: PublishStatus;
  publishError: string | null;
  lastPublishResult: PublishResult | null;
  // Actions
  login: (passcode: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  logout: () => Promise<void>;
  saveProjects: (next: WorkItem[]) => Promise<boolean>;
  publishToGitHub: () => Promise<{ ok: true; result: PublishResult } | { ok: false; error: string; conflict?: boolean }>;
  discardDraft: () => void;
  resetToDefaults: () => Promise<boolean>;
  clearStaticOverride: () => void;
  uploadPreview: (file: File) => Promise<{ ok: true; path: string; commitSha?: string } | { ok: false; error: string }>;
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

function countProjectChanges(baseline: WorkItem[], draft: WorkItem[]): number {
  const baseMap = new Map(baseline.map((w, idx) => [w.id, { item: w, idx }]));
  const draftMap = new Map(draft.map((w, idx) => [w.id, { item: w, idx }]));

  let changes = 0;
  for (const [id, entry] of draftMap) {
    const prev = baseMap.get(id);
    if (!prev) {
      changes += 1;
    } else if (prev.idx !== entry.idx || JSON.stringify(prev.item) !== JSON.stringify(entry.item)) {
      changes += 1;
    }
  }
  for (const id of baseMap.keys()) {
    if (!draftMap.has(id)) {
      changes += 1;
    }
  }
  return changes;
}

const DEFAULT_SESSION: SessionInfo = {
  authenticated: false,
  passcodeConfigured: false,
  repo: 'aircrushin/aircrushin-portfolio',
  branch: 'main',
  filePath: 'src/data/projects.json',
  deployHookConfigured: false,
};

export function useProjectsStore(): ProjectsStore {
  const [projects, setProjects] = useState<WorkItem[]>(() => cloneProjects(INITIAL_PROJECTS));
  const [remoteProjects, setRemoteProjects] = useState<WorkItem[]>(() => cloneProjects(INITIAL_PROJECTS));
  const [remoteSha, setRemoteSha] = useState<string | null>(null);

  const [persistenceMode, setPersistenceMode] = useState<PersistenceMode>('detecting');
  const [session, setSession] = useState<SessionInfo>(DEFAULT_SESSION);
  const [sessionReady, setSessionReady] = useState(false);

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [hasLocalOverride, setHasLocalOverride] = useState<boolean>(false);

  const [publishStatus, setPublishStatus] = useState<PublishStatus>('idle');
  const [publishError, setPublishError] = useState<string | null>(null);
  const [lastPublishResult, setLastPublishResult] = useState<PublishResult | null>(null);

  const modeRef = useRef<PersistenceMode>('detecting');
  const remoteShaRef = useRef<string | null>(null);
  const projectsRef = useRef<WorkItem[]>(projects);
  const probePromiseRef = useRef<Promise<void>>(Promise.resolve());
  const saveSeqRef = useRef<number>(0);
  const pendingChainRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  const fetchAuthenticatedProjects = useCallback(async (detectedMode: PersistenceMode) => {
    try {
      const res = await fetch('/api/admin/projects', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (res.status === 401) {
        setSession((prev) => ({ ...prev, authenticated: false }));
        return;
      }
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as {
          ok?: boolean;
          mode?: string;
          sha?: string | null;
          updatedAt?: string | null;
          projects?: unknown;
          works?: unknown;
        };
        const normalized = normalizeWorkList(data.projects ?? data.works);
        if (normalized) {
          const effectiveMode: PersistenceMode =
            data.mode === 'github'
              ? 'github'
              : data.mode === 'github-unconfigured'
                ? 'github-unconfigured'
                : data.mode === 'local-disk' || data.mode === 'local-file'
                  ? 'local-disk'
                  : detectedMode;

          modeRef.current = effectiveMode;
          setPersistenceMode(effectiveMode);
          setProjects(normalized);
          setRemoteProjects(cloneProjects(normalized));
          remoteShaRef.current = typeof data.sha === 'string' ? data.sha : null;
          setRemoteSha(remoteShaRef.current);
          setLastSavedAt(data.updatedAt ?? null);
          setSaveStatus('saved');
          setSaveError(null);
          setPublishStatus('idle');
          setPublishError(null);

          try {
            window.localStorage.removeItem(STATIC_STORAGE_KEY);
          } catch {
            // ignore
          }
          setHasLocalOverride(false);
          return;
        }
      }
      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
        setSaveError(errJson?.error || `Failed to load projects (HTTP ${res.status})`);
        setSaveStatus('error');
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Network error loading projects');
      setSaveStatus('error');
    }
  }, []);

  const reloadFromServer = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/session', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as {
          ok?: boolean;
          authenticated?: boolean;
          passcodeConfigured?: boolean;
          mode?: string;
          repo?: string;
          branch?: string;
          filePath?: string;
          deployHookConfigured?: boolean;
        };

        const detectedMode: PersistenceMode =
          data.mode === 'local-disk' || data.mode === 'local-file'
            ? 'local-disk'
            : data.mode === 'github'
              ? 'github'
              : 'github-unconfigured';

        modeRef.current = detectedMode;
        setPersistenceMode(detectedMode);

        const nextSession: SessionInfo = {
          authenticated: Boolean(data.authenticated),
          passcodeConfigured: Boolean(data.passcodeConfigured),
          repo: data.repo || DEFAULT_SESSION.repo,
          branch: data.branch || DEFAULT_SESSION.branch,
          filePath: data.filePath || DEFAULT_SESSION.filePath,
          deployHookConfigured: Boolean(data.deployHookConfigured),
        };
        setSession(nextSession);
        setSessionReady(true);

        // Only fetch /api/admin/projects when authenticated to avoid 401 noise on public '/'
        if (nextSession.authenticated) {
          await fetchAuthenticatedProjects(detectedMode);
        } else {
          setProjects(cloneProjects(INITIAL_PROJECTS));
          setRemoteProjects(cloneProjects(INITIAL_PROJECTS));
          setSaveStatus('idle');
        }
        return;
      }
    } catch {
      // Static host or file:// fallback below
    }

    modeRef.current = 'static-cache';
    setPersistenceMode('static-cache');
    setSession({ ...DEFAULT_SESSION, authenticated: true, passcodeConfigured: false });
    setSessionReady(true);

    const cached = readStaticOverride();
    if (cached) {
      setProjects(cached);
      setRemoteProjects(cloneProjects(cached));
      setHasLocalOverride(true);
    } else {
      setProjects(cloneProjects(INITIAL_PROJECTS));
      setRemoteProjects(cloneProjects(INITIAL_PROJECTS));
      setHasLocalOverride(false);
    }
    setSaveStatus('saved');
  }, [fetchAuthenticatedProjects]);

  useEffect(() => {
    probePromiseRef.current = reloadFromServer();
  }, [reloadFromServer]);

  const login = useCallback(
    async (passcode: string): Promise<{ ok: true } | { ok: false; error: string }> => {
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Admin-Request': '1',
          },
          credentials: 'same-origin',
          body: JSON.stringify({ passcode }),
        });
        const contentType = res.headers.get('content-type') || '';
        const data = contentType.includes('application/json')
          ? ((await res.json()) as {
              ok?: boolean;
              error?: string;
              mode?: string;
              repo?: string;
              branch?: string;
              filePath?: string;
              deployHookConfigured?: boolean;
              passcodeConfigured?: boolean;
            })
          : null;

        if (!res.ok || !data?.ok) {
          return { ok: false, error: data?.error || `Sign-in failed (HTTP ${res.status})` };
        }

        const detectedMode: PersistenceMode =
          data.mode === 'local-disk'
            ? 'local-disk'
            : data.mode === 'github'
              ? 'github'
              : 'github-unconfigured';

        modeRef.current = detectedMode;
        setPersistenceMode(detectedMode);
        setSession({
          authenticated: true,
          passcodeConfigured: data.passcodeConfigured ?? true,
          repo: data.repo || DEFAULT_SESSION.repo,
          branch: data.branch || DEFAULT_SESSION.branch,
          filePath: data.filePath || DEFAULT_SESSION.filePath,
          deployHookConfigured: Boolean(data.deployHookConfigured),
        });
        await fetchAuthenticatedProjects(detectedMode);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Network error during sign-in',
        };
      }
    },
    [fetchAuthenticatedProjects]
  );

  const logout = useCallback(async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'X-Admin-Request': '1',
        },
        credentials: 'same-origin',
      });
    } catch {
      // ignore network failures on logout
    }
    setSession((prev) => ({
      ...prev,
      authenticated: prev.passcodeConfigured ? false : prev.authenticated,
    }));
    setLastPublishResult(null);
    setPublishStatus('idle');
    setPublishError(null);
  }, []);

  const saveProjects = useCallback(async (next: WorkItem[]): Promise<boolean> => {
    const snapshot = cloneProjects(next);
    const seq = ++saveSeqRef.current;

    setProjects(snapshot);
    setSaveError(null);

    let resultOk = false;

    const run = async () => {
      if (modeRef.current === 'detecting') {
        await probePromiseRef.current;
      }

      // GitHub mode & unconfigured mode: stage edits in draft state (single commit on publish)
      if (modeRef.current === 'github' || modeRef.current === 'github-unconfigured') {
        if (seq === saveSeqRef.current) {
          setSaveStatus('saved');
          setPublishError(null);
          if (publishStatus === 'conflict' || publishStatus === 'error') {
            setPublishStatus('idle');
          }
        }
        resultOk = true;
        return;
      }

      if (modeRef.current === 'local-disk') {
        setSaveStatus('saving');
        try {
          const res = await fetch('/api/admin/projects', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              'X-Admin-Request': '1',
            },
            credentials: 'same-origin',
            body: JSON.stringify({ projects: snapshot }),
          });
          if (res.status === 401) {
            setSession((prev) => ({ ...prev, authenticated: false }));
            setSaveStatus('error');
            setSaveError('会话已失效，请重新输入口令。');
            resultOk = false;
            return;
          }
          const contentType = res.headers.get('content-type') || '';
          if (res.ok && contentType.includes('application/json')) {
            const data = (await res.json()) as { ok?: boolean; updatedAt?: string; projects?: unknown };
            if (seq === saveSeqRef.current) {
              const normalized = normalizeWorkList(data.projects);
              if (normalized) {
                setProjects(normalized);
                setRemoteProjects(cloneProjects(normalized));
              }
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
        setRemoteProjects(cloneProjects(snapshot));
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
  }, [publishStatus]);

  const publishToGitHub = useCallback(async (): Promise<
    { ok: true; result: PublishResult } | { ok: false; error: string; conflict?: boolean }
  > => {
    if (modeRef.current !== 'github') {
      return {
        ok: false,
        error: 'GitHub 自动发布未启用：请先在 Vercel 配置 GITHUB_TOKEN。',
      };
    }

    setPublishStatus('publishing');
    setPublishError(null);

    try {
      const snapshot = cloneProjects(projectsRef.current);
      const res = await fetch('/api/admin/projects', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Admin-Request': '1',
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          projects: snapshot,
          ...(remoteShaRef.current ? { sha: remoteShaRef.current } : {}),
        }),
      });

      if (res.status === 401) {
        setSession((prev) => ({ ...prev, authenticated: false }));
        setPublishStatus('error');
        setPublishError('会话已过期，请重新输入口令后发布。');
        return { ok: false, error: 'Unauthorized' };
      }

      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json')
        ? ((await res.json()) as {
            ok?: boolean;
            error?: string;
            conflict?: boolean;
            commitSha?: string;
            commitUrl?: string;
            sha?: string;
            deployTriggered?: boolean;
            savedAt?: string;
            projects?: unknown;
          })
        : null;

      if (res.status === 409 || data?.conflict) {
        const msg =
          data?.error ||
          '远端 projects.json 已被其他提交更新，请拉取最新线上配置后再发布。';
        setPublishStatus('conflict');
        setPublishError(msg);
        return { ok: false, error: msg, conflict: true };
      }

      if (!res.ok || !data?.ok) {
        const msg = data?.error || `发布失败 (HTTP ${res.status})`;
        setPublishStatus('error');
        setPublishError(msg);
        return { ok: false, error: msg };
      }

      const normalized = normalizeWorkList(data.projects) ?? snapshot;
      setProjects(normalized);
      setRemoteProjects(cloneProjects(normalized));
      if (typeof data.sha === 'string' && data.sha) {
        remoteShaRef.current = data.sha;
        setRemoteSha(data.sha);
      }

      const result: PublishResult = {
        commitSha: data.commitSha || '',
        commitUrl: data.commitUrl || '',
        deployTriggered: Boolean(data.deployTriggered),
        savedAt: data.savedAt || new Date().toISOString(),
      };
      setLastPublishResult(result);
      setLastSavedAt(result.savedAt);
      setPublishStatus('published');
      setPublishError(null);
      return { ok: true, result };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '网络错误，发布失败';
      setPublishStatus('error');
      setPublishError(msg);
      return { ok: false, error: msg };
    }
  }, []);

  const discardDraft = useCallback(() => {
    setProjects(cloneProjects(remoteProjects));
    setPublishStatus('idle');
    setPublishError(null);
  }, [remoteProjects]);

  const resetToDefaults = useCallback(async (): Promise<boolean> => {
    const defaults = cloneProjects(DEFAULT_PROJECTS);
    if (modeRef.current === 'static-cache') {
      try {
        window.localStorage.removeItem(STATIC_STORAGE_KEY);
      } catch {
        // ignore
      }
      setProjects(defaults);
      setRemoteProjects(cloneProjects(defaults));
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
    setRemoteProjects(cloneProjects(INITIAL_PROJECTS));
    setSaveStatus('saved');
  }, []);

  const uploadPreview = useCallback(
    async (
      file: File
    ): Promise<{ ok: true; path: string; commitSha?: string } | { ok: false; error: string }> => {
      if (modeRef.current !== 'local-disk' && modeRef.current !== 'github') {
        return {
          ok: false,
          error:
            modeRef.current === 'github-unconfigured'
              ? '上传封面图需要先在 Vercel 配置 GITHUB_TOKEN。'
              : '上传封面图需要本地开发服务或已配置的 GitHub 写回模式。',
        };
      }

      const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        return {
          ok: false,
          error: 'Only PNG, JPG/JPEG, and WebP images are supported.',
        };
      }

      const maxBytes = modeRef.current === 'github' ? Math.floor(3.5 * 1024 * 1024) : 5 * 1024 * 1024;
      if (file.size > maxBytes) {
        return {
          ok: false,
          error:
            modeRef.current === 'github'
              ? 'Image file size must be under 3.5 MB.'
              : 'Image file size must be under 5 MB.',
        };
      }

      try {
        const form = new FormData();
        form.append('file', file, file.name);
        form.append('filename', file.name);

        const res = await fetch('/api/admin/upload-preview', {
          method: 'POST',
          headers: {
            'X-Admin-Request': '1',
            Accept: 'application/json',
          },
          credentials: 'same-origin',
          body: form,
        });

        if (res.status === 401) {
          setSession((prev) => ({ ...prev, authenticated: false }));
          return { ok: false, error: 'Unauthorized. Please sign in again.' };
        }

        const data = (await res.json()) as {
          ok?: boolean;
          path?: string;
          commitSha?: string;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.path) {
          return { ok: false, error: data.error || `Upload failed (HTTP ${res.status})` };
        }
        return { ok: true, path: data.path, commitSha: data.commitSha };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Upload failed',
        };
      }
    },
    []
  );

  const dirtyCount = useMemo(() => {
    if (persistenceMode !== 'github' && persistenceMode !== 'github-unconfigured') {
      return 0;
    }
    return countProjectChanges(remoteProjects, projects);
  }, [persistenceMode, remoteProjects, projects]);

  // Suppress unused variable lint for remoteSha state while exposing reactivity
  void remoteSha;

  return {
    projects,
    persistenceMode,
    session,
    sessionReady,
    saveStatus,
    saveError,
    lastSavedAt,
    hasLocalOverride,
    dirtyCount,
    hasUnpublishedChanges: dirtyCount > 0,
    publishStatus,
    publishError,
    lastPublishResult,
    login,
    logout,
    saveProjects,
    publishToGitHub,
    discardDraft,
    resetToDefaults,
    clearStaticOverride,
    uploadPreview,
    reloadFromServer,
  };
}
