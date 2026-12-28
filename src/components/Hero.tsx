import { ArrowDownRight, ArrowRight, Disc3 } from 'lucide-react';
import { AUTHOR_PROFILE } from '../data/works';

interface HeroProps {
  lang: 'zh' | 'en';
  liveCount: number;
  archiveCount: number;
  sitesCount: number;
}

export function Hero({ lang, liveCount, archiveCount, sitesCount }: HeroProps) {
  return (
    <section id="top" className="relative pt-10 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8 lg:px-12">
        {/* Exhibition catalog masthead line */}
        <div
          className="mb-10 flex flex-wrap items-center justify-between gap-3 pb-4 hairline-b text-[11px] font-archival uppercase tracking-[0.16em]"
          style={{ color: 'var(--ink-faint)' }}
        >
          <span>
            {lang === 'zh'
              ? '个人作品集策展 · MONOGRAPH EDITION 2025–2026'
              : 'CURATED MONOGRAPH · EDITION 2025–2026'}
          </span>
          <span className="flex items-center gap-2">
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: 'var(--live-dot)' }}
            />
            {lang === 'zh'
              ? `${liveCount} 件在线展品 · ${archiveCount} 件归档 · ${sitesCount} 个人站点`
              : `${liveCount} LIVE WORKS · ${archiveCount} ARCHIVED · ${sitesCount} SITES`}
          </span>
        </div>

        {/* Monumental editorial headline */}
        <div className="max-w-6xl">
          <h1 className="font-display text-[1.95rem] leading-[1.18] font-normal sm:text-[3.75rem] lg:text-[4.65rem] xl:text-[5.15rem] lg:leading-[1.06]">
            {lang === 'zh' ? (
              <>
                声场、光影与算法之间，
                <span className="block mt-1.5 sm:mt-2" style={{ color: 'var(--ink-muted)' }}>
                  造可触碰的数字之物。
                </span>
              </>
            ) : (
              <>
                Sound, light &amp; systems,
                <span className="block italic mt-1 sm:mt-2" style={{ color: 'var(--ink-muted)' }}>
                  crafting tangible digital worlds.
                </span>
              </>
            )}
          </h1>
        </div>

        {/* Asymmetric editorial manifesto & architectural ledger */}
        <div className="mt-12 grid grid-cols-1 gap-10 lg:mt-16 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p
              className="max-w-2xl text-[15px] leading-[1.8] sm:text-[17px]"
              style={{ color: 'var(--ink-muted)' }}
            >
              {lang === 'zh'
                ? 'aircrushin — 坐标成都的独立创意技术者、音乐人与 AI 交互系统创作者。作品横跨音频驱动生成视觉、手绘互动叙事、三维古城空间与开源 AI 工具，始终在意光线的呼吸感、声音的纹理，以及软件里克制的人味。'
                : 'aircrushin — Independent Creative Technologist, Musician, and AI & Interactive Systems Maker based in Chengdu. Working across audio-reactive visuals, hand-drawn narrative worlds, WebGL spatial craft, and open-source AI tools with an obsession for light, texture, and tactile calm.'}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <a
                href="#exhibition"
                className="group inline-flex items-center gap-2.5 rounded-full px-6 py-3 text-[13px] font-medium tracking-[0.02em] transition-all duration-300 hover:opacity-90"
                style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
              >
                <span>{lang === 'zh' ? '进入精选展厅' : 'Enter Exhibition'}</span>
                <ArrowDownRight
                  className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:translate-y-0.5"
                  strokeWidth={1.7}
                />
              </a>

              <a
                href="#index"
                className="group inline-flex items-center gap-2 rounded-full px-5 py-3 text-[13px] tracking-[0.02em] hairline-all transition-colors hover:border-[var(--rule-strong)]"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink)' }}
              >
                <span>
                  {lang === 'zh'
                    ? `浏览完整目录 (${liveCount + archiveCount})`
                    : `Archival Index (${liveCount + archiveCount})`}
                </span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
                  strokeWidth={1.7}
                />
              </a>

              <a
                href={AUTHOR_PROFILE.spotify}
                target="_blank"
                rel="noopener noreferrer"
                className="editorial-link ml-1 text-[12px] font-archival uppercase tracking-[0.12em]"
                style={{ color: 'var(--ink-faint)' }}
              >
                <Disc3 className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>Spotify Artist</span>
              </a>
            </div>
          </div>

          {/* Right architectural ledger */}
          <div className="lg:col-span-5">
            <dl
              className="grid grid-cols-2 gap-x-6 gap-y-4 pt-5 hairline-t text-[12px]"
              style={{ borderColor: 'var(--rule-strong)' }}
            >
              <div>
                <dt
                  className="font-archival text-[10px] uppercase tracking-[0.16em]"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  {lang === 'zh' ? '坐标 LOCATION' : 'LOCATION'}
                </dt>
                <dd className="mt-1 font-medium">
                  {AUTHOR_PROFILE.location[lang]}
                </dd>
                <dd
                  className="font-archival text-[11px]"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  {AUTHOR_PROFILE.coordinates}
                </dd>
              </div>

              <div>
                <dt
                  className="font-archival text-[10px] uppercase tracking-[0.16em]"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  {lang === 'zh' ? '注记 MOTTO' : 'MOTTO'}
                </dt>
                <dd className="mt-1 font-display italic text-[16px] leading-snug">
                  {AUTHOR_PROFILE.motto}
                </dd>
              </div>

              <div className="pt-3 hairline-t">
                <dt
                  className="font-archival text-[10px] uppercase tracking-[0.16em]"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  {lang === 'zh' ? '创作维度 DISCIPLINES' : 'DISCIPLINES'}
                </dt>
                <dd className="mt-1" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh'
                    ? '音乐视觉 · 3D 叙事 · AI 系统 · 网页小品'
                    : 'Audio Visual · 3D Craft · AI · Web'}
                </dd>
              </div>

              <div className="pt-3 hairline-t">
                <dt
                  className="font-archival text-[10px] uppercase tracking-[0.16em]"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  {lang === 'zh' ? '开源注目 STARS' : 'OPEN SOURCE'}
                </dt>
                <dd className="mt-1 font-archival text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                  PromptMinder 117★ · WQ 17★
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
