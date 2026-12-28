import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthorCard } from './components/AuthorCard';
import { FloatingHud, type FilterCategory, type ViewMode } from './components/FloatingHud';
import { KineticArcStage, type KineticArcHandle } from './components/KineticArcStage';
import { MagneticIndexStage } from './components/MagneticIndexStage';
import { MagneticReticle } from './components/MagneticReticle';
import { MonographSheet } from './components/MonographSheet';
import { ReactiveFieldCanvas, type FieldImpulse } from './components/ReactiveFieldCanvas';
import { SpatialLightTable, type SpatialTableHandle } from './components/SpatialLightTable';
import { ALL_EXHIBITS, type WorkItem } from './data/works';
import type { FormationMode } from './physics/layouts';
import { soundEngine } from './physics/sound';

const DEFAULT_NOCTURNE_PALETTE: [string, string, string] = ['#2B3A67', '#5B7CFA', '#E86342'];
const DEFAULT_PAPER_PALETTE: [string, string, string] = ['#DEC3A4', '#8FA8C8', '#D97B59'];

type Theme = 'paper' | 'nocturne';
type Lang = 'zh' | 'en';

export function App() {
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

  const liveTotal = useMemo(
    () => ALL_EXHIBITS.filter((w) => w.status === 'live').length,
    []
  );
  const archiveTotal = useMemo(
    () => ALL_EXHIBITS.filter((w) => w.status === 'archive').length,
    []
  );

  const visibleWorks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_EXHIBITS.filter((work) => {
      if (!showArchive && work.status === 'archive') return false;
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
  }, [category, showArchive, searchQuery]);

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
    const list = visibleWorks.length > 0 ? visibleWorks : ALL_EXHIBITS;
    const idx = list.findIndex((w) => w.id === selectedWork.id);
    if (idx === -1) return { prevWork: null, nextWork: null };
    return {
      prevWork: idx > 0 ? list[idx - 1] : null,
      nextWork: idx < list.length - 1 ? list[idx + 1] : null,
    };
  }, [selectedWork, visibleWorks]);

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
        onClose={() => setAuthorOpen(false)}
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

      {/* Desktop-only Velocity-Stretching Magnetic Reticle */}
      <MagneticReticle />
    </div>
  );
}

export default App;
