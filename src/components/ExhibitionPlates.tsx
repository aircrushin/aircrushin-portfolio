import { ArrowUpRight, Star } from 'lucide-react';
import { CATEGORY_META, type WorkItem } from '../data/works';
import { WorkVisual } from './WorkVisual';

interface ExhibitionPlatesProps {
  works: WorkItem[];
  lang: 'zh' | 'en';
  onSelectWork: (work: WorkItem) => void;
  onHoverPalette: (palette: [string, string, string] | null) => void;
}

export function ExhibitionPlates({
  works,
  lang,
  onSelectWork,
  onHoverPalette,
}: ExhibitionPlatesProps) {
  // Group into alternating asymmetric gallery pairs (7/5 then 5/7)
  const pairs: [WorkItem, WorkItem | undefined][] = [];
  for (let i = 0; i < works.length; i += 2) {
    pairs.push([works[i], works[i + 1]]);
  }

  return (
    <section id="exhibition" className="relative py-16 sm:py-24 hairline-t">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8 lg:px-12">
        {/* Section heading */}
        <div className="mb-12 flex flex-col justify-between gap-4 sm:mb-16 md:flex-row md:items-end">
          <div>
            <p
              className="font-archival text-[11px] uppercase tracking-[0.2em]"
              style={{ color: 'var(--accent)' }}
            >
              01 / CURATED EXHIBITION PLATES
            </p>
            <h2 className="mt-2 font-display text-3xl font-normal sm:text-5xl">
              {lang === 'zh' ? '精选展厅' : 'Selected Exhibition'}
            </h2>
          </div>
          <p
            className="max-w-md text-[13.5px] leading-relaxed"
            style={{ color: 'var(--ink-muted)' }}
          >
            {lang === 'zh'
              ? '精选八件代表性在线作品（PL. 01 – PL. 08）。悬停画幅可感知弥散光场的色温呼应，点击任意展板进入策展专页。'
              : 'Eight signature live exhibits (PL. 01 – PL. 08). Hover any plate to shift the ambient light field; select to open its full monograph.'}
          </p>
        </div>

        {/* Asymmetric gallery plate pairs */}
        <div className="space-y-14 sm:space-y-20 lg:space-y-24">
          {pairs.map(([first, second], pairIndex) => {
            const reverse = pairIndex % 2 === 1;
            const items = [
              {
                work: first,
                colSpan: reverse ? 'lg:col-span-5 lg:mt-16' : 'lg:col-span-7',
                priority: pairIndex === 0,
              },
              ...(second
                ? [
                    {
                      work: second,
                      colSpan: reverse ? 'lg:col-span-7' : 'lg:col-span-5 lg:mt-16',
                      priority: pairIndex === 0,
                    },
                  ]
                : []),
            ];

            return (
              <div
                key={first.id}
                className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12 items-start"
              >
                {items.map(({ work, colSpan, priority }) => {
                  const catLabel = CATEGORY_META[work.category].label[lang];
                  return (
                    <article
                      key={work.id}
                      data-testid={`plate-${work.slug}`}
                      className={`group flex flex-col ${colSpan}`}
                      onMouseEnter={() => onHoverPalette(work.palette)}
                      onMouseLeave={() => onHoverPalette(null)}
                    >
                      {/* Plate meta hairline bar */}
                      <div
                        className="mb-3 flex items-center justify-between gap-2 pb-2.5 hairline-b text-[11px] font-archival uppercase tracking-[0.14em]"
                        style={{ color: 'var(--ink-faint)' }}
                      >
                        <div className="flex items-center gap-2.5">
                          <span style={{ color: 'var(--ink)' }}>{work.plateNumber}</span>
                          <span aria-hidden="true">/</span>
                          <span>{catLabel}</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          {work.stars && work.stars > 0 && (
                            <span
                              className="inline-flex items-center gap-1"
                              style={{ color: 'var(--accent)' }}
                            >
                              <Star className="h-3 w-3 fill-current" />
                              {work.stars}
                            </span>
                          )}
                          <span>{work.year}</span>
                        </div>
                      </div>

                      {/* Framed 16:10 visual plate */}
                      <button
                        type="button"
                        onClick={() => onSelectWork(work)}
                        className="relative block w-full overflow-hidden text-left hairline-all transition-all duration-500 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          boxShadow: 'var(--shadow-plate)',
                        }}
                        aria-label={`${lang === 'zh' ? '检视作品专页' : 'Inspect monograph'}: ${work.title[lang]}`}
                      >
                        <WorkVisual
                          work={work}
                          priority={priority}
                          imgClassName="group-hover:scale-[1.035]"
                        />

                        {/* Subtle bottom-right hover inspect cue */}
                        <div
                          className="pointer-events-none absolute right-3.5 bottom-3.5 flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-archival uppercase tracking-[0.14em] opacity-0 backdrop-blur-md transition-all duration-300 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            color: 'var(--ink)',
                            border: '1px solid var(--rule-strong)',
                          }}
                        >
                          <span>{lang === 'zh' ? '检视专页' : 'Inspect Plate'}</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </div>
                      </button>

                      {/* Caption & curatorial summary */}
                      <div className="mt-4 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectWork(work)}
                            className="text-left cursor-pointer group/title"
                          >
                            <h3 className="font-display text-[1.65rem] leading-tight font-normal transition-colors group-hover/title:text-[var(--accent)] sm:text-[1.9rem]">
                              {work.title[lang]}
                            </h3>
                          </button>
                          <p
                            className="mt-1.5 text-[13.5px] leading-[1.68]"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {work.summary[lang]}
                          </p>
                        </div>

                        <a
                          href={work.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${work.title[lang]} live site`}
                          className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full hairline-all transition-all duration-300 hover:scale-105 hover:border-[var(--rule-strong)]"
                          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink)' }}
                          title={lang === 'zh' ? '打开在线体验' : 'Open Live Site'}
                        >
                          <ArrowUpRight className="h-4 w-4" strokeWidth={1.6} />
                        </a>
                      </div>

                      {/* Minimal tech metadata & repo link */}
                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {work.tech.map((t) => (
                            <span
                              key={t}
                              className="px-2 py-0.5 text-[10.5px] font-archival tracking-[0.04em] hairline-all"
                              style={{
                                color: 'var(--ink-faint)',
                                backgroundColor: 'var(--bg-card)',
                              }}
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                        <a
                          href={work.repoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="editorial-link text-[11px] font-archival uppercase tracking-[0.12em]"
                          style={{ color: 'var(--ink-faint)' }}
                        >
                          GitHub ↗
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
