export type WorkCategory = 'visual' | 'spatial' | 'ai' | 'playful' | 'sites';

export type WorkStatus = 'live' | 'archive';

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
  kind?: 'work' | 'site';
  featured?: boolean;
  year: string;
  stars?: number;
  tech: string[];
  liveUrl: string;
  repoUrl: string;
  palette: [string, string, string];
  motif: 'acoustic' | 'topography' | 'matrix' | 'kinetic' | 'botanical' | 'prism';
}

export interface PersonalSite {
  id: string;
  slug: string;
  title: BilingualText;
  role: BilingualText;
  description: BilingualText;
  liveUrl: string;
  repoUrl: string;
  year: string;
  palette: [string, string, string];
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

export const WORKS: WorkItem[] = [
  // === A. 18 VERIFIED LIVE WORKS (HTTP 200) ===
  {
    id: 'lucids',
    slug: 'lucids',
    catalogNumber: '01',
    plateNumber: 'PL. 01',
    title: { zh: 'Lucids', en: 'Lucids' },
    subtitle: {
      zh: '音频驱动实时生成式音乐视觉平台',
      en: 'Audio-Reactive Generative Music Visuals',
    },
    summary: {
      zh: '音频驱动的实时生成式音乐视觉艺术平台，让声音频谱在画布上自然呼吸与演化。',
      en: 'Audio-reactive generative visuals and AI music artwork platform where frequencies breathe across a live canvas.',
    },
    curatorialNote: {
      zh: '源自音乐制作与视觉联觉的长期探索。Lucids 将低频脉冲、谐波纹理与实时生成算法编织在一起，构建如同暗房光影放映般的沉浸式听觉视觉空间。',
      en: 'Born from a dual practice in music production and visual synesthesia, Lucids weaves low-end pulses, harmonic textures, and generative shaders into an intimate darkroom projection space.',
    },
    category: 'visual',
    status: 'live',
    featured: true,
    year: '2026',
    stars: 1,
    tech: ['JavaScript', 'Web Audio', 'Generative Visuals'],
    liveUrl: 'https://lucids.top',
    repoUrl: 'https://github.com/aircrushin/lucids',
    palette: ['#2B3A67', '#5B7CFA', '#D96B43'],
    motif: 'acoustic',
  },
  {
    id: 'yidu',
    slug: 'yidu',
    catalogNumber: '02',
    plateNumber: 'PL. 02',
    title: { zh: '《已读》(Yidu)', en: 'Yidu (Read)' },
    subtitle: {
      zh: '原创手绘互动绘本叙事游戏',
      en: 'Hand-Drawn Interactive Picture Book Game',
    },
    summary: {
      zh: '原创手绘互动绘本叙事游戏——六章 18 幕、四种结局，支持网页即玩与离线体验。',
      en: 'Original hand-drawn interactive narrative book with 6 chapters, 18 scenes, and 4 endings—playable directly in the browser or offline.',
    },
    curatorialNote: {
      zh: '以细腻手绘质感与克制节奏呈现当代人际关系中的沉默与回响。六章十八幕的分支叙事通过 Godot 4 编译为轻量级 HTML5 体验，如翻阅一本会回应情绪的纸质绘本。',
      en: 'A quiet, tactile meditation on unread pauses and unspoken replies. Built in Godot 4 and exported to HTML5, its six chapters and eighteen scenes unfold like a living paper monograph.',
    },
    category: 'spatial',
    status: 'live',
    featured: true,
    year: '2026',
    tech: ['Godot 4', 'HTML5', 'Interactive Narrative'],
    liveUrl: 'https://aircrushin.github.io/yidu/',
    repoUrl: 'https://github.com/aircrushin/yidu',
    palette: ['#C89F74', '#6E7F68', '#3B4248'],
    motif: 'topography',
  },
  {
    id: 'wenchuang-quzhou',
    slug: 'wenchuang-quzhou',
    catalogNumber: '03',
    plateNumber: 'PL. 03',
    title: { zh: '南孔造物 · Quzhou Craft Engine', en: 'Quzhou Craft Engine' },
    subtitle: {
      zh: '文化视觉转译与实体产线生成引擎',
      en: 'Cultural Visual Translation & CAD Fabrication Engine',
    },
    summary: {
      zh: '衢州文化视觉转译与实体产线生成引擎——从五大本土文化基因到多模态 AI 编译、实时 WebGL 3D 浮雕打样与工业级 SVG/DXF/STL 直出。',
      en: 'Cultural visual translation and fabrication engine turning five Quzhou heritage motifs into AI-compiled WebGL 3D reliefs and production-ready SVG/DXF/STL files.',
    },
    curatorialNote: {
      zh: '连接在地文化档案与现代数字制造的实验引擎。不仅停留在屏幕渲染，而是打通了从文化纹样语义解析、实时三维浮雕预览到数控切割与 3D 打印工业格式的完整链路。',
      en: 'Bridging regional cultural heritage and digital fabrication. Beyond screen rendering, it compiles local visual motifs through multimodal AI into real-time WebGL relief proofs and CNC/3D-print-ready geometry.',
    },
    category: 'spatial',
    status: 'live',
    featured: true,
    year: '2026',
    tech: ['WebGL', 'Multimodal AI', 'SVG / DXF / STL'],
    liveUrl: 'https://aircrushin.github.io/wenchuang-quzhou/',
    repoUrl: 'https://github.com/aircrushin/wenchuang-quzhou',
    palette: ['#B84A39', '#C9A875', '#2F4858'],
    motif: 'topography',
  },
  {
    id: 'quzhou-ancient-city',
    slug: 'quzhou-ancient-city',
    catalogNumber: '04',
    plateNumber: 'PL. 04',
    title: { zh: '衢州古城 3D', en: 'Quzhou Ancient City 3D' },
    subtitle: {
      zh: '水亭门与南孔圣地 3D 开放世界驾行模拟',
      en: '3D Open-World & Taxi Driving Simulation',
    },
    summary: {
      zh: '水亭门与南孔圣地的 3D 开放世界与出租车驾行模拟，在浏览器中漫游历史街区。',
      en: 'Interactive 3D open-world reconstruction of Shuitingmen and Nankong Sacred Land with a browser-based taxi driving simulation.',
    },
    curatorialNote: {
      zh: '将古城肌理、城门轴线与街巷烟火气转译为可在浏览器自由穿行的实时三维空间。以轻盈的几何风格与驾驶交互，让城市记忆变成可探索的沙盒剧场。',
      en: 'Translating historic city walls, lantern-lit lanes, and civic landmarks into a navigable real-time 3D sandbox—part urban cartography, part playful nocturnal drive.',
    },
    category: 'spatial',
    status: 'live',
    featured: true,
    year: '2026',
    tech: ['JavaScript', 'WebGL / 3D', 'Simulation'],
    liveUrl: 'https://aircrushin.github.io/quzhou-ancient-city/',
    repoUrl: 'https://github.com/aircrushin/quzhou-ancient-city',
    palette: ['#355C7D', '#D9A760', '#965A42'],
    motif: 'topography',
  },
  {
    id: 'organic-city-art',
    slug: 'organic-city-art',
    catalogNumber: '05',
    plateNumber: 'PL. 05',
    title: { zh: 'Organic City', en: 'Organic City' },
    subtitle: {
      zh: '有机生长城市生成艺术实验',
      en: 'Generative Organic City Art Experiment',
    },
    summary: {
      zh: '有机生长城市生成艺术实验，模拟建筑脉络如植物根系般在画布上自发延展。',
      en: 'A generative art study where urban street grids and architectural forms grow organically like living botanical veins.',
    },
    curatorialNote: {
      zh: '介于建筑图纸与生物标本之间的生成式视觉研究。算法不预设终点，让道路、街区与肌理在规则与偶然的张力中持续生长，每一次刷新都是一版独一无二的版画。',
      en: 'Suspended between architectural blueprint and botanical specimen, the system lets roads and blocks proliferate through rule-based emergence—yielding a singular algorithmic print every run.',
    },
    category: 'visual',
    status: 'live',
    featured: true,
    year: '2026',
    tech: ['JavaScript', 'Generative Art', 'Canvas'],
    liveUrl: 'https://aircrushin.github.io/organic-city-art/',
    repoUrl: 'https://github.com/aircrushin/organic-city-art',
    palette: ['#4A7C59', '#99B898', '#2F4858'],
    motif: 'botanical',
  },
  {
    id: 'prompt-minder',
    slug: 'prompt-minder',
    catalogNumber: '06',
    plateNumber: 'PL. 06',
    title: { zh: 'PromptMinder', en: 'PromptMinder' },
    subtitle: {
      zh: '开源提示词管理与团队协作平台',
      en: 'Open-Source Prompt Management & Collaboration',
    },
    summary: {
      zh: '开源提示词管理与协作平台（117★），面向团队与个人打造版本化、可复用的 Prompt 资产库。',
      en: 'Open-source prompt engineering and team collaboration platform (117★) designed to version, organize, and share high-leverage prompt libraries.',
    },
    curatorialNote: {
      zh: '在 AI 工作流日渐复杂的当下，将散落各处的提示词转化为结构化、可迭代、可共享的知识资产。凭借清晰的信息架构与务实体验在 GitHub 收获 117 颗星标。',
      en: 'Transforms ephemeral AI prompts into structured, versioned craft assets for individuals and teams. Earned 117 GitHub stars for its calm information architecture and practical workflow polish.',
    },
    category: 'ai',
    status: 'live',
    featured: true,
    year: '2026',
    stars: 117,
    tech: ['Next.js', 'Supabase', 'Open Source'],
    liveUrl: 'https://prompt-minder.com',
    repoUrl: 'https://github.com/aircrushin/promptMinder',
    palette: ['#2B4A8C', '#7195C9', '#D8A25E'],
    motif: 'matrix',
  },
  {
    id: 'chairmemo',
    slug: 'chairmemo',
    catalogNumber: '07',
    plateNumber: 'PL. 07',
    title: { zh: 'Chairmemo · 議決紀要', en: 'Chairmemo' },
    subtitle: {
      zh: '三语会议决策纪要与行动项提炼引擎',
      en: 'Trilingual Decision & Action-Item Synthesizer',
    },
    summary: {
      zh: '一键将杂乱的 WhatsApp、微信与邮件对话提炼为英/中/粤三语决策纪要与行动项（HK AI Hackathon 2026）。',
      en: 'Distills chaotic WhatsApp, WeChat, and email threads into crisp English, Mandarin, and Cantonese decision minutes and action items (HK AI Hackathon 2026).',
    },
    curatorialNote: {
      zh: '诞生于 HK AI Hackathon 2026 的跨语境协作工具。针对粤港澳与国际化团队真实沟通痛点，把碎片聊天瞬间编译为可追责、可归档的议决纪要。',
      en: 'Created at HK AI Hackathon 2026 for multilingual teams navigating cross-border chatter. Turns scattered thread noise into structured, accountable trilingual minutes in one click.',
    },
    category: 'ai',
    status: 'live',
    featured: true,
    year: '2026',
    tech: ['TypeScript', 'LLM Workflow', 'HK AI Hackathon'],
    liveUrl: 'https://aircrushin.github.io/chairmemo/',
    repoUrl: 'https://github.com/aircrushin/chairmemo',
    palette: ['#3D5A80', '#8FB8D6', '#C4452B'],
    motif: 'matrix',
  },
  {
    id: 'mccourt',
    slug: 'mccourt',
    catalogNumber: '08',
    plateNumber: 'PL. 08',
    title: { zh: 'McCourt 麦门法庭', en: 'McCourt' },
    subtitle: {
      zh: '多人点餐争论的 AI 法庭审判与 MCP 判决书',
      en: 'AI Courtroom & MCP Verdict for Group Ordering',
    },
    summary: {
      zh: '吃什么吵不明白？把多人点餐争论变成 AI 法庭审判，接入麦当劳官方只读工具生成逐人餐品判决书。',
      en: 'Turns chaotic group meal debates into an AI courtroom trial, connected to official read-only McDonald’s MCP tools to deliver itemized verdicts per person.',
    },
    curatorialNote: {
      zh: '将日常荒诞与前沿 MCP 工具协议结合的幽默交互作品。用庄严的法庭审理仪轨化解“中午吃什么”的世纪难题，展现技术之外的轻松想象力。',
      en: 'A witty intersection of everyday comedy and the Model Context Protocol—applying formal courtroom theater and live menu tools to settle the eternal question of what everyone is ordering.',
    },
    category: 'playful',
    status: 'live',
    featured: true,
    year: '2026',
    tech: ['TypeScript', 'MCP', 'AI Agents'],
    liveUrl: 'https://mccourt.vercel.app',
    repoUrl: 'https://github.com/aircrushin/mccourt',
    palette: ['#C4452B', '#DFA83C', '#2E2D2A'],
    motif: 'kinetic',
  },
  {
    id: 'affui',
    slug: 'affui',
    catalogNumber: '09',
    title: { zh: 'affui — 弥散渐变美学实验', en: 'affui — Diffuse Gradient Lab' },
    subtitle: {
      zh: '秒级创作高质感弥散渐变背景的视觉实验工具',
      en: 'High-Craft Diffuse Mesh Gradient Studio',
    },
    summary: {
      zh: '秒级创作高质感弥散渐变背景的视觉实验工具，探索柔和光影与色彩氛围的边界。',
      en: 'A lightweight visual lab for crafting refined, atmospheric diffuse gradient canvases in seconds.',
    },
    curatorialNote: {
      zh: '本站弥散光影背景的直系美学源头。聚焦色彩过渡中的呼吸感与毛玻璃透光质感，让设计师与开发者直观调校光线情绪。',
      en: 'Direct aesthetic ancestor of this portfolio’s ambient light field—focused on luminous color transitions, frosted glass softness, and tactile optical mood.',
    },
    category: 'visual',
    status: 'live',
    year: '2026',
    tech: ['TypeScript', 'Color Lab', 'Visual Design'],
    liveUrl: 'https://affui.vercel.app',
    repoUrl: 'https://github.com/aircrushin/affui',
    palette: ['#E09F7D', '#8FA8C8', '#D8C3A5'],
    motif: 'prism',
  },
  {
    id: 'livedrop',
    slug: 'livedrop',
    catalogNumber: '10',
    title: { zh: 'LiveDrop', en: 'LiveDrop' },
    subtitle: {
      zh: '实时音乐与现场互动体验项目',
      en: 'Real-Time Music & Live Interactive Experience',
    },
    summary: {
      zh: '正在构建中的实时音乐与现场互动体验项目，探索演出场景中的即时视觉与听众共振。',
      en: 'An evolving real-time music and live interactive platform exploring stage presence and audience resonance.',
    },
    curatorialNote: {
      zh: 'Lucids 宇宙下的现场支线实验，面向实时演出与声音共创，探索音乐人在现场如何与观众建立低延迟的视听连接。',
      en: 'A live-performance branch of the Lucids universe exploring low-latency audiovisual interaction between musicians and listeners in real time.',
    },
    category: 'visual',
    status: 'live',
    year: '2026',
    tech: ['TypeScript', 'Live Audio', 'Interactive'],
    liveUrl: 'https://live.lucids.top/',
    repoUrl: 'https://github.com/aircrushin/livedrop-0208',
    palette: ['#53439C', '#B65E9E', '#E3967E'],
    motif: 'acoustic',
  },
  {
    id: 'wq-alpha-agent',
    slug: 'wq-alpha-agent',
    catalogNumber: '11',
    title: { zh: 'WQ Alpha Agent', en: 'WQ Alpha Agent' },
    subtitle: {
      zh: 'LLM 驱动的自动化 Alpha 因子研究代理',
      en: 'LLM-Driven WorldQuant BRAIN Alpha Research Agent',
    },
    summary: {
      zh: 'LLM 驱动的 WorldQuant BRAIN 自动化 Alpha 因子研究代理与中文研究指南（17★）。',
      en: 'LLM-powered autonomous Alpha factor research agent for WorldQuant BRAIN accompanied by a comprehensive Chinese research guide (17★).',
    },
    curatorialNote: {
      zh: '将大语言模型的假设生成能力与量化因子回测闭环结合，并配以系统化的中文方法论指南，降低量化因子研究的探索门槛。',
      en: 'Combines LLM hypothesis synthesis with automated WorldQuant BRAIN factor evaluation, paired with a clear Chinese research handbook.',
    },
    category: 'ai',
    status: 'live',
    year: '2026',
    stars: 17,
    tech: ['Python', 'LLM Agent', 'Quantitative Research'],
    liveUrl: 'https://wq.lucids.top/',
    repoUrl: 'https://github.com/aircrushin/wq-alpha-agent',
    palette: ['#1F4E5F', '#79A8A9', '#CE9F6F'],
    motif: 'matrix',
  },
  {
    id: 'restor',
    slug: 'restor',
    catalogNumber: '12',
    title: { zh: 'Restor', en: 'Restor' },
    subtitle: {
      zh: 'AI 音频增强与自然度优化平台',
      en: 'AI Audio Naturalness & Restoration Studio',
    },
    summary: {
      zh: 'AI 音频增强与自然度优化平台（Make your AI audio undetectable），为生成音频赋予真实声学质感。',
      en: 'AI audio enhancement and acoustic naturalness platform built to make synthetic audio sound organic and studio-authentic.',
    },
    curatorialNote: {
      zh: '从音乐人敏锐的听觉出发，针对 AI 合成语音与音频常有的频段生硬与数字伪影，提供面向自然听感的细粒度声学修整方案。',
      en: 'Approached with a musician’s ear—smoothing out the metallic artifacts and flat dynamics of generated audio toward believable studio warmth.',
    },
    category: 'visual',
    status: 'live',
    year: '2026',
    tech: ['TypeScript', 'Audio Processing', 'AI'],
    liveUrl: 'https://restor-theta.vercel.app',
    repoUrl: 'https://github.com/aircrushin/restor',
    palette: ['#4A5568', '#8FA3AE', '#CC7E5B'],
    motif: 'acoustic',
  },
  {
    id: 'auto-attack',
    slug: 'auto-attack',
    catalogNumber: '13',
    title: { zh: 'autoAttack', en: 'autoAttack' },
    subtitle: {
      zh: '压缩器 Attack Time 快速参数建议器',
      en: 'Compressor Attack Time Advisor for Music Producers',
    },
    summary: {
      zh: '面向音乐制作人的压缩器 Attack Time 快速参数建议器，帮助混音时更精准控制瞬态动态。',
      en: 'A focused utility for music producers that suggests compressor attack time settings to sculpt transients cleanly during mixing.',
    },
    curatorialNote: {
      zh: '一把小巧精准的混音游标卡尺。将鼓组、人声与贝斯的瞬态控制经验浓缩为直观的交互参考工具，减少反复盲调的听觉疲劳。',
      en: 'A pocket caliper for mixing engineers—distilling transient-shaping heuristics across drums, vocals, and bass into immediate, distraction-free guidance.',
    },
    category: 'visual',
    status: 'live',
    year: '2025',
    tech: ['Vue', 'Music Production', 'DSP Utility'],
    liveUrl: 'https://auto-attack.vercel.app',
    repoUrl: 'https://github.com/aircrushin/autoAttack',
    palette: ['#5A6B58', '#A6B6A3', '#C8664B'],
    motif: 'acoustic',
  },
  {
    id: 'git-year',
    slug: 'git-year',
    catalogNumber: '14',
    title: { zh: 'GitYear Studio', en: 'GitYear Studio' },
    subtitle: {
      zh: 'GitHub 年度开发者报告与视觉卡片生成器',
      en: 'Annual GitHub Developer Report & Visual Card Studio',
    },
    summary: {
      zh: '一键生成你的 GitHub 年度开发者报告与视觉卡片，将一整年的提交轨迹化作可分享的年度海报。',
      en: 'Generates personalized annual GitHub developer reports and shareable typographic cards from a year of commits.',
    },
    curatorialNote: {
      zh: '把冷静的提交记录重新编排为带有仪式感的年度纪念册。使用 TypeScript 与 TanStack 构建流畅的数据拉取与即时视觉排版。',
      en: 'Reimagines cold commit logs as a commemorative annual print—built with TypeScript and TanStack for crisp data visualization and instant card export.',
    },
    category: 'ai',
    status: 'live',
    year: '2025',
    tech: ['TypeScript', 'TanStack', 'Data Storytelling'],
    liveUrl: 'https://git-year.vercel.app/',
    repoUrl: 'https://github.com/aircrushin/git-year',
    palette: ['#2E6F40', '#77B28C', '#C2A878'],
    motif: 'matrix',
  },
  {
    id: 'llm-readify',
    slug: 'llm-readify',
    catalogNumber: '15',
    title: { zh: 'LLM Readify', en: 'LLM Readify' },
    subtitle: {
      zh: '网页 URL 纯净大模型文本提纯工具',
      en: 'Clean Webpage-to-LLM Plain Text Purifier',
    },
    summary: {
      zh: '将任意网页 URL 提纯为适合大模型阅读的干净纯文本，剔除版面噪音与冗余标签。',
      en: 'Distills any webpage URL into clean, token-efficient plain text optimized for LLM ingestion and research workflows.',
    },
    curatorialNote: {
      zh: '为 AI 阅读习惯量身打造的轻量化净水器。输入链接即得结构清晰、无广告干扰的 Markdown/纯文本，让上下文窗口专注于真正的内容。',
      en: 'A minimal text purifier built for AI reading workflows—stripping layout noise and boilerplate so every context token carries signal.',
    },
    category: 'ai',
    status: 'live',
    year: '2026',
    tech: ['TypeScript', 'Content Extraction', 'LLM Utility'],
    liveUrl: 'https://llm-readify.vercel.app',
    repoUrl: 'https://github.com/aircrushin/llm-readify',
    palette: ['#364958', '#87BBA2', '#B7D3C2'],
    motif: 'matrix',
  },
  {
    id: 'pulse',
    slug: 'pulse',
    catalogNumber: '16',
    title: { zh: 'Pulse', en: 'Pulse' },
    subtitle: {
      zh: '60 秒发起线下即时微活动',
      en: 'Instant Micro-Events for Real-World Connection',
    },
    summary: {
      zh: '60 秒发起线下即时微活动，促成真实世界连接（Instant Micro-Events for Real-World Connection）。',
      en: 'Launch spontaneous real-world micro-events in 60 seconds—designed to move warm human connection off feeds and into physical space.',
    },
    curatorialNote: {
      zh: '反冗余社交的产品实验。去掉漫长的群聊拉扯与繁琐报名，只保留时间、地点与一触即达的同行邀请，把数字工具重新拉回线下温度。',
      en: 'An antidote to bloated social planning: removing endless group-chat friction so a spontaneous coffee walk or jam session comes together in under a minute.',
    },
    category: 'playful',
    status: 'live',
    year: '2026',
    tech: ['JavaScript', 'Social Utility', 'Web App'],
    liveUrl: 'https://pu1se.vercel.app',
    repoUrl: 'https://github.com/aircrushin/pulse',
    palette: ['#D65A31', '#E8997B', '#4A4E57'],
    motif: 'kinetic',
  },
  {
    id: 'magic-nine-square',
    slug: 'magic-nine-square',
    catalogNumber: '17',
    title: { zh: 'Magic Nine Square · 魔术九宫格', en: 'Magic Nine Square' },
    subtitle: {
      zh: '互动式魔术九宫格视觉与交互小品',
      en: 'Interactive Magic Grid Visual Vignette',
    },
    summary: {
      zh: '互动式魔术九宫格视觉与交互小品，在极简方格秩序中藏入意料之外的动效趣味。',
      en: 'A playful interactive nine-square grid study pairing Swiss geometric discipline with surprising optical micro-interactions.',
    },
    curatorialNote: {
      zh: '一件轻盈的网页小品。在三乘三的极简矩阵中探索视觉错觉、悬停反馈与空间节奏，如同摆在书桌上的小型动力学玩具。',
      en: 'A tactile web vignette exploring optical play, spatial rhythm, and kinetic delight inside a disciplined 3×3 frame.',
    },
    category: 'playful',
    status: 'live',
    year: '2026',
    tech: ['TypeScript', 'Next.js', 'Micro-Interaction'],
    liveUrl: 'https://magic-nine-square-grid.vercel.app',
    repoUrl: 'https://github.com/aircrushin/magic-nine-square-grid',
    palette: ['#6B4E71', '#9F84BD', '#D9B98B'],
    motif: 'prism',
  },
  {
    id: 'scentelli',
    slug: 'scentelli',
    catalogNumber: '18',
    title: { zh: 'Scentelli', en: 'Scentelli' },
    subtitle: {
      zh: '化妆品成分安全与引导体验平台',
      en: 'Cosmetic Safety & Ingredient Guidance Platform',
    },
    summary: {
      zh: '化妆品成分安全与引导体验平台（Cosmetic Safety Platform），用温和清晰的交互解读复杂成分表。',
      en: 'Cosmetic safety and onboarding experience platform translating dense ingredient labels into calm, transparent personal guidance.',
    },
    curatorialNote: {
      zh: '用克制的编辑式引导流程消解成分查询的焦虑感。通过分步式体验与清晰的信息层级，帮助用户建立对日化成分的理性认知。',
      en: 'Replaces cluttered chemical databases with a calm, step-by-step onboarding journey designed for clarity and everyday trust.',
    },
    category: 'playful',
    status: 'live',
    year: '2025',
    tech: ['TypeScript', 'Next.js', 'Product Design'],
    liveUrl: 'https://5120-onboarding-tm1.vercel.app',
    repoUrl: 'https://github.com/aircrushin/scentelli',
    palette: ['#A47E7A', '#D6B8AE', '#5E716A'],
    motif: 'botanical',
  },

  // === C. 8 ARCHIVED / CURRENTLY OFFLINE WORKS ===
  {
    id: 'jinjiang-3d',
    slug: 'jinjiang-3d',
    catalogNumber: '19',
    title: { zh: '锦江千年 · 白鹭湾巡检孪生', en: 'Jinjiang 3D · Bailuwan Twin' },
    subtitle: {
      zh: '基于 OpenStreetMap 的成都锦江区三维城市与巡检孪生演示',
      en: 'Chengdu Jinjiang OSM 3D Urban & Inspection Twin',
    },
    summary: {
      zh: '基于 OpenStreetMap 数据的成都锦江区三维城市与白鹭湾巡检孪生演示（归档/待恢复）。',
      en: '3D urban visualization and inspection twin of Chengdu’s Jinjiang District & Bailuwan based on OpenStreetMap data (Archived).',
    },
    curatorialNote: {
      zh: '以居住地成都锦江为样本的三维数字孪生实验。该部署链接当前暂离线，完整源码与实现细节保留在 GitHub 仓库归档中。',
      en: 'A hometown digital-twin prototype built around Chengdu’s Jinjiang river corridor and Bailuwan wetlands. Live deployment is currently offline; full source remains archived on GitHub.',
    },
    category: 'spatial',
    status: 'archive',
    year: '2026',
    tech: ['OpenStreetMap', '3D Urban Twin', 'WebGL'],
    liveUrl: 'https://jinjiang-3d.vercel.app',
    repoUrl: 'https://github.com/aircrushin/jinjiang-3d',
    palette: ['#3B6064', '#87BBA2', '#C9A26D'],
    motif: 'topography',
  },
  {
    id: 'agent-prompt-kit',
    slug: 'agent-prompt-kit',
    catalogNumber: '20',
    title: { zh: 'Agent Prompt Kit', en: 'Agent Prompt Kit' },
    subtitle: {
      zh: '指挥 Coding Agent 的 10 条精选 Prompt Skill',
      en: '10 Curated Prompt Skills for Coding Agents',
    },
    summary: {
      zh: '指挥 Coding Agent 最好用的 10 条 Prompt Skill 集合，沉淀工程协作最佳实践（归档/待恢复）。',
      en: 'A curated kit of 10 high-leverage prompt skills crafted for directing autonomous coding agents cleanly (Archived).',
    },
    curatorialNote: {
      zh: '提炼自高频 AI 结对编程实战的十套指令模式，外部展示页暂不可达，可直接前往 GitHub 仓库查阅全部 Skill 源码。',
      en: 'Distilled from intensive daily pairing with coding agents. While the external skills showcase URL is currently unavailable, the full prompt kit is readable in the GitHub repository.',
    },
    category: 'ai',
    status: 'archive',
    year: '2026',
    tech: ['Prompt Skills', 'Coding Agents', 'Markdown'],
    liveUrl: 'https://skills.sh/aircrushin/agent-prompt-kit',
    repoUrl: 'https://github.com/aircrushin/agent-prompt-kit',
    palette: ['#33415C', '#7D8597', '#C45B40'],
    motif: 'matrix',
  },
  {
    id: 'deepsleep-youtube',
    slug: 'deepsleep-youtube',
    catalogNumber: '21',
    title: { zh: 'DeepSleep for YouTube', en: 'DeepSleep for YouTube' },
    subtitle: {
      zh: 'AI 音频滤波助眠 Chrome 扩展',
      en: 'AI Audio-Filtering Sleep Chrome Extension',
    },
    summary: {
      zh: 'AI 音频滤波助眠 Chrome 扩展，柔和衰减刺耳频段，让深夜视频播放更适合伴眠（归档/待恢复）。',
      en: 'A Chrome extension applying gentle audio filtering to YouTube playback for calmer late-night listening and sleep (Archived).',
    },
    curatorialNote: {
      zh: '声音敏感者写给深夜的实用工具：在浏览器音频管线中平滑削减突兀高频与响度尖峰。官网部署暂离线，扩展源码保存在 GitHub。',
      en: 'Built for late-night listeners sensitive to sudden loudness spikes—softening harsh frequencies directly in the browser audio chain. Landing page is archived; source lives on GitHub.',
    },
    category: 'visual',
    status: 'archive',
    year: '2025',
    tech: ['Chrome Extension', 'Web Audio API', 'DSP'],
    liveUrl: 'https://deepsleep-youtube.vercel.app/',
    repoUrl: 'https://github.com/aircrushin/deepsleep-for-youtube',
    palette: ['#232946', '#6C7A9C', '#B8C1EC'],
    motif: 'acoustic',
  },
  {
    id: 'one-env',
    slug: 'one-env',
    catalogNumber: '22',
    title: { zh: 'OneEnv', en: 'OneEnv' },
    subtitle: {
      zh: '轻量级环境变量与版本回滚管理中心',
      en: 'Lightweight Env & Version Rollback Manager',
    },
    summary: {
      zh: '轻量级个人与小团队环境变量与版本回滚管理中心，简化多端密钥同步（归档/待恢复）。',
      en: 'A lightweight environment-variable manager with versioned rollback designed for solo builders and small teams (Archived).',
    },
    curatorialNote: {
      zh: '解决独立开发者多台设备与多项目间 `.env` 同步混乱的轻量方案，支持历史版本追踪与回滚。当前在线部署已归档。',
      en: 'Designed to tame scattered `.env` files across indie projects with clean revision history and instant rollback. Currently archived offline.',
    },
    category: 'ai',
    status: 'archive',
    year: '2025',
    tech: ['TypeScript', 'DevTools', 'Config Management'],
    liveUrl: 'https://one-env.vercel.app',
    repoUrl: 'https://github.com/aircrushin/one-env',
    palette: ['#2F3E46', '#6B9080', '#CCE3DE'],
    motif: 'matrix',
  },
  {
    id: 'lifevault',
    slug: 'lifevault',
    catalogNumber: '23',
    title: { zh: 'LifeVault', en: 'LifeVault' },
    subtitle: {
      zh: '健康数据加密与资产化平台',
      en: 'Encrypted Personal Health Data Platform',
    },
    summary: {
      zh: '健康数据加密与资产化平台，探索个人体征档案的隐私保护与长期自主管理（归档/待恢复）。',
      en: 'An encrypted personal health vault exploring privacy-first storage and long-term ownership of biometric records (Archived).',
    },
    curatorialNote: {
      zh: '围绕个人健康数据的长期归属感与端侧加密理念构建的早期原型。线上预览已进入归档状态，仓库持续开放查阅。',
      en: 'An architectural exploration in sovereign, encrypted personal health records. The preview host is currently offline; code remains available on GitHub.',
    },
    category: 'ai',
    status: 'archive',
    year: '2025',
    tech: ['TypeScript', 'Encryption', 'Health Data'],
    liveUrl: 'https://lifevault-opal.vercel.app',
    repoUrl: 'https://github.com/aircrushin/lifevault',
    palette: ['#354F52', '#84A98C', '#CAD2C5'],
    motif: 'botanical',
  },
  {
    id: 'yuanhai',
    slug: 'yuanhai',
    catalogNumber: '24',
    title: { zh: '渊海 Yuanhai', en: 'Yuanhai' },
    subtitle: {
      zh: '趣味 AI 命理互动实验',
      en: 'Playful AI Divination & Cultural Experiment',
    },
    summary: {
      zh: '趣味 AI 命理互动实验，以当代界面语言重新演绎传统术数问答体验（归档/待恢复）。',
      en: 'A playful interactive AI divination study reimagining classical Eastern fortune-telling in a contemporary web interface (Archived).',
    },
    curatorialNote: {
      zh: '传统文化符号与生成式对话的一次轻盈碰撞。原部署站点暂未在线，源码留存于 GitHub 归档。',
      en: 'A lighthearted dialogue between traditional symbolic frameworks and modern generative UI. Original deployment is archived offline.',
    },
    category: 'playful',
    status: 'archive',
    year: '2025',
    tech: ['TypeScript', 'AI Interaction', 'Cultural Web'],
    liveUrl: 'https://yuanhai.vercel.app',
    repoUrl: 'https://github.com/aircrushin/yuanhai',
    palette: ['#2B3A42', '#7A6F5D', '#C4533A'],
    motif: 'prism',
  },
  {
    id: 'sleek-pix',
    slug: 'sleek-pix',
    catalogNumber: '25',
    title: { zh: 'Sleek Pix Compressor', en: 'Sleek Pix Compressor' },
    subtitle: {
      zh: '极简纯前端图片压缩工具',
      en: 'Minimal Client-Side Image Compressor',
    },
    summary: {
      zh: '极简纯前端图片压缩工具，本地浏览器即时瘦身，无需上传服务器（归档/待恢复）。',
      en: 'A zero-upload, browser-native image compressor built for speed, visual fidelity, and privacy (Archived).',
    },
    curatorialNote: {
      zh: '追求拖拽即用、零打扰的本地图像压缩小工具。原 Zeabur 节点当前暂不可达，源码可在 GitHub 本地运行。',
      en: 'Crafted around drag-and-drop immediacy with all compression happening locally in the browser. Original Zeabur host is archived offline.',
    },
    category: 'visual',
    status: 'archive',
    year: '2025',
    tech: ['Frontend', 'Canvas Compression', 'Utility'],
    liveUrl: 'https://sleek-pix.zeabur.app/',
    repoUrl: 'https://github.com/aircrushin/sleek-pix-compressor',
    palette: ['#495057', '#ADB5BD', '#D68C45'],
    motif: 'prism',
  },
  {
    id: 'toilex',
    slug: 'toilex',
    catalogNumber: '26',
    title: { zh: 'Toilex', en: 'Toilex' },
    subtitle: {
      zh: 'React Router 全栈实验应用',
      en: 'React Router Full-Stack Web Experiment',
    },
    summary: {
      zh: '基于 React Router 构建的全栈实验应用，探索现代路由数据流与全栈交互范式（归档/待恢复）。',
      en: 'A full-stack web experiment built with React Router exploring modern loader/action data flows (Archived).',
    },
    curatorialNote: {
      zh: '围绕 React Router 全栈架构开展的工程实践样本。当前 Vercel 预览链接已归档，代码结构保留在 GitHub 供参考。',
      en: 'An engineering study exploring full-stack routing patterns and progressive enhancement with React Router. Deployment is archived offline.',
    },
    category: 'playful',
    status: 'archive',
    year: '2025',
    tech: ['React Router', 'TypeScript', 'Full-Stack'],
    liveUrl: 'https://toilex.vercel.app',
    repoUrl: 'https://github.com/aircrushin/toilex',
    palette: ['#3D405B', '#81B29A', '#E07A5F'],
    motif: 'kinetic',
  },
];

// === B. 2 PERSONAL SITES & ARCHIVES (HTTP 200 VERIFIED) ===
export const PERSONAL_SITES: PersonalSite[] = [
  {
    id: 'indieai-blog',
    slug: 'indieai-blog',
    title: { zh: 'indieai Blog', en: 'indieai Blog' },
    role: { zh: '技术随笔与独立开发笔记', en: 'Personal Essays & Indie Dev Notes' },
    description: {
      zh: '记录 AI 工具构建、独立开发思考与日常技术观察的长期写作空间。',
      en: 'Long-form essays, engineering reflections, and field notes on AI systems and independent making.',
    },
    liveUrl: 'https://aircrushin.github.io/',
    repoUrl: 'https://github.com/aircrushin/aircrushin.github.io',
    year: '2025–2026',
    palette: ['#3A4F63', '#8FA6B2', '#D4A373'],
  },
  {
    id: 'yuhan-me',
    slug: 'yuhan-me',
    title: { zh: 'yuhan-me (早期主页)', en: 'yuhan-me (Previous Portfolio)' },
    role: { zh: '上一代个人主页归档', en: 'Previous Edition Personal Site' },
    description: {
      zh: '保留在线的前一版个人主页与早期项目展示，记录视觉语言与作品脉络的演进。',
      en: 'The preceding edition of the personal site—preserved online as a milestone in visual and technical evolution.',
    },
    liveUrl: 'https://aircrushin.vercel.app',
    repoUrl: 'https://github.com/aircrushin/yuhan-me',
    year: '2025',
    palette: ['#5C5470', '#B9B4C7', '#D68C65'],
  },
];

// Unified 28-piece catalog (18 Live Works + 2 Personal Sites + 8 Archive Works)
export const PERSONAL_SITE_EXHIBITS: WorkItem[] = PERSONAL_SITES.map((site, idx) => ({
  id: site.id,
  slug: site.slug,
  catalogNumber: `S${idx + 1}`,
  plateNumber: `SITE 0${idx + 1}`,
  title: site.title,
  subtitle: site.role,
  summary: site.description,
  curatorialNote: {
    zh: idx === 0
      ? '记录独立开发、AI 系统构建与日常技术观察的长期随笔空间，与实验作品共同构成创作者的文字索引。'
      : '完整保留的上一代个人站点档案，映照不同阶段的视觉语言、排版直觉与作品演进脉络。',
    en: idx === 0
      ? 'A living notebook of essays on independent making, AI systems, and creative technology—serving as the written counterpart to the visual archive.'
      : 'The preserved previous edition of the personal site—capturing an earlier chapter of visual language and portfolio evolution.',
  },
  category: 'sites',
  status: 'live',
  kind: 'site',
  year: site.year,
  tech: idx === 0 ? ['GitHub Pages', 'Essays', 'Indie Dev'] : ['Vercel', 'Personal Archive', 'Web'],
  liveUrl: site.liveUrl,
  repoUrl: site.repoUrl,
  palette: site.palette,
  motif: idx === 0 ? 'matrix' : 'prism',
}));

// Ordered: 18 Live Works -> 2 Live Personal Sites -> 8 Archive Works = 28 Total
export const ALL_EXHIBITS: WorkItem[] = [
  ...WORKS.filter((w) => w.status === 'live'),
  ...PERSONAL_SITE_EXHIBITS,
  ...WORKS.filter((w) => w.status === 'archive'),
];

