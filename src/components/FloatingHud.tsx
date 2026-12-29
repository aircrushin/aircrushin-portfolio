import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Compass,
  Globe,
  Grid2X2,
  Info,
  Layers,
  LayoutGrid,
  List,
  Minus,
  Moon,
  Orbit,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AUTHOR_PROFILE, CATEGORY_META, type WorkCategory } from '../data/works';
import type { FormationMode } from '../physics/layouts';
import { soundEngine } from '../physics/sound';
import { MagneticButton } from './MagneticButton';

export type ViewMode = 'table' | 'arc' | 'index';
export type FilterCategory = 'all' | WorkCategory;

interface FloatingHudProps {
  lang: 'zh' | 'en';
  theme: 'paper' | 'nocturne';
  viewMode: ViewMode;
  category: FilterCategory;
  showArchive: boolean;
  soundEnabled: boolean;
  searchQuery: string;
  visibleCount: number;
  liveTotal: number;
  archiveTotal: number;
  zoom: number;
  authorOpen: boolean;
  hasInteracted: boolean;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onToggleArchive: () => void;
  onToggleAuthor: () => void;
  onChangeView: (mode: ViewMode) => void;
  onChangeCategory: (cat: FilterCategory) => void;
  onChangeSearch: (q: string) => void;
  onFormation: (mode: FormationMode) => void;
  onScatter: () => void;
  onResetCamera: () => void;
  onZoomBy: (delta: number) => void;
  onArcStep: (delta: number) => void;
  onArcSpin: () => void;
}

function formatChengduClock(): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Shanghai',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return 'UTC+8';
  }
}

