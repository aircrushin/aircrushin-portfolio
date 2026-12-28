import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArchivalIndex } from './components/ArchivalIndex';
import { Colophon } from './components/Colophon';
import { DiffuseCanvas } from './components/DiffuseCanvas';
import { ExhibitionPlates } from './components/ExhibitionPlates';
import { FloatingPreview } from './components/FloatingPreview';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { MonographDrawer } from './components/MonographDrawer';
import { PERSONAL_SITES, WORKS, type WorkItem } from './data/works';

const DEFAULT_PAPER_PALETTE: [string, string, string] = ['#DEC3A4', '#9EB5D0', '#D9896C'];
const DEFAULT_NOCTURNE_PALETTE: [string, string, string] = ['#2C3E6B', '#674E78', '#C85A3F'];

type Theme = 'paper' | 'nocturne';
type Lang = 'zh' | 'en';

export function App() {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = window.localStorage.getItem('aircrushin-theme');
      if (saved === 'paper' || saved === 'nocturne') return saved;
    } catch {
      // ignore
    }
    return 'paper';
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

  const [hoveredPalette, setHoveredPalette] = useState<[string, string, string] | null>(null);
  const [hoveredIndexWork, setHoveredIndexWork] = useState<WorkItem | null>(null);
  const [selectedWork, setSelectedWork] = useState<WorkItem | null>(null);
  const [drawerList, setDrawerList] = useState<WorkItem[]>(WORKS);

  const featuredWorks = useMemo(() => WORKS.filter((w) => w.featured), []);
  const liveCount = useMemo(() => WORKS.filter((w) => w.status === 'live').length, []);
  const archiveCount = useMemo(() => WORKS.filter((w) => w.status === 'archive').length, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'paper' ? '#F6F4EE' : '#0C0C0E');
    }
    try {
      window.localStorage.setItem('aircrushin-theme', theme);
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
    if (hoveredIndexWork) return hoveredIndexWork.palette;
    if (hoveredPalette) return hoveredPalette;
    return theme === 'paper' ? DEFAULT_PAPER_PALETTE : DEFAULT_NOCTURNE_PALETTE;
  }, [selectedWork, hoveredIndexWork, hoveredPalette, theme]);

  const handleSelectPlate = useCallback((work: WorkItem) => {
    setDrawerList(featuredWorks);
    setSelectedWork(work);
  }, [featuredWorks]);

  const handleSelectIndexWork = useCallback((work: WorkItem, visibleList: WorkItem[]) => {
    setDrawerList(visibleList.length > 0 ? visibleList : WORKS);
    setSelectedWork(work);
  }, []);

  const { prevWork, nextWork } = useMemo(() => {
    if (!selectedWork) return { prevWork: null, nextWork: null };
    const idx = drawerList.findIndex((w) => w.id === selectedWork.id);
    if (idx === -1) return { prevWork: null, nextWork: null };
    return {
      prevWork: idx > 0 ? drawerList[idx - 1] : null,
      nextWork: idx < drawerList.length - 1 ? drawerList[idx + 1] : null,
    };
  }, [selectedWork, drawerList]);

  return (
    <div className="relative min-h-screen">
      {/* Ambient Diffuse Light Field & Paper/Film Grain */}
      <DiffuseCanvas palette={activePalette} theme={theme} />
      <div className="grain-overlay" aria-hidden="true" />

      <Header
        lang={lang}
        theme={theme}
        onToggleLang={() => setLang((prev) => (prev === 'zh' ? 'en' : 'zh'))}
        onToggleTheme={() => setTheme((prev) => (prev === 'paper' ? 'nocturne' : 'paper'))}
      />

      <main>
        <Hero
          lang={lang}
          liveCount={liveCount}
          archiveCount={archiveCount}
          sitesCount={PERSONAL_SITES.length}
        />

        <ExhibitionPlates
          works={featuredWorks}
          lang={lang}
          onSelectWork={handleSelectPlate}
          onHoverPalette={setHoveredPalette}
        />

        <ArchivalIndex
          works={WORKS}
          lang={lang}
          onSelectWork={handleSelectIndexWork}
          onHoverWork={setHoveredIndexWork}
        />
      </main>

      <Colophon lang={lang} onHoverPalette={setHoveredPalette} />

      {/* Damped-spring floating preview for desktop index hover */}
      <FloatingPreview work={selectedWork ? null : hoveredIndexWork} lang={lang} />

      {/* Full Monograph Drawer */}
      <MonographDrawer
        work={selectedWork}
        lang={lang}
        prevWork={prevWork}
        nextWork={nextWork}
        onClose={() => setSelectedWork(null)}
        onNavigate={(next) => setSelectedWork(next)}
      />
    </div>
  );
}

export default App;
