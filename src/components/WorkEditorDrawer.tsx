import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  MOTIF_OPTIONS,
  slugifyWork,
  type WorkCategory,
  type WorkItem,
  type WorkMotif,
  type WorkStatus,
} from '../data/works';
import type { PersistenceMode } from '../data/projects-store';
import { soundEngine } from '../physics/sound';
import { WorkVisual } from './WorkVisual';

interface WorkEditorDrawerProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialWork: WorkItem | null;
  existingIds: Set<string>;
  lang: 'zh' | 'en';
  persistenceMode: PersistenceMode;
  onClose: () => void;
  onSave: (work: WorkItem) => Promise<void> | void;
  onUploadPreview: (
    file: File
  ) => Promise<{ ok: true; path: string } | { ok: false; error: string }>;
}

const DEFAULT_PALETTES: Array<[string, string, string]> = [
  ['#2B3A67', '#5B7CFA', '#D96B43'],
  ['#B84A39', '#C9A875', '#2F4858'],
  ['#4A7C59', '#99B898', '#2F4858'],
  ['#3D5A80', '#8FB8D6', '#C4452B'],
  ['#6B4E71', '#9F84BD', '#D9B98B'],
  ['#364958', '#87BBA2', '#D4A373'],
];

function createEmptyDraft(nextCatalogNo: string): WorkItem {
  return {
    id: '',
    slug: '',
    catalogNumber: nextCatalogNo,
    title: { zh: '', en: '' },
    subtitle: { zh: '', en: '' },
    summary: { zh: '', en: '' },
    curatorialNote: { zh: '', en: '' },
    category: 'ai',
    status: 'live',
    visible: true,
    featured: false,
    year: String(new Date().getFullYear()),
    tech: ['TypeScript'],
    liveUrl: '',
    repoUrl: '',
    previewImage: '',
    palette: ['#2B3A67', '#5B7CFA', '#E86342'],
    motif: 'prism',
  };
}

