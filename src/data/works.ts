import projectsData from './projects.json';
import defaultProjectsData from './default-projects.json';
import { PREVIEW_IMAGES } from './preview-manifest';

export type WorkCategory = 'visual' | 'spatial' | 'ai' | 'playful' | 'sites';

export type WorkStatus = 'live' | 'site' | 'archive';

export type WorkMotif = 'acoustic' | 'topography' | 'matrix' | 'kinetic' | 'botanical' | 'prism';

export interface BilingualText {
  zh: string;
  en: string;
}

export interface WorkItem {
  id: string;
  slug: string;
  catalogNumber: string;
  plateNumber?: string;
  title: BilingualText;
  subtitle: BilingualText;
  summary: BilingualText;
  curatorialNote: BilingualText;
  category: WorkCategory;
  status: WorkStatus;
  visible: boolean;
  featured: boolean;
  year: string;
  stars?: number;
  tech: string[];
  liveUrl: string;
  repoUrl: string;
  previewImage?: string;
  palette: [string, string, string];
  motif: WorkMotif;
}

export const AUTHOR_PROFILE = {
  handle: 'aircrushin',
  location: {
    zh: '中国 · 成都',
    en: 'Chengdu, China',
  },
  coordinates: '30.57° N, 104.06° E',
  motto: 'Seize the day · zest for life',
  role: {
    zh: '独立创意技术者 · 音乐人 · AI 与交互系统创作者',
    en: 'Independent Creative Technologist · Musician · AI & Interactive Systems Maker',
  },
  email: 'ultrav0229@gmail.com',
  github: 'https://github.com/aircrushin',
  spotify: 'https://open.spotify.com/artist/0ioqyBVFLM9ce0eFyLz2Ly',
  blog: 'https://aircrushin.github.io/',
  previousSite: 'https://aircrushin.vercel.app',
} as const;

export const CATEGORY_META: Record<
  WorkCategory,
  { label: BilingualText; code: string }
> = {
  visual: {
    label: { zh: '视觉与音乐', en: 'Visual & Sound' },
    code: 'VS',
  },
  spatial: {
    label: { zh: '空间与叙事', en: '3D & Narrative' },
    code: 'SN',
  },
  ai: {
    label: { zh: 'AI 与工具', en: 'AI & Craft' },
    code: 'AI',
  },
  playful: {
    label: { zh: '实验交互', en: 'Playful & Web' },
    code: 'PW',
  },
  sites: {
    label: { zh: '个人站点', en: 'Sites' },
    code: 'ST',
  },
};

export const MOTIF_OPTIONS: Array<{ id: WorkMotif; label: BilingualText }> = [
  { id: 'acoustic', label: { zh: '声波同心圆 (Acoustic)', en: 'Acoustic Waves' } },
  { id: 'topography', label: { zh: '地形等高线 (Topography)', en: 'Topography' } },
  { id: 'matrix', label: { zh: '数据矩阵 (Matrix)', en: 'Matrix Grid' } },
  { id: 'kinetic', label: { zh: '动力学方阵 (Kinetic)', en: 'Kinetic Frames' } },
  { id: 'botanical', label: { zh: '有机脉络 (Botanical)', en: 'Botanical Veins' } },
  { id: 'prism', label: { zh: '棱镜折射 (Prism)', en: 'Optical Prism' } },
];

const VALID_CATEGORIES = new Set<WorkCategory>(['visual', 'spatial', 'ai', 'playful', 'sites']);
const VALID_STATUSES = new Set<WorkStatus>(['live', 'site', 'archive']);
const VALID_MOTIFS = new Set<WorkMotif>(['acoustic', 'topography', 'matrix', 'kinetic', 'botanical', 'prism']);

function isHexColor(val: unknown): val is string {
  return typeof val === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val.trim());
}

