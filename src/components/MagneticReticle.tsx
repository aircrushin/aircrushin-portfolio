import { useEffect, useRef, useState } from 'react';

type CursorMode = 'default' | 'plate' | 'grabbing' | 'pan' | 'action' | 'open';

const MODE_LABELS: Record<CursorMode, string> = {
  default: '',
  plate: 'DRAG · VIEW',
  grabbing: 'FLING',
  pan: 'PAN',
  action: '',
  open: 'OPEN ↗',
};

export function MagneticReticle() {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    setActive(true);
    document.documentElement.classList.add('has-magnetic-reticle');

    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.5;
    let x = targetX;
    let y = targetY;
    let vx = 0;
    let vy = 0;
    let visible = false;
    let isDown = false;
    let currentMode: CursorMode = 'default';

    const resolveMode = (target: EventTarget | null): CursorMode => {
      if (!(target instanceof Element)) return 'default';
      if (document.body.dataset.draggingPlate === 'true') return 'grabbing';
      const cursorEl = target.closest('[data-cursor]') as HTMLElement | null;
      if (cursorEl) {
        const val = cursorEl.dataset.cursor as CursorMode | undefined;
        if (val && val in MODE_LABELS) return val;
      }
      if (target.closest('a[target="_blank"]')) return 'open';
      if (target.closest('button, a, input')) return 'action';
      return 'default';
    };

    const updateModeDom = (mode: CursorMode) => {
      if (mode === currentMode) return;
      currentMode = mode;
      const outer = outerRef.current;
      const label = labelRef.current;
      if (!outer || !label) return;
      outer.dataset.mode = mode;
      label.textContent = MODE_LABELS[mode];
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        x = targetX;
        y = targetY;
        visible = true;
      }
      updateModeDom(resolveMode(e.target));
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      isDown = true;
      updateModeDom(resolveMode(e.target));
    };

    const onUp = (e: PointerEvent) => {
      isDown = false;
      window.setTimeout(() => {
        const hit = document.elementFromPoint(e.clientX, e.clientY);
        updateModeDom(resolveMode(hit));
      }, 40);
    };

    const onLeave = () => {
      visible = false;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.032);
      lastTime = now;

      if (document.body.dataset.draggingPlate === 'true') {
        updateModeDom('grabbing');
      }

      // Semi-implicit Euler spring for outer optical reticle
      const stiffness = 280;
      const damping = 26;
      const ax = (targetX - x) * stiffness - vx * damping;
      const ay = (targetY - y) * stiffness - vy * damping;
      vx += ax * dt;
      vy += ay * dt;
      x += vx * dt;
      y += vy * dt;

      const speed = Math.hypot(vx, vy);
      const stretch = Math.min(0.32, speed / 2600);
      const angle = speed > 18 ? Math.atan2(vy, vx) * (180 / Math.PI) : 0;
      const pressScale = isDown ? 0.86 : 1;

      const outer = outerRef.current;
      const dot = dotRef.current;
      if (outer && dot) {
        const opacity = visible ? '1' : '0';
        outer.style.opacity = opacity;
        dot.style.opacity = opacity;

        const hasPill = currentMode === 'plate' || currentMode === 'grabbing' || currentMode === 'open' || currentMode === 'pan';
        if (hasPill) {
          outer.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%) scale(${pressScale})`;
        } else {
          const sx = (1 + stretch) * pressScale;
          const sy = (1 - stretch * 0.45) * pressScale;
          outer.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${angle.toFixed(1)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
        }
        dot.style.transform = `translate3d(${targetX.toFixed(2)}px, ${targetY.toFixed(2)}px, 0) translate(-50%, -50%)`;
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.documentElement.classList.remove('has-magnetic-reticle');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  if (!active) return null;

  return (
    <>
      <div
        ref={outerRef}
        data-mode="default"
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[90] flex items-center justify-center rounded-full border transition-[width,height,background-color,border-color] duration-200 ease-out will-change-transform [&[data-mode=default]]:h-8 [&[data-mode=default]]:w-8 [&[data-mode=default]]:border-[var(--rule-strong)] [&[data-mode=default]]:bg-transparent [&[data-mode=action]]:h-11 [&[data-mode=action]]:w-11 [&[data-mode=action]]:border-[var(--accent)] [&[data-mode=action]]:bg-[var(--accent-soft)] [&[data-mode=plate]]:h-7 [&[data-mode=plate]]:w-auto [&[data-mode=plate]]:px-2.5 [&[data-mode=plate]]:border-[var(--rule-strong)] [&[data-mode=plate]]:bg-[var(--bg-hud-solid)] [&[data-mode=grabbing]]:h-7 [&[data-mode=grabbing]]:w-auto [&[data-mode=grabbing]]:px-3 [&[data-mode=grabbing]]:border-[var(--accent)] [&[data-mode=grabbing]]:bg-[var(--accent)] [&[data-mode=open]]:h-7 [&[data-mode=open]]:w-auto [&[data-mode=open]]:px-2.5 [&[data-mode=open]]:border-[var(--ink)] [&[data-mode=open]]:bg-[var(--ink)] [&[data-mode=pan]]:h-7 [&[data-mode=pan]]:w-auto [&[data-mode=pan]]:px-2.5 [&[data-mode=pan]]:border-[var(--rule-strong)] [&[data-mode=pan]]:bg-[var(--bg-hud-solid)]"
        style={{ opacity: 0 }}
      >
        <span
          ref={labelRef}
          className="font-archival text-[9px] font-medium tracking-[0.16em] uppercase whitespace-nowrap [div[data-mode=grabbing]>&]:text-[#fbf9f4] [div[data-mode=open]>&]:text-[var(--bg)]"
        />
      </div>
      <div
        ref={dotRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[91] h-1.5 w-1.5 rounded-full will-change-transform"
        style={{ backgroundColor: 'var(--accent)', opacity: 0 }}
      />
    </>
  );
}
