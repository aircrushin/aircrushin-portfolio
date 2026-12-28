import { useEffect, useRef, useState } from 'react';
import type { WorkItem } from '../data/works';
import { WorkVisual } from './WorkVisual';

interface FloatingPreviewProps {
  work: WorkItem | null;
  lang: 'zh' | 'en';
}

export function FloatingPreview({ work, lang }: FloatingPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const targetPos = useRef({ x: -400, y: -400 });
  const currentPos = useRef({ x: -400, y: -400 });
  const [lastWork, setLastWork] = useState<WorkItem | null>(work);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (work) {
      setLastWork(work);
    }
  }, [work]);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine) and (min-width: 1024px)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setEnabled(finePointer.matches && !reducedMotion.matches);
    update();
    finePointer.addEventListener('change', update);
    reducedMotion.addEventListener('change', update);
    return () => {
      finePointer.removeEventListener('change', update);
      reducedMotion.removeEventListener('change', update);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const onPointerMove = (e: PointerEvent) => {
      // Keep floating frame comfortably within viewport bounds
      const frameW = 360;
      const frameH = 264;
      const offsetX = 28;
      const offsetY = -frameH * 0.48;
      let x = e.clientX + offsetX;
      let y = e.clientY + offsetY;

      if (x + frameW + 24 > window.innerWidth) {
        x = e.clientX - frameW - 28;
      }
      y = Math.max(82, Math.min(window.innerHeight - frameH - 24, y));

      targetPos.current = { x, y };
      if (currentPos.current.x < -200) {
        currentPos.current = { x, y };
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId = 0;
    const tick = () => {
      const el = containerRef.current;
      if (el) {
        const dx = targetPos.current.x - currentPos.current.x;
        const dy = targetPos.current.y - currentPos.current.y;
        currentPos.current.x += dx * 0.14;
        currentPos.current.y += dy * 0.14;
        const tilt = Math.max(-3.5, Math.min(3.5, dx * 0.045));
        el.style.transform = `translate3d(${currentPos.current.x.toFixed(1)}px, ${currentPos.current.y.toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [enabled]);

  if (!enabled || !lastWork) return null;

  const visible = work !== null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none fixed top-0 left-0 z-40 hidden w-[360px] will-change-transform lg:block transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div
        className="overflow-hidden hairline-all backdrop-blur-md"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          boxShadow: 'var(--shadow-float)',
        }}
      >
        <WorkVisual work={lastWork} compact />
        <div
          className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-[10.5px] font-archival uppercase tracking-[0.14em] hairline-t"
          style={{ color: 'var(--ink-muted)' }}
        >
          <span className="truncate">
            CAT. {lastWork.catalogNumber} · {lastWork.title[lang]}
          </span>
          <span className="shrink-0 flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor:
                  lastWork.status === 'live' ? 'var(--live-dot)' : 'var(--archive-dot)',
              }}
            />
            {lastWork.status === 'live' ? 'LIVE' : 'ARCHIVE'}
          </span>
        </div>
      </div>
    </div>
  );
}
