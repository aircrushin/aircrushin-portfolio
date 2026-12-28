import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, Disc3, Github, Mail, MapPin, X } from 'lucide-react';
import { PREVIEW_IMAGES } from '../data/preview-manifest';
import { AUTHOR_PROFILE, PERSONAL_SITES } from '../data/works';
import { soundEngine } from '../physics/sound';

interface AuthorCardProps {
  open: boolean;
  lang: 'zh' | 'en';
  liveCount: number;
  archiveCount: number;
  onClose: () => void;
}

export function AuthorCard({ open, lang, liveCount, archiveCount, onClose }: AuthorCardProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(AUTHOR_PROFILE.email);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = AUTHOR_PROFILE.email;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    soundEngine.playTick(1.22);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div
      data-testid="author-card"
      role="dialog"
      aria-modal="true"
      aria-label="aircrushin dossier"
      className="fixed inset-0 z-50 flex items-start justify-start p-3 pt-[64px] sm:p-5 sm:pt-[70px]"
    >
      <div
        onClick={onClose}
        className="animate-fade fixed inset-0 bg-black/45 backdrop-blur-[3px]"
        aria-hidden="true"
      />

      <section
        className="animate-spring-pop thin-scroll relative z-10 max-h-[calc(100dvh-88px)] w-full max-w-[460px] overflow-y-auto rounded-[18px] p-5 sm:p-6 hud-glass"
        style={{ backgroundColor: 'var(--bg-drawer)', borderColor: 'var(--rule-strong)' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 hairline-b">
          <div>
            <div
              className="flex items-center gap-2 font-archival text-[10px] uppercase tracking-[0.16em]"
              style={{ color: 'var(--accent)' }}
            >
              <MapPin className="h-3 w-3" />
              <span>
                {AUTHOR_PROFILE.location[lang]} · {AUTHOR_PROFILE.coordinates}
              </span>
            </div>
            <h2 className="mt-1.5 font-display text-3xl font-normal leading-none">
              {AUTHOR_PROFILE.handle}
            </h2>
            <p className="mt-1.5 text-[12.5px]" style={{ color: 'var(--ink-muted)' }}>
              {AUTHOR_PROFILE.role[lang]}
            </p>
          </div>

          <button
            type="button"
            data-testid="author-close"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
            style={{ color: 'var(--ink-muted)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Practice Statement & Motto */}
        <div className="py-4 hairline-b">
          <p className="font-display italic text-[1.22rem]" style={{ color: 'var(--ink)' }}>
            “{AUTHOR_PROFILE.motto}”
          </p>
          <p className="mt-2 text-[13px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            {lang === 'zh'
              ? `共收录 ${liveCount + archiveCount} 件公开作品（${liveCount} 件在线可交互 + ${archiveCount} 件历史归档）。探索声音视觉、实时三维空间、生成艺术与实用 AI 系统。`
              : `Archiving ${liveCount + archiveCount} public works (${liveCount} live interactive + ${archiveCount} archived repositories) across audiovisual art, spatial 3D, and AI systems.`}
          </p>
        </div>

        {/* Email Copy + Direct Channels */}
        <div className="space-y-2.5 py-4 hairline-b">
          <div
            className="flex items-center justify-between gap-3 rounded-[12px] p-3 hairline-all"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <div className="min-w-0">
              <div
                className="flex items-center gap-1.5 font-archival text-[9.5px] uppercase tracking-[0.16em]"
                style={{ color: 'var(--ink-faint)' }}
              >
                <Mail className="h-3 w-3" />
                <span>DIRECT EMAIL</span>
              </div>
              <a
                href={`mailto:${AUTHOR_PROFILE.email}`}
                className="mt-0.5 block truncate font-archival text-[12.5px] hover:text-[var(--accent)] transition-colors"
                style={{ color: 'var(--ink)' }}
              >
                {AUTHOR_PROFILE.email}
              </a>
            </div>

            <button
              type="button"
              data-testid="copy-email"
              onClick={handleCopyEmail}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 font-archival text-[10.5px] uppercase tracking-[0.1em] hairline-all transition-colors cursor-pointer"
              style={{
                backgroundColor: copied ? 'var(--ink)' : 'var(--bg-hud-solid)',
                color: copied ? 'var(--bg)' : 'var(--ink)',
              }}
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>{lang === 'zh' ? '已复制' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>{lang === 'zh' ? '复制' : 'Copy'}</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={AUTHOR_PROFILE.github}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between rounded-[12px] p-3 hairline-all transition-colors hover:border-[var(--rule-strong)]"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="flex items-center gap-2">
                <Github className="h-4 w-4" style={{ color: 'var(--ink-muted)' }} />
                <span className="font-archival text-[11.5px]">GitHub</span>
              </div>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>

            <a
              href={AUTHOR_PROFILE.spotify}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between rounded-[12px] p-3 hairline-all transition-colors hover:border-[var(--rule-strong)]"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="flex items-center gap-2">
                <Disc3 className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <span className="font-archival text-[11.5px]">Spotify</span>
              </div>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </div>

        {/* 2 Personal Sites Quick Access */}
        <div className="pt-4">
          <div
            className="mb-2.5 font-archival text-[10px] uppercase tracking-[0.16em]"
            style={{ color: 'var(--ink-faint)' }}
          >
            {lang === 'zh' ? '个人站点 · PERSONAL SITES (2)' : 'PERSONAL SITES (2)'}
          </div>
          <div className="space-y-2">
            {PERSONAL_SITES.map((site) => (
              <a
                key={site.id}
                href={site.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 rounded-[12px] p-2.5 hairline-all transition-colors hover:border-[var(--rule-strong)]"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <div className="h-11 w-16 shrink-0 overflow-hidden rounded-[7px] hairline-all">
                  <img
                    src={PREVIEW_IMAGES[site.slug]}
                    alt={site.title[lang]}
                    loading="lazy"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-[1.05rem] leading-tight">
                    {site.title[lang]}
                  </div>
                  <div className="truncate text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {site.role[lang]}
                  </div>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