export function slugifyWork(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function normalizeWorkList(input: unknown): WorkItem[] | null {
  if (!Array.isArray(input)) return null;
  const seen = new Set<string>();
  const list: WorkItem[] = [];

  for (let i = 0; i < input.length; i++) {
    const raw = input[i];
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;

    const rawId = typeof obj.id === 'string' ? obj.id.trim() : '';
    const rawSlug = typeof obj.slug === 'string' ? obj.slug.trim() : rawId;
    const slug = slugifyWork(rawSlug) || `work-${i + 1}`;
    const id = slugifyWork(rawId) || slug;
    if (seen.has(id)) continue;
    seen.add(id);

    const toBilingual = (v: unknown, fallback = ''): BilingualText => {
      if (v && typeof v === 'object') {
        const o = v as Record<string, unknown>;
        const zh = typeof o.zh === 'string' ? o.zh.trim() : '';
        const en = typeof o.en === 'string' ? o.en.trim() : '';
        return { zh: zh || en || fallback, en: en || zh || fallback };
      }
      if (typeof v === 'string') {
        const s = v.trim() || fallback;
        return { zh: s, en: s };
      }
      return { zh: fallback, en: fallback };
    };

    const title = toBilingual(obj.title, id);
    const subtitle = toBilingual(obj.subtitle);
    const summary = toBilingual(obj.summary);
    const curatorialNote = toBilingual(obj.curatorialNote);

    const category = VALID_CATEGORIES.has(obj.category as WorkCategory)
      ? (obj.category as WorkCategory)
      : 'visual';

    const status: WorkStatus = VALID_STATUSES.has(obj.status as WorkStatus)
      ? (obj.status as WorkStatus)
      : obj.kind === 'site'
        ? 'site'
        : 'live';

    const motif = VALID_MOTIFS.has(obj.motif as WorkMotif)
      ? (obj.motif as WorkMotif)
      : 'prism';

    const rawPalette = Array.isArray(obj.palette) ? obj.palette : [];
    const palette: [string, string, string] = [
      isHexColor(rawPalette[0]) ? rawPalette[0].trim() : '#2B3A67',
      isHexColor(rawPalette[1]) ? rawPalette[1].trim() : '#5B7CFA',
      isHexColor(rawPalette[2]) ? rawPalette[2].trim() : '#E86342',
    ];

    const tech = Array.isArray(obj.tech)
      ? obj.tech
          .filter((t): t is string => typeof t === 'string')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const catalogNumber =
      typeof obj.catalogNumber === 'string' && obj.catalogNumber.trim()
        ? obj.catalogNumber.trim()
        : String(i + 1).padStart(2, '0');

    const plateNumber =
      typeof obj.plateNumber === 'string' && obj.plateNumber.trim()
        ? obj.plateNumber.trim()
        : undefined;

    const previewImage =
      typeof obj.previewImage === 'string' && obj.previewImage.trim()
        ? obj.previewImage.trim()
        : undefined;

    const stars =
      typeof obj.stars === 'number' && Number.isFinite(obj.stars) && obj.stars > 0
        ? Math.round(obj.stars)
        : undefined;

    list.push({
      id,
      slug,
      catalogNumber,
      ...(plateNumber ? { plateNumber } : {}),
      title,
      subtitle,
      summary,
      curatorialNote,
      category,
      status,
      visible: typeof obj.visible === 'boolean' ? obj.visible : true,
      featured: typeof obj.featured === 'boolean' ? obj.featured : false,
      year: typeof obj.year === 'string' && obj.year.trim() ? obj.year.trim() : '2026',
      ...(stars !== undefined ? { stars } : {}),
      tech,
      liveUrl: typeof obj.liveUrl === 'string' ? obj.liveUrl.trim() : '',
      repoUrl: typeof obj.repoUrl === 'string' ? obj.repoUrl.trim() : '',
      ...(previewImage ? { previewImage } : {}),
      palette,
      motif,
    });
  }

  return list;
}

export const INITIAL_PROJECTS: WorkItem[] =
  normalizeWorkList(projectsData) ?? [];

export const DEFAULT_PROJECTS: WorkItem[] =
  normalizeWorkList(defaultProjectsData) ?? INITIAL_PROJECTS;

export function cloneProjects(list: WorkItem[]): WorkItem[] {
  return list.map((w) => ({
    ...w,
    title: { ...w.title },
    subtitle: { ...w.subtitle },
    summary: { ...w.summary },
    curatorialNote: { ...w.curatorialNote },
    tech: [...w.tech],
    palette: [...w.palette] as [string, string, string],
  }));
}

/**
 * Curated display order for the frontend Light Table, 3D Arc, and Index:
 * - Strictly excludes `visible === false`
 * - Featured live/site works take the opening centerpiece & golden corner slots first (in user order)
 * - Followed by remaining live/site works (in user order)
 * - Followed by archived works (when showArchive is enabled; featured archives first)
 */
export function getCuratedFrontendOrder(
  allProjects: WorkItem[],
  showArchive: boolean
): WorkItem[] {
  const visible = allProjects.filter((w) => w.visible);
  const activeNonArchive = visible.filter((w) => w.status !== 'archive');
  const featuredLive = activeNonArchive.filter((w) => w.featured);
  const regularLive = activeNonArchive.filter((w) => !w.featured);

  if (!showArchive) {
    return [...featuredLive, ...regularLive];
  }

  const archives = visible.filter((w) => w.status === 'archive');
  const featuredArchive = archives.filter((w) => w.featured);
  const regularArchive = archives.filter((w) => !w.featured);
  return [...featuredLive, ...regularLive, ...featuredArchive, ...regularArchive];
}

export interface SpotlightSlotInfo {
  slotIndex: number; // 0 = centerpiece, 1..4 = golden corners, 5..8 = perimeter wings
  tier: 'center' | 'corner' | 'wing';
  label: BilingualText;
}

/**
 * Computes which projects occupy the 9 first-frame constellation slots on the default frontend stage
 * (visible non-archive works ordered by featured weight + user order).
 */
export function computeSpotlightSlots(allProjects: WorkItem[]): Map<string, SpotlightSlotInfo> {
  const ordered = getCuratedFrontendOrder(allProjects, false);
  const map = new Map<string, SpotlightSlotInfo>();

  ordered.slice(0, 9).forEach((work, idx) => {
    if (idx === 0) {
      map.set(work.id, {
        slotIndex: 0,
        tier: 'center',
        label: { zh: '首屏中心锚点', en: 'Center Anchor' },
      });
    } else if (idx <= 4) {
      map.set(work.id, {
        slotIndex: idx,
        tier: 'corner',
        label: { zh: `黄金四角 #${idx + 1}`, en: `Corner #${idx + 1}` },
      });
    } else {
      map.set(work.id, {
        slotIndex: idx,
        tier: 'wing',
        label: { zh: `边缘探出 #${idx + 1}`, en: `Wing #${idx + 1}` },
      });
    }
  });

  return map;
}

/**
 * Resolves a project's preview image URL cleanly on both `/` and `/admin` routes.
 */
export function resolveWorkPreviewUrl(work: Pick<WorkItem, 'slug' | 'previewImage'>): string | undefined {
  const raw = work.previewImage !== undefined ? work.previewImage.trim() : PREVIEW_IMAGES[work.slug];
  if (!raw) return undefined;
  if (/^(https?:\/\/|data:|blob:|\/)/i.test(raw)) {
    return raw;
  }
  if (raw.startsWith('./') && typeof window !== 'undefined') {
    const pathname = window.location.pathname;
    // When on /admin/ (if ever reached directly before redirect), resolve relative to root
    if (pathname === '/admin/' || pathname.startsWith('/admin/')) {
      return `/${raw.slice(2)}`;
    }
  }
  return raw;
}
