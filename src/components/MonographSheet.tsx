import { useEffect, useRef } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, ArrowUpRight, Github, Star, X } from 'lucide-react';
import { CATEGORY_META, type WorkItem } from '../data/works';
import { soundEngine } from '../physics/sound';
import { WorkVisual } from './WorkVisual';

interface MonographSheetProps {
  work: WorkItem | null;
  lang: 'zh' | 'en';
  prevWork: WorkItem | null;
  nextWork: WorkItem | null;
  onClose: () => void;
  onNavigate: (work: WorkItem) => void;
}

export function MonographSheet({
  work,
  lang,
  prevWork,
  nextWork,
  onClose,
  onNavigate,
}: MonographSheetProps) {
  const previewFrameRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!work) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && prevWork) {
        soundEngine.playTick(0.95);
        onNavigate(prevWork);
      } else if (e.key === 'ArrowRight' && nextWork) {
        soundEngine.playTick(1.08);
        onNavigate(nextWork);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [work, prevWork, nextWork, onClose, onNavigate]);

  if (!work) return null;

  const isLive = work.status !== 'archive';
  const isSite = work.status === 'site';
  const catLabel = CATEGORY_META[work.category].label[lang];

  const handlePreviewMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = previewFrameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ry = (e.clientY - rect.top) / Math.max(1, rect.height);
    const tiltY = (rx - 0.5) * 9;
    const tiltX = -(ry - 0.5) * 7;
    el.style.transform = `perspective(900px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) scale(1.01)`;
    el.style.setProperty('--glare-x', `${(rx * 100).toFixed(1)}%`);
    el.style.setProperty('--glare-y', `${(ry * 100).toFixed(1)}%`);
    el.style.setProperty('--glare-o', '1');
  };

  const handlePreviewLeave = () => {
    const el = previewFrameRef.current;
    if (!el) return;
    el.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)';
    el.style.setProperty('--glare-o', '0');
  };

  return (
    <div
      data-testid="monograph-drawer"
      role="dialog"
      aria-modal="true"
      aria-label={work.title[lang]}
      className="fixed inset-0 z-50 flex justify-end"
    >
      {/* Frosted backdrop */}
      <div
        onClick={onClose}
        className="animate-fade fixed inset-0 bg-black/55 backdrop-blur-[4px]"
        aria-hidden="true"
      />

      {/* Spring-animated Monograph Sheet */}
      <aside
        className="animate-spring-sheet relative z-10 flex h-full w-full max-w-[660px] flex-col overflow-hidden border-l"
        style={{
          backgroundColor: 'var(--bg-drawer)',
          borderColor: 'var(--rule-strong)',
          color: 'var(--ink)',
        }}
      >
        {/* Top inspection telemetry bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-7 hairline-b shrink-0">
          <div className="flex items-center gap-2.5 text-[11px] font-archival uppercase tracking-[0.15em]">
            <span style={{ color: 'var(--ink)' }}>
              {work.plateNumber ? `${work.plateNumber} · ` : ''}CAT. {work.catalogNumber}
            </span>
            <span aria-hidden="true" style={{ color: 'var(--ink-faint)' }}>
              /
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: !isLive
                    ? 'var(--archive-dot)'
                    : isSite
                      ? 'var(--site-dot)'
                      : 'var(--live-dot)',
                }}
              />
              <span style={{ color: isLive ? 'var(--ink-muted)' : 'var(--ink-faint)' }}>
                {!isLive
                  ? lang === 'zh'
                    ? 'ARCHIVE · 暂离线'
                    : 'ARCHIVE · OFFLINE'
                  : isSite
                    ? 'PERSONAL SITE · LIVE'
                    : 'LIVE'}
              </span>
            </span>
          </div>

          <button
            type="button"
            data-testid="drawer-close"
            onClick={onClose}
            aria-label={lang === 'zh' ? '关闭专页' : 'Close monograph'}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-archival uppercase tracking-[0.12em] hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
            style={{ color: 'var(--ink-muted)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <span>ESC</span>
            <X className="h-3.5 w-3.5" strokeWidth={1.7} />
          </button>
        </div>

        {/* Scrollable inspection content */}
        <div className="thin-scroll flex-1 overflow-y-auto px-5 py-4 sm:px-7 sm:py-5">
          {/* Interactive 3D tilting high-res plate */}
          <div
            ref={previewFrameRef}
            onPointerMove={handlePreviewMove}
            onPointerLeave={handlePreviewLeave}
            className="relative mx-auto max-h-[340px] overflow-hidden rounded-[12px] hairline-all transition-transform duration-300 ease-out will-change-transform"
            style={{ boxShadow: 'var(--shadow-plate)' }}
          >
            <WorkVisual work={work} priority />
            <div
              aria-hidden="true"
              className="plate-specular pointer-events-none absolute inset-0"
            />
          </div>

          {/* Title & metadata */}
          <div className="mt-4">
            <div
              className="flex flex-wrap items-center gap-2.5 text-[11px] font-archival uppercase tracking-[0.14em]"
              style={{ color: 'var(--ink-faint)' }}
            >
              <span>{catLabel}</span>
              <span>·</span>
              <span>{work.year}</span>
              {work.stars && work.stars > 0 && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1" style={{ color: 'var(--accent)' }}>
                    <Star className="h-3 w-3 fill-current" />
                    {work.stars} GitHub Stars
                  </span>
                </>
              )}
            </div>

            <h2
              data-testid="drawer-title"
              className="mt-1.5 font-display text-2xl font-normal leading-tight sm:text-[2.15rem]"
            >
              {work.title[lang]}
            </h2>
            <p
              className={`mt-0.5 font-display text-[1.05rem] ${lang === 'en' ? 'italic' : ''}`}
              style={{ color: 'var(--ink-muted)' }}
            >
              {work.subtitle[lang]}
            </p>
          </div>

          {/* Honest archive status banner */}
          {!isLive && (
            <div
              className="mt-4 flex items-start gap-3 rounded-[10px] p-3 text-[12px] leading-relaxed hairline-all"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <div>
                {lang === 'zh'
                  ? '该作品原线上预览地址当前探测为暂离线/归档状态。完整源代码与实现记录保存在下方 GitHub 仓库中。'
                  : 'The original live deployment is currently offline/archived. Full source code and documentation remain preserved in the GitHub repository below.'}
              </div>
            </div>
          )}

          {/* Curatorial commentary */}
          <div
            className="mt-4 space-y-2.5 text-[13.5px] leading-[1.72]"
            style={{ color: 'var(--ink-muted)' }}
          >
            <p style={{ color: 'var(--ink)' }}>{work.summary[lang]}</p>
            <p>{work.curatorialNote[lang]}</p>
          </div>

          {/* Direct Links — prominently above the fold */}
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {isLive ? (
              <a
                href={work.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-cursor="open"
                className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-[12.5px] font-medium transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
              >
                <span>{lang === 'zh' ? '访问在线体验' : 'Visit Live'}</span>
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.7} />
              </a>
            ) : (
              <a
                href={work.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-cursor="open"
                className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-[12.5px] font-medium transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
              >
                <Github className="h-4 w-4" strokeWidth={1.7} />
                <span>{lang === 'zh' ? '查看 GitHub 归档源码' : 'Open GitHub Archive'}</span>
              </a>
            )}

            {isLive ? (
              <a
                href={work.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-cursor="open"
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12.5px] hairline-all transition-colors hover:border-[var(--rule-strong)]"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink)' }}
              >
                <Github className="h-4 w-4" strokeWidth={1.6} />
                <span>GitHub</span>
              </a>
            ) : (
              <a
                href={work.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-cursor="open"
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[11.5px] hairline-all transition-colors hover:border-[var(--rule-strong)]"
                style={{ color: 'var(--ink-faint)' }}
              >
                <span>{lang === 'zh' ? '原部署地址 (暂离线)' : 'Original URL (Offline)'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {/* Medium & Color study */}
          <div className="mt-5 grid grid-cols-1 gap-4 pt-4 hairline-t sm:grid-cols-2">
            <div>
              <div
                className="font-archival text-[10px] uppercase tracking-[0.16em]"
                style={{ color: 'var(--ink-faint)' }}
              >
                {lang === 'zh' ? '技术介质 MEDIUM' : 'MEDIUM & STACK'}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {work.tech.map((t) => (
                  <span
                    key={t}
                    className="rounded-full px-2.5 py-1 text-[10.5px] font-archival hairline-all"
                    style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div
                className="font-archival text-[10px] uppercase tracking-[0.16em]"
                style={{ color: 'var(--ink-faint)' }}
              >
                {lang === 'zh' ? '光影色板 PALETTE' : 'COLOR STUDY'}
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-3">
                {work.palette.map((hex) => (
                  <div key={hex} className="flex items-center gap-1.5">
                    <span
                      className="h-4 w-4 rounded-full hairline-all"
                      style={{ backgroundColor: hex }}
                    />
                    <span
                      className="font-archival text-[10.5px] uppercase"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      {hex}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Prev / Next Keyboard Pager */}
        <div className="grid grid-cols-2 hairline-t shrink-0">
          <button
            type="button"
            data-testid="drawer-prev"
            disabled={!prevWork}
            onClick={() => {
              if (!prevWork) return;
              soundEngine.playTick(0.95);
              onNavigate(prevWork);
            }}
            className="flex items-center gap-2.5 px-5 py-4 text-left transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-35 cursor-pointer disabled:cursor-default"
            style={{ borderRight: '1px solid var(--rule)' }}
          >
            <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.6} />
            <div className="min-w-0">
              <div
                className="font-archival text-[9.5px] uppercase tracking-[0.16em]"
                style={{ color: 'var(--ink-faint)' }}
              >
                {lang === 'zh' ? '上一件 · ←' : 'PREVIOUS · ←'}
              </div>
              <div className="truncate text-[13px] font-medium">
                {prevWork ? prevWork.title[lang] : '—'}
              </div>
            </div>
          </button>

          <button
            type="button"
            data-testid="drawer-next"
            disabled={!nextWork}
            onClick={() => {
              if (!nextWork) return;
              soundEngine.playTick(1.08);
              onNavigate(nextWork);
            }}
            className="flex items-center justify-end gap-2.5 px-5 py-4 text-right transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-35 cursor-pointer disabled:cursor-default"
          >
            <div className="min-w-0">
              <div
                className="font-archival text-[9.5px] uppercase tracking-[0.16em]"
                style={{ color: 'var(--ink-faint)' }}
              >
                {lang === 'zh' ? '下一件 · →' : 'NEXT · →'}
              </div>
              <div className="truncate text-[13px] font-medium">
                {nextWork ? nextWork.title[lang] : '—'}
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.6} />
          </button>
        </div>
      </aside>
    </div>
  );
}
