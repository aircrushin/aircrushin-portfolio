import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { ArrowUpRight, Github, Star } from 'lucide-react';
import { CATEGORY_META, type WorkItem } from '../data/works';
import { computeFormation, getPlateDimensions, type FormationMode } from '../physics/layouts';
import { soundEngine } from '../physics/sound';
import type { FieldImpulse } from './ReactiveFieldCanvas';
import { WorkVisual } from './WorkVisual';

export interface SpatialTableHandle {
  applyFormation: (mode: FormationMode) => void;
  scatterImpulse: () => void;
  resetCamera: () => void;
  zoomBy: (delta: number) => void;
}

interface SpatialLightTableProps {
  works: WorkItem[];
  lang: 'zh' | 'en';
  onSelectWork: (work: WorkItem) => void;
  onHoverWork: (work: WorkItem | null) => void;
  onZoomChange: (zoom: number) => void;
  onInteract: () => void;
  impulseRef: React.MutableRefObject<FieldImpulse | null>;
  cameraOffsetRef: React.MutableRefObject<{ x: number; y: number; zoom: number }>;
}

interface PlateBody {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  rot: number;
  vRot: number;
  tRot: number;
  scale: number;
  tScale: number;
  tiltX: number;
  tiltY: number;
  tTiltX: number;
  tTiltY: number;
  width: number;
  height: number;
  zIndex: number;
  springActive: boolean;
  springTimer: number;
  stagger: number;
  grabbed: boolean;
  hovered: boolean;
  glareX: number;
  glareY: number;
}

