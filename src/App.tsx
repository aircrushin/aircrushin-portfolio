import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Archive, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { AdminStudio } from './components/AdminStudio';
import { AuthorCard } from './components/AuthorCard';
import { FloatingHud, type FilterCategory, type ViewMode } from './components/FloatingHud';
import { KineticArcStage, type KineticArcHandle } from './components/KineticArcStage';
import { MagneticIndexStage } from './components/MagneticIndexStage';
import { MagneticReticle } from './components/MagneticReticle';
import { MonographSheet } from './components/MonographSheet';
import { ReactiveFieldCanvas, type FieldImpulse } from './components/ReactiveFieldCanvas';
import { SpatialLightTable, type SpatialTableHandle } from './components/SpatialLightTable';
import { useProjectsStore } from './data/projects-store';
import { getCuratedFrontendOrder, type WorkItem } from './data/works';
import type { FormationMode } from './physics/layouts';
import { soundEngine } from './physics/sound';

const DEFAULT_NOCTURNE_PALETTE: [string, string, string] = ['#2B3A67', '#5B7CFA', '#E86342'];
const DEFAULT_PAPER_PALETTE: [string, string, string] = ['#DEC3A4', '#8FA8C8', '#D97B59'];

type Theme = 'paper' | 'nocturne';
type Lang = 'zh' | 'en';

function detectAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const hash = window.location.hash.replace(/\/+$/, '');
  return pathname === '/admin' || pathname.endsWith('/admin') || hash === '#/admin';
}

