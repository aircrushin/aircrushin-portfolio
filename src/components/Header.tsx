import { useEffect, useState } from 'react';
import { Moon, Sun, Globe } from 'lucide-react';
import { AUTHOR_PROFILE } from '../data/works';

interface HeaderProps {
  lang: 'zh' | 'en';
  theme: 'paper' | 'nocturne';
  onToggleLang: () => void;
  onToggleTheme: () => void;
}

function formatChengduTime(): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Shanghai',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return 'UTC+8';
  }
}

export function Header({ lang, theme, onToggleLang, onToggleTheme }: HeaderProps) {
  const [clock, setClock] = useState<string>(() => formatChengduTime());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock(formatChengduTime());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const navItems = [
    { href: '#exhibition', num: '01', label: lang === 'zh' ? '精选展厅' : 'Exhibition' },
    { href: '#index', num: '02', label: lang === 'zh' ? '作品目录' : 'Index' },
    { href: '#colophon', num: '03', label: lang === 'zh' ? '后记联络' : 'Colophon' },
  ];

  return (
    <header
      className="sticky top-0 z-30 hairline-b backdrop-blur-md transition-colors duration-500"
      style={{ backgroundColor: 'var(--bg-elevated)' }}
    >
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8 lg:px-12">
        {/* Left: Wordmark + Chengdu telemetry */}
        <div className="flex items-center gap-4 min-w-0">
          <a
            href="#top"
            className="group inline-flex items-center gap-2.5 text-lg tracking-tight shrink-0"
          >
            <span
              className="h-2 w-2 rounded-full transition-transform duration-300 group-hover:scale-125"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            <span className="font-display text-[1.4rem] font-medium leading-none tracking-tight">
              {AUTHOR_PROFILE.handle}
            </span>
          </a>
          <span
            aria-hidden="true"
            className="hidden h-3.5 w-px md:block"
            style={{ backgroundColor: 'var(--rule-strong)' }}
          />
          <div
            className="hidden items-center gap-2 text-[11px] tracking-[0.06em] font-archival md:flex"
            style={{ color: 'var(--ink-faint)' }}
          >
            <span>{AUTHOR_PROFILE.coordinates}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[var(--ink-muted)]">{clock} CST</span>
          </div>
        </div>

        {/* Center: Editorial navigation */}
        <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="editorial-link text-[13px] tracking-[0.02em] transition-colors"
              style={{ color: 'var(--ink-muted)' }}
            >
              <span className="font-archival text-[10px] opacity-60">{item.num}</span>
              <span className="hover:text-[var(--ink)]">{item.label}</span>
            </a>
          ))}
        </nav>

        {/* Right: Language & Atmosphere Toggles */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="lang-toggle"
            onClick={onToggleLang}
            aria-label={lang === 'zh' ? 'Switch to English' : '切换至中文'}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-archival uppercase tracking-[0.12em] hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink)' }}
          >
            <Globe className="h-3.5 w-3.5 opacity-70" strokeWidth={1.6} />
            <span>{lang === 'zh' ? 'EN' : '中文'}</span>
          </button>

          <button
            type="button"
            data-testid="theme-toggle"
            onClick={onToggleTheme}
            aria-label={
              theme === 'paper'
                ? lang === 'zh'
                  ? '切换至暗房影院模式'
                  : 'Switch to Nocturne Darkroom'
                : lang === 'zh'
                  ? '切换至弥散纸本模式'
                  : 'Switch to Luminous Paper'
            }
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-archival uppercase tracking-[0.12em] hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink)' }}
          >
            {theme === 'paper' ? (
              <>
                <Moon className="h-3.5 w-3.5 opacity-75" strokeWidth={1.6} />
                <span className="hidden sm:inline">{lang === 'zh' ? '暗房' : 'Nocturne'}</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 opacity-80" strokeWidth={1.6} />
                <span className="hidden sm:inline">{lang === 'zh' ? '纸本' : 'Paper'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