export const SpatialLightTable = forwardRef<SpatialTableHandle, SpatialLightTableProps>(
  function SpatialLightTable(
    {
      works,
      lang,
      onSelectWork,
      onHoverWork,
      onZoomChange,
      onInteract,
      impulseRef,
      cameraOffsetRef,
    },
    ref
  ) {
    const stageRef = useRef<HTMLDivElement | null>(null);
    const worldRef = useRef<HTMLDivElement | null>(null);
    const plateElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
    const bodiesRef = useRef<Map<string, PlateBody>>(new Map());
    const worksRef = useRef<WorkItem[]>(works);
    const topZRef = useRef<number>(40);
    const formationRef = useRef<FormationMode>('constellation');

    // Camera state (world origin centered in viewport)
    const camRef = useRef({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      tx: 0,
      ty: 0,
      springToTarget: false,
      zoom: 1,
      targetZoom: 1,
      tiltX: 0,
      tiltY: 0,
    });

    // Active pointer interaction state
    const dragRef = useRef<{
      type: 'none' | 'plate' | 'pan';
      plateId: string | null;
      pointerId: number;
      startClientX: number;
      startClientY: number;
      lastClientX: number;
      lastClientY: number;
      lastTime: number;
      grabOffsetX: number;
      grabOffsetY: number;
      grabLeverX: number;
      dragDistance: number;
      smoothVx: number;
      smoothVy: number;
    }>({
      type: 'none',
      plateId: null,
      pointerId: -1,
      startClientX: 0,
      startClientY: 0,
      lastClientX: 0,
      lastClientY: 0,
      lastTime: 0,
      grabOffsetX: 0,
      grabOffsetY: 0,
      grabLeverX: 0,
      dragDistance: 0,
      smoothVx: 0,
      smoothVy: 0,
    });

    worksRef.current = works;

    const triggerFormation = (mode: FormationMode, instant = false) => {
      formationRef.current = mode;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const targets = computeFormation(worksRef.current, mode, vw, vh);
      const bodies = bodiesRef.current;
      const existingIds = new Set(worksRef.current.map((w) => w.id));

      // Remove bodies not in current filter set
      for (const id of Array.from(bodies.keys())) {
        if (!existingIds.has(id)) bodies.delete(id);
      }

      worksRef.current.forEach((work, i) => {
        const t = targets.get(work.id);
        if (!t) return;
        const existing = bodies.get(work.id);
        if (existing) {
          existing.tx = t.x;
          existing.ty = t.y;
          existing.tRot = t.rot;
          existing.width = t.width;
          existing.height = t.height;
          existing.stagger = instant ? 0 : t.stagger;
          existing.springActive = !instant;
          existing.springTimer = 1.35;
          if (instant) {
            existing.x = t.x;
            existing.y = t.y;
            existing.rot = t.rot;
            existing.vx = 0;
            existing.vy = 0;
          }
        } else {
          // Spawn slightly offset radially so new plates glide smoothly onto the table
          const spawnAngle = i * 1.15;
          const spawnDist = instant ? 0 : 95;
          bodies.set(work.id, {
            id: work.id,
            x: t.x + Math.cos(spawnAngle) * spawnDist,
            y: t.y + Math.sin(spawnAngle) * spawnDist,
            vx: 0,
            vy: 0,
            tx: t.x,
            ty: t.y,
            rot: t.rot + (instant ? 0 : (i % 2 === 0 ? -4 : 4)),
            vRot: 0,
            tRot: t.rot,
            scale: instant ? 1 : 0.92,
            tScale: 1,
            tiltX: 0,
            tiltY: 0,
            tTiltX: 0,
            tTiltY: 0,
            width: t.width,
            height: t.height,
            zIndex: 20 + (worksRef.current.length - i),
            springActive: !instant,
            springTimer: 1.25,
            stagger: instant ? 0 : t.stagger,
            grabbed: false,
            hovered: false,
            glareX: 50,
            glareY: 50,
          });
        }
      });
    };

    useImperativeHandle(ref, () => ({
      applyFormation(mode: FormationMode) {
        onInteract();
        soundEngine.playWhoosh();
        triggerFormation(mode, false);
        camRef.current.tx = 0;
        camRef.current.ty = 0;
        camRef.current.springToTarget = true;
        if (mode === 'grid') {
          const n = worksRef.current.length;
          if (n === 0) {
            camRef.current.targetZoom = 1;
            onZoomChange(1);
            return;
          }
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const isCompact = vw < 768;
          const cols = Math.max(1, isCompact ? Math.min(2, n) : n <= 2 ? n : n <= 6 ? 3 : n <= 12 ? 4 : 5);
          const rows = Math.max(1, Math.ceil(n / cols));
          const cellW = isCompact ? 250 : 326;
          const cellH = isCompact ? 236 : 284;
          const fitW = (vw - 88) / (cols * cellW);
          const fitH = (vh - 172) / (rows * cellH);
          camRef.current.targetZoom = Number(Math.min(0.92, Math.max(0.56, Math.min(fitW, fitH))).toFixed(2));
        } else {
          camRef.current.targetZoom = 1;
        }
        onZoomChange(camRef.current.targetZoom);
        impulseRef.current = {
          x: window.innerWidth * 0.5,
          y: window.innerHeight * 0.5,
          vx: 0,
          vy: 0,
          strength: 0.75,
        };
      },
      scatterImpulse() {
        onInteract();
        soundEngine.playWhoosh();
        const bodies = Array.from(bodiesRef.current.values());
        const count = Math.max(1, bodies.length);
        bodies.forEach((b, idx) => {
          b.springActive = false;
          b.springTimer = 0;
          const angle = (idx / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.65;
          const speed = 520 + Math.random() * 680;
          b.vx += Math.cos(angle) * speed;
          b.vy += Math.sin(angle) * speed * 0.78;
          b.vRot += (Math.random() - 0.5) * 34;
        });
        impulseRef.current = {
          x: window.innerWidth * 0.5,
          y: window.innerHeight * 0.5,
          vx: 0,
          vy: 0,
          strength: 1.15,
        };
      },
      resetCamera() {
        onInteract();
        soundEngine.playTick(1.05);
        camRef.current.tx = 0;
        camRef.current.ty = 0;
        camRef.current.springToTarget = true;
        camRef.current.targetZoom = 1;
        onZoomChange(1);
      },
      zoomBy(delta: number) {
        onInteract();
        soundEngine.playTick(delta > 0 ? 1.15 : 0.9);
        const next = Math.min(1.35, Math.max(0.55, Number((camRef.current.targetZoom + delta).toFixed(2))));
        camRef.current.targetZoom = next;
        onZoomChange(next);
      },
    }));

    // Initialize / update formation when filtered works list, order, or curation flags change
    const worksKey = works.map((w) => `${w.id}:${w.featured ? 1 : 0}:${w.status}`).join('|');
    useEffect(() => {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const isFirst = bodiesRef.current.size === 0;
      triggerFormation(formationRef.current, reducedMotion || isFirst);
      if (!isFirst) {
        camRef.current.tx = 0;
        camRef.current.ty = 0;
        camRef.current.springToTarget = true;
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [worksKey]);

    // Main 60/120fps semi-implicit Euler physics & DOM transform loop
    useEffect(() => {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let rafId = 0;
      let lastTime = performance.now();

      const tick = (now: number) => {
        const dt = Math.min((now - lastTime) / 1000, 0.032);
        lastTime = now;

        const cam = camRef.current;
        const drag = dragRef.current;
        const bodies = Array.from(bodiesRef.current.values());

        // 1. Camera physics (spring reset or momentum inertia + soft rubber-band bounds)
        if (cam.springToTarget) {
          const kCam = 56;
          const cCam = 12.5;
          cam.vx += ((cam.tx - cam.x) * kCam - cam.vx * cCam) * dt;
          cam.vy += ((cam.ty - cam.y) * kCam - cam.vy * cCam) * dt;
          cam.x += cam.vx * dt;
          cam.y += cam.vy * dt;
          if (Math.hypot(cam.tx - cam.x, cam.ty - cam.y) < 0.8 && Math.hypot(cam.vx, cam.vy) < 4) {
            cam.x = cam.tx;
            cam.y = cam.ty;
            cam.vx = 0;
            cam.vy = 0;
            cam.springToTarget = false;
          }
        } else if (drag.type !== 'pan') {
          const maxCamX = 1280;
          const maxCamY = 880;
          if (cam.x > maxCamX) cam.vx -= (cam.x - maxCamX) * 28 * dt;
          if (cam.x < -maxCamX) cam.vx -= (cam.x + maxCamX) * 28 * dt;
          if (cam.y > maxCamY) cam.vy -= (cam.y - maxCamY) * 28 * dt;
          if (cam.y < -maxCamY) cam.vy -= (cam.y + maxCamY) * 28 * dt;

          const camDrag = Math.exp(-5.4 * dt);
          cam.vx *= camDrag;
          cam.vy *= camDrag;
          cam.x += cam.vx * dt;
          cam.y += cam.vy * dt;
        }

        cam.zoom += (cam.targetZoom - cam.zoom) * (1 - Math.exp(-10 * dt));

        // Velocity-driven 3D table tilt when panning fast
        const targetCamTiltY = reducedMotion ? 0 : Math.max(-5.5, Math.min(5.5, cam.vx * 0.0028));
        const targetCamTiltX = reducedMotion ? 0 : Math.max(-5.5, Math.min(5.5, -cam.vy * 0.0028));
        cam.tiltX += (targetCamTiltX - cam.tiltX) * (1 - Math.exp(-9 * dt));
        cam.tiltY += (targetCamTiltY - cam.tiltY) * (1 - Math.exp(-9 * dt));

        cameraOffsetRef.current = { x: cam.x, y: cam.y, zoom: cam.zoom };

        if (worldRef.current) {
          worldRef.current.style.transform = `translate3d(${cam.x.toFixed(2)}px, ${cam.y.toFixed(2)}px, 0) scale(${cam.zoom.toFixed(4)}) rotateX(${cam.tiltX.toFixed(2)}deg) rotateY(${cam.tiltY.toFixed(2)}deg)`;
        }

        // 2. Individual rigid-body & spring plate physics
        const arenaX = 1480;
        const arenaY = 1020;

        for (const b of bodies) {
          if (b.grabbed) {
            // High-stiffness weighted spring tracking pointer
            const kGrab = 360;
            const cGrab = 29;
            b.vx += ((b.tx - b.x) * kGrab - b.vx * cGrab) * dt;
            b.vy += ((b.ty - b.y) * kGrab - b.vy * cGrab) * dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;

            // Subtle physical torque & swing from velocity + grab offset
            const swingRot = Math.max(-14, Math.min(14, b.vx * 0.0065 + drag.grabLeverX * 0.04));
            b.vRot += ((swingRot - b.rot) * 95 - b.vRot * 14) * dt;
            b.rot += b.vRot * dt;
          } else if (b.springActive) {
            if (b.stagger > 0) {
              b.stagger -= dt;
            } else {
              const k = 74;
              const c = 11.8;
              b.vx += ((b.tx - b.x) * k - b.vx * c) * dt;
              b.vy += ((b.ty - b.y) * k - b.vy * c) * dt;
              b.x += b.vx * dt;
              b.y += b.vy * dt;

              b.vRot += ((b.tRot - b.rot) * 62 - b.vRot * 10.5) * dt;
              b.rot += b.vRot * dt;

              b.springTimer -= dt;
              if (b.springTimer <= 0 && Math.hypot(b.tx - b.x, b.ty - b.y) < 1.2 && Math.hypot(b.vx, b.vy) < 8) {
                b.x = b.tx;
                b.y = b.ty;
                b.rot = b.tRot;
                b.vx = 0;
                b.vy = 0;
                b.vRot = 0;
                b.springActive = false;
              }
            }
          } else {
            // Free-body inertia glide + viscous air drag + soft elastic arena boundaries
            const dragFactor = Math.exp(-3.1 * dt);
            b.vx *= dragFactor;
            b.vy *= dragFactor;
            b.vRot *= Math.exp(-4.2 * dt);

            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.rot += b.vRot * dt;

            // Keep rotation gracefully restrained within [-18, 18] degrees
            if (b.rot > 18) {
              b.rot = 18;
              b.vRot *= -0.45;
            } else if (b.rot < -18) {
              b.rot = -18;
              b.vRot *= -0.45;
            }

            // Soft elastic wall bounce
            if (b.x > arenaX) {
              b.x = arenaX;
              b.vx = -Math.abs(b.vx) * 0.55;
            } else if (b.x < -arenaX) {
              b.x = -arenaX;
              b.vx = Math.abs(b.vx) * 0.55;
            }
            if (b.y > arenaY) {
              b.y = arenaY;
              b.vy = -Math.abs(b.vy) * 0.55;
            } else if (b.y < -arenaY) {
              b.y = -arenaY;
              b.vy = Math.abs(b.vy) * 0.55;
            }

            if (Math.hypot(b.vx, b.vy) < 2) {
              b.vx = 0;
              b.vy = 0;
            }
          }

          // Smooth elevation scale & 3D hover tilt
          b.tScale = b.grabbed ? 1.045 : b.hovered ? 1.018 : 1;
          b.scale += (b.tScale - b.scale) * (1 - Math.exp(-14 * dt));

          // Velocity-induced subtle dynamic tilt when thrown
          const velTiltY = reducedMotion ? 0 : Math.max(-7, Math.min(7, b.vx * 0.0055));
          const velTiltX = reducedMotion ? 0 : Math.max(-7, Math.min(7, -b.vy * 0.0055));
          const goalTiltX = b.hovered && !b.grabbed ? b.tTiltX : velTiltX;
          const goalTiltY = b.hovered && !b.grabbed ? b.tTiltY : velTiltY;
          b.tiltX += (goalTiltX - b.tiltX) * (1 - Math.exp(-13 * dt));
          b.tiltY += (goalTiltY - b.tiltY) * (1 - Math.exp(-13 * dt));
        }

        // 3. Pairwise elastic collision & soft repulsion (prevents dead-stacking & lets dragged plates push neighbors!)
        for (let i = 0; i < bodies.length; i++) {
          const a = bodies[i];
          for (let j = i + 1; j < bodies.length; j++) {
            const b = bodies[j];
            // Skip collision while both are actively flying into a rigid grid formation
            if (a.springActive && b.springActive) continue;

            const minX = (a.width + b.width) * 0.45;
            const minY = (a.height + b.height) * 0.45;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const overlapX = minX - Math.abs(dx);
            const overlapY = minY - Math.abs(dy);

            if (overlapX > 0 && overlapY > 0) {
              let nx = 0;
              let ny = 0;
              let pen = 0;
              if (overlapX < overlapY) {
                nx = dx >= 0 ? 1 : -1;
                pen = overlapX;
              } else {
                ny = dy >= 0 ? 1 : -1;
                pen = overlapY;
              }

              // Gentle separation force & momentum transfer
              const push = Math.min(pen, 28) * 14 * dt;
              const relSpeed = Math.hypot(b.vx - a.vx, b.vy - a.vy);

              if (a.grabbed && !b.grabbed) {
                b.springActive = false;
                b.x += nx * pen * 0.18;
                b.y += ny * pen * 0.18;
                b.vx += nx * (push * 24 + Math.abs(a.vx) * 0.28);
                b.vy += ny * (push * 24 + Math.abs(a.vy) * 0.28);
                b.vRot += (nx * a.vy - ny * a.vx) * 0.004;
                if (relSpeed > 120) soundEngine.playBump(Math.min(1, relSpeed / 900));
              } else if (b.grabbed && !a.grabbed) {
                a.springActive = false;
                a.x -= nx * pen * 0.18;
                a.y -= ny * pen * 0.18;
                a.vx -= nx * (push * 24 + Math.abs(b.vx) * 0.28);
                a.vy -= ny * (push * 24 + Math.abs(b.vy) * 0.28);
                a.vRot -= (nx * b.vy - ny * b.vx) * 0.004;
                if (relSpeed > 120) soundEngine.playBump(Math.min(1, relSpeed / 900));
              } else if (!a.grabbed && !b.grabbed) {
                const sep = pen * 0.14;
                if (!a.springActive) {
                  a.x -= nx * sep;
                  a.y -= ny * sep;
                  a.vx -= nx * push * 14;
                  a.vy -= ny * push * 14;
                }
                if (!b.springActive) {
                  b.x += nx * sep;
                  b.y += ny * sep;
                  b.vx += nx * push * 14;
                  b.vy += ny * push * 14;
                }
                if (relSpeed > 200) {
                  soundEngine.playBump(Math.min(0.85, relSpeed / 1000));
                }
              }
            }
          }
        }

        // 4. Write transforms directly to DOM (zero React re-renders per frame!)
        for (const b of bodies) {
          const el = plateElsRef.current.get(b.id);
          if (!el) continue;
          el.style.transform = `translate3d(${(b.x - b.width / 2).toFixed(2)}px, ${(b.y - b.height / 2).toFixed(2)}px, 0) rotate(${b.rot.toFixed(2)}deg) rotateX(${b.tiltX.toFixed(2)}deg) rotateY(${b.tiltY.toFixed(2)}deg) scale(${b.scale.toFixed(4)})`;
          el.style.zIndex = String(b.zIndex);
          el.style.setProperty('--glare-x', `${b.glareX.toFixed(1)}%`);
          el.style.setProperty('--glare-y', `${b.glareY.toFixed(1)}%`);
          el.style.setProperty('--glare-o', b.hovered || b.grabbed ? '1' : '0');
          if (b.grabbed) {
            el.style.boxShadow = 'var(--shadow-plate-lifted)';
          } else if (b.hovered) {
            const sx = (-b.tiltY * 2.2).toFixed(1);
            const sy = (24 + b.tiltX * 1.8).toFixed(1);
            el.style.boxShadow = `${sx}px ${sy}px 64px -16px rgba(0, 0, 0, 0.55), 0 0 0 1px var(--rule-strong)`;
          } else {
            el.style.boxShadow = 'var(--shadow-plate)';
          }
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
      return () => window.cancelAnimationFrame(rafId);
    }, [cameraOffsetRef]);

    // Wheel / Trackpad inertia panning & Ctrl+Wheel zooming
    useEffect(() => {
      const stage = stageRef.current;
      if (!stage) return;

      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        onInteract();
        const cam = camRef.current;
        cam.springToTarget = false;
        if (e.ctrlKey || e.metaKey) {
          const next = Math.min(1.35, Math.max(0.55, cam.targetZoom - e.deltaY * 0.002));
          cam.targetZoom = next;
          onZoomChange(Number(next.toFixed(2)));
        } else {
          const speedScale = 3.2 / Math.max(0.6, cam.zoom);
          cam.vx -= e.deltaX * speedScale;
          cam.vy -= e.deltaY * speedScale;
        }
      };

      stage.addEventListener('wheel', onWheel, { passive: false });
      return () => stage.removeEventListener('wheel', onWheel);
    }, [onInteract, onZoomChange]);

    // Global pointermove / pointerup listeners for buttery dragging even outside plate bounds
    useEffect(() => {
      const onPointerMove = (e: PointerEvent) => {
        const drag = dragRef.current;
        if (drag.type === 'none' || e.pointerId !== drag.pointerId) return;

        const now = performance.now();
        const dt = Math.max(0.004, (now - drag.lastTime) / 1000);
        const dx = e.clientX - drag.lastClientX;
        const dy = e.clientY - drag.lastClientY;
        drag.dragDistance += Math.hypot(dx, dy);
        drag.lastClientX = e.clientX;
        drag.lastClientY = e.clientY;
        drag.lastTime = now;

        const zoom = camRef.current.zoom;
        const instVx = (dx / zoom) / dt;
        const instVy = (dy / zoom) / dt;
        drag.smoothVx = drag.smoothVx * 0.65 + instVx * 0.35;
        drag.smoothVy = drag.smoothVy * 0.65 + instVy * 0.35;

        if (drag.type === 'plate' && drag.plateId) {
          const body = bodiesRef.current.get(drag.plateId);
          if (body) {
            const stage = stageRef.current;
            if (stage) {
              const rect = stage.getBoundingClientRect();
              const worldX = (e.clientX - rect.left - rect.width / 2 - camRef.current.x) / zoom;
              const worldY = (e.clientY - rect.top - rect.height / 2 - camRef.current.y) / zoom;
              body.tx = worldX - drag.grabOffsetX;
              body.ty = worldY - drag.grabOffsetY;
            }
          }
        } else if (drag.type === 'pan') {
          camRef.current.springToTarget = false;
          camRef.current.x += dx;
          camRef.current.y += dy;
          camRef.current.vx = drag.smoothVx * zoom * 0.55;
          camRef.current.vy = drag.smoothVy * zoom * 0.55;
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        const drag = dragRef.current;
        if (drag.type === 'none' || e.pointerId !== drag.pointerId) return;

        if (drag.type === 'plate' && drag.plateId) {
          const body = bodiesRef.current.get(drag.plateId);
          const work = worksRef.current.find((w) => w.id === drag.plateId);
          document.body.dataset.draggingPlate = 'false';

          if (body) {
            body.grabbed = false;
            const isClick = drag.dragDistance < 7;
            if (isClick && work) {
              soundEngine.playOpen();
              onSelectWork(work);
            } else {
              // True momentum throw velocity inheritance
              const maxThrow = 1850;
              body.vx = Math.max(-maxThrow, Math.min(maxThrow, drag.smoothVx * 0.68));
              body.vy = Math.max(-maxThrow, Math.min(maxThrow, drag.smoothVy * 0.68));
              body.vRot += Math.max(-22, Math.min(22, drag.smoothVx * 0.012));
              const speed = Math.hypot(body.vx, body.vy);
              soundEngine.playDrop(Math.min(1, speed / 900 + 0.25));
              if (speed > 260) {
                impulseRef.current = {
                  x: e.clientX,
                  y: e.clientY,
                  vx: body.vx * 0.25,
                  vy: body.vy * 0.25,
                  strength: Math.min(1, speed / 1200),
                };
              }
            }
          }
        }

        drag.type = 'none';
        drag.plateId = null;
        drag.pointerId = -1;
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerup', onPointerUp, { passive: true });
      window.addEventListener('pointercancel', onPointerUp, { passive: true });
      return () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
      };
    }, [impulseRef, onSelectWork]);

    const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      onInteract();
      dragRef.current = {
        type: 'pan',
        plateId: null,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        lastClientX: e.clientX,
        lastClientY: e.clientY,
        lastTime: performance.now(),
        grabOffsetX: 0,
        grabOffsetY: 0,
        grabLeverX: 0,
        dragDistance: 0,
        smoothVx: 0,
        smoothVy: 0,
      };
    };

    const handlePlatePointerDown = (work: WorkItem, e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('a, button[data-plate-action="true"]')) {
        return;
      }
      e.stopPropagation();
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      onInteract();

      const body = bodiesRef.current.get(work.id);
      const stage = stageRef.current;
      if (!body || !stage) return;

      const rect = stage.getBoundingClientRect();
      const zoom = camRef.current.zoom;
      const worldX = (e.clientX - rect.left - rect.width / 2 - camRef.current.x) / zoom;
      const worldY = (e.clientY - rect.top - rect.height / 2 - camRef.current.y) / zoom;

      topZRef.current += 1;
      body.zIndex = topZRef.current;
      body.grabbed = true;
      body.springActive = false;
      body.tx = body.x;
      body.ty = body.y;
      body.vx = 0;
      body.vy = 0;

      document.body.dataset.draggingPlate = 'true';
      soundEngine.playPick();
      onHoverWork(work);

      dragRef.current = {
        type: 'plate',
        plateId: work.id,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        lastClientX: e.clientX,
        lastClientY: e.clientY,
        lastTime: performance.now(),
        grabOffsetX: worldX - body.x,
        grabOffsetY: worldY - body.y,
        grabLeverX: worldX - body.x,
        dragDistance: 0,
        smoothVx: 0,
        smoothVy: 0,
      };
    };

    const handlePlatePointerMove = (work: WorkItem, e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== 'mouse') return;
      const body = bodiesRef.current.get(work.id);
      const el = plateElsRef.current.get(work.id);
      if (!body || !el || body.grabbed) return;
      const rect = el.getBoundingClientRect();
      const rx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const ry = (e.clientY - rect.top) / Math.max(1, rect.height);
      const nx = (rx - 0.5) * 2;
      const ny = (ry - 0.5) * 2;
      body.tTiltY = nx * 9.5;
      body.tTiltX = -ny * 8.5;
      body.glareX = rx * 100;
      body.glareY = ry * 100;
    };

    const handlePlatePointerEnter = (work: WorkItem) => {
      const body = bodiesRef.current.get(work.id);
      if (body) {
        body.hovered = true;
      }
      onHoverWork(work);
    };

    const handlePlatePointerLeave = (work: WorkItem) => {
      const body = bodiesRef.current.get(work.id);
      if (body) {
        body.hovered = false;
        body.tTiltX = 0;
        body.tTiltY = 0;
      }
      if (dragRef.current.type !== 'plate') {
        onHoverWork(null);
      }
    };

    return (
      <div
        ref={stageRef}
        data-testid="spatial-light-table"
        data-cursor="pan"
        onPointerDown={handleStagePointerDown}
        className="relative h-full w-full overflow-hidden select-none touch-none"
        style={{ perspective: '1600px' }}
      >
        {/* World Origin centered inside 100vw x 100dvh */}
        <div
          ref={worldRef}
          className="absolute left-1/2 top-1/2 h-0 w-0 will-change-transform"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {works.map((work, idx) => {
            const dim = getPlateDimensions(work, idx, typeof window !== 'undefined' ? window.innerWidth : 1440);
            const isArchive = work.status === 'archive';
            const isSite = work.status === 'site';
            const catCode = CATEGORY_META[work.category].code;

            return (
              <div
                key={work.id}
                ref={(node) => {
                  if (node) plateElsRef.current.set(work.id, node);
                  else plateElsRef.current.delete(work.id);
                }}
                data-testid={`plate-${work.slug}`}
                data-plate="true"
                data-cursor="plate"
                role="button"
                tabIndex={0}
                aria-label={`${work.title[lang]} — ${work.subtitle[lang]}`}
                onPointerDown={(e) => handlePlatePointerDown(work, e)}
                onPointerMove={(e) => handlePlatePointerMove(work, e)}
                onPointerEnter={() => handlePlatePointerEnter(work)}
                onPointerLeave={() => handlePlatePointerLeave(work)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    soundEngine.playOpen();
                    onSelectWork(work);
                  }
                }}
                className={`group absolute left-0 top-0 overflow-hidden rounded-[14px] backdrop-blur-md will-change-transform focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  isArchive ? 'border border-dashed' : 'border'
                }`}
                style={{
                  width: `${dim.width}px`,
                  backgroundColor: isArchive ? 'var(--bg-plate-archive)' : 'var(--bg-plate)',
                  borderColor: isArchive ? 'var(--rule-strong)' : 'var(--rule)',
                  boxShadow: 'var(--shadow-plate)',
                  transformStyle: 'preserve-3d',
                }}
              >
                {/* Top subtle micro-bar: catalog code + status + year */}
                <div
                  className="flex items-center justify-between gap-2 px-3 py-2 text-[10px] font-archival uppercase tracking-[0.14em] hairline-b"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span style={{ color: 'var(--ink)' }}>
                      {work.plateNumber ?? `NO.${work.catalogNumber}`}
                    </span>
                    <span className="opacity-40">·</span>
                    <span>{catCode}</span>
                    {work.stars && work.stars > 0 && (
                      <span
                        className="inline-flex items-center gap-0.5"
                        style={{ color: 'var(--accent)' }}
                      >
                        <Star className="h-2.5 w-2.5 fill-current" />
                        {work.stars}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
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
                    <span
                      style={{
                        color: isArchive ? 'var(--ink-faint)' : 'var(--ink-muted)',
                      }}
                    >
                      {isArchive ? 'ARCHIVE' : isSite ? 'SITE' : 'LIVE'}
                    </span>
                  </div>
                </div>

                {/* 16:10 Artwork Visual with inner optical specular sheen */}
                <div className="relative overflow-hidden">
                  <WorkVisual
                    work={work}
                    priority={idx < 8}
                    compact
                    imgClassName="group-hover:scale-[1.03]"
                  />
                  {/* Specular optical glass reflection overlay */}
                  <div
                    aria-hidden="true"
                    className="plate-specular pointer-events-none absolute inset-0"
                  />
                </div>

                {/* Bottom crisp architectural caption + direct external link */}
                <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <h2
                      className="truncate font-display text-[1.16rem] font-medium leading-tight"
                      style={{ color: 'var(--ink)' }}
                    >
                      {work.title[lang]}
                    </h2>
                    <p
                      className="mt-0.5 truncate text-[11px]"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {work.subtitle[lang]}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!isArchive ? (
                      <a
                        href={work.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-plate-action="true"
                        data-cursor="open"
                        title={lang === 'zh' ? '直达在线体验' : 'Visit Live'}
                        aria-label={`${work.title[lang]} Live`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full hairline-all transition-colors hover:bg-[var(--ink)] hover:text-[var(--bg)]"
                        style={{ color: 'var(--ink-muted)', backgroundColor: 'var(--bg-subtle)' }}
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                      </a>
                    ) : (
                      <a
                        href={work.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-plate-action="true"
                        data-cursor="open"
                        title={lang === 'zh' ? '查看 GitHub 归档仓库' : 'View GitHub Archive'}
                        aria-label={`${work.title[lang]} GitHub`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full hairline-all transition-colors hover:bg-[var(--ink)] hover:text-[var(--bg)]"
                        style={{ color: 'var(--ink-faint)', backgroundColor: 'var(--bg-subtle)' }}
                      >
                        <Github className="h-3.5 w-3.5" strokeWidth={1.6} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);