export function WorkEditorDrawer({
  open,
  mode,
  initialWork,
  existingIds,
  lang,
  persistenceMode,
  onClose,
  onSave,
  onUploadPreview,
}: WorkEditorDrawerProps) {
  const [draft, setDraft] = useState<WorkItem>(() => createEmptyDraft('29'));
  const [techInput, setTechInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && initialWork) {
      setDraft({
        ...initialWork,
        title: { ...initialWork.title },
        subtitle: { ...initialWork.subtitle },
        summary: { ...initialWork.summary },
        curatorialNote: { ...initialWork.curatorialNote },
        tech: [...initialWork.tech],
        palette: [...initialWork.palette] as [string, string, string],
        previewImage: initialWork.previewImage ?? '',
      });
    } else {
      const nextNum = String(existingIds.size + 1).padStart(2, '0');
      setDraft(createEmptyDraft(nextNum));
    }
    setTechInput('');
    setError(null);
    setUploadMsg(null);
    setSubmitting(false);
  }, [open, mode, initialWork, existingIds.size]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const updateField = <K extends keyof WorkItem>(key: K, value: WorkItem[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const updateBilingual = (
    field: 'title' | 'subtitle' | 'summary' | 'curatorialNote',
    locale: 'zh' | 'en',
    value: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      [field]: { ...prev[field], [locale]: value },
    }));
  };

  const handleAddTech = () => {
    const parts = techInput
      .split(/[,，/]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setDraft((prev) => {
      const next = [...prev.tech];
      for (const p of parts) {
        if (!next.includes(p) && next.length < 10) next.push(p);
      }
      return { ...prev, tech: next };
    });
    setTechInput('');
  };

  const handleRemoveTech = (tag: string) => {
    setDraft((prev) => ({
      ...prev,
      tech: prev.tech.filter((t) => t !== tag),
    }));
  };

  const handlePaletteChange = (index: 0 | 1 | 2, value: string) => {
    setDraft((prev) => {
      const next: [string, string, string] = [...prev.palette] as [string, string, string];
      next[index] = value;
      return { ...prev, palette: next };
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setUploadMsg(null);
    const result = await onUploadPreview(file);
    setUploading(false);

    if (result.ok) {
      updateField('previewImage', result.path);
      setUploadMsg(lang === 'zh' ? `已上传至 ${result.path}` : `Uploaded to ${result.path}`);
      soundEngine.playTick(1.18);
    } else {
      setUploadMsg(result.error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const zhTitle = draft.title.zh.trim();
    const enTitle = draft.title.en.trim();
    if (!zhTitle && !enTitle) {
      setError(lang === 'zh' ? '请至少填写中文或英文标题。' : 'Please enter a Chinese or English title.');
      return;
    }

    let finalSlug = slugifyWork(draft.slug || enTitle || zhTitle);
    if (!finalSlug) {
      finalSlug = `work-${Date.now().toString(36)}`;
    }
    let finalId = mode === 'edit' && initialWork ? initialWork.id : finalSlug;

    if (mode === 'create' && existingIds.has(finalId)) {
      let suffix = 2;
      while (existingIds.has(`${finalId}-${suffix}`)) {
        suffix += 1;
      }
      finalId = `${finalId}-${suffix}`;
      finalSlug = finalId;
    }

    const cleanPalette: [string, string, string] = [
      /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(draft.palette[0].trim())
        ? draft.palette[0].trim()
        : '#2B3A67',
      /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(draft.palette[1].trim())
        ? draft.palette[1].trim()
        : '#5B7CFA',
      /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(draft.palette[2].trim())
        ? draft.palette[2].trim()
        : '#E86342',
    ];

    const finalWork: WorkItem = {
      id: finalId,
      slug: finalSlug,
      catalogNumber: draft.catalogNumber.trim() || String(existingIds.size + 1).padStart(2, '0'),
      ...(draft.plateNumber?.trim() ? { plateNumber: draft.plateNumber.trim() } : {}),
      title: {
        zh: zhTitle || enTitle,
        en: enTitle || zhTitle,
      },
      subtitle: {
        zh: draft.subtitle.zh.trim() || draft.subtitle.en.trim(),
        en: draft.subtitle.en.trim() || draft.subtitle.zh.trim(),
      },
      summary: {
        zh: draft.summary.zh.trim() || draft.summary.en.trim() || draft.subtitle.zh.trim(),
        en: draft.summary.en.trim() || draft.summary.zh.trim() || draft.subtitle.en.trim(),
      },
      curatorialNote: {
        zh: draft.curatorialNote.zh.trim() || draft.curatorialNote.en.trim() || draft.summary.zh.trim(),
        en: draft.curatorialNote.en.trim() || draft.curatorialNote.zh.trim() || draft.summary.en.trim(),
      },
      category: draft.category,
      status: draft.status,
      visible: draft.visible,
      featured: draft.featured,
      year: draft.year.trim() || String(new Date().getFullYear()),
      ...(draft.stars && draft.stars > 0 ? { stars: Math.round(draft.stars) } : {}),
      tech: draft.tech.filter(Boolean),
      liveUrl: draft.liveUrl.trim(),
      repoUrl: draft.repoUrl.trim(),
      ...(draft.previewImage?.trim() ? { previewImage: draft.previewImage.trim() } : {}),
      palette: cleanPalette,
      motif: draft.motif,
    };

    setSubmitting(true);
    try {
      await onSave(finalWork);
      soundEngine.playTick(1.22);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const previewWork: WorkItem = {
    ...draft,
    id: draft.id || 'preview',
    slug: draft.slug || 'preview-draft',
    title: {
      zh: draft.title.zh || (lang === 'zh' ? '未命名作品' : 'Untitled Work'),
      en: draft.title.en || draft.title.zh || 'Untitled Work',
    },
    previewImage: draft.previewImage?.trim() ? draft.previewImage.trim() : '',
  };

  const statusChoices: Array<{ id: WorkStatus; label: string; dot: string }> = [
    { id: 'live', label: lang === 'zh' ? '在线 LIVE' : 'LIVE', dot: 'var(--live-dot)' },
    { id: 'site', label: lang === 'zh' ? '个人站点 SITE' : 'SITE', dot: 'var(--site-dot)' },
    { id: 'archive', label: lang === 'zh' ? '归档 ARCHIVE' : 'ARCHIVE', dot: 'var(--archive-dot)' },
  ];

  const categoryChoices: WorkCategory[] = ['visual', 'spatial', 'ai', 'playful', 'sites'];

  return (
    <div
      data-testid="work-editor-drawer"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'create' ? 'Create Work' : 'Edit Work'}
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        onClick={onClose}
        className="animate-fade fixed inset-0 bg-black/55 backdrop-blur-[4px]"
        aria-hidden="true"
      />

      <aside
        className="animate-spring-sheet relative z-10 flex h-full w-full max-w-[680px] flex-col overflow-hidden border-l"
        style={{
          backgroundColor: 'var(--bg-drawer)',
          borderColor: 'var(--rule-strong)',
          color: 'var(--ink)',
        }}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-7 hairline-b shrink-0">
          <div>
            <div
              className="font-archival text-[10px] uppercase tracking-[0.18em]"
              style={{ color: 'var(--accent)' }}
            >
              {mode === 'create'
                ? lang === 'zh'
                  ? 'NEW EXHIBITION ENTRY · 新增作品'
                  : 'NEW EXHIBITION ENTRY'
                : lang === 'zh'
                  ? `EDIT CATALOG · ${draft.catalogNumber}`
                  : `EDIT CATALOG · ${draft.catalogNumber}`}
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-normal leading-tight">
              {mode === 'create'
                ? lang === 'zh'
                  ? '登记新作品到展馆'
                  : 'Register New Work'
                : draft.title[lang] || (lang === 'zh' ? '编辑作品' : 'Edit Work')}
            </h2>
          </div>

          <button
            type="button"
            data-testid="editor-close"
            onClick={onClose}
            aria-label="Close editor"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-archival uppercase tracking-[0.12em] hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
            style={{ color: 'var(--ink-muted)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <span>ESC</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Scrollable form */}
        <form
          id="work-editor-form"
          onSubmit={handleSubmit}
          className="thin-scroll flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-7"
        >
          {/* Live Visual Plate Preview */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-center">
            <div
              className="sm:col-span-6 overflow-hidden rounded-[12px] hairline-all"
              style={{ boxShadow: 'var(--shadow-plate)' }}
            >
              <WorkVisual work={previewWork} compact priority />
            </div>
            <div className="sm:col-span-6 space-y-3">
              <div
                className="font-archival text-[10px] uppercase tracking-[0.16em]"
                style={{ color: 'var(--ink-faint)' }}
              >
                {lang === 'zh' ? '展示状态与策展权重' : 'VISIBILITY & CURATION'}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="editor-visible-toggle"
                  onClick={() => updateField('visible', !draft.visible)}
                  className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11.5px] font-archival tracking-[0.06em] hairline-all transition-colors cursor-pointer"
                  style={{
                    backgroundColor: draft.visible ? 'var(--ink)' : 'var(--bg-subtle)',
                    color: draft.visible ? 'var(--bg)' : 'var(--ink-muted)',
                    borderColor: draft.visible ? 'var(--ink)' : 'var(--rule)',
                  }}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: draft.visible ? 'var(--live-dot)' : 'var(--ink-faint)',
                    }}
                  />
                  <span>
                    {draft.visible
                      ? lang === 'zh'
                        ? '前台展示中'
                        : 'Visible'
                      : lang === 'zh'
                        ? '已隐藏'
                        : 'Hidden'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="editor-featured-toggle"
                  onClick={() => updateField('featured', !draft.featured)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-archival tracking-[0.06em] hairline-all transition-colors cursor-pointer"
                  style={{
                    backgroundColor: draft.featured ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    color: draft.featured ? 'var(--accent)' : 'var(--ink-muted)',
                    borderColor: draft.featured ? 'var(--accent)' : 'var(--rule)',
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{lang === 'zh' ? '首屏精选' : 'Featured'}</span>
                </button>
              </div>

              <div>
                <label
                  className="mb-1.5 block font-archival text-[10px] uppercase tracking-[0.14em]"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  {lang === 'zh' ? '作品状态 STATUS' : 'STATUS'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {statusChoices.map((st) => {
                    const active = draft.status === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          updateField('status', st.id);
                          if (st.id === 'site' && draft.category !== 'sites') {
                            updateField('category', 'sites');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-archival uppercase tracking-[0.08em] hairline-all transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--ink)' : 'var(--bg-subtle)',
                          color: active ? 'var(--bg)' : 'var(--ink-muted)',
                          borderColor: active ? 'var(--ink)' : 'var(--rule)',
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: st.dot }}
                        />
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div
              className="rounded-[10px] px-3.5 py-2.5 text-[12.5px] hairline-all"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--ink)',
              }}
            >
              {error}
            </div>
          )}

          {/* Category + Catalog + Year + Stars */}
          <div className="space-y-3 pt-4 hairline-t">
            <div>
              <label
                className="mb-1.5 block font-archival text-[10px] uppercase tracking-[0.14em]"
                style={{ color: 'var(--ink-faint)' }}
              >
                {lang === 'zh' ? '所属分类 CATEGORY' : 'CATEGORY'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {categoryChoices.map((cat) => {
                  const active = draft.category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => updateField('category', cat)}
                      className="rounded-full px-3 py-1 text-[11px] font-archival tracking-[0.04em] hairline-all transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--ink)' : 'var(--bg-subtle)',
                        color: active ? 'var(--bg)' : 'var(--ink-muted)',
                        borderColor: active ? 'var(--ink)' : 'var(--rule)',
                      }}
                    >
                      {CATEGORY_META[cat].label[lang]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label
                  className="mb-1 block font-archival text-[10px] uppercase tracking-[0.14em]"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  {lang === 'zh' ? '编号 CAT.' : 'CATALOG NO.'}
                </label>
                <input
                  type="text"
                  value={draft.catalogNumber}
                  onChange={(e) => updateField('catalogNumber', e.target.value)}
                  placeholder="29"
                  className="w-full rounded-[9px] px-3 py-2 text-[12.5px] font-archival hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
              </div>

              <div>
                <label
                  className="mb-1 block font-archival text-[10px] uppercase tracking-[0.14em]"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  {lang === 'zh' ? '年份 YEAR' : 'YEAR'}
                </label>
                <input
                  type="text"
                  value={draft.year}
                  onChange={(e) => updateField('year', e.target.value)}
                  placeholder="2026"
                  className="w-full rounded-[9px] px-3 py-2 text-[12.5px] font-archival hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
              </div>

              <div>
                <label
                  className="mb-1 block font-archival text-[10px] uppercase tracking-[0.14em]"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  {lang === 'zh' ? 'STARS (可选)' : 'STARS'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={draft.stars ?? ''}
                  onChange={(e) =>
                    updateField('stars', e.target.value ? Number(e.target.value) : undefined)
                  }
                  placeholder="0"
                  className="w-full rounded-[9px] px-3 py-2 text-[12.5px] font-archival hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
              </div>

              <div>
                <label
                  className="mb-1 block font-archival text-[10px] uppercase tracking-[0.14em]"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  SLUG
                </label>
                <input
                  type="text"
                  value={draft.slug}
                  disabled={mode === 'edit'}
                  onChange={(e) => updateField('slug', e.target.value)}
                  placeholder="auto-slug"
                  className="w-full rounded-[9px] px-3 py-2 text-[12.5px] font-archival hairline-all bg-transparent disabled:opacity-55"
                  style={{ color: 'var(--ink)' }}
                />
              </div>
            </div>
          </div>

          {/* Bilingual Copy */}
          <div className="space-y-3.5 pt-4 hairline-t">
            <div
              className="font-archival text-[10px] uppercase tracking-[0.16em]"
              style={{ color: 'var(--ink-faint)' }}
            >
              {lang === 'zh' ? '双语标题与策展文案 BILINGUAL COPY' : 'BILINGUAL COPY (ZH / EN)'}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh' ? '中文标题 *' : 'Title (ZH) *'}
                </label>
                <input
                  type="text"
                  data-testid="editor-title-zh"
                  value={draft.title.zh}
                  onChange={(e) => updateBilingual('title', 'zh', e.target.value)}
                  placeholder="例如：暗房合成器"
                  className="w-full rounded-[9px] px-3 py-2 text-[13px] hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh' ? '英文标题 *' : 'Title (EN) *'}
                </label>
                <input
                  type="text"
                  data-testid="editor-title-en"
                  value={draft.title.en}
                  onChange={(e) => updateBilingual('title', 'en', e.target.value)}
                  placeholder="e.g. Darkroom Synth"
                  className="w-full rounded-[9px] px-3 py-2 text-[13px] hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh' ? '中文副标题 / 一句话定位' : 'Subtitle (ZH)'}
                </label>
                <input
                  type="text"
                  data-testid="editor-subtitle-zh"
                  value={draft.subtitle.zh}
                  onChange={(e) => updateBilingual('subtitle', 'zh', e.target.value)}
                  placeholder="简短副标题"
                  className="w-full rounded-[9px] px-3 py-2 text-[12.5px] hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh' ? '英文副标题' : 'Subtitle (EN)'}
                </label>
                <input
                  type="text"
                  data-testid="editor-subtitle-en"
                  value={draft.subtitle.en}
                  onChange={(e) => updateBilingual('subtitle', 'en', e.target.value)}
                  placeholder="Concise English subtitle"
                  className="w-full rounded-[9px] px-3 py-2 text-[12.5px] hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh' ? '中文简介 Summary' : 'Summary (ZH)'}
                </label>
                <textarea
                  rows={2}
                  value={draft.summary.zh}
                  onChange={(e) => updateBilingual('summary', 'zh', e.target.value)}
                  className="w-full resize-y rounded-[9px] px-3 py-2 text-[12.5px] leading-relaxed hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh' ? '英文简介 Summary' : 'Summary (EN)'}
                </label>
                <textarea
                  rows={2}
                  value={draft.summary.en}
                  onChange={(e) => updateBilingual('summary', 'en', e.target.value)}
                  className="w-full resize-y rounded-[9px] px-3 py-2 text-[12.5px] leading-relaxed hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh' ? '中文策展短评 Curatorial Note' : 'Curatorial Note (ZH)'}
                </label>
                <textarea
                  rows={3}
                  value={draft.curatorialNote.zh}
                  onChange={(e) => updateBilingual('curatorialNote', 'zh', e.target.value)}
                  className="w-full resize-y rounded-[9px] px-3 py-2 text-[12.5px] leading-relaxed hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh' ? '英文策展短评 Curatorial Note' : 'Curatorial Note (EN)'}
                </label>
                <textarea
                  rows={3}
                  value={draft.curatorialNote.en}
                  onChange={(e) => updateBilingual('curatorialNote', 'en', e.target.value)}
                  className="w-full resize-y rounded-[9px] px-3 py-2 text-[12.5px] leading-relaxed hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
              </div>
            </div>
          </div>

          {/* URLs & Tech Stack */}
          <div className="space-y-3.5 pt-4 hairline-t">
            <div
              className="font-archival text-[10px] uppercase tracking-[0.16em]"
              style={{ color: 'var(--ink-faint)' }}
            >
              {lang === 'zh' ? '外部链接与技术栈 LINKS & STACK' : 'LINKS & TECH STACK'}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  Live URL
                </label>
                <input
                  type="url"
                  data-testid="editor-live-url"
                  value={draft.liveUrl}
                  onChange={(e) => updateField('liveUrl', e.target.value)}
                  placeholder="https://example.com"
                  className="w-full rounded-[9px] px-3 py-2 text-[12.5px] font-archival hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  GitHub URL
                </label>
                <input
                  type="url"
                  data-testid="editor-repo-url"
                  value={draft.repoUrl}
                  onChange={(e) => updateField('repoUrl', e.target.value)}
                  placeholder="https://github.com/aircrushin/..."
                  className="w-full rounded-[9px] px-3 py-2 text-[12.5px] font-archival hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {lang === 'zh' ? '技术栈标签（回车或逗号添加）' : 'Tech Stack Tags (Enter or comma to add)'}
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {draft.tech.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-archival hairline-all"
                    style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink)' }}
                  >
                    <span>{tag}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTech(tag)}
                      aria-label={`Remove ${tag}`}
                      className="opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={techInput}
                  onChange={(e) => setTechInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      handleAddTech();
                    }
                  }}
                  placeholder={lang === 'zh' ? '输入标签如 WebGL, React...' : 'Add tag e.g. WebGL, React...'}
                  className="flex-1 rounded-[9px] px-3 py-1.5 text-[12.5px] hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />
                <button
                  type="button"
                  onClick={handleAddTech}
                  className="inline-flex items-center gap-1 rounded-[9px] px-3 py-1.5 text-[11.5px] font-archival hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink)' }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{lang === 'zh' ? '添加' : 'Add'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Cover Image & Visual Palette */}
          <div className="space-y-4 pt-4 hairline-t">
            <div
              className="font-archival text-[10px] uppercase tracking-[0.16em]"
              style={{ color: 'var(--ink-faint)' }}
            >
              {lang === 'zh' ? '封面图与光影色板 COVER & PALETTE' : 'COVER IMAGE & PALETTE'}
            </div>

            <div className="space-y-2">
              <label className="block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {lang === 'zh'
                  ? '封面图路径或外部 URL（留空则自动呈现生成式光学底板）'
                  : 'Cover Image Path or URL (leave empty for generative optical plate)'}
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={draft.previewImage ?? ''}
                  onChange={(e) => updateField('previewImage', e.target.value)}
                  placeholder="./previews/my-work.png"
                  className="min-w-[200px] flex-1 rounded-[9px] px-3 py-2 text-[12px] font-archival hairline-all bg-transparent"
                  style={{ color: 'var(--ink)' }}
                />

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <button
                  type="button"
                  disabled={uploading || (persistenceMode !== 'local-disk' && persistenceMode !== 'github')}
                  title={
                    persistenceMode !== 'local-disk' && persistenceMode !== 'github'
                      ? lang === 'zh'
                        ? persistenceMode === 'github-unconfigured'
                          ? '请先在 Vercel 配置 GITHUB_TOKEN 以启用封面上传'
                          : '上传封面仅在本地开发或 GitHub 写回模式下可用'
                        : persistenceMode === 'github-unconfigured'
                          ? 'Configure GITHUB_TOKEN in Vercel to enable cover uploads'
                          : 'Cover upload requires local server or GitHub write mode'
                      : undefined
                  }
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-[9px] px-3 py-2 text-[11.5px] font-archival hairline-all transition-colors hover:border-[var(--rule-strong)] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink)' }}
                >
                  {uploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {persistenceMode === 'github'
                      ? lang === 'zh'
                        ? '上传至仓库'
                        : 'Upload'
                      : lang === 'zh'
                        ? '本地上传'
                        : 'Upload'}
                  </span>
                </button>

                {draft.previewImage && (
                  <button
                    type="button"
                    onClick={() => updateField('previewImage', '')}
                    title={lang === 'zh' ? '清除封面图' : 'Clear cover image'}
                    className="inline-flex items-center gap-1 rounded-[9px] px-2.5 py-2 text-[11px] hairline-all transition-colors hover:border-[var(--accent)] cursor-pointer"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {uploadMsg && (
                <div
                  className="flex items-center gap-1.5 text-[11.5px] font-archival"
                  style={{ color: 'var(--accent)' }}
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{uploadMsg}</span>
                </div>
              )}
            </div>

            {/* 3-Color Optical Palette */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {lang === 'zh' ? '主题光影色板（驱动背景弥散光与底板）' : 'Optical Palette (Drives ambient light field)'}
                </label>
                <div className="flex items-center gap-1.5">
                  {DEFAULT_PALETTES.map((pal, idx) => (
                    <button
                      key={idx}
                      type="button"
                      title={lang === 'zh' ? '套用预设色板' : 'Apply preset palette'}
                      onClick={() => updateField('palette', [...pal] as [string, string, string])}
                      className="inline-flex items-center gap-0.5 rounded-full p-1 hairline-all hover:border-[var(--rule-strong)] cursor-pointer"
                    >
                      {pal.map((hex) => (
                        <span
                          key={hex}
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {([0, 1, 2] as const).map((idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-[9px] px-2.5 py-1.5 hairline-all"
                    style={{ backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(draft.palette[idx])
                          ? draft.palette[idx]
                          : '#2B3A67'
                      }
                      onChange={(e) => handlePaletteChange(idx, e.target.value.toUpperCase())}
                      className="h-6 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={draft.palette[idx]}
                      onChange={(e) => handlePaletteChange(idx, e.target.value)}
                      className="w-full min-w-0 bg-transparent font-archival text-[11.5px] uppercase focus:outline-none"
                      style={{ color: 'var(--ink)' }}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Generative Plate Motif */}
            <div>
              <label className="mb-1.5 block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {lang === 'zh' ? '生成式底板几何母题 MOTIF' : 'GENERATIVE PLATE MOTIF'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {MOTIF_OPTIONS.map((m) => {
                  const active = draft.motif === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => updateField('motif', m.id as WorkMotif)}
                      className="rounded-full px-2.5 py-1 text-[10.5px] font-archival hairline-all transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--ink)' : 'var(--bg-subtle)',
                        color: active ? 'var(--bg)' : 'var(--ink-muted)',
                        borderColor: active ? 'var(--ink)' : 'var(--rule)',
                      }}
                    >
                      {m.label[lang]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </form>

        {/* Bottom action bar */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-7 hairline-t shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2 text-[12px] font-archival uppercase tracking-[0.1em] hairline-all transition-colors hover:border-[var(--rule-strong)] cursor-pointer"
            style={{ color: 'var(--ink-muted)', backgroundColor: 'var(--bg-subtle)' }}
          >
            {lang === 'zh' ? '取消' : 'Cancel'}
          </button>

          <button
            type="submit"
            form="work-editor-form"
            data-testid="editor-save"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-[12.5px] font-medium transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
            style={{ backgroundColor: 'var(--ink)', color: 'var(--bg)' }}
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            <span>
              {mode === 'create'
                ? lang === 'zh'
                  ? '添加并保存'
                  : 'Create & Save'
                : lang === 'zh'
                  ? '保存修改'
                  : 'Save Changes'}
            </span>
          </button>
        </div>
      </aside>
    </div>
  );
}
