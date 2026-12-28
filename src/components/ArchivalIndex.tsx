import { useMemo, useState } from 'react';
import { Archive, ArrowUpRight, Github, Search, Star, X } from 'lucide-react';
import { CATEGORY_META, type WorkCategory, type WorkItem } from '../data/works';

interface ArchivalIndexProps {
  works: WorkItem[];
  lang: 'zh' | 'en';
  onSelectWork: (work: WorkItem, visibleList: WorkItem[]) => void;
  onHoverWork: (work: WorkItem | null) => void;
}

type FilterKey = 'all' | WorkCategory;

const FILTER_ORDER: FilterKey[] = ['all', 'visual', 'spatial', 'ai', 'playful'];

export function ArchivalIndex({
  works,
  lang,
  onSelectWork,
  onHoverWork,
}: ArchivalIndexProps) {
  const [category, setCategory] = useState<FilterKey>('all');
  const [showArchive, setShowArchive] = useState(false);
  const [query, setQuery] = useState('');

  const liveTotal = useMemo(() => works.filter((w) => w.status === 'live').length, [works]);
  const archiveTotal = useMemo(() => works.filter((w) => w.status === 'archive').length, [works]);

  const pool = useMemo(
    () => (showArchive ? works : works.filter((w) => w.status === 'live')),
    [works, showArchive]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<FilterKey, number> = {
      all: pool.length,
      visual: 0,
      spatial: 0,
      ai: 0,
      playful: 0,
    };
    for (const w of pool) {
      counts[w.category] += 1;
    }
    return counts;
  }, [pool]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pool.filter((w) => {
      if (category !== 'all' && w.category !== category) return false;
      if (!q) return true;
      const haystack = [
        w.title.zh,
        w.title.en,
        w.subtitle.zh,
        w.subtitle.en,
        w.summary.zh,
        w.summary.en,
        w.slug,
        w.year,
        ...w.tech,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [pool, category, query]);

  return (
    <section id="index" className="relative py-16 sm:py-24 hairline-t">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8 lg:px-12">
        {/* Section heading */}
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p
              className="font-archival text-[11px] uppercase tracking-[0.2em]"
              style={{ color: 'var(--accent)' }}
            >
              02 / LIVING ARCHIVAL INDEX
            </p>
            <h2 className="mt-2 font-display text-3xl font-normal sm:text-5xl">
              {lang === 'zh' ? '完整作品目录' : 'Complete Archival Index'}
            </h2>
          </div>
          <p
            className="max-w-md text-[13.5px] leading-relaxed"
            style={{ color: 'var(--ink-muted)' }}
          >
            {lang === 'zh'
              ? `收录全部 ${liveTotal} 件已验证在线作品；开启归档开关可一并查阅 ${archiveTotal} 件暂离线项目的原始部署与源码仓库。桌面端悬停目录行可实时预览。`
              : `Indexes all ${liveTotal} verified live works. Toggle Archive to reveal ${archiveTotal} offline deployments with intact GitHub repositories. Hover rows on desktop for live plate preview.`}
          </p>
        </div>

        {/* Filter, Archive Switch & Search Bar */}
        <div className="mb-8 flex flex-col gap-4 pb-6 hairline-b lg:flex-row lg:items-center lg:justify-between">
          {/* Category pills */}
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Category filter">
            {FILTER_ORDER.map((key) => {
              const active = category === key;
              const label =
                key === 'all'
                  ? lang === 'zh'
                    ? '全部'
                    : 'All'
                  : CATEGORY_META[key].label[lang];
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`filter-${key}`}
                  onClick={() => setCategory(key)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] transition-all duration-200 cursor-pointer hairline-all"
                  style={{
                    backgroundColor: active ? 'var(--ink)' : 'var(--bg-card)',
                    color: active ? 'var(--bg)' : 'var(--ink-muted)',
                    borderColor: active ? 'var(--ink)' : 'var(--rule)',
                  }}
                >
                  <span>{label}</span>
                  <span className="font-archival text-[10.5px] opacity-70">
                    {categoryCounts[key]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right controls: Archive switch + Search */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="archive-toggle"
              aria-pressed={showArchive}
              onClick={() => setShowArchive((v) => !v)}
              className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-archival tracking-[0.04em] transition-all duration-200 cursor-pointer hairline-all"
              style={{
                backgroundColor: showArchive ? 'var(--accent-soft)' : 'var(--bg-card)',
                color: showArchive ? 'var(--accent)' : 'var(--ink-muted)',
                borderColor: showArchive ? 'var(--accent)' : 'var(--rule)',
              }}
            >
              <Archive className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>
                {lang === 'zh'
                  ? showArchive
                    ? `已含归档链接 (+${archiveTotal})`
                    : `显示归档链接 (+${archiveTotal})`
                  : showArchive
                    ? `Archive Shown (+${archiveTotal})`
                    : `Show Archive (+${archiveTotal})`}
              </span>
            </button>

            <div className="relative flex-1 min-w-[210px] sm:flex-initial sm:w-[250px]">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 opacity-50"
                strokeWidth={1.6}
              />
              <input
                type="text"
                value={query}
                data-testid="index-search"
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'zh' ? '搜索标题、技术或注记…' : 'Search title, tech, note…'}
                className="w-full rounded-full py-1.5 pr-8 pl-8.5 text-[12.5px] hairline-all transition-colors focus:border-[var(--rule-strong)]"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--ink)',
                }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={lang === 'zh' ? '清除搜索' : 'Clear search'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Table Column Header (Desktop) */}
        <div
          className="hidden grid-cols-12 items-center gap-4 pb-3 hairline-b text-[10.5px] font-archival uppercase tracking-[0.16em] lg:grid"
          style={{ color: 'var(--ink-faint)' }}
        >
          <div className="col-span-1">NO.</div>
          <div className="col-span-5">{lang === 'zh' ? '作品与策展注记' : 'WORK & CURATORIAL NOTE'}</div>
          <div className="col-span-2">{lang === 'zh' ? '维度' : 'DISCIPLINE'}</div>
          <div className="col-span-1">{lang === 'zh' ? '状态' : 'STATUS'}</div>
          <div className="col-span-1">{lang === 'zh' ? '年份' : 'YEAR'}</div>
          <div className="col-span-2 text-right">{lang === 'zh' ? '直达链接' : 'ACCESS'}</div>
        </div>

        {/* Archival Rows */}
        {filtered.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-display text-2xl" style={{ color: 'var(--ink-muted)' }}>
              {lang === 'zh' ? '没有匹配当前筛选条件的作品' : 'No works match the current filter'}
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setQuery('');
              }}
              className="mt-4 rounded-full px-4 py-1.5 text-[12px] font-archival hairline-all cursor-pointer"
              style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink)' }}
            >
              {lang === 'zh' ? '重置筛选' : 'Reset filters'}
            </button>
          </div>
        ) : (
          <div
            data-testid="index-list"
            onMouseLeave={() => onHoverWork(null)}
            className="divide-y"
            style={{ borderColor: 'var(--rule)' }}
          >
            {filtered.map((work) => {
              const isLive = work.status === 'live';
              const cat = CATEGORY_META[work.category];
              return (
                <div
                  key={work.id}
                  data-testid={`index-row-${work.slug}`}
                  data-status={work.status}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectWork(work, filtered)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectWork(work, filtered);
                    }
                  }}
                  onMouseEnter={() => onHoverWork(work)}
                  onFocus={() => onHoverWork(work)}
                  className="group grid grid-cols-1 gap-3 py-4.5 transition-colors duration-200 hover:bg-[var(--bg-subtle)] px-2 -mx-2 rounded-sm cursor-pointer lg:grid-cols-12 lg:items-center lg:gap-4"
                  style={{ borderColor: 'var(--rule)' }}
                >
                  {/* Catalog No. */}
                  <div className="flex items-center justify-between lg:col-span-1">
                    <span
                      className="font-archival text-[12px] tracking-[0.08em]"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      {work.catalogNumber}
                    </span>
                    {/* Mobile status + year */}
                    <div className="flex items-center gap-3 lg:hidden">
                      <span className="inline-flex items-center gap-1.5 font-archival text-[10.5px] uppercase tracking-[0.1em]">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: isLive ? 'var(--live-dot)' : 'var(--archive-dot)',
                          }}
                        />
                        <span style={{ color: isLive ? 'var(--ink-muted)' : 'var(--ink-faint)' }}>
                          {isLive ? 'LIVE' : lang === 'zh' ? 'ARCHIVE · 待恢复' : 'ARCHIVE'}
                        </span>
                      </span>
                      <span
                        className="font-archival text-[11px]"
                        style={{ color: 'var(--ink-faint)' }}
                      >
                        {work.year}
                      </span>
                    </div>
                  </div>

                  {/* Title & Note */}
                  <div className="lg:col-span-5 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <h3 className="font-display text-[1.35rem] leading-snug font-normal transition-colors group-hover:text-[var(--accent)] sm:text-[1.45rem]">
                        {work.title[lang]}
                      </h3>
                      {work.stars && work.stars > 0 && (
                        <span
                          className="inline-flex items-center gap-0.5 font-archival text-[10.5px]"
                          style={{ color: 'var(--accent)' }}
                        >
                          <Star className="h-2.5 w-2.5 fill-current" />
                          {work.stars}
                        </span>
                      )}
                    </div>
                    <p
                      className="mt-0.5 line-clamp-1 text-[13px]"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {work.summary[lang]}
                    </p>
                  </div>

                  {/* Category */}
                  <div className="hidden lg:col-span-2 lg:block">
                    <span
                      className="inline-flex items-center gap-1.5 text-[11.5px]"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      <span
                        className="font-archival text-[10px] opacity-55"
                      >
                        [{cat.code}]
                      </span>
                      <span>{cat.label[lang]}</span>
                    </span>
                  </div>

                  {/* Status (Desktop) */}
                  <div className="hidden lg:col-span-1 lg:block">
                    <span
                      className="inline-flex items-center gap-1.5 font-archival text-[10.5px] uppercase tracking-[0.1em]"
                      title={
                        isLive
                          ? 'HTTP 200 Verified Live'
                          : lang === 'zh'
                            ? '当前部署暂不可达，源码已归档于 GitHub'
                            : 'Deployment currently offline; source preserved on GitHub'
                      }
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: isLive ? 'var(--live-dot)' : 'var(--archive-dot)',
                        }}
                      />
                      <span style={{ color: isLive ? 'var(--ink-muted)' : 'var(--ink-faint)' }}>
                        {isLive ? 'LIVE' : 'ARCH'}
                      </span>
                    </span>
                  </div>

                  {/* Year (Desktop) */}
                  <div
                    className="hidden font-archival text-[12px] lg:col-span-1 lg:block"
                    style={{ color: 'var(--ink-faint)' }}
                  >
                    {work.year}
                  </div>

                  {/* Direct Links */}
                  <div
                    className="flex items-center justify-between gap-2 pt-1 lg:col-span-2 lg:justify-end lg:pt-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span
                      className="text-[11px] font-archival lg:hidden"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      {cat.label[lang]}
                    </span>
                    <div className="flex items-center gap-2">
                      <a
                        href={work.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-archival uppercase tracking-[0.1em] hairline-all transition-colors hover:border-[var(--rule-strong)]"
                        style={{
                          backgroundColor: isLive ? 'var(--bg-card)' : 'transparent',
                          color: isLive ? 'var(--ink)' : 'var(--ink-faint)',
                          opacity: isLive ? 1 : 0.72,
                        }}
                        title={
                          isLive
                            ? lang === 'zh'
                              ? '访问在线作品'
                              : 'Visit Live Site'
                            : lang === 'zh'
                              ? '原部署链接（当前暂离线/待恢复）'
                              : 'Original Deployment URL (Currently Offline)'
                        }
                      >
                        <span>
                          {isLive
                            ? 'Live'
                            : lang === 'zh'
                              ? '原链'
                              : 'URL'}
                        </span>
                        <ArrowUpRight className="h-3 w-3" strokeWidth={1.7} />
                      </a>
                      <a
                        href={work.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${work.title.en} GitHub repository`}
                        title="GitHub Repository"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full hairline-all transition-colors hover:border-[var(--rule-strong)] hover:text-[var(--ink)]"
                        style={{ color: 'var(--ink-muted)', backgroundColor: 'var(--bg-card)' }}
                      >
                        <Github className="h-3.5 w-3.5" strokeWidth={1.6} />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Footnote about archive transparency */}
        {showArchive && (
          <p
            className="mt-5 text-[12px] font-archival leading-relaxed"
            style={{ color: 'var(--ink-faint)' }}
          >
            {lang === 'zh'
              ? '* 注：标记为 ARCH / 归档的 8 件作品在近期探测中暂不可达（404/超时），目录如实保留原部署入口与完整 GitHub 源码仓库。'
              : '* Note: The 8 works marked ARCH were unreachable during verification; original links and full GitHub repositories are preserved transparently.'}
          </p>
        )}
      </div>
    </section>
  );
}
