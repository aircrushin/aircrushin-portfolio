import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Github, Star } from 'lucide-react';
import { CATEGORY_META, type WorkItem } from '../data/works';
import { soundEngine } from '../physics/sound';
import { WorkVisual } from './WorkVisual';

interface MagneticIndexStageProps {
  works: WorkItem[];
  lang: 'zh' | 'en';
  onSelectWork: (work: WorkItem) => void;
  onHoverWork: (work: WorkItem | null) => void;
}

export function MagneticIndexStage({
  works,
  lang,
  onSelectWork,
  onHoverWork,
}: MagneticIndexStageProps) {
  const [hoveredWork, setHoveredWork] = useState<WorkItem | null>(null);
  const loupeRef = useRef<HTMLDivElement | null>(null);
  const posRef = useRef({ x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, active: false });

  // Spring-physics velocity-tilting floating optical loupe on desktop hover
  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!finePointer) return;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const p = posRef.current;
      const pad = 26;
      const w = 310;
      const h = 230;
      let tx = e.clientX + pad;
      let ty = e.clientY - h * 0.45;
      if (tx + w > window.innerWidth - 20) tx = e.clientX - w - pad;
      if (ty < 76) ty = 76;
      if (ty + h > window.innerHeight - 96) ty = window.innerHeight - h - 96;
      p.tx = tx;
      p.ty = ty;
      if (!p.active) {
        p.x = tx;
        p.y = ty;
        p.active = true;
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    let rafId = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.032);
      last = now;
      const p = posRef.current;
      const k = 150;
      const c = 18;
      p.vx += ((p.tx - p.x) * k - p.vx * c) * dt;
      p.vy += ((p.ty - p.y) * k - p.vy * c) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const rot = Math.max(-7, Math.min(7, p.vx * 0.008));
      const skew = Math.max(-4, Math.min(4, p.vy * 0.004));
      if (loupeRef.current) {
        loupeRef.current.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) skewY(${skew.toFixed(2)}deg)`;
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  const handleEnter = (work: WorkItem) => {
    setHoveredWork(work);
    onHoverWork(work);
    soundEngine.playTick(1.12);
  };

  const handleLeave = () => {
    setHoveredWork(null);
    onHoverWork(null);
  };

  return (
    <div
      data-testid="magnetic-index-stage"
      className="thin-scroll relative h-full w-full overflow-y-auto overflow-x-hidden px-4 pt-[84px] pb-[112px] sm:px-8 lg:px-14"
    >
      <div className="mx-auto max-w-[1260px]">
        {/* Compact archival ledger header */}
        <div
          className="mb-3 flex items-center justify-between px-3 pb-2.5 text-[10px] font-archival uppercase tracking-[0.16em] hairline-b"
          style={{ color: 'var(--ink-faint)' }}
        >
          <span>
            {lang === 'zh'
              ? `完整磁吸作品目录 · 当前显示 ${works.length} 件`
              : `MAGNETIC ARCHIVAL INDEX · ${works.length} EXHIBITS`}
          </span>
          <span className="hidden sm:inline">
            {lang === 'zh' ? '点击检视详情 · 右侧直达外链' : 'CLICK TO INSPECT · DIRECT LINKS'}
          </span>
        </div>

        {works.length === 0 ? (
          <div
            className="py-24 text-center font-display text-2xl"
            style={{ color: 'var(--ink-muted)' }}
          >
            {lang === 'zh' ? '当前筛选条件下暂无匹配作品' : 'No works match the current filter.'}
          </div>
        ) : (
          <div className="divide-y divide-[var(--rule)]">
            {works.map((work) => {
              const isArchive = work.status === 'archive';
              const isSite = work.status === 'site';
              const catMeta = CATEGORY_META[work.category];

              return (
                <div
                  key={work.id}
                  data-testid={`index-row-${work.slug}`}
                  data-cursor="plate"
                  role="button"
                  tabIndex={0}
                  onMouseEnter={() => handleEnter(work)}
                  onMouseLeave={handleLeave}
                  onClick={() => {
                    soundEngine.playOpen();
                    onSelectWork(work);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      soundEngine.playOpen();
                      onSelectWork(work);
                    }
                  }}
                  className="group grid grid-cols-12 items-center gap-3 px-3 py-3.5 transition-all duration-200 hover:bg-[var(--bg-subtle)] hover:pl-5 cursor-pointer"
                >
                  {/* Catalog No. */}
                  <div
                    className="col-span-2 sm:col-span-1 font-archival text-[11px] tracking-[0.12em]"
                    style={{ color: 'var(--ink-faint)' }}
                  >
                    {work.catalogNumber}
                  </div>

                  {/* Mobile miniature thumbnail */}
                  <div className="col-span-10 sm:col-span-5 flex items-center gap-3 min-w-0">
                    <div className="h-10 w-16 shrink-0 overflow-hidden rounded-[6px] hairline-all sm:hidden">
                      <WorkVisual work={work} compact />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="truncate font-display text-[1.2rem] sm:text-[1.35rem] leading-tight transition-colors group-hover:text-[var(--accent)]"
                          style={{ color: 'var(--ink)' }}
                        >
                          {work.title[lang]}
                        </span>
                        {work.stars && work.stars > 0 && (
                          <span
                            className="inline-flex items-center gap-0.5 font-archival text-[10px] shrink-0"
                            style={{ color: 'var(--accent)' }}
                          >
                            <Star className="h-2.5 w-2.5 fill-current" />
                            {work.stars}
                          </span>
                        )}
                      </div>
                      <p
                        className="truncate text-[12px] mt-0.5"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {work.subtitle[lang]}
                      </p>
                    </div>
                  </div>

                  {/* Category + Tech */}
                  <div className="hidden md:flex md:col-span-3 items-center gap-2 min-w-0">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-archival uppercase tracking-[0.12em] hairline-all shrink-0"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {catMeta.label[lang]}
                    </span>
                    <span
                      className="truncate font-archival text-[10.5px]"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      {work.tech.slice(0, 2).join(' · ')}
                    </span>
                  </div>

                  {/* Status + Year */}
                  <div className="hidden sm:flex sm:col-span-3 md:col-span-1 items-center gap-1.5 font-archival text-[10.5px] uppercase tracking-[0.12em]">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: isArchive
                          ? 'var(--archive-dot)'
                          : isSite
                            ? 'var(--site-dot)'
                            : 'var(--live-dot)',
                      }}
                    />
                    <span style={{ color: isArchive ? 'var(--ink-faint)' : 'var(--ink-muted)' }}>
                      {isArchive ? 'ARC' : isSite ? 'SITE' : 'LIVE'}
                    </span>
                  </div>

                  {/* Direct Action Links */}
                  <div className="hidden sm:flex sm:col-span-3 md:col-span-2 items-center justify-end gap-2">
                    {!isArchive && (
                      <a
                        href={work.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-cursor="open"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-archival text-[10px] uppercase tracking-[0.12em] hairline-all transition-colors hover:bg-[var(--ink)] hover:text-[var(--bg)]"
                        style={{ color: 'var(--ink)' }}
                      >
                        <span>LIVE</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </a>
                    )}
                    <a
                      href={work.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-cursor="open"
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`${work.title[lang]} GitHub`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full hairline-all transition-colors hover:bg-[var(--ink)] hover:text-[var(--bg)]"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      <Github className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Spring-Physics Floating Optical Loupe Preview */}
      <div
        ref={loupeRef}
        aria-hidden="true"
        className={`pointer-events-none fixed left-0 top-0 z-30 hidden w-[310px] overflow-hidden rounded-[12px] border backdrop-blur-md transition-opacity duration-200 will-change-transform lg:block ${
          hoveredWork ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          backgroundColor: 'var(--bg-plate)',
          borderColor: 'var(--rule-strong)',
          boxShadow: 'var(--shadow-plate-lifted)',
        }}
      >
        {hoveredWork && (
          <>
            <WorkVisual work={hoveredWork} compact priority />
            <div className="flex items-center justify-between px-3 py-2 text-[10px] font-archival uppercase tracking-[0.14em]">
              <span className="truncate" style={{ color: 'var(--ink)' }}>
                {hoveredWork.title[lang]}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {hoveredWork.palette.map((hex) => (
                  <span
                    key={hex}
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
