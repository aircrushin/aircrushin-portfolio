import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  Cloud,
  CloudOff,
  Compass,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  GitCommitHorizontal,
  Globe,
  GripVertical,
  HardDrive,
  Loader2,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  AUTHOR_PROFILE,
  CATEGORY_META,
  computeSpotlightSlots,
  getCuratedFrontendOrder,
  normalizeWorkList,
  type WorkCategory,
  type WorkItem,
} from '../data/works';
import type { ProjectsStore } from '../data/projects-store';
import { soundEngine } from '../physics/sound';
import { AdminPasscodeGate } from './AdminPasscodeGate';
import { WorkEditorDrawer } from './WorkEditorDrawer';
import { WorkVisual } from './WorkVisual';

type StatusFilter = 'all' | 'visible' | 'hidden' | 'live' | 'site' | 'archive';
type CategoryFilter = 'all' | WorkCategory;

interface AdminStudioProps {
  store: ProjectsStore;
  lang: 'zh' | 'en';
  theme: 'paper' | 'nocturne';
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onExitAdmin: () => void;
}

interface ConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

export function AdminStudio({
  store,
  lang,
  theme,
  onToggleLang,
  onToggleTheme,
  onExitAdmin,
}: AdminStudioProps) {
  const {
    projects,
    persistenceMode,
    session,
    sessionReady,
    saveStatus,
    saveError,
    hasLocalOverride,
    dirtyCount,
    hasUnpublishedChanges,
    publishStatus,
    publishError,
    lastPublishResult,
  } = store;

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<'create' | 'edit'>('create');
  const [editingWork, setEditingWork] = useState<WorkItem | null>(null);

  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(null);
  const [toast, setToast] = useState<{ id: number; message: string; tone?: 'normal' | 'warn' } | null>(null);

  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const isDraftMode = persistenceMode === 'github' || persistenceMode === 'github-unconfigured';

  const showToast = useCallback((message: string, tone: 'normal' | 'warn' = 'normal') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!confirmState) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmState(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmState]);

  const stats = useMemo(() => {
    const total = projects.length;
    const liveShown = projects.filter((w) => w.visible && w.status !== 'archive').length;
    const archiveShown = projects.filter((w) => w.visible && w.status === 'archive').length;
    const hidden = projects.filter((w) => !w.visible).length;
    const featuredShown = projects.filter((w) => w.visible && w.featured && w.status !== 'archive').length;
    return { total, liveShown, archiveShown, hidden, featuredShown };
  }, [projects]);

  const spotlightSlots = useMemo(() => computeSpotlightSlots(projects), [projects]);

  const openingFive = useMemo(
    () => getCuratedFrontendOrder(projects, false).slice(0, 5),
    [projects]
  );

  const existingIds = useMemo(() => new Set(projects.map((p) => p.id)), [projects]);

  const isFiltered =
    searchQuery.trim().length > 0 || statusFilter !== 'all' || categoryFilter !== 'all';

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((work) => {
      if (statusFilter === 'visible' && !work.visible) return false;
      if (statusFilter === 'hidden' && work.visible) return false;
      if (statusFilter === 'live' && work.status !== 'live') return false;
      if (statusFilter === 'site' && work.status !== 'site') return false;
      if (statusFilter === 'archive' && work.status !== 'archive') return false;
      if (categoryFilter !== 'all' && work.category !== categoryFilter) return false;

      if (!q) return true;
      const hay = [
        work.id,
        work.slug,
        work.catalogNumber,
        work.title.zh,
        work.title.en,
        work.subtitle.zh,
        work.subtitle.en,
        work.year,
        ...work.tech,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [projects, searchQuery, statusFilter, categoryFilter]);

  const persist = useCallback(
    async (next: WorkItem[], messageZh: string, messageEn: string) => {
      const ok = await store.saveProjects(next);
      if (ok) {
        if (persistenceMode === 'github') {
          showToast(
            lang === 'zh' ? `${messageZh} · 已入草稿` : `${messageEn} · Staged in draft`,
            'normal'
          );
        } else {
          showToast(lang === 'zh' ? messageZh : messageEn, 'normal');
        }
      } else {
        showToast(
          lang === 'zh' ? '保存失败，请检查服务状态' : 'Save failed — check server status',
          'warn'
        );
      }
    },
    [store, persistenceMode, lang, showToast]
  );

  const handlePublish = async () => {
    soundEngine.playOpen();
    const res = await store.publishToGitHub();
    if (res.ok) {
      soundEngine.playTick(1.24);
      const shortSha = res.result.commitSha ? res.result.commitSha.slice(0, 7) : 'committed';
      showToast(
        lang === 'zh'
          ? `已发布到 GitHub (${shortSha})，Vercel 正在重部署`
          : `Published to GitHub (${shortSha}) — Vercel rebuilding`,
        'normal'
      );
    } else {
      showToast(res.error, 'warn');
    }
  };

  const handleDiscardDraft = () => {
    soundEngine.playTick(0.9);
    store.discardDraft();
    showToast(lang === 'zh' ? '已放弃未发布的草稿修改' : 'Discarded unpublished draft changes');
  };

  const handleLogout = async () => {
    soundEngine.playTick(0.88);
    await store.logout();
  };

  // Gate: loading session
  if (!sessionReady) {
    return (
      <div
        data-testid="admin-session-loading"
        className="admin-dot-grid flex h-[100dvh] w-screen items-center justify-center"
        style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
      >
        <div
          className="inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-[12px] font-archival hairline-all"
          style={{ backgroundColor: 'var(--bg-hud)', color: 'var(--ink-muted)' }}
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: 'var(--accent)' }} />
          <span>{lang === 'zh' ? '正在验证后台会话...' : 'Verifying session...'}</span>
        </div>
      </div>
    );
  }

  // Gate: passcode authentication required
  if (!session.authenticated) {
    return (
      <AdminPasscodeGate
        lang={lang}
        theme={theme}
        passcodeConfigured={session.passcodeConfigured}
        onToggleLang={onToggleLang}
        onToggleTheme={onToggleTheme}
        onExitAdmin={onExitAdmin}
        onLogin={store.login}
      />
    );
  }

  const handleToggleVisible = async (work: WorkItem) => {
    soundEngine.playTick(work.visible ? 0.9 : 1.15);
    const nextVisible = !work.visible;
    const next = projects.map((p) => (p.id === work.id ? { ...p, visible: nextVisible } : p));
    await persist(
      next,
      nextVisible ? `已开启展示「${work.title.zh}」` : `已隐藏「${work.title.zh}」`,
      nextVisible ? `Showing "${work.title.en}"` : `Hidden "${work.title.en}"`
    );
  };

  const handleToggleFeatured = async (work: WorkItem) => {
    soundEngine.playTick(work.featured ? 0.94 : 1.18);
    const nextFeatured = !work.featured;
    const next = projects.map((p) => (p.id === work.id ? { ...p, featured: nextFeatured } : p));
    await persist(
      next,
      nextFeatured ? `已设为首屏精选「${work.title.zh}」` : `已取消精选「${work.title.zh}」`,
      nextFeatured ? `Featured "${work.title.en}"` : `Unfeatured "${work.title.en}"`
    );
  };

  const handleMove = async (workId: string, direction: -1 | 1) => {
    const idx = projects.findIndex((p) => p.id === workId);
    if (idx === -1) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= projects.length) return;

    soundEngine.playTick(direction < 0 ? 1.12 : 0.94);
    const next = [...projects];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    await persist(
      next,
      `已调整「${moved.title.zh}」排序至 #${targetIdx + 1}`,
      `Moved "${moved.title.en}" to #${targetIdx + 1}`
    );
  };

  const handleDropReorder = async (sourceId: string, targetId: string) => {
    setDragId(null);
    setDragOverId(null);
    if (!sourceId || sourceId === targetId) return;
    const fromIdx = projects.findIndex((p) => p.id === sourceId);
    const toIdx = projects.findIndex((p) => p.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    soundEngine.playTick(1.1);
    const next = [...projects];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    await persist(
      next,
      `已拖拽排序「${moved.title.zh}」至 #${toIdx + 1}`,
      `Reordered "${moved.title.en}" to #${toIdx + 1}`
    );
  };

  const handleSaveEditor = async (work: WorkItem) => {
    if (editorMode === 'create') {
      const next = [work, ...projects];
      await persist(
        next,
        `已新增作品「${work.title.zh}」`,
        `Added "${work.title.en}"`
      );
    } else {
      const next = projects.map((p) => (p.id === work.id ? work : p));
      await persist(
        next,
        `已更新作品「${work.title.zh}」`,
        `Updated "${work.title.en}"`
      );
    }
  };

  const requestDelete = (work: WorkItem) => {
    setConfirmState({
      title: lang === 'zh' ? `删除「${work.title.zh}」？` : `Delete "${work.title.en}"?`,
      description:
        lang === 'zh'
          ? '此操作会从作品配置中移除该项目。如果只是暂时不想在前台显示，建议直接关闭左侧的「展示开关」。'
          : 'This removes the work from your catalog config. To hide it temporarily, toggle the visibility switch instead.',
      confirmLabel: lang === 'zh' ? '确认删除' : 'Delete Work',
      destructive: true,
      onConfirm: async () => {
        const next = projects.filter((p) => p.id !== work.id);
        setConfirmState(null);
        await persist(
          next,
          `已删除作品「${work.title.zh}」`,
          `Deleted "${work.title.en}"`
        );
      },
    });
  };

  const handleShowAll = async () => {
    const next = projects.map((p) => ({ ...p, visible: true }));
    await persist(
      next,
      `已开启全部 ${next.length} 件作品展示`,
      `All ${next.length} works set to visible`
    );
  };

  const handleHideAllArchive = async () => {
    const next = projects.map((p) => (p.status === 'archive' ? { ...p, visible: false } : p));
    await persist(next, '已隐藏全部归档作品', 'All archived works hidden');
  };

  const handleFeaturedOnly = async () => {
    const hasFeatured = projects.some((p) => p.featured);
    if (!hasFeatured) {
      showToast(
        lang === 'zh' ? '当前没有标记为精选的作品' : 'No works are marked as featured',
        'warn'
      );
      return;
    }
    const next = projects.map((p) => ({ ...p, visible: Boolean(p.featured) }));
    await persist(next, '已切换为仅展示首屏精选作品', 'Showing featured works only');
  };

  const requestResetDefaults = () => {
    setConfirmState({
      title: lang === 'zh' ? '恢复默认 28 件作品配置？' : 'Restore Default 28-Work Catalog?',
      description:
        lang === 'zh'
          ? '将恢复所有原始 28 件作品（18 在线 + 2 个人站点 + 8 归档）的默认可见状态、排序与策展文案，当前自定义修改会被覆盖。'
          : 'Restores the original 28 works (18 live + 2 personal sites + 8 archive) with default visibility, order, and copy. Current custom changes will be overwritten.',
      confirmLabel: lang === 'zh' ? '确认恢复默认' : 'Restore Defaults',
      destructive: true,
      onConfirm: async () => {
        setConfirmState(null);
        const ok = await store.resetToDefaults();
        if (ok) {
          showToast(
            lang === 'zh' ? '已恢复默认 28 件作品配置' : 'Restored default 28-work catalog'
          );
        }
      },
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([`${JSON.stringify(projects, null, 2)}
`], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'projects.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    soundEngine.playTick(1.15);
    showToast(
      lang === 'zh' ? '已导出 projects.json 配置文件' : 'Exported projects.json'
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const rawArray = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { projects?: unknown }).projects)
          ? (parsed as { projects: unknown[] }).projects
          : null;
      const normalized = normalizeWorkList(rawArray);
      if (!normalized || normalized.length === 0) {
        showToast(
          lang === 'zh' ? 'JSON 格式无效或不包含有效作品列表' : 'Invalid JSON catalog format',
          'warn'
        );
        return;
      }

      const visCount = normalized.filter((w) => w.visible).length;
      setConfirmState({
        title: lang === 'zh' ? '导入配置并覆盖当前作品列表？' : 'Import & Replace Current Catalog?',
        description:
          lang === 'zh'
            ? `检测到 ${normalized.length} 件作品（其中 ${visCount} 件设为展示）。确认后将应用到当前配置。`
            : `Detected ${normalized.length} works (${visCount} visible). Confirming will apply them to the catalog.`,
        confirmLabel: lang === 'zh' ? '确认导入' : 'Confirm Import',
        onConfirm: async () => {
          setConfirmState(null);
          await persist(
            normalized,
            `已导入 ${normalized.length} 件作品配置`,
            `Imported ${normalized.length} works`
          );
        },
      });
    } catch {
      showToast(
        lang === 'zh' ? '解析 JSON 文件失败，请检查文件格式' : 'Failed to parse JSON file',
        'warn'
      );
    }
  };

  const statusTabs: Array<{ id: StatusFilter; label: string }> = [
    { id: 'all', label: lang === 'zh' ? '全部' : 'All' },
    { id: 'visible', label: lang === 'zh' ? '展示中' : 'Visible' },
    { id: 'hidden', label: lang === 'zh' ? '已隐藏' : 'Hidden' },
    { id: 'live', label: lang === 'zh' ? '在线' : 'Live' },
    { id: 'site', label: lang === 'zh' ? '个人站点' : 'Site' },
    { id: 'archive', label: lang === 'zh' ? '归档' : 'Archive' },
  ];

  const categoryTabs: Array<{ id: CategoryFilter; label: string }> = [
    { id: 'all', label: lang === 'zh' ? '全部分类' : 'All Categories' },
    { id: 'visual', label: CATEGORY_META.visual.label[lang] },
    { id: 'spatial', label: CATEGORY_META.spatial.label[lang] },
    { id: 'ai', label: CATEGORY_META.ai.label[lang] },
    { id: 'playful', label: CATEGORY_META.playful.label[lang] },
    { id: 'sites', label: CATEGORY_META.sites.label[lang] },
  ];

  const modeBadgeLabel = (() => {
    if (persistenceMode === 'detecting') {
      return lang === 'zh' ? '连接存储中...' : 'Detecting...';
    }
    if (persistenceMode === 'local-disk') {
      if (saveStatus === 'saving') return lang === 'zh' ? '本地直写 · 保存中...' : 'Local Disk · Saving...';
      if (saveStatus === 'error') return lang === 'zh' ? '保存失败' : 'Save Error';
      return lang === 'zh' ? '本地文件直写 · 已保存' : 'Local Disk · Saved';
    }
    if (persistenceMode === 'github') {
      if (publishStatus === 'publishing') return lang === 'zh' ? 'GitHub · 发布中...' : 'GitHub · Publishing...';
      if (hasUnpublishedChanges) {
        return lang === 'zh' ? `GitHub · ${dirtyCount} 项待发布` : `GitHub · ${dirtyCount} pending`;
      }
      return lang === 'zh' ? 'GitHub 自动写回 · 已同步' : 'GitHub Sync · Ready';
    }
    if (persistenceMode === 'github-unconfigured') {
      return lang === 'zh' ? '只读预览 / 导出模式' : 'Read & Export Mode';
    }
    return lang === 'zh' ? '静态缓存模式' : 'Static Cache Mode';
  })();

  return (
    <div
      data-testid="admin-studio"
      className="admin-dot-grid thin-scroll relative h-[100dvh] w-screen overflow-y-auto overflow-x-hidden"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
    >
      {/* Subtle darkroom ambient top light wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[340px] z-0"
        style={{
          background:
            theme === 'nocturne'
              ? 'radial-gradient(ellipse 68% 58% at 50% -12%, rgba(91,124,250,0.16) 0%, rgba(232,99,66,0.08) 45%, transparent 78%)'
              : 'radial-gradient(ellipse 68% 58% at 50% -12%, rgba(217,123,89,0.14) 0%, rgba(143,168,200,0.12) 48%, transparent 78%)',
        }}
      />
      <div className="grain-overlay" aria-hidden="true" />

      {/* STICKY ARCHITECTURAL CONSOLE TOP BAR */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-xl"
        style={{
          backgroundColor: 'var(--bg-hud)',
          borderColor: 'var(--rule)',
        }}
      >
        <div className="mx-auto flex max-w-[1340px] flex-wrap items-center justify-between gap-2.5 px-3.5 py-3 sm:px-6">
          {/* Left: Brand + Persistence Telemetry */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <span className="font-display text-[1.28rem] sm:text-[1.45rem] font-medium leading-none tracking-tight">
                {AUTHOR_PROFILE.handle}
              </span>
              <span
                aria-hidden="true"
                className="hidden h-3.5 w-px sm:block"
                style={{ backgroundColor: 'var(--rule-strong)' }}
              />
              <span
                className="hidden font-archival text-[10px] uppercase tracking-[0.16em] sm:inline"
                style={{ color: 'var(--ink-faint)' }}
              >
                {lang === 'zh' ? '作品策展后台' : 'CURATORIAL CONSOLE'}
              </span>
            </div>

            {/* Live Save & Persistence Mode Badge */}
            <div
              data-testid="admin-persistence-badge"
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-archival tracking-[0.06em] hairline-all"
              style={{
                backgroundColor:
                  saveStatus === 'error' || publishStatus === 'error' || publishStatus === 'conflict'
                    ? 'var(--accent-soft)'
                    : 'var(--bg-subtle)',
                borderColor:
                  saveStatus === 'error' ||
                  publishStatus === 'error' ||
                  publishStatus === 'conflict' ||
                  hasUnpublishedChanges
                    ? 'var(--accent)'
                    : 'var(--rule)',
                color: 'var(--ink-muted)',
              }}
            >
              {saveStatus === 'saving' ||
              publishStatus === 'publishing' ||
              persistenceMode === 'detecting' ? (
                <Loader2 className="h-3 w-3 animate-spin" style={{ color: 'var(--accent)' }} />
              ) : persistenceMode === 'local-disk' ? (
                <HardDrive className="h-3 w-3" style={{ color: 'var(--live-dot)' }} />
              ) : persistenceMode === 'github' ? (
                <Cloud
                  className="h-3 w-3"
                  style={{ color: hasUnpublishedChanges ? 'var(--accent)' : 'var(--live-dot)' }}
                />
              ) : (
                <CloudOff className="h-3 w-3" style={{ color: 'var(--accent)' }} />
              )}

              <span className="truncate max-w-[165px] sm:max-w-none">{modeBadgeLabel}</span>
            </div>
          </div>

          {/* Right: Export / Import / Lang / Theme / Lock / Return to Portfolio */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />

            <button
              type="button"
              data-testid="admin-export-json"
              onClick={handleExportJson}
              title={lang === 'zh' ? '导出 projects.json 配置' : 'Export projects.json'}
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 sm:px-3 text-[10.5px] font-archival uppercase tracking-[0.08em] hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{lang === 'zh' ? '导出' : 'Export'}</span>
            </button>

            <button
              type="button"
              data-testid="admin-import-json"
              onClick={() => importInputRef.current?.click()}
              title={lang === 'zh' ? '导入 JSON 配置文件' : 'Import JSON config'}
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 sm:px-3 text-[10.5px] font-archival uppercase tracking-[0.08em] hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{lang === 'zh' ? '导入' : 'Import'}</span>
            </button>

            <button
              type="button"
              data-testid="admin-lang-toggle"
              onClick={() => {
                soundEngine.playTick(1.05);
                onToggleLang();
              }}
              aria-label={lang === 'zh' ? 'Switch to English' : '切换至中文'}
              className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-archival uppercase tracking-[0.1em] hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink)' }}
            >
              <Globe className="hidden h-3.5 w-3.5 opacity-70 sm:inline" />
              <span>{lang === 'zh' ? 'EN' : '中文'}</span>
            </button>

            <button
              type="button"
              data-testid="admin-theme-toggle"
              onClick={() => {
                soundEngine.playTick(theme === 'nocturne' ? 1.16 : 0.88);
                onToggleTheme();
              }}
              aria-label="Toggle theme"
              className="inline-flex h-8 w-8 sm:w-auto sm:gap-1.5 sm:px-2.5 items-center justify-center rounded-full text-[10.5px] font-archival uppercase tracking-[0.1em] hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink)' }}
            >
              {theme === 'nocturne' ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">{lang === 'zh' ? '纸本' : 'Paper'}</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">{lang === 'zh' ? '暗房' : 'Darkroom'}</span>
                </>
              )}
            </button>

            {session.passcodeConfigured && session.authenticated && (
              <button
                type="button"
                data-testid="admin-logout"
                onClick={handleLogout}
                title={lang === 'zh' ? '锁定并退出登录' : 'Lock & Sign Out'}
                className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 sm:px-3 text-[10.5px] font-archival uppercase tracking-[0.08em] hairline-all transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">{lang === 'zh' ? '锁定' : 'Lock'}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="admin-back-to-portfolio"
              onClick={() => {
                soundEngine.playTick(1.12);
                onExitAdmin();
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 sm:px-4 text-[11px] font-archival uppercase tracking-[0.08em] transition-opacity hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
            >
              <span className="hidden sm:inline">
                {lang === 'zh' ? '返回作品集预览' : 'Preview Portfolio'}
              </span>
              <span className="sm:hidden">{lang === 'zh' ? '前台预览' : 'Preview'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="relative z-10 mx-auto max-w-[1340px] px-3.5 py-6 pb-20 sm:px-6 sm:py-8">
        {/* GITHUB DRAFT & ONE-CLICK PUBLISH BAR */}
        {persistenceMode === 'github' && hasUnpublishedChanges && (
          <div
            data-testid="github-draft-bar"
            className="animate-spring-pop mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[14px] px-4 py-3 hairline-all backdrop-blur-md"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--ink)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <GitCommitHorizontal className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <div className="text-[12.5px] leading-snug">
                <span className="font-medium">
                  {lang === 'zh'
                    ? `有 ${dirtyCount} 项未发布修改`
                    : `${dirtyCount} unpublished ${dirtyCount === 1 ? 'change' : 'changes'}`}
                </span>
                <span className="ml-2 font-archival text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh'
                    ? `合并为单次 Commit 写入 ${session.repo} (${session.branch})`
                    : `Batched into 1 commit to ${session.repo} (${session.branch})`}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="github-discard-btn"
                disabled={publishStatus === 'publishing'}
                onClick={handleDiscardDraft}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11.5px] font-archival hairline-all transition-colors hover:border-[var(--rule-strong)] disabled:opacity-45 cursor-pointer"
                style={{ backgroundColor: 'var(--bg-hud-solid)', color: 'var(--ink-muted)' }}
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>{lang === 'zh' ? '放弃' : 'Discard'}</span>
              </button>

              <button
                type="button"
                data-testid="github-publish-btn"
                disabled={publishStatus === 'publishing'}
                onClick={handlePublish}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] font-medium transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: '#FBF9F4' }}
              >
                {publishStatus === 'publishing' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Cloud className="h-3.5 w-3.5" />
                )}
                <span>
                  {publishStatus === 'publishing'
                    ? lang === 'zh'
                      ? '正在提交...'
                      : 'Publishing...'
                    : lang === 'zh'
                      ? '发布到线上'
                      : 'Publish Live'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* PUBLISHED SUCCESS BANNER */}
        {persistenceMode === 'github' && lastPublishResult && !hasUnpublishedChanges && (
          <div
            data-testid="github-published-banner"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[14px] px-4 py-3 text-[12.5px] hairline-all backdrop-blur-md"
            style={{
              backgroundColor: 'var(--bg-plate)',
              borderColor: 'var(--live-dot)',
              color: 'var(--ink)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Check className="h-4 w-4 shrink-0" style={{ color: 'var(--live-dot)' }} />
              <div className="leading-relaxed">
                {lang === 'zh'
                  ? '已写入 GitHub，Vercel 正在自动重部署（约 30–60 秒后前台生效）。'
                  : 'Committed to GitHub — Vercel is rebuilding automatically (~30–60s to go live).'}
              </div>
            </div>
            {lastPublishResult.commitSha && (
              <a
                href={lastPublishResult.commitUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 font-archival text-[11px] hairline-all transition-colors hover:border-[var(--rule-strong)]"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink)' }}
              >
                <GitCommitHorizontal className="h-3.5 w-3.5" style={{ color: 'var(--live-dot)' }} />
                <span>{lastPublishResult.commitSha.slice(0, 7)}</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
            )}
          </div>
        )}

        {/* GITHUB PUBLISH CONFLICT / ERROR BANNER */}
        {publishError && (
          <div
            data-testid="github-publish-error"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[14px] px-4 py-3 text-[12.5px] hairline-all"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--ink)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>{publishError}</span>
            </div>
            {publishStatus === 'conflict' && (
              <button
                type="button"
                onClick={() => void store.reloadFromServer()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-archival hairline-all cursor-pointer"
                style={{ backgroundColor: 'var(--bg-hud-solid)', color: 'var(--ink)' }}
              >
                <RefreshCw className="h-3 w-3" />
                <span>{lang === 'zh' ? '拉取最新线上配置' : 'Pull Latest'}</span>
              </button>
            )}
          </div>
        )}

        {/* GITHUB UNCONFIGURED 1-STEP SETUP BANNER */}
        {persistenceMode === 'github-unconfigured' && (
          <div
            data-testid="github-unconfigured-banner"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[14px] px-4 py-3.5 text-[12.5px] hairline-all backdrop-blur-md"
            style={{
              backgroundColor: 'var(--bg-plate)',
              borderColor: 'var(--accent)',
              color: 'var(--ink)',
            }}
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <CloudOff className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <div className="leading-relaxed">
                <div className="font-medium">
                  {lang === 'zh'
                    ? '1 步启用线上自动写回 GitHub & 重部署'
                    : '1 Step to Enable One-Click GitHub Publish'}
                </div>
                <p className="mt-0.5 text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh'
                    ? `当前已解锁并可查看、编辑与导出 projects.json。在 Vercel 环境变量添加仅限 ${session.repo}（Contents: Read and write）的 Fine-Grained PAT 作为 GITHUB_TOKEN 并重新部署，即可一键提交到仓库。`
                    : `You can preview, edit, and export projects.json now. Add a Fine-Grained PAT scoped strictly to ${session.repo} (Contents: Read and write) as GITHUB_TOKEN in Vercel Environment Variables and redeploy to enable direct commits.`}
                </p>
              </div>
            </div>
            {hasUnpublishedChanges && (
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-archival text-[11px]" style={{ color: 'var(--accent)' }}>
                  {lang === 'zh' ? `${dirtyCount} 项草稿修改` : `${dirtyCount} draft edits`}
                </span>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11.5px] font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{lang === 'zh' ? '导出 JSON' : 'Export JSON'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDiscardDraft}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-archival hairline-all cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
                >
                  <Undo2 className="h-3 w-3" />
                  <span>{lang === 'zh' ? '还原' : 'Reset'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Static Fallback Mode Notice */}
        {persistenceMode === 'static-cache' && (
          <div
            data-testid="static-mode-banner"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[14px] px-4 py-3 text-[12.5px] hairline-all"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--ink)',
            }}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <CloudOff className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <div className="leading-relaxed">
                {lang === 'zh'
                  ? '当前为纯静态部署模式（未检测到写入 API），修改会保存在当前浏览器的 localStorage 中。如需同步至源码仓库，请点击「导出」下载 projects.json 覆盖 src/data/projects.json。'
                  : 'Running in static browser cache mode (no write API detected). Changes persist in localStorage; use Export to download projects.json and commit it to src/data/projects.json.'}
              </div>
            </div>
            {hasLocalOverride && (
              <button
                type="button"
                onClick={() => {
                  store.clearStaticOverride();
                  showToast(lang === 'zh' ? '已清除浏览器本地缓存覆盖' : 'Cleared local browser cache');
                }}
                className="shrink-0 rounded-full px-3 py-1 text-[11px] font-archival hairline-all cursor-pointer"
                style={{ backgroundColor: 'var(--bg-hud-solid)', color: 'var(--ink)' }}
              >
                {lang === 'zh' ? '清除本地缓存' : 'Clear Cache'}
              </button>
            )}
          </div>
        )}

        {saveStatus === 'error' && saveError && (
          <div
            className="mb-5 flex items-center gap-2.5 rounded-[14px] px-4 py-3 text-[12.5px] hairline-all"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--ink)',
            }}
          >
            <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>{saveError}</span>
          </div>
        )}

        {/* OVERVIEW KPI STRIP */}
        <section className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
          <div
            className="rounded-[14px] p-4 hairline-all backdrop-blur-md"
            style={{ backgroundColor: 'var(--bg-plate)' }}
          >
            <div
              className="font-archival text-[10px] uppercase tracking-[0.16em]"
              style={{ color: 'var(--ink-faint)' }}
            >
              {lang === 'zh' ? '全部作品 · TOTAL' : 'TOTAL CATALOG'}
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span
                data-testid="stat-total"
                className="font-display text-3xl sm:text-4xl font-normal leading-none"
              >
                {String(stats.total).padStart(2, '0')}
              </span>
              <span className="font-archival text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                {lang === 'zh' ? `精选 ${stats.featuredShown}` : `${stats.featuredShown} featured`}
              </span>
            </div>
          </div>

          <div
            className="rounded-[14px] p-4 hairline-all backdrop-blur-md"
            style={{ backgroundColor: 'var(--bg-plate)' }}
          >
            <div
              className="flex items-center gap-1.5 font-archival text-[10px] uppercase tracking-[0.16em]"
              style={{ color: 'var(--ink-faint)' }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--live-dot)' }} />
              <span>{lang === 'zh' ? '前台展示 · 在线与站点' : 'LIVE & SITES SHOWN'}</span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span
                data-testid="stat-live-shown"
                className="font-display text-3xl sm:text-4xl font-normal leading-none"
              >
                {String(stats.liveShown).padStart(2, '0')}
              </span>
              <span className="font-archival text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                {lang === 'zh' ? '默认首屏展区' : 'Active gallery'}
              </span>
            </div>
          </div>

          <div
            className="rounded-[14px] p-4 hairline-all backdrop-blur-md"
            style={{ backgroundColor: 'var(--bg-plate)' }}
          >
            <div
              className="flex items-center gap-1.5 font-archival text-[10px] uppercase tracking-[0.16em]"
              style={{ color: 'var(--ink-faint)' }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--archive-dot)' }} />
              <span>{lang === 'zh' ? '归档展示 · ARCHIVE' : 'ARCHIVES SHOWN'}</span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span
                data-testid="stat-archive-shown"
                className="font-display text-3xl sm:text-4xl font-normal leading-none"
              >
                {String(stats.archiveShown).padStart(2, '0')}
              </span>
              <span className="font-archival text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                {lang === 'zh' ? '归档开关可见' : 'Archive toggle'}
              </span>
            </div>
          </div>

          <div
            className="rounded-[14px] p-4 hairline-all backdrop-blur-md"
            style={{
              backgroundColor: 'var(--bg-plate)',
              borderColor: stats.hidden > 0 ? 'var(--accent)' : 'var(--rule)',
            }}
          >
            <div
              className="flex items-center gap-1.5 font-archival text-[10px] uppercase tracking-[0.16em]"
              style={{ color: stats.hidden > 0 ? 'var(--accent)' : 'var(--ink-faint)' }}
            >
              <EyeOff className="h-3 w-3" />
              <span>{lang === 'zh' ? '已隐藏 · HIDDEN' : 'HIDDEN WORKS'}</span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span
                data-testid="stat-hidden"
                className="font-display text-3xl sm:text-4xl font-normal leading-none"
              >
                {String(stats.hidden).padStart(2, '0')}
              </span>
              <span className="font-archival text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                {lang === 'zh' ? '前台完全不可见' : 'Excluded live'}
              </span>
            </div>
          </div>
        </section>

        {/* FIRST-FRAME CONSTELLATION SLOT PREVIEW */}
        <section
          className="mt-4 rounded-[14px] p-3.5 sm:p-4 hairline-all backdrop-blur-md"
          style={{ backgroundColor: 'var(--bg-plate)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Compass className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span
                className="font-archival text-[10.5px] uppercase tracking-[0.15em]"
                style={{ color: 'var(--ink)' }}
              >
                {lang === 'zh'
                  ? '首屏策展星图预览 · 中心锚点与黄金四角'
                  : 'FIRST-FRAME CONSTELLATION · CENTER & GOLDEN CORNERS'}
              </span>
            </div>
            <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
              {lang === 'zh'
                ? '由「精选」权重 + 列表顺序实时决定'
                : 'Determined live by Featured priority + list order'}
            </span>
          </div>

          {openingFive.length === 0 ? (
            <div
              className="rounded-[10px] px-4 py-3 text-[12px] hairline-all"
              style={{ color: 'var(--ink-muted)', backgroundColor: 'var(--bg-subtle)' }}
            >
              {lang === 'zh'
                ? '当前没有处于展示状态的在线作品或个人站点，前台将显示空态引导页。'
                : 'No live works or personal sites are currently visible — frontend will show an empty curatorial prompt.'}
            </div>
          ) : (
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5 sm:grid sm:grid-cols-5 sm:overflow-visible sm:pb-0">
              {openingFive.map((work, idx) => (
                <div
                  key={work.id}
                  className="flex w-[205px] shrink-0 sm:w-auto sm:shrink items-center gap-2.5 rounded-[10px] p-2 hairline-all"
                  style={{
                    backgroundColor: idx === 0 ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    borderColor: idx === 0 ? 'var(--accent)' : 'var(--rule)',
                  }}
                >
                  <div className="h-9 w-14 shrink-0 overflow-hidden rounded-[6px] hairline-all">
                    <WorkVisual work={work} compact />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className="font-archival text-[9px] uppercase tracking-[0.12em]"
                      style={{ color: idx === 0 ? 'var(--accent)' : 'var(--ink-faint)' }}
                    >
                      {idx === 0
                        ? lang === 'zh'
                          ? '★ 中心锚点'
                          : '★ CENTER'
                        : lang === 'zh'
                          ? `◆ 黄金四角 #${idx + 1}`
                          : `◆ CORNER #${idx + 1}`}
                    </div>
                    <div className="truncate text-[12px] font-medium">{work.title[lang]}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* FILTER & BATCH OPERATIONS TOOLBAR */}
        <section className="mt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Search input */}
            <div
              className="flex min-w-[220px] flex-1 max-w-[380px] items-center gap-2 rounded-full px-3.5 py-2 hairline-all"
              style={{ backgroundColor: 'var(--bg-plate)' }}
            >
              <Search className="h-3.5 w-3.5 shrink-0 opacity-60" />
              <input
                type="text"
                data-testid="admin-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'zh' ? '搜索中英文标题、技术栈、编号...' : 'Search title, stack, catalog...'
                }
                className="w-full bg-transparent text-[12.5px] focus:outline-none"
                style={{ color: 'var(--ink)' }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Primary Add + Batch Actions */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                data-testid="batch-show-all"
                onClick={handleShowAll}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-archival hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
                style={{ backgroundColor: 'var(--bg-plate)', color: 'var(--ink-muted)' }}
              >
                <Eye className="h-3 w-3" />
                <span>{lang === 'zh' ? '全选展示' : 'Show All'}</span>
              </button>

              <button
                type="button"
                data-testid="batch-hide-archive"
                onClick={handleHideAllArchive}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-archival hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
                style={{ backgroundColor: 'var(--bg-plate)', color: 'var(--ink-muted)' }}
              >
                <Archive className="h-3 w-3" />
                <span>{lang === 'zh' ? '隐藏全部归档' : 'Hide Archives'}</span>
              </button>

              <button
                type="button"
                data-testid="batch-featured-only"
                onClick={handleFeaturedOnly}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-archival hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
                style={{ backgroundColor: 'var(--bg-plate)', color: 'var(--ink-muted)' }}
              >
                <Sparkles className="h-3 w-3" />
                <span>{lang === 'zh' ? '仅展示精选' : 'Featured Only'}</span>
              </button>

              <button
                type="button"
                data-testid="batch-reset-defaults"
                onClick={requestResetDefaults}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-archival hairline-all transition-colors hover:border-[var(--accent)] cursor-pointer"
                style={{ backgroundColor: 'var(--bg-plate)', color: 'var(--ink-muted)' }}
              >
                <RotateCcw className="h-3 w-3" />
                <span>{lang === 'zh' ? '恢复默认' : 'Reset'}</span>
              </button>

              <button
                type="button"
                data-testid="admin-add-work"
                onClick={() => {
                  soundEngine.playOpen();
                  setEditorMode('create');
                  setEditingWork(null);
                  setEditorOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11.5px] font-medium transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: '#FBF9F4' }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{lang === 'zh' ? '新增项目' : 'New Work'}</span>
              </button>
            </div>
          </div>

          {/* Filter Pills Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1 hairline-all" style={{ backgroundColor: 'var(--bg-plate)' }}>
              {statusTabs.map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`admin-status-${tab.id}`}
                    onClick={() => setStatusFilter(tab.id)}
                    className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-archival tracking-[0.04em] transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--ink)' : 'transparent',
                      color: active ? 'var(--bg)' : 'var(--ink-muted)',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1 hairline-all" style={{ backgroundColor: 'var(--bg-plate)' }}>
              {categoryTabs.map((tab) => {
                const active = categoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`admin-cat-${tab.id}`}
                    onClick={() => setCategoryFilter(tab.id)}
                    className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-archival tracking-[0.04em] transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--ink)' : 'transparent',
                      color: active ? 'var(--bg)' : 'var(--ink-muted)',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* LIST HEADER META */}
        <div
          className="mt-5 mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1 font-archival text-[10.5px] uppercase tracking-[0.14em]"
          style={{ color: 'var(--ink-faint)' }}
        >
          <span>
            {lang === 'zh'
              ? `作品清单 · 匹配 ${filteredProjects.length} / 共 ${projects.length} 件`
              : `EXHIBITS LEDGER · SHOWING ${filteredProjects.length} OF ${projects.length}`}
          </span>
          <span>
            {isFiltered
              ? lang === 'zh'
                ? '清空筛选后可拖拽或上下微调全局顺序'
                : 'Clear filters to drag-reorder global sequence'
              : isDraftMode
                ? lang === 'zh'
                  ? '拖拽排序与开关将暂存为草稿，支持单次合并发布'
                  : 'Reorders & toggles stage as draft for a single commit publish'
                : lang === 'zh'
                  ? '支持拖拽手柄排序 · 点击右侧开关实时生效'
                  : 'Drag handle to reorder · Toggle switch saves instantly'}
          </span>
        </div>

        {/* CURATED WORKS LIST */}
        {filteredProjects.length === 0 ? (
          <div
            className="rounded-[16px] py-16 px-6 text-center hairline-all"
            style={{ backgroundColor: 'var(--bg-plate)' }}
          >
            <p className="font-display text-2xl" style={{ color: 'var(--ink-muted)' }}>
              {lang === 'zh' ? '当前筛选条件下没有匹配的作品' : 'No works match the current filters.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setCategoryFilter('all');
              }}
              className="mt-4 rounded-full px-4 py-1.5 text-[11.5px] font-archival uppercase tracking-[0.1em] hairline-all cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink)' }}
            >
              {lang === 'zh' ? '重置筛选' : 'Reset Filters'}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5" data-testid="admin-works-list">
            {filteredProjects.map((work) => {
              const globalIndex = projects.findIndex((p) => p.id === work.id);
              const slot = spotlightSlots.get(work.id);
              const isArchive = work.status === 'archive';
              const isSite = work.status === 'site';
              const isDragging = dragId === work.id;
              const isDropTarget = dragOverId === work.id && dragId !== work.id;

              return (
                <article
                  key={work.id}
                  data-testid={`admin-row-${work.slug}`}
                  data-visible={String(work.visible)}
                  draggable={!isFiltered}
                  onDragStart={(e) => {
                    if (isFiltered) return;
                    setDragId(work.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', work.id);
                  }}
                  onDragOver={(e) => {
                    if (isFiltered || !dragId) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverId !== work.id) setDragOverId(work.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverId === work.id) setDragOverId(null);
                  }}
                  onDrop={(e) => {
                    if (isFiltered) return;
                    e.preventDefault();
                    const source = dragId || e.dataTransfer.getData('text/plain');
                    void handleDropReorder(source, work.id);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setDragOverId(null);
                  }}
                  className={`group rounded-[14px] p-3 sm:p-3.5 transition-all duration-200 backdrop-blur-md ${
                    work.visible ? 'border' : 'border border-dashed'
                  } ${isDragging ? 'opacity-45 scale-[0.99]' : ''}`}
                  style={{
                    backgroundColor: work.visible ? 'var(--bg-plate)' : 'var(--bg-plate-archive)',
                    borderColor: isDropTarget
                      ? 'var(--accent)'
                      : work.visible
                        ? 'var(--rule)'
                        : 'var(--rule-strong)',
                    boxShadow: isDropTarget ? '0 0 0 1px var(--accent)' : undefined,
                  }}
                >
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    {/* Left cluster: Reorder + Thumbnail + Info */}
                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                      {/* Reorder controls */}
                      <div className="flex flex-col items-center gap-0.5 shrink-0 pt-0.5 sm:pt-0">
                        <div
                          title={
                            isFiltered
                              ? lang === 'zh'
                                ? '清空筛选后可拖拽'
                                : 'Clear filters to drag'
                              : lang === 'zh'
                                ? '按住拖拽排序'
                                : 'Drag to reorder'
                          }
                          className={`inline-flex h-5 w-6 items-center justify-center rounded ${
                            isFiltered ? 'opacity-25 cursor-not-allowed' : 'opacity-50 hover:opacity-100 cursor-grab active:cursor-grabbing'
                          }`}
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          <GripVertical className="h-3.5 w-3.5" />
                        </div>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            data-testid={`move-up-${work.slug}`}
                            disabled={isFiltered || globalIndex <= 0}
                            onClick={() => handleMove(work.id, -1)}
                            aria-label={`Move ${work.title.en} up`}
                            title={lang === 'zh' ? '上移一位' : 'Move Up'}
                            className="inline-flex h-5 w-5 items-center justify-center rounded hover:bg-[var(--bg-subtle)] disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            data-testid={`move-down-${work.slug}`}
                            disabled={isFiltered || globalIndex >= projects.length - 1}
                            onClick={() => handleMove(work.id, 1)}
                            aria-label={`Move ${work.title.en} down`}
                            title={lang === 'zh' ? '下移一位' : 'Move Down'}
                            className="inline-flex h-5 w-5 items-center justify-center rounded hover:bg-[var(--bg-subtle)] disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      {/* 16:10 Thumbnail Preview */}
                      <div className="relative h-[58px] w-[92px] sm:h-[64px] sm:w-[104px] shrink-0 overflow-hidden rounded-[8px] hairline-all">
                        <div className={work.visible ? '' : 'opacity-45 grayscale-[45%]'}>
                          <WorkVisual work={work} compact />
                        </div>
                        {!work.visible && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                            <EyeOff className="h-4 w-4 text-white/85" />
                          </div>
                        )}
                      </div>

                      {/* Identity & Metadata */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-archival uppercase tracking-[0.11em]">
                          <span style={{ color: 'var(--ink-faint)' }}>
                            #{String(globalIndex + 1).padStart(2, '0')}
                            {work.catalogNumber !== String(globalIndex + 1).padStart(2, '0')
                              ? ` · CAT.${work.catalogNumber}`
                              : ''}
                          </span>

                          {/* Status Capsule */}
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 hairline-all"
                            style={{
                              backgroundColor: 'var(--bg-subtle)',
                              color: isArchive ? 'var(--ink-faint)' : 'var(--ink-muted)',
                            }}
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{
                                backgroundColor: isArchive
                                  ? 'var(--archive-dot)'
                                  : isSite
                                    ? 'var(--site-dot)'
                                    : 'var(--live-dot)',
                              }}
                            />
                            <span>{isArchive ? 'ARCHIVE' : isSite ? 'SITE' : 'LIVE'}</span>
                          </span>

                          {/* Category Pill */}
                          <span
                            className="rounded-full px-2 py-0.5 hairline-all"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {CATEGORY_META[work.category].label[lang]}
                          </span>

                          {/* First-Frame Spotlight Slot Badge */}
                          {slot && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5"
                              style={{
                                backgroundColor:
                                  slot.tier === 'center'
                                    ? 'var(--accent)'
                                    : slot.tier === 'corner'
                                      ? 'var(--accent-soft)'
                                      : 'var(--bg-subtle)',
                                color:
                                  slot.tier === 'center'
                                    ? '#FBF9F4'
                                    : slot.tier === 'corner'
                                      ? 'var(--accent)'
                                      : 'var(--ink-muted)',
                              }}
                            >
                              {slot.tier === 'center' ? '★' : slot.tier === 'corner' ? '◆' : '◇'}{' '}
                              {slot.label[lang]}
                            </span>
                          )}

                          {work.stars && work.stars > 0 && (
                            <span
                              className="inline-flex items-center gap-0.5"
                              style={{ color: 'var(--accent)' }}
                            >
                              <Star className="h-2.5 w-2.5 fill-current" />
                              {work.stars}
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex items-center gap-2 min-w-0">
                          <h3
                            className={`truncate font-display text-[1.24rem] sm:text-[1.35rem] leading-tight ${
                              work.visible ? '' : 'opacity-60 line-through decoration-[var(--rule-strong)]'
                            }`}
                          >
                            {work.title[lang]}
                          </h3>
                          <span
                            className="hidden sm:inline font-archival text-[10.5px] shrink-0"
                            style={{ color: 'var(--ink-faint)' }}
                          >
                            {work.year}
                          </span>
                        </div>

                        <p
                          className={`mt-0.5 truncate text-[12px] ${work.visible ? '' : 'opacity-55'}`}
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {work.subtitle[lang]}
                        </p>

                        <div className="mt-1.5 hidden sm:flex items-center gap-2">
                          <div className="flex items-center gap-1">
                            {work.palette.map((hex) => (
                              <span
                                key={hex}
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          <span
                            className="truncate font-archival text-[10px]"
                            style={{ color: 'var(--ink-faint)' }}
                          >
                            {work.tech.slice(0, 3).join(' · ')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right cluster: Featured + Prominent Visibility Switch + Edit + Delete */}
                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-[var(--rule)] shrink-0">
                      {/* Featured toggle */}
                      <button
                        type="button"
                        data-testid={`toggle-featured-${work.slug}`}
                        aria-pressed={work.featured}
                        onClick={() => handleToggleFeatured(work)}
                        title={
                          work.featured
                            ? lang === 'zh'
                              ? '取消首屏精选'
                              : 'Remove from Featured'
                            : lang === 'zh'
                              ? '设为首屏精选（优先占中心/四角展位）'
                              : 'Set as Featured (Spotlight priority)'
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-archival tracking-[0.06em] hairline-all transition-colors cursor-pointer"
                        style={{
                          backgroundColor: work.featured ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                          borderColor: work.featured ? 'var(--accent)' : 'var(--rule)',
                          color: work.featured ? 'var(--accent)' : 'var(--ink-muted)',
                        }}
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>{lang === 'zh' ? '精选' : 'Featured'}</span>
                      </button>

                      {/* Prominent Visibility Switch */}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={work.visible}
                        data-testid={`toggle-visible-${work.slug}`}
                        onClick={() => handleToggleVisible(work)}
                        className="inline-flex h-8 items-center gap-2 rounded-full pl-2.5 pr-1.5 text-[11px] font-archival tracking-[0.06em] hairline-all transition-colors cursor-pointer"
                        style={{
                          backgroundColor: work.visible ? 'var(--bg-subtle)' : 'transparent',
                          borderColor: work.visible ? 'var(--rule-strong)' : 'var(--rule)',
                          color: work.visible ? 'var(--ink)' : 'var(--ink-faint)',
                        }}
                      >
                        <span>
                          {work.visible
                            ? lang === 'zh'
                              ? '展示中'
                              : 'Visible'
                            : lang === 'zh'
                              ? '已隐藏'
                              : 'Hidden'}
                        </span>
                        <span
                          className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200"
                          style={{
                            backgroundColor: work.visible ? 'var(--live-dot)' : 'var(--rule-strong)',
                          }}
                        >
                          <span
                            className="inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform duration-200"
                            style={{
                              transform: work.visible ? 'translateX(19px)' : 'translateX(3px)',
                            }}
                          />
                        </span>
                      </button>

                      {/* Edit & Delete */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          data-testid={`edit-work-${work.slug}`}
                          onClick={() => {
                            soundEngine.playOpen();
                            setEditorMode('edit');
                            setEditingWork(work);
                            setEditorOpen(true);
                          }}
                          title={lang === 'zh' ? '编辑项目信息' : 'Edit work'}
                          aria-label={`Edit ${work.title.en}`}
                          className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-archival hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
                          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink)' }}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span className="hidden xl:inline">{lang === 'zh' ? '编辑' : 'Edit'}</span>
                        </button>

                        <button
                          type="button"
                          data-testid={`delete-work-${work.slug}`}
                          onClick={() => requestDelete(work)}
                          title={lang === 'zh' ? '删除项目' : 'Delete work'}
                          aria-label={`Delete ${work.title.en}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full hairline-all transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* SLIDE-OVER EDITOR DRAWER */}
      <WorkEditorDrawer
        open={editorOpen}
        mode={editorMode}
        initialWork={editingWork}
        existingIds={existingIds}
        lang={lang}
        persistenceMode={persistenceMode}
        onClose={() => setEditorOpen(false)}
        onSave={handleSaveEditor}
        onUploadPreview={store.uploadPreview}
      />

      {/* CONFIRMATION MODAL */}
      {confirmState && (
        <div
          data-testid="admin-confirm-dialog"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
        >
          <div
            onClick={() => setConfirmState(null)}
            className="animate-fade fixed inset-0 bg-black/55 backdrop-blur-[4px]"
            aria-hidden="true"
          />
          <div
            className="animate-spring-pop relative z-10 w-full max-w-[440px] rounded-[16px] p-5 sm:p-6 hairline-all"
            style={{
              backgroundColor: 'var(--bg-drawer)',
              borderColor: 'var(--rule-strong)',
              boxShadow: 'var(--shadow-plate-lifted)',
            }}
          >
            <h3 className="font-display text-2xl font-normal leading-tight">
              {confirmState.title}
            </h3>
            <p className="mt-2.5 text-[13px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              {confirmState.description}
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                data-testid="confirm-cancel"
                onClick={() => setConfirmState(null)}
                className="rounded-full px-4 py-1.5 text-[11.5px] font-archival uppercase tracking-[0.1em] hairline-all cursor-pointer"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
              >
                {lang === 'zh' ? '取消' : 'Cancel'}
              </button>
              <button
                type="button"
                data-testid="confirm-accept"
                onClick={() => void confirmState.onConfirm()}
                className="rounded-full px-4 py-1.5 text-[11.5px] font-medium cursor-pointer"
                style={{
                  backgroundColor: confirmState.destructive ? 'var(--accent)' : 'var(--ink)',
                  color: confirmState.destructive ? '#FBF9F4' : 'var(--bg)',
                }}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING TOAST FEEDBACK */}
      {toast && (
        <div
          key={toast.id}
          data-testid="admin-toast"
          role="status"
          aria-live="polite"
          className="animate-spring-pop fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 sm:left-6 sm:translate-x-0 inline-flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full px-4 py-2 text-[12px] hud-glass"
          style={{
            borderColor: toast.tone === 'warn' ? 'var(--accent)' : 'var(--rule-strong)',
            color: 'var(--ink)',
          }}
        >
          {toast.tone === 'warn' ? (
            <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
          ) : (
            <Check className="h-3.5 w-3.5" style={{ color: 'var(--live-dot)' }} />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
