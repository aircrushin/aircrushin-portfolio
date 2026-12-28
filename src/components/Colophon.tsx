import { useState } from 'react';
import { ArrowUp, ArrowUpRight, Check, Copy, Disc3, Github, Mail } from 'lucide-react';
import { PREVIEW_IMAGES } from '../data/preview-manifest';
import { AUTHOR_PROFILE, PERSONAL_SITES } from '../data/works';

interface ColophonProps {
  lang: 'zh' | 'en';
  onHoverPalette: (palette: [string, string, string] | null) => void;
}

export function Colophon({ lang, onHoverPalette }: ColophonProps) {
  const [copied, setCopied] = useState(false);
  const [failedSites, setFailedSites] = useState<Record<string, boolean>>({});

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
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <footer id="colophon" className="relative pt-16 pb-12 sm:pt-24 sm:pb-16 hairline-t">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8 lg:px-12">
        {/* Section heading */}
        <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p
              className="font-archival text-[11px] uppercase tracking-[0.2em]"
              style={{ color: 'var(--accent)' }}
            >
              03 / SITES, COLOPHON &amp; CONTACT
            </p>
            <h2 className="mt-2 font-display text-3xl font-normal sm:text-5xl">
              {lang === 'zh' ? '个人站点与策展后记' : 'Personal Sites & Colophon'}
            </h2>
          </div>
          <p
            className="font-display italic text-xl"
            style={{ color: 'var(--ink-muted)' }}
          >
            “{AUTHOR_PROFILE.motto}”
          </p>
        </div>

        {/* 2 Verified Personal Sites */}
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 pb-16 hairline-b">
          {PERSONAL_SITES.map((site, idx) => {
            const imgSrc = PREVIEW_IMAGES[site.slug];
            const showImg = imgSrc && !failedSites[site.slug];
            return (
              <article
                key={site.id}
                onMouseEnter={() => onHoverPalette(site.palette)}
                onMouseLeave={() => onHoverPalette(null)}
                className="group grid grid-cols-1 gap-5 p-5 hairline-all transition-colors sm:grid-cols-12 sm:items-center"
                style={{ backgroundColor: 'var(--bg-card)' }}
              >
                <a
                  href={site.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block overflow-hidden hairline-all aspect-[16/10] sm:col-span-5"
                  style={{
                    background: `linear-gradient(135deg, ${site.palette[0]}30, ${site.palette[1]}25, ${site.palette[2]}30)`,
                  }}
                >
                  {showImg ? (
                    <img
                      src={imgSrc}
                      alt={site.title[lang]}
                      loading="lazy"
                      onError={() =>
                        setFailedSites((prev) => ({ ...prev, [site.slug]: true }))
                      }
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-display text-xl opacity-70">
                      {site.title.en}
                    </div>
                  )}
                </a>

                <div className="sm:col-span-7">
                  <div
                    className="flex items-center gap-2 font-archival text-[10.5px] uppercase tracking-[0.15em]"
                    style={{ color: 'var(--ink-faint)' }}
                  >
                    <span>SITE 0{idx + 1}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: 'var(--live-dot)' }}
                      />
                      LIVE
                    </span>
                    <span>·</span>
                    <span>{site.year}</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-2xl font-normal">
                    {site.title[lang]}
                  </h3>
                  <p
                    className="mt-0.5 text-[12px] font-archival"
                    style={{ color: 'var(--accent)' }}
                  >
                    {site.role[lang]}
                  </p>
                  <p
                    className="mt-2 text-[13px] leading-relaxed"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {site.description[lang]}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-4 text-[12px] font-archival uppercase tracking-[0.1em]">
                    <a
                      href={site.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="editorial-link"
                      style={{ color: 'var(--ink)' }}
                    >
                      <span>{lang === 'zh' ? '访问站点' : 'Visit Site'}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                    <a
                      href={site.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="editorial-link"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      <span>GitHub</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Contact & Channels Spread */}
        <div className="grid grid-cols-1 gap-12 py-14 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p
              className="font-archival text-[10.5px] uppercase tracking-[0.18em]"
              style={{ color: 'var(--ink-faint)' }}
            >
              {lang === 'zh' ? '策展人注记 · ABOUT THE PRACTICE' : 'CURATORIAL NOTE'}
            </p>
            <p
              className="mt-4 max-w-xl font-display text-[1.7rem] leading-[1.35] sm:text-[2rem]"
            >
              {lang === 'zh'
                ? '无论是声音实验、生成式视觉、交互式叙事，还是解决真实痛点的 AI 小工具，都在试图为屏幕留下一点温度与呼吸感。'
                : 'Whether an acoustic shader, an interactive storybook, or a quiet AI tool—each piece seeks to leave a little warmth and breathing room inside the screen.'}
            </p>
            <p
              className="mt-4 max-w-lg text-[13.5px] leading-relaxed"
              style={{ color: 'var(--ink-muted)' }}
            >
              {lang === 'zh'
                ? '开放创意技术合作、独立产品交流与音乐/视觉跨界共创。随时来信聊聊。'
                : 'Open to creative technology collaborations, indie product conversations, and audiovisual experiments. Always glad to hear from you.'}
            </p>
          </div>

          {/* Direct Links & Copy Email */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-4">
            {/* Email Copy Card */}
            <div
              className="flex flex-wrap items-center justify-between gap-4 p-5 hairline-all"
              style={{ backgroundColor: 'var(--bg-card)' }}
            >
              <div className="min-w-0">
                <div
                  className="flex items-center gap-2 font-archival text-[10.5px] uppercase tracking-[0.16em]"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  <Mail className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>{lang === 'zh' ? '直连邮箱 DIRECT EMAIL' : 'DIRECT EMAIL'}</span>
                </div>
                <a
                  href={`mailto:${AUTHOR_PROFILE.email}`}
                  className="mt-1 block truncate font-display text-2xl sm:text-[1.75rem] hover:text-[var(--accent)] transition-colors"
                >
                  {AUTHOR_PROFILE.email}
                </a>
              </div>

              <button
                type="button"
                data-testid="copy-email"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12px] font-archival uppercase tracking-[0.1em] hairline-all transition-all duration-200 cursor-pointer"
                style={{
                  backgroundColor: copied ? 'var(--ink)' : 'var(--bg-subtle)',
                  color: copied ? 'var(--bg)' : 'var(--ink)',
                }}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>{lang === 'zh' ? '已复制' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>{lang === 'zh' ? '复制邮箱' : 'Copy'}</span>
                  </>
                )}
              </button>
            </div>

            {/* Spotify & GitHub Pair */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <a
                href={AUTHOR_PROFILE.spotify}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between p-5 hairline-all transition-colors hover:border-[var(--rule-strong)]"
                style={{ backgroundColor: 'var(--bg-card)' }}
              >
                <div>
                  <div
                    className="flex items-center gap-2 font-archival text-[10.5px] uppercase tracking-[0.16em]"
                    style={{ color: 'var(--ink-faint)' }}
                  >
                    <Disc3 className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>MUSICIAN</span>
                  </div>
                  <div className="mt-1 font-display text-xl">Spotify Artist</div>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  style={{ color: 'var(--ink-muted)' }}
                />
              </a>

              <a
                href={AUTHOR_PROFILE.github}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between p-5 hairline-all transition-colors hover:border-[var(--rule-strong)]"
                style={{ backgroundColor: 'var(--bg-card)' }}
              >
                <div>
                  <div
                    className="flex items-center gap-2 font-archival text-[10.5px] uppercase tracking-[0.16em]"
                    style={{ color: 'var(--ink-faint)' }}
                  >
                    <Github className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>OPEN SOURCE</span>
                  </div>
                  <div className="mt-1 font-display text-xl">@aircrushin</div>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  style={{ color: 'var(--ink-muted)' }}
                />
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Colophon Strip */}
        <div
          className="flex flex-wrap items-center justify-between gap-4 pt-6 hairline-t text-[11px] font-archival uppercase tracking-[0.14em]"
          style={{ color: 'var(--ink-faint)' }}
        >
          <span>
            © 2026 {AUTHOR_PROFILE.handle} · {AUTHOR_PROFILE.location.en} ({AUTHOR_PROFILE.coordinates})
          </span>
          <div className="flex items-center gap-5">
            <span className="hidden sm:inline">DIFFUSE PAPER &amp; NOCTURNE EDITION</span>
            <a
              href="#top"
              className="inline-flex items-center gap-1 hover:text-[var(--ink)] transition-colors"
            >
              <span>{lang === 'zh' ? '回到顶部' : 'Top'}</span>
              <ArrowUp className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
