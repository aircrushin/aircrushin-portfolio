import { useEffect } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, ArrowUpRight, Github, Star, X } from 'lucide-react';
import { CATEGORY_META, type WorkItem } from '../data/works';
import { WorkVisual } from './WorkVisual';

interface MonographDrawerProps {
  work: WorkItem | null;
  lang: 'zh' | 'en';
  prevWork: WorkItem | null;
  nextWork: WorkItem | null;
  onClose: () => void;
  onNavigate: (work: WorkItem) => void;
}

export function MonographDrawer({
  work,
  lang,
  prevWork,
  nextWork,
  onClose,
  onNavigate,
}: MonographDrawerProps) {
  useEffect(() => {
    if (!work) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && prevWork) {
        onNavigate(prevWork);
      } else if (e.key === 'ArrowRight' && nextWork) {
        onNavigate(nextWork);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [work, prevWork, nextWork, onClose, onNavigate]);

  if (!work) return null;

  const isLive = work.status === 'live';
  const catLabel = CATEGORY_META[work.category].label[lang];

  return (
    <div
      data-testid="monograph-drawer"
      role="dialog"
      aria-modal="true"
      aria-label={work.title[lang]}
      className="fixed inset-0 z-50 flex justify-end"
    >
      {/* Dimmed frosted backdrop */}
      <div
        onClick={onClose}
        className="animate-fade fixed inset-0 bg-black/45 backdrop-blur-[3px]"
        aria-hidden="true"
      />

      {/* Slide-over Monograph Panel */}
      <aside
        className="animate-drawer relative z-10 flex h-full w-full max-w-[660px] flex-col overflow-hidden border-l"
        style={{
          backgroundColor: 'var(--bg-drawer)',
          borderColor: 'var(--rule-strong)',
          color: 'var(--ink)',
        }}
      >
        {/* Top header bar */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 hairline-b shrink-0">
          <div className="flex items-center gap-3 text-[11px] font-archival uppercase tracking-[0.15em]">
            <span style={{ color: 'var(--ink)' }}>
              {work.plateNumber ? `${work.plateNumber} · ` : ''}CAT. {work.catalogNumber}
            </span>
            <span aria-hidden="true" style={{ color: 'var(--ink-faint)' }}>
              /
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: isLive ? 'var(--live-dot)' : 'var(--archive-dot)' }}
              />
              <span style={{ color: isLive ? 'var(--ink-muted)' : 'var(--ink-faint)' }}>
                {isLive
                  ? 'LIVE'
                  : lang === 'zh'
                    ? 'ARCHIVE · 暂离线'
                    : 'ARCHIVE · OFFLINE'}
              </span>
            </span>
          </div>

          <button
            type="button"
            data-testid="drawer-close"
            onClick={onClose}
            aria-label={lang === 'zh' ? '关闭专页' : 'Close monograph'}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-archival uppercase tracking-[0.12em] hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
            style={{ color: 'var(--ink-muted)', backgroundColor: 'var(--bg-card)' }}
          >
            <span>ESC</span>
            <X className="h-3.5 w-3.5" strokeWidth={1.7} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 sm:px-8 sm:py-7">
          {/* High-res 16:10 artwork plate */}
          <div
            className="overflow-hidden hairline-all"
            style={{ boxShadow: 'var(--shadow-plate)' }}
          >
            <WorkVisual work={work} priority />
          </div>

          {/* Title & bilingual subtitle */}
          <div className="mt-7">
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
                  <span
                    className="inline-flex items-center gap-1"
                    style={{ color: 'var(--accent)' }}
                  >
                    <Star className="h-3 w-3 fill-current" />
                    {work.stars} GitHub Stars
                  </span>
                </>
              )}
            </div>

            <h2
              data-testid="drawer-title"
              className="mt-2 font-display text-3xl font-normal leading-tight sm:text-[2.5rem]"
            >
              {work.title[lang]}
            </h2>
            <p
              className={`mt-1 font-display text-[1.12rem] ${lang === 'en' ? 'italic' : ''}`}
              style={{ color: 'var(--ink-muted)' }}
            >
              {work.subtitle[lang]}
            </p>
          </div>

          {/* Archive transparency banner */}
          {!isLive && (
            <div
              className="mt-5 flex items-start gap-3 p-3.5 text-[12.5px] leading-relaxed hairline-all"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <div>
                {lang === 'zh'
                  ? '该作品原线上预览地址当前探测为暂离线/待恢复状态。完整源代码与项目文档仍保存在下方 GitHub 仓库中。'
                  : 'The original live deployment is currently offline/archived. Full source code and documentation remain preserved in the GitHub repository below.'}
              </div>
            </div>
          )}

          {/* Curatorial Essay */}
          <div className="mt-6 space-y-3.5 text-[14.5px] leading-[1.82]" style={{ color: 'var(--ink-muted)' }}>
            <p style={{ color: 'var(--ink)' }}>{work.summary[lang]}</p>
            <p>{work.curatorialNote[lang]}</p>
          </div>

          {/* Technical & Color Study Ledger */}
          <div className="mt-7 grid grid-cols-1 gap-5 pt-5 hairline-t sm:grid-cols-2">
            <div>
              <div
                className="font-archival text-[10px] uppercase tracking-[0.16em]"
                style={{ color: 'var(--ink-faint)' }}
              >
                {lang === 'zh' ? '技术介质 MEDIUM & STACK' : 'MEDIUM & STACK'}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {work.tech.map((t) => (
                  <span
                    key={t}
                    className="px-2.5 py-1 text-[11px] font-archival hairline-all"
                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-muted)' }}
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
                {lang === 'zh' ? '光影色板 COLOR STUDY' : 'COLOR STUDY'}
              </div>
              <div className="mt-2.5 flex items-center gap-3">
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

          {/* Action buttons */}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {isLive ? (
              <a
                href={work.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-medium transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
              >
                <span>{lang === 'zh' ? '访问在线体验' : 'Open Live Experience'}</span>
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.7} />
              </a>
            ) : (
              <a
                href={work.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-medium transition-opacity hover:opacity-90"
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
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[13px] hairline-all transition-colors hover:border-[var(--rule-strong)]"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink)' }}
              >
                <Github className="h-4 w-4" strokeWidth={1.6} />
                <span>{lang === 'zh' ? 'GitHub 仓库' : 'GitHub Repo'}</span>
              </a>
            ) : (
              <a
                href={work.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[12.5px] hairline-all transition-colors hover:border-[var(--rule-strong)]"
                style={{ color: 'var(--ink-faint)' }}
              >
                <span>{lang === 'zh' ? '原部署链接 (暂离线)' : 'Original URL (Offline)'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Bottom Prev / Next Monograph Pager */}
        <div className="grid grid-cols-2 hairline-t shrink-0">
          <button
            type="button"
            data-testid="drawer-prev"
            disabled={!prevWork}
            onClick={() => prevWork && onNavigate(prevWork)}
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
            onClick={() => nextWork && onNavigate(nextWork)}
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
