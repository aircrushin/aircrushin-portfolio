import { useEffect, useRef } from 'react';

export interface FieldImpulse {
  x: number;
  y: number;
  vx: number;
  vy: number;
  strength: number;
}

interface ReactiveFieldCanvasProps {
  palette: [string, string, string];
  theme: 'paper' | 'nocturne';
  impulseRef?: React.MutableRefObject<FieldImpulse | null>;
  cameraOffsetRef?: React.MutableRefObject<{ x: number; y: number; zoom: number }>;
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function ReactiveFieldCanvas({
  palette,
  theme,
  impulseRef,
  cameraOffsetRef,
}: ReactiveFieldCanvasProps) {
  const diffuseRef = useRef<HTMLCanvasElement | null>(null);
  const opticalRef = useRef<HTMLCanvasElement | null>(null);

  const targetColorsRef = useRef<[RGB, RGB, RGB]>([
    hexToRgb(palette[0]),
    hexToRgb(palette[1]),
    hexToRgb(palette[2]),
  ]);
  const themeRef = useRef(theme);

  useEffect(() => {
    targetColorsRef.current = [
      hexToRgb(palette[0]),
      hexToRgb(palette[1]),
      hexToRgb(palette[2]),
    ];
  }, [palette]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const diffuseCanvas = diffuseRef.current;
    const opticalCanvas = opticalRef.current;
    if (!diffuseCanvas || !opticalCanvas) return;
    const dCtx = diffuseCanvas.getContext('2d', { alpha: true });
    const oCtx = opticalCanvas.getContext('2d', { alpha: true });
    if (!dCtx || !oCtx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const currentColors: [RGB, RGB, RGB] = [
      { ...targetColorsRef.current[0] },
      { ...targetColorsRef.current[1] },
      { ...targetColorsRef.current[2] },
    ];

    let ptrX = width * 0.5;
    let ptrY = height * 0.45;
    let smoothPtrX = ptrX;
    let smoothPtrY = ptrY;
    let ptrVx = 0;
    let ptrVy = 0;
    let lastPtrX = ptrX;
    let lastPtrY = ptrY;

    // Spring-damped kinetic plume following pointer inertia
    let plumeX = width * 0.5;
    let plumeY = height * 0.5;
    let plumeVx = 0;
    let plumeVy = 0;

    // Suspended darkroom photon/dust motes
    const moteCount = reducedMotion ? 0 : 42;
    const motes: Mote[] = Array.from({ length: moteCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.5) * 14,
      radius: 0.9 + (i % 4) * 0.48,
      alpha: 0.14 + (i % 5) * 0.055,
      phase: Math.random() * Math.PI * 2,
    }));

    const ripples: Ripple[] = [];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Low-res diffuse canvas for silky optical diffusion
      diffuseCanvas.width = Math.max(1, Math.floor(width * 0.42));
      diffuseCanvas.height = Math.max(1, Math.floor(height * 0.42));
      // Sharp DPR optical canvas for calibrated darkroom grid & motes
      opticalCanvas.width = Math.max(1, Math.floor(width * dpr));
      opticalCanvas.height = Math.max(1, Math.floor(height * dpr));
      oCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const onPointerMove = (e: PointerEvent) => {
      ptrVx = e.clientX - lastPtrX;
      ptrVy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      ptrX = e.clientX;
      ptrY = e.clientY;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const draw = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.032);
      lastTime = now;
      const isDark = themeRef.current === 'nocturne';

      if (!reducedMotion) {
        elapsed += dt * 0.65;
      }

      // Check external physics impulse (e.g. plate throw or scatter burst)
      if (impulseRef?.current) {
        const imp = impulseRef.current;
        plumeVx += imp.vx * 0.35;
        plumeVy += imp.vy * 0.35;
        if (!reducedMotion) {
          ripples.push({
            x: imp.x,
            y: imp.y,
            r: 24,
            maxR: 280 + imp.strength * 220,
            alpha: Math.min(0.45, 0.22 + imp.strength * 0.16),
          });
          for (const m of motes) {
            const dx = m.x - imp.x;
            const dy = m.y - imp.y;
            const dist = Math.hypot(dx, dy) + 1;
            if (dist < 420) {
              const push = ((1 - dist / 420) * 240 * imp.strength);
              m.vx += (dx / dist) * push + imp.vx * 0.14;
              m.vy += (dy / dist) * push + imp.vy * 0.14;
            }
          }
        }
        impulseRef.current = null;
      }

      // Smooth palette color lerp
      const colorEase = reducedMotion ? 0.16 : 1 - Math.exp(-3.2 * dt);
      for (let i = 0; i < 3; i++) {
        currentColors[i].r = lerp(currentColors[i].r, targetColorsRef.current[i].r, colorEase);
        currentColors[i].g = lerp(currentColors[i].g, targetColorsRef.current[i].g, colorEase);
        currentColors[i].b = lerp(currentColors[i].b, targetColorsRef.current[i].b, colorEase);
      }

      smoothPtrX = lerp(smoothPtrX, ptrX, 1 - Math.exp(-5 * dt));
      smoothPtrY = lerp(smoothPtrY, ptrY, 1 - Math.exp(-5 * dt));
      ptrVx *= Math.exp(-10 * dt);
      ptrVy *= Math.exp(-10 * dt);

      // Spring-physics plume chasing pointer
      const k = 14;
      const c = 5.4;
      plumeVx += ((ptrX - plumeX) * k - plumeVx * c) * dt;
      plumeVy += ((ptrY - plumeY) * k - plumeVy * c) * dt;
      plumeX += plumeVx * dt;
      plumeY += plumeVy * dt;

      // 1. Render velvety reactive diffuse light field
      const cw = diffuseCanvas.width;
      const ch = diffuseCanvas.height;
      const scaleX = cw / Math.max(1, width);
      const scaleY = ch / Math.max(1, height);
      const maxDim = Math.max(cw, ch);
      const ptrSpeed = Math.min(1, Math.hypot(ptrVx, ptrVy) / 48);

      dCtx.clearRect(0, 0, cw, ch);
      dCtx.globalCompositeOperation = isDark ? 'screen' : 'multiply';

      const blobs = [
        {
          x: cw * (0.24 + Math.sin(elapsed * 0.7) * 0.1) + (smoothPtrX - width * 0.5) * scaleX * 0.12,
          y: ch * (0.26 + Math.cos(elapsed * 0.55) * 0.09) + (smoothPtrY - height * 0.5) * scaleY * 0.1,
          r: maxDim * 0.52,
          color: currentColors[0],
          alpha: isDark ? 0.34 : 0.2,
        },
        {
          x: cw * (0.78 + Math.cos(elapsed * 0.62 + 1.1) * 0.1) - (smoothPtrX - width * 0.5) * scaleX * 0.08,
          y: ch * (0.68 + Math.sin(elapsed * 0.72 + 0.8) * 0.11),
          r: maxDim * 0.5,
          color: currentColors[1],
          alpha: isDark ? 0.28 : 0.16,
        },
        {
          x: plumeX * scaleX,
          y: plumeY * scaleY,
          r: maxDim * (0.28 + ptrSpeed * 0.12),
          color: currentColors[2],
          alpha: (isDark ? 0.24 : 0.15) + ptrSpeed * 0.1,
        },
      ];

      for (const blob of blobs) {
        const grad = dCtx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r);
        const r = Math.round(blob.color.r);
        const g = Math.round(blob.color.g);
        const b = Math.round(blob.color.b);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${blob.alpha})`);
        grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${blob.alpha * 0.42})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        dCtx.fillStyle = grad;
        dCtx.fillRect(0, 0, cw, ch);
      }
      dCtx.globalCompositeOperation = 'source-over';

      // 2. Render calibrated darkroom optical registration grid, ripples & photon motes
      oCtx.clearRect(0, 0, width, height);

      const cam = cameraOffsetRef?.current ?? { x: 0, y: 0, zoom: 1 };
      const gridStep = Math.max(42, 68 * cam.zoom);
      const offsetX = ((width * 0.5 + cam.x * cam.zoom) % gridStep + gridStep) % gridStep;
      const offsetY = ((height * 0.5 + cam.y * cam.zoom) % gridStep + gridStep) % gridStep;

      oCtx.fillStyle = isDark ? 'rgba(243, 239, 231, 0.13)' : 'rgba(21, 20, 18, 0.14)';
      for (let gx = offsetX; gx < width; gx += gridStep) {
        for (let gy = offsetY; gy < height; gy += gridStep) {
          oCtx.fillRect(gx - 0.65, gy - 0.65, 1.3, 1.3);
        }
      }

      // Subtle central optical crosshair at world origin
      const originX = width * 0.5 + cam.x * cam.zoom;
      const originY = height * 0.5 + cam.y * cam.zoom;
      if (originX > -40 && originX < width + 40 && originY > -40 && originY < height + 40) {
        oCtx.strokeStyle = isDark ? 'rgba(243, 239, 231, 0.16)' : 'rgba(21, 20, 18, 0.16)';
        oCtx.lineWidth = 1;
        oCtx.beginPath();
        oCtx.moveTo(originX - 14, originY);
        oCtx.lineTo(originX + 14, originY);
        oCtx.moveTo(originX, originY - 14);
        oCtx.lineTo(originX, originY + 14);
        oCtx.stroke();
      }

      // Kinetic shockwave ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rip = ripples[i];
        rip.r += (rip.maxR - rip.r) * (1 - Math.exp(-4.5 * dt));
        rip.alpha *= Math.exp(-3.1 * dt);
        if (rip.alpha < 0.01) {
          ripples.splice(i, 1);
          continue;
        }
        const c2 = currentColors[2];
        oCtx.strokeStyle = `rgba(${Math.round(c2.r)}, ${Math.round(c2.g)}, ${Math.round(c2.b)}, ${rip.alpha})`;
        oCtx.lineWidth = 1.25;
        oCtx.beginPath();
        oCtx.arc(rip.x, rip.y, rip.r, 0, Math.PI * 2);
        oCtx.stroke();
      }

      // Suspended photon dust motes reacting to pointer wake
      if (!reducedMotion && motes.length > 0) {
        const c1 = currentColors[1];
        for (const m of motes) {
          const dx = m.x - ptrX;
          const dy = m.y - ptrY;
          const dist = Math.hypot(dx, dy);
          if (dist < 165 && dist > 1) {
            const force = (1 - dist / 165) * (95 + ptrSpeed * 280);
            m.vx += (dx / dist) * force * dt + ptrVx * 0.45 * dt;
            m.vy += (dy / dist) * force * dt + ptrVy * 0.45 * dt;
          }
          // Gentle ambient curl drift
          m.vx += Math.sin(elapsed * 0.9 + m.phase) * 5 * dt;
          m.vy += Math.cos(elapsed * 0.8 + m.phase) * 5 * dt;
          // Viscous air damping
          const drag = Math.exp(-2.1 * dt);
          m.vx *= drag;
          m.vy *= drag;
          m.x += m.vx * dt;
          m.y += m.vy * dt;

          // Wrap seamlessly around viewport
          if (m.x < -12) m.x = width + 12;
          if (m.x > width + 12) m.x = -12;
          if (m.y < -12) m.y = height + 12;
          if (m.y > height + 12) m.y = -12;

          oCtx.fillStyle = isDark
            ? `rgba(${Math.min(255, Math.round(c1.r + 75))}, ${Math.min(255, Math.round(c1.g + 75))}, ${Math.min(255, Math.round(c1.b + 75))}, ${m.alpha})`
            : `rgba(28, 26, 23, ${m.alpha * 0.55})`;
          oCtx.beginPath();
          oCtx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
          oCtx.fill();
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [impulseRef, cameraOffsetRef]);

  return (
    <>
      <canvas
        ref={diffuseRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
        style={{ filter: 'blur(42px) saturate(1.18)', transform: 'scale(1.1)' }}
      />
      <canvas
        ref={opticalRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] h-full w-full"
      />
    </>
  );
}
