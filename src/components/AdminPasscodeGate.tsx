import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Moon,
  Sun,
} from 'lucide-react';
import { AUTHOR_PROFILE } from '../data/works';
import { soundEngine } from '../physics/sound';

interface AdminPasscodeGateProps {
  lang: 'zh' | 'en';
  theme: 'paper' | 'nocturne';
  passcodeConfigured: boolean;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onExitAdmin: () => void;
  onLogin: (passcode: string) => Promise<{ ok: true } | { ok: false; error: string }>;
}

export function AdminPasscodeGate({
  lang,
  theme,
  passcodeConfigured,
  onToggleLang,
  onToggleTheme,
  onExitAdmin,
  onLogin,
}: AdminPasscodeGateProps) {
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeConfigured) return;
    const trimmed = passcode.trim();
    if (!trimmed) {
      setError(lang === 'zh' ? '请输入管理口令。' : 'Please enter the admin passcode.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await onLogin(trimmed);
    setSubmitting(false);
    if (res.ok) {
      soundEngine.playOpen();
      setPasscode('');
    } else {
      soundEngine.playTick(0.8);
      setError(res.error);
      inputRef.current?.select();
    }
  };

  return (
    <div
      data-testid="admin-passcode-gate"
      className="admin-dot-grid relative flex h-[100dvh] w-screen flex-col items-center justify-center overflow-hidden px-4"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
    >
      {/* Ambient darkroom wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[380px] z-0"
        style={{
          background:
            theme === 'nocturne'
              ? 'radial-gradient(ellipse 65% 55% at 50% -10%, rgba(232,99,66,0.14) 0%, rgba(91,124,250,0.12) 48%, transparent 78%)'
              : 'radial-gradient(ellipse 65% 55% at 50% -10%, rgba(196,68,40,0.14) 0%, rgba(143,168,200,0.12) 48%, transparent 78%)',
        }}
      />
      <div className="grain-overlay" aria-hidden="true" />

      {/* Minimal top-right utility controls */}
      <div className="fixed right-4 top-4 z-20 flex items-center gap-1.5 sm:right-6 sm:top-5">
        <button
          type="button"
          onClick={() => {
            soundEngine.playTick(1.05);
            onToggleLang();
          }}
          aria-label={lang === 'zh' ? 'Switch to English' : '切换至中文'}
          className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-archival uppercase tracking-[0.1em] hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
          style={{ backgroundColor: 'var(--bg-hud)', color: 'var(--ink)' }}
        >
          <Globe className="h-3.5 w-3.5 opacity-70" />
          <span>{lang === 'zh' ? 'EN' : '中文'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playTick(theme === 'nocturne' ? 1.16 : 0.88);
            onToggleTheme();
          }}
          aria-label="Toggle theme"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
          style={{ backgroundColor: 'var(--bg-hud)', color: 'var(--ink)' }}
        >
          {theme === 'nocturne' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Centered darkroom unlock card */}
      <div
        className="animate-spring-pop relative z-10 w-full max-w-[420px] rounded-[20px] p-6 sm:p-8 hud-glass"
        style={{
          backgroundColor: 'var(--bg-drawer)',
          borderColor: 'var(--rule-strong)',
          boxShadow: 'var(--shadow-plate-lifted)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            <span className="font-display text-lg font-medium tracking-tight">
              {AUTHOR_PROFILE.handle}
            </span>
          </div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-archival text-[9.5px] uppercase tracking-[0.16em] hairline-all"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
          >
            <Lock className="h-2.5 w-2.5" style={{ color: 'var(--accent)' }} />
            <span>CURATOR ACCESS</span>
          </span>
        </div>

        <div className="mt-6">
          <div
            className="font-archival text-[10px] uppercase tracking-[0.18em]"
            style={{ color: 'var(--accent)' }}
          >
            {lang === 'zh' ? 'DARKROOM STUDIO · 口令门禁' : 'DARKROOM STUDIO · PASSCODE GATE'}
          </div>
          <h1 className="mt-1.5 font-display text-[1.95rem] font-normal leading-tight">
            {lang === 'zh' ? '解锁作品策展后台' : 'Unlock Curatorial Studio'}
          </h1>
          <p className="mt-2 text-[12.5px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            {lang === 'zh'
              ? '输入管理员口令以编辑作品显隐、首屏星图排序并一键同步至线上展馆。'
              : 'Enter the curator passcode to manage visibility, spotlight order, and publish directly to the live portfolio.'}
          </p>
        </div>

        {!passcodeConfigured ? (
          <div
            data-testid="passcode-unconfigured-notice"
            className="mt-5 flex items-start gap-2.5 rounded-[12px] p-3.5 text-[12px] leading-relaxed hairline-all"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--ink)',
            }}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <div>
              {lang === 'zh'
                ? '服务端尚未设置 ADMIN_PASSCODE 环境变量，后台登录已出于安全原因锁定。请在 Vercel 环境变量中配置 ADMIN_PASSCODE 后重新部署。'
                : 'ADMIN_PASSCODE is not configured on the server. Admin sign-in is locked until ADMIN_PASSCODE is set in Vercel Environment Variables.'}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-passcode-input"
                className="mb-1.5 block font-archival text-[10px] uppercase tracking-[0.15em]"
                style={{ color: 'var(--ink-faint)' }}
              >
                {lang === 'zh' ? '访问口令 · PASSCODE' : 'ADMIN PASSCODE'}
              </label>
              <div
                className="flex items-center gap-2 rounded-[12px] px-3.5 py-2.5 hairline-all transition-colors focus-within:border-[var(--accent)]"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <KeyRound className="h-4 w-4 shrink-0 opacity-60" />
                <input
                  ref={inputRef}
                  id="admin-passcode-input"
                  data-testid="passcode-input"
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={passcode}
                  onChange={(e) => {
                    setPasscode(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={lang === 'zh' ? '输入访问口令...' : 'Enter passcode...'}
                  disabled={submitting}
                  className="w-full min-w-0 bg-transparent font-archival text-[13.5px] tracking-[0.06em] focus:outline-none"
                  style={{ color: 'var(--ink)' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((prev) => !prev)}
                  aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                  className="shrink-0 opacity-60 transition-opacity hover:opacity-100 cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                data-testid="passcode-error"
                role="alert"
                className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-[12px] hairline-all"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent)',
                  color: 'var(--ink)',
                }}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              data-testid="passcode-submit"
              disabled={submitting || !passcode.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[12.5px] font-medium transition-opacity hover:opacity-90 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
              style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-3.5 w-3.5" />
              )}
              <span>
                {submitting
                  ? lang === 'zh'
                    ? '验证中...'
                    : 'Verifying...'
                  : lang === 'zh'
                    ? '解锁后台'
                    : 'Unlock Studio'}
              </span>
            </button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-between pt-4 hairline-t">
          <button
            type="button"
            data-testid="passcode-back-portfolio"
            onClick={() => {
              soundEngine.playTick(1.05);
              onExitAdmin();
            }}
            className="inline-flex items-center gap-1.5 text-[11.5px] font-archival uppercase tracking-[0.08em] transition-opacity hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{lang === 'zh' ? '返回作品集' : 'Back to Portfolio'}</span>
          </button>

          <span className="font-archival text-[10px]" style={{ color: 'var(--ink-faint)' }}>
            HTTP-ONLY · HMAC-SHA256
          </span>
        </div>
      </div>
    </div>
  );
}
