import { useEffect, useRef } from 'react';

interface DiffuseCanvasProps {
  palette: [string, string, string];
  theme: 'paper' | 'nocturne';
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function DiffuseCanvas({ palette, theme }: DiffuseCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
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
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const currentColors: [RGB, RGB, RGB] = [
      { ...targetColorsRef.current[0] },
      { ...targetColorsRef.current[1] },
      { ...targetColorsRef.current[2] },
    ];

    let pointerX = 0.5;
    let pointerY = 0.35;
    let smoothPointerX = 0.5;
    let smoothPointerY = 0.35;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      // Render at half logical scale for velvety diffusion & ultra-low GPU cost
      const scale = 0.5;
      canvas.width = Math.max(1, Math.floor(width * scale));
      canvas.height = Math.max(1, Math.floor(height * scale));
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX / Math.max(1, width);
      pointerY = e.clientY / Math.max(1, height);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId = 0;
    let time = 0;

    const draw = () => {
      const cw = canvas.width;
      const ch = canvas.height;
      const isDark = themeRef.current === 'nocturne';

      // Smoothly interpolate color channels toward hovered work palette
      const colorEase = reducedMotion ? 0.15 : 0.045;
      for (let i = 0; i < 3; i++) {
        currentColors[i].r = lerp(currentColors[i].r, targetColorsRef.current[i].r, colorEase);
        currentColors[i].g = lerp(currentColors[i].g, targetColorsRef.current[i].g, colorEase);
        currentColors[i].b = lerp(currentColors[i].b, targetColorsRef.current[i].b, colorEase);
      }

      smoothPointerX = lerp(smoothPointerX, pointerX, 0.035);
      smoothPointerY = lerp(smoothPointerY, pointerY, 0.035);

      if (!reducedMotion) {
        time += 0.0042;
      }

      ctx.clearRect(0, 0, cw, ch);

      const baseAlpha = isDark ? 0.24 : 0.21;
      const secondaryAlpha = isDark ? 0.18 : 0.16;
      const accentAlpha = isDark ? 0.14 : 0.13;

      const maxDim = Math.max(cw, ch);

      const blobs = [
        {
          x: cw * (0.22 + Math.sin(time * 0.85) * 0.09 + (smoothPointerX - 0.5) * 0.12),
          y: ch * (0.24 + Math.cos(time * 0.7) * 0.08 + (smoothPointerY - 0.5) * 0.1),
          r: maxDim * 0.54,
          color: currentColors[0],
          alpha: baseAlpha,
        },
        {
          x: cw * (0.78 + Math.cos(time * 0.65 + 1.2) * 0.1 - (smoothPointerX - 0.5) * 0.09),
          y: ch * (0.34 + Math.sin(time * 0.8 + 0.6) * 0.12 + (smoothPointerY - 0.5) * 0.08),
          r: maxDim * 0.52,
          color: currentColors[1],
          alpha: secondaryAlpha,
        },
        {
          x: cw * (0.48 + Math.sin(time * 0.55 + 2.4) * 0.13 + (smoothPointerX - 0.5) * 0.06),
          y: ch * (0.78 + Math.cos(time * 0.6 + 1.8) * 0.09),
          r: maxDim * 0.48,
          color: currentColors[2],
          alpha: accentAlpha,
        },
      ];

      ctx.globalCompositeOperation = isDark ? 'screen' : 'multiply';

      for (const blob of blobs) {
        const grad = ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r);
        const r = Math.round(blob.color.r);
        const g = Math.round(blob.color.g);
        const b = Math.round(blob.color.b);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${blob.alpha})`);
        grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${blob.alpha * 0.42})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, cw, ch);
      }

      ctx.globalCompositeOperation = 'source-over';
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full transition-opacity duration-700"
      style={{ filter: 'blur(36px) saturate(1.08)', transform: 'scale(1.08)' }}
    />
  );
}