export function App() {
  const store = useProjectsStore();

  const [isAdmin, setIsAdmin] = useState<boolean>(() => detectAdminRoute());

  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = window.localStorage.getItem('aircrushin-theme-v2');
      if (saved === 'paper' || saved === 'nocturne') return saved;
    } catch {
      // ignore
    }
    return 'nocturne';
  });

  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = window.localStorage.getItem('aircrushin-lang');
      if (saved === 'zh' || saved === 'en') return saved;
    } catch {
      // ignore
    }
    return 'zh';
  });

  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'arc';
    }
    return 'table';
  });

  const [category, setCategory] = useState<FilterCategory>('all');
  const [showArchive, setShowArchive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [authorOpen, setAuthorOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [hasInteracted, setHasInteracted] = useState(false);

  const [focusedWork, setFocusedWork] = useState<WorkItem | null>(null);
  const [selectedWork, setSelectedWork] = useState<WorkItem | null>(null);

  const tableRef = useRef<SpatialTableHandle | null>(null);
  const arcRef = useRef<KineticArcHandle | null>(null);
  const impulseRef = useRef<FieldImpulse | null>(null);
  const cameraOffsetRef = useRef<{ x: number; y: number; zoom: number }>({ x: 0, y: 0, zoom: 1 });

  // Normalize /admin/ -> /admin and sync browser navigation (History API + hash fallback)
  useEffect(() => {
    if (window.location.pathname === '/admin/') {
      window.history.replaceState({}, '', '/admin' + window.location.search);
    }
    const syncRoute = () => setIsAdmin(detectAdminRoute());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const navigateToAdmin = useCallback(() => {
    setAuthorOpen(false);
    setSelectedWork(null);
    setFocusedWork(null);
    if (window.location.protocol === 'file:') {
      window.location.hash = '#/admin';
    } else if (!window.location.pathname.endsWith('/admin')) {
      window.history.pushState({}, '', '/admin');
    }
    setIsAdmin(true);
  }, []);

  const navigateToPortfolio = useCallback(() => {
    if (window.location.hash === '#/admin' || window.location.hash === '#/admin/') {
      window.history.pushState({}, '', window.location.pathname || '/');
    } else if (window.location.pathname === '/admin' || window.location.pathname === '/admin/') {
      window.history.pushState({}, '', '/');
    } else if (window.location.pathname.endsWith('/admin')) {
      const nextPath = window.location.pathname.slice(0, -'/admin'.length) || '/';
      window.history.pushState({}, '', nextPath);
    }
    setIsAdmin(false);
  }, []);

  // Global Alt+A keyboard shortcut to toggle Curatorial Admin Console
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        e.key.toLowerCase() === 'a' &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        )
      ) {
        e.preventDefault();
        if (isAdmin) navigateToPortfolio();
        else navigateToAdmin();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isAdmin, navigateToAdmin, navigateToPortfolio]);

  // Update page title by route
  useEffect(() => {
    document.title = isAdmin
      ? lang === 'zh'
        ? 'aircrushin — 作品策展后台'
        : 'aircrushin — Curatorial Studio'
      : 'aircrushin — Spatial Light Table & Kinetic Archive';
  }, [isAdmin, lang]);

  // Visible catalog strictly excludes visible === false
  const visibleCatalog = useMemo(
    () => store.projects.filter((w) => w.visible),
    [store.projects]
  );

  const liveTotal = useMemo(
    () => visibleCatalog.filter((w) => w.status !== 'archive').length,
    [visibleCatalog]
  );

  const archiveTotal = useMemo(
    () => visibleCatalog.filter((w) => w.status === 'archive').length,
    [visibleCatalog]
  );

  const personalSites = useMemo(
    () => visibleCatalog.filter((w) => w.status === 'site'),
    [visibleCatalog]
  );

  // Curated frontend list respecting visible, showArchive, featured weight, user order, category, and search
  const curatedBase = useMemo(
    () => getCuratedFrontendOrder(store.projects, showArchive),
    [store.projects, showArchive]
  );

  const visibleWorks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return curatedBase.filter((work) => {
      if (category !== 'all' && work.category !== category) return false;
      if (!q) return true;
      const haystack = [
        work.title.zh,
        work.title.en,
        work.subtitle.zh,
        work.subtitle.en,
        work.summary.zh,
        work.summary.en,
        ...work.tech,
        work.year,
        work.catalogNumber,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [curatedBase, category, searchQuery]);

  // Keep selectedWork & focusedWork synced if items are edited or hidden
  useEffect(() => {
    if (selectedWork) {
      const updated = visibleCatalog.find((w) => w.id === selectedWork.id) ?? null;
      if (updated !== selectedWork) setSelectedWork(updated);
    }
    if (focusedWork) {
      const updated = visibleCatalog.find((w) => w.id === focusedWork.id) ?? null;
      if (updated !== focusedWork) setFocusedWork(updated);
    }
  }, [visibleCatalog, selectedWork, focusedWork]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'paper' ? '#F3EFE7' : '#09090B');
    }
    try {
      window.localStorage.setItem('aircrushin-theme-v2', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    try {
      window.localStorage.setItem('aircrushin-lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const activePalette: [string, string, string] = useMemo(() => {
    if (selectedWork) return selectedWork.palette;
    if (focusedWork) return focusedWork.palette;
    return theme === 'nocturne' ? DEFAULT_NOCTURNE_PALETTE : DEFAULT_PAPER_PALETTE;
  }, [selectedWork, focusedWork, theme]);

  const { prevWork, nextWork } = useMemo(() => {
    if (!selectedWork) return { prevWork: null, nextWork: null };
    const list = visibleWorks.length > 0 ? visibleWorks : curatedBase;
    const idx = list.findIndex((w) => w.id === selectedWork.id);
    if (idx === -1) return { prevWork: null, nextWork: null };
    return {
      prevWork: idx > 0 ? list[idx - 1] : null,
      nextWork: idx < list.length - 1 ? list[idx + 1] : null,
    };
  }, [selectedWork, visibleWorks, curatedBase]);

  const handleInteract = useCallback(() => {
    setHasInteracted(true);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      return next;
    });
  }, []);

  const handleFormation = useCallback((mode: FormationMode) => {
    tableRef.current?.applyFormation(mode);
  }, []);

  const handleScatter = useCallback(() => {
    tableRef.current?.scatterImpulse();
  }, []);

  const handleResetCamera = useCallback(() => {
    tableRef.current?.resetCamera();
  }, []);

  const handleZoomBy = useCallback((delta: number) => {
    tableRef.current?.zoomBy(delta);
  }, []);

  const handleArcStep = useCallback((delta: number) => {
    arcRef.current?.stepBy(delta);
  }, []);

  const handleArcSpin = useCallback(() => {
    arcRef.current?.spinRandom();
  }, []);

  // Admin Route View
  if (isAdmin) {
    return (
      <AdminStudio
        store={store}
        lang={lang}
        theme={theme}
        onToggleLang={() => setLang((prev) => (prev === 'zh' ? 'en' : 'zh'))}
        onToggleTheme={() => setTheme((prev) => (prev === 'nocturne' ? 'paper' : 'nocturne'))}
        onExitAdmin={navigateToPortfolio}
      />
    );
  }

  const allHiddenGlobally = liveTotal === 0 && archiveTotal === 0;
  const onlyArchiveVisible = liveTotal === 0 && archiveTotal > 0 && !showArchive;
  const filterEmpty =
    !allHiddenGlobally &&
    !onlyArchiveVisible &&
    visibleWorks.length === 0 &&
    (category !== 'all' || searchQuery.trim().length > 0);

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden">
      {/* Physics-reactive diffuse light field + calibrated darkroom grid & photon motes */}
      <ReactiveFieldCanvas
        palette={activePalette}
        theme={theme}
        impulseRef={impulseRef}
        cameraOffsetRef={cameraOffsetRef}
      />
      <div className="grain-overlay" aria-hidden="true" />

      {/* Full-viewport Project-First Stage (y = 0) */}
      <main className="relative z-10 h-full w-full">
        {viewMode === 'table' && (
          <SpatialLightTable
            ref={tableRef}
            works={visibleWorks}
            lang={lang}
            onSelectWork={setSelectedWork}
            onHoverWork={setFocusedWork}
            onZoomChange={setZoom}
            onInteract={handleInteract}
            impulseRef={impulseRef}
            cameraOffsetRef={cameraOffsetRef}
          />
        )}

        {viewMode === 'arc' && (
          <KineticArcStage
            ref={arcRef}
            works={visibleWorks}
            lang={lang}
            onSelectWork={setSelectedWork}
            onFocusWork={setFocusedWork}
            onInteract={handleInteract}
            impulseRef={impulseRef}
          />
        )}

        {viewMode === 'index' && (
          <MagneticIndexStage
            works={visibleWorks}
            lang={lang}
            onSelectWork={setSelectedWork}
            onHoverWork={setFocusedWork}
          />
        )}

        {/* Graceful Empty Curatorial State (when all works are hidden, only archives exist, or filter is empty) */}
        {(allHiddenGlobally || onlyArchiveVisible || (filterEmpty && viewMode !== 'index')) && (
          <div
            data-testid="portfolio-empty-state"
            className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center px-5"
          >
            <div
              className="pointer-events-auto animate-spring-pop w-full max-w-[440px] rounded-[18px] p-6 sm:p-7 text-center hud-glass"
              style={{ backgroundColor: 'var(--bg-drawer)', borderColor: 'var(--rule-strong)' }}
            >
              <div
                className="font-archival text-[10px] uppercase tracking-[0.18em]"
                style={{ color: 'var(--accent)' }}
              >
                {allHiddenGlobally
                  ? 'GALLERY STANDBY · 0 EXHIBITS'
                  : onlyArchiveVisible
                    ? 'ARCHIVE ONLY · STANDBY'
                    : 'FILTER EMPTY'}
              </div>

              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-normal leading-tight">
                {allHiddenGlobally
                  ? lang === 'zh'
                    ? '当前没有开启展示的作品'
                    : 'No Works Currently Exhibited'
                  : onlyArchiveVisible
                    ? lang === 'zh'
                      ? '当前仅开启了归档作品'
                      : 'Only Archived Works Are Active'
                    : lang === 'zh'
                      ? '当前筛选条件下暂无匹配作品'
                      : 'No Matching Works Found'}
              </h2>

              <p className="mt-2.5 text-[13px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                {allHiddenGlobally
                  ? lang === 'zh'
                    ? '所有作品均已在后台设为隐藏状态。前往作品策展后台即可一键开启展示与调整首屏星图顺序。'
                    : 'All works are currently hidden in the curatorial config. Open the Curatorial Studio to enable works and arrange the light table.'
                  : onlyArchiveVisible
                    ? lang === 'zh'
                      ? `共有 ${archiveTotal} 件归档作品已开启展示。你可以直接展开归档视图，或前往后台启用在线作品。`
                      : `${archiveTotal} archived works are currently visible. Reveal the archive view or enable live works in the studio.`
                    : lang === 'zh'
                      ? '试试清空搜索词或切换回「全部分类」。'
                      : 'Try clearing the search query or returning to All categories.'}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                {allHiddenGlobally && (
                  <button
                    type="button"
                    data-testid="empty-open-admin"
                    onClick={navigateToAdmin}
                    className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-[12px] font-medium transition-opacity hover:opacity-90 cursor-pointer"
                    style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>{lang === 'zh' ? '前往作品管理后台' : 'Open Curatorial Studio'}</span>
                  </button>
                )}

                {onlyArchiveVisible && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowArchive(true)}
                      className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-[12px] font-medium transition-opacity hover:opacity-90 cursor-pointer"
                      style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
                    >
                      <Archive className="h-3.5 w-3.5" />
                      <span>
                        {lang === 'zh'
                          ? `展开 ${archiveTotal} 件归档作品`
                          : `Show ${archiveTotal} Archives`}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="empty-open-admin"
                      onClick={navigateToAdmin}
                      className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-archival hairline-all cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink)' }}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>{lang === 'zh' ? '管理后台' : 'Studio'}</span>
                    </button>
                  </>
                )}

                {filterEmpty && (
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('all');
                      setSearchQuery('');
                    }}
                    className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-[12px] font-medium transition-opacity hover:opacity-90 cursor-pointer"
                    style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{lang === 'zh' ? '重置筛选条件' : 'Reset Filters'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Minimal Floating Darkroom HUD */}
      <FloatingHud
        lang={lang}
        theme={theme}
        viewMode={viewMode}
        category={category}
        showArchive={showArchive}
        soundEnabled={soundEnabled}
        searchQuery={searchQuery}
        visibleCount={visibleWorks.length}
        liveTotal={liveTotal}
        archiveTotal={archiveTotal}
        zoom={zoom}
        authorOpen={authorOpen}
        hasInteracted={hasInteracted}
        onToggleLang={() => setLang((prev) => (prev === 'zh' ? 'en' : 'zh'))}
        onToggleTheme={() => setTheme((prev) => (prev === 'nocturne' ? 'paper' : 'nocturne'))}
        onToggleSound={handleToggleSound}
        onToggleArchive={() => setShowArchive((prev) => !prev)}
        onToggleAuthor={() => setAuthorOpen((prev) => !prev)}
        onChangeView={(mode) => {
          setViewMode(mode);
          setHasInteracted(true);
        }}
        onChangeCategory={setCategory}
        onChangeSearch={setSearchQuery}
        onFormation={handleFormation}
        onScatter={handleScatter}
        onResetCamera={handleResetCamera}
        onZoomBy={handleZoomBy}
        onArcStep={handleArcStep}
        onArcSpin={handleArcSpin}
      />

      {/* Author Identity & Contact Dossier */}
      <AuthorCard
        open={authorOpen}
        lang={lang}
        liveCount={liveTotal}
        archiveCount={archiveTotal}
        personalSites={personalSites}
        onClose={() => setAuthorOpen(false)}
        onOpenAdmin={navigateToAdmin}
      />

      {/* Spring-Physics Monograph Inspection Sheet */}
      <MonographSheet
        work={selectedWork}
        lang={lang}
        prevWork={prevWork}
        nextWork={nextWork}
        onClose={() => setSelectedWork(null)}
        onNavigate={setSelectedWork}
      />

      {/* Desktop-only Velocity-Stretching Magnetic Reticle (Portfolio Stage Only) */}
      <MagneticReticle />
    </div>
  );
}

export default App;
