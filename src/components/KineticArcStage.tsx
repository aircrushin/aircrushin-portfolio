import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { ArrowUpRight, Github, Sparkles, Star } from 'lucide-react';
import { CATEGORY_META, type WorkItem } from '../data/works';
import { soundEngine } from '../physics/sound';
import type { FieldImpulse } from './ReactiveFieldCanvas';
import { WorkVisual } from './WorkVisual';

export interface KineticArcHandle {
  stepBy: (delta: number) => void;
  spinRandom: () => void;
}

interface KineticArcStageProps {
  works: WorkItem[];
  lang: 'zh' | 'en';
  onSelectWork: (work: WorkItem) => void;
  onFocusWork: (work: WorkItem | null) => void;
  onInteract: () => void;
  impulseRef: React.MutableRefObject<FieldImpulse | null>;
}

export const KineticArcStage = forwardRef<KineticArcHandle, KineticArcStageProps>(
  function KineticArcStage({ works, lang, onSelectWork, onFocusWork, onInteract, impulseRef }, ref) {
    const stageRef = useRef<HTMLDivElement | null>(null);
    const cardElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
    const imgElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
    const worksRef = useRef<WorkItem[]>(works);
    worksRef.current = works;

    const [activeIdx, setActiveIdx] = useState(0);
    const activeIdxRef = useRef(0);

    // Continuous floating-point physics state for the orbital 3D ribbon
    const physRef = useRef({
      pos: 0,
      vel: 0,
      targetPos: null as number | null,
      dragging: false,
      pointerId: -1,
      startX: 0,
      lastX: 0,
      lastTime: 0,
      dragDist: 0,
      smoothVel: 0,
      hoverTiltX: 0,
      hoverTiltY: 0,
      glareX: 50,
      glareY: 50,
      hoveringActive: false,
    });

    // Clamp position when filter set, order, or curation flags change
    const worksKey = works.map((w) => `${w.id}:${w.featured ? 1 : 0}:${w.status}`).join('|');
    useEffect(() => {
      const maxIdx = Math.max(0, works.length - 1);
      if (physRef.current.pos > maxIdx || physRef.current.pos < 0) {
        physRef.current.pos = 0;
        physRef.current.vel = 0;
        physRef.current.targetPos = 0;
      }
      const idx = Math.min(maxIdx, Math.max(0, Math.round(physRef.current.pos)));
      activeIdxRef.current = idx;
      setActiveIdx(idx);
      onFocusWork(works[idx] ?? null);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [worksKey]);

    useImperativeHandle(ref, () => ({
      stepBy(delta: number) {
        onInteract();
        const len = worksRef.current.length;
        if (len === 0) return;
        const base = physRef.current.targetPos ?? Math.round(physRef.current.pos);
        const next = len >= 5 ? base + delta : Math.max(0, Math.min(len - 1, base + delta));
        physRef.current.targetPos = next;
        soundEngine.playTick(delta > 0 ? 1.08 : 0.94);
      },
      spinRandom() {
        onInteract();
        const len = worksRef.current.length;
        if (len <= 1) return;
        const steps = 3 + Math.floor(Math.random() * Math.max(2, Math.min(7, len - 1)));
        const dir = Math.random() > 0.5 ? 1 : -1;
        const base = Math.round(physRef.current.pos);
        const target = len >= 5 ? base + dir * steps : Math.floor(Math.random() * len);
        physRef.current.targetPos = target;
        physRef.current.vel += dir * 6.4;
        soundEngine.playWhoosh();
        impulseRef.current = {
          x: window.innerWidth * 0.5,
          y: window.innerHeight * 0.45,
          vx: dir * 240,
          vy: 0,
          strength: 0.95,
        };
      },
    }));

    // Keyboard left/right navigation
    useEffect(() => {
      const onKey = (e: KeyboardEvent) => {
        if (document.querySelector('[role="dialog"]')) return;
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        const len = worksRef.current.length;
        if (len === 0) return;
        if (e.key === 'ArrowRight') {
          const base = physRef.current.targetPos ?? Math.round(physRef.current.pos);
          const next = len >= 5 ? base + 1 : Math.min(len - 1, base + 1);
          physRef.current.targetPos = next;
          soundEngine.playTick(1.06);
        } else if (e.key === 'ArrowLeft') {
          const base = physRef.current.targetPos ?? Math.round(physRef.current.pos);
          const next = len >= 5 ? base - 1 : Math.max(0, base - 1);
          physRef.current.targetPos = next;
          soundEngine.playTick(0.94);
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, []);

    // Wheel inertia drive
    useEffect(() => {
      const stage = stageRef.current;
      if (!stage) return;
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        onInteract();
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        physRef.current.targetPos = null;
        physRef.current.vel += delta * 0.011;
      };
      stage.addEventListener('wheel', onWheel, { passive: false });
      return () => stage.removeEventListener('wheel', onWheel);
    }, [onInteract]);

    // 60/120fps orbital 3D ribbon physics loop
    useEffect(() => {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let rafId = 0;
      let lastTime = performance.now();

      const tick = (now: number) => {
        const dt = Math.min((now - lastTime) / 1000, 0.032);
        lastTime = now;

        const p = physRef.current;
        const list = worksRef.current;
        const len = list.length;
        const maxIdx = Math.max(0, len - 1);
        const loopable = len >= 5;

        if (!p.dragging) {
          if (p.targetPos !== null) {
            const k = 78;
            const c = 13.5;
            p.vel += ((p.targetPos - p.pos) * k - p.vel * c) * dt;
            p.pos += p.vel * dt;
            if (Math.abs(p.targetPos - p.pos) < 0.004 && Math.abs(p.vel) < 0.02) {
              p.pos = p.targetPos;
              p.vel = 0;
              p.targetPos = null;
            }
          } else {
            // Viscous friction + magnetic detent snap to nearest integer slot
            p.vel *= Math.exp(-4.6 * dt);
            p.pos += p.vel * dt;

            if (!loopable) {
              if (p.pos < 0) {
                p.vel += -p.pos * 64 * dt;
                p.vel *= Math.exp(-6 * dt);
              } else if (p.pos > maxIdx) {
                p.vel += (maxIdx - p.pos) * 64 * dt;
                p.vel *= Math.exp(-6 * dt);
              }
            }

            // Gentle detent spring pulls toward nearest plate once slow
            if (Math.abs(p.vel) < 1.35 && (loopable || (p.pos >= -0.05 && p.pos <= maxIdx + 0.05))) {
              const nearest = loopable ? Math.round(p.pos) : Math.max(0, Math.min(maxIdx, Math.round(p.pos)));
              const snapAccel = (nearest - p.pos) * 44 - p.vel * 9.5;
              p.vel += snapAccel * dt;
              if (Math.abs(nearest - p.pos) < 0.002 && Math.abs(p.vel) < 0.015) {
                p.pos = nearest;
                p.vel = 0;
              }
            }
          }
        }

        // Update focused index (wrapped cleanly when looping)
        const rounded = len === 0
          ? 0
          : loopable
            ? ((Math.round(p.pos) % len) + len) % len
            : Math.max(0, Math.min(maxIdx, Math.round(p.pos)));
        if (rounded !== activeIdxRef.current) {
          activeIdxRef.current = rounded;
          setActiveIdx(rounded);
          soundEngine.playTick(1 + Math.min(0.2, Math.abs(p.vel) * 0.03));
          if (list[rounded]) onFocusWork(list[rounded]);
        }

        const vw = window.innerWidth;
        const isMobile = vw < 768;
        const cardW = isMobile ? Math.min(324, vw - 44) : Math.min(540, vw * 0.39);
        const spacing = isMobile ? cardW * 0.9 : cardW * 0.86;
        const velSkew = reducedMotion ? 0 : Math.max(-11, Math.min(11, -p.vel * 1.35));

        for (let i = 0; i < len; i++) {
          const work = list[i];
          const el = cardElsRef.current.get(work.id);
          if (!el) continue;
          let dist = i - p.pos;
          if (loopable) {
            dist = ((dist % len) + len + len / 2) % len - len / 2;
          }
          const absDist = Math.abs(dist);

          if (absDist > 4.2) {
            el.style.visibility = 'hidden';
            continue;
          }
          el.style.visibility = 'visible';

          // Cylindrical 3D arc projection
          const x = dist * spacing;
          const z = -Math.pow(absDist, 1.38) * (isMobile ? 145 : 220);
          const rotY = Math.max(-54, Math.min(54, -dist * (isMobile ? 22 : 24) + velSkew));
          const yArc = Math.pow(absDist, 1.6) * (isMobile ? 12 : 18);
          const scale = Math.max(0.62, 1 - absDist * 0.12);
          const opacity = Math.max(0, 1 - Math.max(0, absDist - 0.8) * 0.34);
          const isCenter = absDist < 0.45;
          const tiltX = isCenter && p.hoveringActive ? p.hoverTiltX : 0;
          const tiltY = isCenter && p.hoveringActive ? p.hoverTiltY : 0;

          el.style.width = `${cardW}px`;
          el.style.transform = `translate3d(${x.toFixed(2)}px, ${yArc.toFixed(2)}px, ${z.toFixed(2)}px) translate(-50%, -50%) rotateY(${(rotY + tiltY).toFixed(2)}deg) rotateX(${tiltX.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
          el.style.opacity = opacity.toFixed(3);
          el.style.zIndex = String(Math.round(100 - absDist * 18));
          el.style.setProperty('--glare-x', `${p.glareX.toFixed(1)}%`);
          el.style.setProperty('--glare-y', `${p.glareY.toFixed(1)}%`);
          el.style.setProperty('--glare-o', isCenter && p.hoveringActive ? '1' : '0');

          // Inner image velocity parallax
          const inner = imgElsRef.current.get(work.id);
          if (inner && !reducedMotion) {
            const px = Math.max(-18, Math.min(18, -dist * 10 - p.vel * 2.2));
            inner.style.transform = `translate3d(${px.toFixed(2)}px, 0, 0) scale(1.06)`;
          }
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
      return () => window.cancelAnimationFrame(rafId);
    }, [onFocusWork]);

    // Pointer drag / swipe handling
    useEffect(() => {
      const onMove = (e: PointerEvent) => {
        const p = physRef.current;
        if (!p.dragging || e.pointerId !== p.pointerId) return;
        const now = performance.now();
        const dt = Math.max(0.004, (now - p.lastTime) / 1000);
        const dx = e.clientX - p.lastX;
        p.dragDist += Math.abs(dx);
        p.lastX = e.clientX;
        p.lastTime = now;

        const vw = window.innerWidth;
        const stepPx = vw < 768 ? Math.min(316, vw - 52) * 0.9 : Math.min(540, vw * 0.39) * 0.86;
        const dIdx = -dx / Math.max(180, stepPx);
        p.pos += dIdx;
        const instVel = dIdx / dt;
        p.smoothVel = p.smoothVel * 0.6 + instVel * 0.4;
      };

      const onUp = (e: PointerEvent) => {
        const p = physRef.current;
        if (!p.dragging || e.pointerId !== p.pointerId) return;
        p.dragging = false;
        p.pointerId = -1;
        p.vel = Math.max(-14, Math.min(14, p.smoothVel * 0.58));
        if (Math.abs(p.vel) > 2.2) {
          impulseRef.current = {
            x: e.clientX,
            y: e.clientY,
            vx: -p.vel * 85,
            vy: 0,
            strength: Math.min(1, Math.abs(p.vel) / 9),
          };
        }
      };

      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerup', onUp, { passive: true });
      window.addEventListener('pointercancel', onUp, { passive: true });
      return () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };
    }, [impulseRef]);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('a, button')) return;
      onInteract();
      const p = physRef.current;
      p.dragging = true;
      p.pointerId = e.pointerId;
      p.targetPos = null;
      p.startX = e.clientX;
      p.lastX = e.clientX;
      p.lastTime = performance.now();
      p.dragDist = 0;
      p.smoothVel = 0;
      p.vel = 0;
    };

    const activeWork = works[activeIdx] ?? works[0];

    return (
      <div
        ref={stageRef}
        data-testid="kinetic-arc-stage"
        onPointerDown={handlePointerDown}
        className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden select-none touch-none"
      >
        {/* 3D Perspective Orbital Deck */}
        <div
          className="relative w-full flex-1"
          style={{ perspective: '1450px', perspectiveOrigin: '50% 48%' }}
        >
          <div
            className="absolute inset-x-0 top-[52%] sm:top-[48%]"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {works.map((work, idx) => {
              const isArchive = work.status === 'archive';
              const isSite = work.status === 'site';
              const isCenter = idx === activeIdx;

              return (
                <div
                  key={work.id}
                  ref={(node) => {
                    if (node) cardElsRef.current.set(work.id, node);
                    else cardElsRef.current.delete(work.id);
                  }}
                  data-testid={`arc-plate-${work.slug}`}
                  data-cursor="plate"
                  role="button"
                  tabIndex={isCenter ? 0 : -1}
                  onClick={() => {
                    if (physRef.current.dragDist > 8) return;
                    if (idx === activeIdxRef.current) {
                      soundEngine.playOpen();
                      onSelectWork(work);
                    } else {
                      const len = worksRef.current.length;
                      let d = idx - physRef.current.pos;
                      if (len >= 5) {
                        d = ((d % len) + len + len / 2) % len - len / 2;
                      }
                      physRef.current.targetPos = Math.round(physRef.current.pos + d);
                      soundEngine.playTick(1.05);
                    }
                  }}
                  onPointerMove={(e) => {
                    if (!isCenter || e.pointerType !== 'mouse') return;
                    const el = cardElsRef.current.get(work.id);
                    if (!el) return;
                    const rect = el.getBoundingClientRect();
                    const rx = (e.clientX - rect.left) / Math.max(1, rect.width);
                    const ry = (e.clientY - rect.top) / Math.max(1, rect.height);
                    physRef.current.hoverTiltY = (rx - 0.5) * 14;
                    physRef.current.hoverTiltX = -(ry - 0.5) * 12;
                    physRef.current.glareX = rx * 100;
                    physRef.current.glareY = ry * 100;
                    physRef.current.hoveringActive = true;
                  }}
                  onPointerLeave={() => {
                    physRef.current.hoveringActive = false;
                    physRef.current.hoverTiltX = 0;
                    physRef.current.hoverTiltY = 0;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      soundEngine.playOpen();
                      onSelectWork(work);
                    }
                  }}
                  className={`absolute left-1/2 top-0 overflow-hidden rounded-[16px] backdrop-blur-md will-change-transform ${
                    isArchive ? 'border border-dashed' : 'border'
                  }`}
                  style={{
                    backgroundColor: isArchive ? 'var(--bg-plate-archive)' : 'var(--bg-plate)',
                    borderColor: isCenter ? 'var(--rule-strong)' : 'var(--rule)',
                    boxShadow: isCenter ? 'var(--shadow-plate-lifted)' : 'var(--shadow-plate)',
                  }}
                >
                  <div
                    className="flex items-center justify-between px-3.5 py-2 text-[10px] font-archival uppercase tracking-[0.15em] hairline-b"
                    style={{ color: 'var(--ink-faint)' }}
                  >
                    <div className="flex items-center gap-2">
                      <span style={{ color: 'var(--ink)' }}>
                        {work.plateNumber ?? `CAT. ${work.catalogNumber}`}
                      </span>
                      <span className="opacity-40">/</span>
                      <span>{CATEGORY_META[work.category].label[lang]}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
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
                    </div>
                  </div>

                  <div className="relative overflow-hidden">
                    <div
                      ref={(node) => {
                        if (node) imgElsRef.current.set(work.id, node);
                        else imgElsRef.current.delete(work.id);
                      }}
                      className="will-change-transform"
                    >
                      <WorkVisual work={work} priority={idx < 4} />
                    </div>
                    <div
                      aria-hidden="true"
                      className="plate-specular pointer-events-none absolute inset-0"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Active Exhibit Floating Caption Dock (above bottom HUD) */}
        {activeWork && (
          <div className="pointer-events-auto relative z-20 mb-[86px] sm:mb-[92px] w-full max-w-[620px] px-4 text-center">
            <div className="flex items-center justify-center gap-2.5 text-[10.5px] font-archival uppercase tracking-[0.16em]" style={{ color: 'var(--ink-faint)' }}>
              <span>
                {String(activeIdx + 1).padStart(2, '0')} / {String(works.length).padStart(2, '0')}
              </span>
              <span>·</span>
              <span>{activeWork.year}</span>
              {activeWork.stars && activeWork.stars > 0 && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1" style={{ color: 'var(--accent)' }}>
                    <Star className="h-3 w-3 fill-current" />
                    {activeWork.stars}
                  </span>
                </>
              )}
            </div>

            <h1
              data-testid="arc-active-title"
              className="mt-1 font-display text-[1.75rem] sm:text-[2.35rem] font-normal leading-tight tracking-tight"
              style={{ color: 'var(--ink)' }}
            >
              {activeWork.title[lang]}
            </h1>
            <p
              className="mx-auto mt-1 max-w-[460px] truncate text-[12.5px] sm:text-[13.5px]"
              style={{ color: 'var(--ink-muted)' }}
            >
              {activeWork.subtitle[lang]}
            </p>

            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playOpen();
                  onSelectWork(activeWork);
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11.5px] font-archival uppercase tracking-[0.11em] hud-glass transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
                style={{ color: 'var(--ink)' }}
              >
                <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                <span>{lang === 'zh' ? '检视详情' : 'Inspect'}</span>
              </button>

              {activeWork.status !== 'archive' ? (
                <a
                  href={activeWork.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11.5px] font-archival uppercase tracking-[0.11em] transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
                >
                  <span>{lang === 'zh' ? '在线体验' : 'Visit Live'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              ) : (
                <a
                  href={activeWork.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11.5px] font-archival uppercase tracking-[0.11em] transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
                >
                  <Github className="h-3.5 w-3.5" />
                  <span>{lang === 'zh' ? '归档源码' : 'GitHub Archive'}</span>
                </a>
              )}

              {activeWork.status !== 'archive' && (
                <a
                  href={activeWork.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="GitHub"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full hud-glass transition-colors hover:border-[var(--rule-strong)]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <Github className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
);