export function FloatingHud({
  lang,
  theme,
  viewMode,
  category,
  showArchive,
  soundEnabled,
  searchQuery,
  visibleCount,
  liveTotal,
  archiveTotal,
  zoom,
  authorOpen,
  hasInteracted,
  onToggleLang,
  onToggleTheme,
  onToggleSound,
  onToggleArchive,
  onToggleAuthor,
  onChangeView,
  onChangeCategory,
  onChangeSearch,
  onFormation,
  onScatter,
  onResetCamera,
  onZoomBy,
  onArcStep,
  onArcSpin,
}: FloatingHudProps) {
  const [clock, setClock] = useState<string>(() => formatChengduClock());
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setClock(formatChengduClock()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Slash '/' shortcut to focus search cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        setSearchOpen(true);
        window.setTimeout(() => searchInputRef.current?.focus(), 20);
      } else if (e.key === 'Escape' && searchOpen) {
        if (searchQuery) onChangeSearch('');
        else setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, searchQuery, onChangeSearch]);

  const categories: Array<{ id: FilterCategory; label: string }> = [
    { id: 'all', label: lang === 'zh' ? '全部' : 'All' },
    { id: 'visual', label: CATEGORY_META.visual.label[lang] },
    { id: 'spatial', label: CATEGORY_META.spatial.label[lang] },
    { id: 'ai', label: CATEGORY_META.ai.label[lang] },
    { id: 'playful', label: CATEGORY_META.playful.label[lang] },
    { id: 'sites', label: CATEGORY_META.sites.label[lang] },
  ];

  const views: Array<{ id: ViewMode; label: string; icon: typeof Layers }> = [
    { id: 'table', label: lang === 'zh' ? '光桌' : 'Table', icon: Layers },
    { id: 'arc', label: lang === 'zh' ? '3D展廊' : '3D Arc', icon: Orbit },
    { id: 'index', label: lang === 'zh' ? '目录' : 'Index', icon: List },
  ];

  return (
    <>
      {/* TOP FLOATING INSTRUMENT HUD */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 py-2.5 sm:px-5 sm:py-3.5">
        {/* Top-Left: Author Telemetry Trigger */}
        <div className="pointer-events-auto flex items-center min-w-0 shrink-0">
          <MagneticButton
            type="button"
            data-testid="author-trigger"
            aria-expanded={authorOpen}
            onClick={() => {
              soundEngine.playTick(1.1);
              onToggleAuthor();
            }}
            className="hud-glass inline-flex items-center gap-1.5 sm:gap-2.5 rounded-full px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-left transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
          >
            <span
              className="relative flex h-2 w-2 shrink-0"
              aria-hidden="true"
            >
              <span
                className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-50"
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <span
                className="relative inline-flex h-2 w-2 rounded-full"
                style={{ backgroundColor: 'var(--accent)' }}
              />
            </span>
            <span className="font-display text-[1.08rem] sm:text-[1.28rem] font-medium leading-none tracking-tight">
              {AUTHOR_PROFILE.handle}
            </span>
            <span
              aria-hidden="true"
              className="hidden h-3 w-px md:block"
              style={{ backgroundColor: 'var(--rule-strong)' }}
            />
            <span
              className="hidden font-archival text-[10.5px] tracking-[0.06em] md:inline"
              style={{ color: 'var(--ink-faint)' }}
            >
              {AUTHOR_PROFILE.coordinates}
              <span className="mx-1.5 opacity-50">·</span>
              <span style={{ color: 'var(--ink-muted)' }}>{clock}</span>
            </span>
            <Info
              className="hidden sm:inline h-3.5 w-3.5 shrink-0 opacity-65"
              style={{ color: authorOpen ? 'var(--accent)' : 'var(--ink-muted)' }}
              strokeWidth={1.7}
            />
          </MagneticButton>
        </div>

        {/* Top-Center: Spatial View Mode Switcher */}
        <nav
          aria-label={lang === 'zh' ? '视图模式' : 'View Mode'}
          className="pointer-events-auto hud-glass inline-flex items-center gap-0.5 rounded-full p-0.5 sm:p-1 shrink-0"
        >
          {views.map((v) => {
            const Icon = v.icon;
            const active = viewMode === v.id;
            return (
              <button
                key={v.id}
                type="button"
                data-testid={`view-${v.id}`}
                data-cursor="action"
                aria-label={v.label}
                onClick={() => {
                  soundEngine.playTick(1.1);
                  onChangeView(v.id);
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 sm:px-3 text-[11px] font-archival uppercase tracking-[0.1em] transition-all duration-200 cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--ink)' : 'transparent',
                  color: active ? 'var(--bg)' : 'var(--ink-muted)',
                }}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                <span className="hidden sm:inline">{v.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Top-Right: Archive, Sound, Lang, Theme */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
          {(archiveTotal > 0 || showArchive) && (
            <MagneticButton
              type="button"
              data-testid="archive-toggle"
              aria-pressed={showArchive}
              title={
                lang === 'zh'
                  ? `切换显示 ${archiveTotal} 件归档作品`
                  : `Toggle ${archiveTotal} Archived Works`
              }
              onClick={() => {
                soundEngine.playTick(showArchive ? 0.92 : 1.15);
                onToggleArchive();
              }}
              className="hud-glass inline-flex items-center gap-1 sm:gap-1.5 rounded-full px-2 py-1.5 sm:px-3 sm:py-2 text-[10px] sm:text-[10.5px] font-archival uppercase tracking-[0.08em] sm:tracking-[0.1em] transition-colors cursor-pointer"
              style={{
                backgroundColor: showArchive ? 'var(--accent-soft)' : undefined,
                borderColor: showArchive ? 'var(--accent)' : undefined,
                color: showArchive ? 'var(--ink)' : 'var(--ink-muted)',
              }}
            >
              <Archive className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" strokeWidth={1.7} />
              <span className="hidden lg:inline">
                {showArchive
                  ? lang === 'zh'
                    ? `全部 ${liveTotal + archiveTotal}`
                    : `All ${liveTotal + archiveTotal}`
                  : `+${archiveTotal} ${lang === 'zh' ? '归档' : 'Archive'}`}
              </span>
              <span className="lg:hidden">{showArchive ? liveTotal + archiveTotal : `+${archiveTotal}`}</span>
            </MagneticButton>
          )}

          <MagneticButton
            type="button"
            data-testid="sound-toggle"
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Mute tactile sound' : 'Enable tactile sound'}
            title={
              soundEnabled
                ? lang === 'zh'
                  ? '关闭物理微触音'
                  : 'Mute Tactile Audio'
                : lang === 'zh'
                  ? '开启物理微触音'
                  : 'Enable Tactile Audio'
            }
            onClick={onToggleSound}
            className="hud-glass hidden h-8 w-8 sm:inline-flex sm:h-9 sm:w-9 items-center justify-center rounded-full transition-colors cursor-pointer"
            style={{
              color: soundEnabled ? 'var(--accent)' : 'var(--ink-muted)',
              borderColor: soundEnabled ? 'var(--accent)' : undefined,
            }}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" strokeWidth={1.7} />
            ) : (
              <VolumeX className="h-3.5 w-3.5" strokeWidth={1.7} />
            )}
          </MagneticButton>

          <MagneticButton
            type="button"
            data-testid="lang-toggle"
            aria-label={lang === 'zh' ? 'Switch to English' : '切换至中文'}
            onClick={() => {
              soundEngine.playTick(1.05);
              onToggleLang();
            }}
            className="hud-glass inline-flex h-8 sm:h-9 items-center gap-1 rounded-full px-2.5 sm:px-3 text-[10.5px] font-archival uppercase tracking-[0.11em] transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
            style={{ color: 'var(--ink)' }}
          >
            <Globe className="hidden h-3.5 w-3.5 opacity-70 sm:inline" strokeWidth={1.6} />
            <span>{lang === 'zh' ? 'EN' : '中文'}</span>
          </MagneticButton>

          <MagneticButton
            type="button"
            data-testid="theme-toggle"
            aria-label={theme === 'nocturne' ? 'Switch to Paper theme' : 'Switch to Darkroom theme'}
            onClick={() => {
              soundEngine.playTick(theme === 'nocturne' ? 1.18 : 0.88);
              onToggleTheme();
            }}
            className="hud-glass inline-flex h-8 w-8 sm:h-9 sm:w-auto sm:gap-1.5 sm:px-3 items-center justify-center rounded-full text-[10.5px] font-archival uppercase tracking-[0.11em] transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
            style={{ color: 'var(--ink)' }}
          >
            {theme === 'nocturne' ? (
              <>
                <Sun className="h-3.5 w-3.5 opacity-85" strokeWidth={1.7} />
                <span className="hidden xl:inline">{lang === 'zh' ? '纸本' : 'Paper'}</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 opacity-85" strokeWidth={1.7} />
                <span className="hidden xl:inline">{lang === 'zh' ? '暗房' : 'Darkroom'}</span>
              </>
            )}
          </MagneticButton>
        </div>
      </header>

      {/* Subtle Gesture Hint (fades away after first physical interaction) */}
      {!hasInteracted && viewMode === 'table' && visibleCount > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed bottom-[76px] left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 rounded-full px-3.5 py-1 text-[10px] font-archival uppercase tracking-[0.16em] hud-glass opacity-80 sm:inline-flex"
          style={{ color: 'var(--ink-muted)' }}
        >
          <Sparkles className="h-3 w-3" style={{ color: 'var(--accent)' }} />
          <span>
            {lang === 'zh'
              ? '拖拽展板抛掷碰撞 · 滚轮惯性漫游 · 点击作品检视专页'
              : 'DRAG & FLING PLATES · SCROLL TO PAN · CLICK TO INSPECT'}
          </span>
        </div>
      )}

      {/* BOTTOM FLOATING CONTROL DOCK */}
      <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-2 px-3 py-3 sm:px-5 sm:py-3.5">
        {/* Bottom-Left: Category Filter Pills & Inline Search */}
        <div className="pointer-events-auto flex max-w-full items-center gap-1.5 overflow-hidden">
          <div className="hud-glass no-scrollbar flex items-center gap-1 overflow-x-auto rounded-full p-1">
            {categories.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`cat-${cat.id}`}
                  data-cursor="action"
                  onClick={() => {
                    soundEngine.playTick(1.04);
                    onChangeCategory(cat.id);
                  }}
                  className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-archival tracking-[0.04em] transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--ink)' : 'transparent',
                    color: active ? 'var(--bg)' : 'var(--ink-muted)',
                  }}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Compact expandable search */}
          <div className="hud-glass flex shrink-0 items-center rounded-full p-1">
            {searchOpen || searchQuery ? (
              <div className="flex items-center gap-1.5 pl-2 pr-1">
                <Search className="h-3.5 w-3.5 shrink-0 opacity-65" strokeWidth={1.7} />
                <input
                  ref={searchInputRef}
                  data-testid="hud-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onChangeSearch(e.target.value)}
                  placeholder={lang === 'zh' ? '筛选作品...' : 'Filter works...'}
                  className="w-[104px] sm:w-[150px] bg-transparent text-[11.5px] focus:outline-none"
                  style={{ color: 'var(--ink)' }}
                />
                <button
                  type="button"
                  data-testid="hud-search-clear"
                  aria-label="Close search"
                  onClick={() => {
                    onChangeSearch('');
                    setSearchOpen(false);
                  }}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--bg-subtle)] cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid="hud-search-trigger"
                aria-label={lang === 'zh' ? '搜索作品' : 'Search works'}
                title={lang === 'zh' ? '搜索作品 (/)' : 'Search works (/)'}
                onClick={() => {
                  setSearchOpen(true);
                  window.setTimeout(() => searchInputRef.current?.focus(), 20);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
              >
                <Search className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
            )}
          </div>
        </div>

        {/* Bottom-Right: Contextual Physics Triggers */}
        <div className="pointer-events-auto hidden md:flex items-center gap-1.5 shrink-0">
          {viewMode === 'table' && (
            <>
              <div className="hud-glass inline-flex items-center gap-0.5 rounded-full p-1">
                <MagneticButton
                  type="button"
                  data-testid="physics-constellation"
                  title={lang === 'zh' ? '策展星图复位' : 'Curated Constellation'}
                  onClick={() => onFormation('constellation')}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-archival uppercase tracking-[0.1em] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <Compass className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span className="hidden xl:inline">{lang === 'zh' ? '星图' : 'Curated'}</span>
                </MagneticButton>
                <MagneticButton
                  type="button"
                  data-testid="physics-tidy"
                  title={lang === 'zh' ? '磁吸矩阵归位' : 'Magnetic Grid Snap'}
                  onClick={() => onFormation('grid')}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-archival uppercase tracking-[0.1em] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <Grid2X2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>{lang === 'zh' ? '归位' : 'Tidy'}</span>
                </MagneticButton>
                <MagneticButton
                  type="button"
                  data-testid="physics-orbit"
                  title={lang === 'zh' ? '双环轨道重组' : 'Orbital Ring'}
                  onClick={() => onFormation('orbit')}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-archival uppercase tracking-[0.1em] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>{lang === 'zh' ? '轨道' : 'Orbit'}</span>
                </MagneticButton>
                <MagneticButton
                  type="button"
                  data-testid="physics-scatter"
                  title={lang === 'zh' ? '发射物理冲量散开' : 'Radial Physics Impulse'}
                  onClick={onScatter}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-archival uppercase tracking-[0.1em] transition-colors hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  <Shuffle className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>{lang === 'zh' ? '散开' : 'Scatter'}</span>
                </MagneticButton>
              </div>

              <div className="hud-glass inline-flex items-center gap-0.5 rounded-full p-1">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => onZoomBy(-0.15)}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--bg-subtle)] cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <Minus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  data-testid="physics-reset-cam"
                  title={lang === 'zh' ? '回正视角' : 'Reset View'}
                  onClick={onResetCamera}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-archival text-[10px] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  style={{ color: 'var(--ink)' }}
                >
                  <span>{Math.round(zoom * 100)}%</span>
                  <RotateCcw className="h-2.5 w-2.5 opacity-60" />
                </button>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => onZoomBy(0.15)}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--bg-subtle)] cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </>
          )}

          {viewMode === 'arc' && (
            <div className="hud-glass inline-flex items-center gap-1 rounded-full p-1">
              <MagneticButton
                type="button"
                data-testid="arc-prev"
                aria-label="Previous work"
                onClick={() => onArcStep(-1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--bg-subtle)] cursor-pointer"
                style={{ color: 'var(--ink)' }}
              >
                <ChevronLeft className="h-4 w-4" />
              </MagneticButton>
              <MagneticButton
                type="button"
                data-testid="arc-spin"
                onClick={onArcSpin}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-archival uppercase tracking-[0.1em] hover:bg-[var(--accent-soft)] cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>{lang === 'zh' ? '随机冲量' : 'Spin'}</span>
              </MagneticButton>
              <MagneticButton
                type="button"
                data-testid="arc-next"
                aria-label="Next work"
                onClick={() => onArcStep(1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--bg-subtle)] cursor-pointer"
                style={{ color: 'var(--ink)' }}
              >
                <ChevronRight className="h-4 w-4" />
              </MagneticButton>
            </div>
          )}

          <div
            className="hud-glass hidden xl:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-archival text-[10.5px] uppercase tracking-[0.1em]"
            style={{ color: 'var(--ink-faint)' }}
          >
            <span style={{ color: 'var(--ink)' }}>{String(visibleCount).padStart(2, '0')}</span>
            <span>/ {liveTotal + archiveTotal}</span>
          </div>
        </div>
      </footer>
    </>
  );
}
