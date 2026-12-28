import type { WorkItem } from '../data/works';

interface GenerativePlateProps {
  work: Pick<
    WorkItem,
    'slug' | 'catalogNumber' | 'plateNumber' | 'title' | 'year' | 'palette' | 'motif' | 'status'
  >;
  compact?: boolean;
}

function hashSlug(slug: string): number {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function GenerativePlate({ work, compact = false }: GenerativePlateProps) {
  const seed = hashSlug(work.slug);
  const [c1, c2, c3] = work.palette;
  const angle = (seed % 50) + 125;
  const offsetX = 24 + (seed % 30);
  const offsetY = 20 + ((seed >> 4) % 28);
  const uid = `plate-${work.slug}-${compact ? 'sm' : 'lg'}`;

  return (
    <div
      className="relative h-full w-full overflow-hidden select-none"
      style={{
        background: `linear-gradient(${angle}deg, ${c1}26 0%, ${c2}22 52%, ${c3}28 100%)`,
      }}
    >
      <svg
        viewBox="0 0 640 400"
        className="h-full w-full object-cover"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label={work.title.en}
      >
        <defs>
          <radialGradient id={`${uid}-g1`} cx={`${offsetX}%`} cy={`${offsetY}%`} r="68%">
            <stop offset="0%" stopColor={c1} stopOpacity="0.82" />
            <stop offset="55%" stopColor={c2} stopOpacity="0.42" />
            <stop offset="100%" stopColor={c1} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-g2`} cx={`${100 - offsetX * 0.7}%`} cy={`${82 - offsetY * 0.4}%`} r="64%">
            <stop offset="0%" stopColor={c3} stopOpacity="0.78" />
            <stop offset="60%" stopColor={c2} stopOpacity="0.3" />
            <stop offset="100%" stopColor={c3} stopOpacity="0" />
          </radialGradient>
          <filter id={`${uid}-blur`}>
            <feGaussianBlur stdDeviation="28" />
          </filter>
        </defs>

        {/* Archival dark/light tinted backing */}
        <rect width="640" height="400" fill={c1} fillOpacity="0.14" />
        <circle cx={140 + (seed % 180)} cy={130 + (seed % 90)} r="210" fill={`url(#${uid}-g1)`} filter={`url(#${uid}-blur)`} />
        <circle cx={460 - (seed % 120)} cy={280 - (seed % 80)} r="200" fill={`url(#${uid}-g2)`} filter={`url(#${uid}-blur)`} />

        {/* Swiss architectural hairline grid */}
        <g stroke="currentColor" strokeOpacity="0.14" strokeWidth="0.8">
          <line x1="40" y1="0" x2="40" y2="400" />
          <line x1="600" y1="0" x2="600" y2="400" />
          <line x1="0" y1="48" x2="640" y2="48" />
          <line x1="0" y1="352" x2="640" y2="352" />
          <line x1="320" y1="48" x2="320" y2="352" strokeDasharray="3 5" />
        </g>

        {/* Motif-specific geometric sculpture */}
        {work.motif === 'acoustic' && (
          <g fill="none" stroke="currentColor" strokeOpacity="0.34">
            {[48, 82, 116, 150, 184].map((r, i) => (
              <circle
                key={r}
                cx="320"
                cy="200"
                r={r}
                strokeWidth={i === 2 ? '1.2' : '0.75'}
                strokeDasharray={i % 2 === 1 ? '4 6' : undefined}
              />
            ))}
            <path
              d="M110 200 Q 165 130, 220 200 T 330 200 T 440 200 T 530 200"
              stroke={c3}
              strokeOpacity="0.78"
              strokeWidth="1.5"
            />
          </g>
        )}

        {work.motif === 'topography' && (
          <g fill="none" stroke="currentColor" strokeOpacity="0.32" strokeWidth="0.9">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <path
                key={idx}
                d={`M 70 ${270 - idx * 24} C 180 ${190 - idx * 14}, 280 ${300 - idx * 22}, 390 ${205 - idx * 18} S 510 ${240 - idx * 16}, 570 ${170 - idx * 12}`}
              />
            ))}
            <rect x="272" y="152" width="96" height="96" stroke={c3} strokeOpacity="0.75" transform="rotate(45 320 200)" />
          </g>
        )}

        {work.motif === 'matrix' && (
          <g fill="none" stroke="currentColor" strokeOpacity="0.3">
            {Array.from({ length: 5 }).map((_, row) =>
              Array.from({ length: 7 }).map((__, col) => {
                const active = (row * 7 + col + seed) % 5 === 0;
                return (
                  <rect
                    key={`${row}-${col}`}
                    x={136 + col * 54}
                    y={92 + row * 44}
                    width="36"
                    height="26"
                    rx="2"
                    fill={active ? c3 : 'none'}
                    fillOpacity={active ? '0.52' : '0'}
                    strokeWidth="0.8"
                  />
                );
              })
            )}
          </g>
        )}

        {work.motif === 'botanical' && (
          <g fill="none" stroke="currentColor" strokeOpacity="0.34" strokeWidth="0.9">
            <path d="M320 340 C320 245, 250 185, 195 110" />
            <path d="M320 340 C320 240, 385 180, 445 108" />
            <path d="M320 295 C300 220, 275 160, 320 82" stroke={c3} strokeOpacity="0.7" strokeWidth="1.2" />
            <circle cx="195" cy="110" r="26" />
            <circle cx="445" cy="108" r="20" />
            <circle cx="320" cy="82" r="14" fill={c3} fillOpacity="0.32" />
          </g>
        )}

        {work.motif === 'kinetic' && (
          <g fill="none" stroke="currentColor" strokeOpacity="0.34" strokeWidth="0.95">
            <rect x="180" y="96" width="130" height="130" />
            <rect x="255" y="140" width="130" height="130" stroke={c3} strokeOpacity="0.78" />
            <rect x="330" y="174" width="130" height="130" />
            <line x1="180" y1="96" x2="460" y2="304" strokeDasharray="4 4" />
          </g>
        )}

        {work.motif === 'prism' && (
          <g fill="none" stroke="currentColor" strokeOpacity="0.34" strokeWidth="0.95">
            <polygon points="320,76 456,288 184,288" />
            <polygon points="320,122 414,268 226,268" stroke={c3} strokeOpacity="0.8" />
            <line x1="120" y1="214" x2="520" y2="164" strokeDasharray="3 5" />
          </g>
        )}
      </svg>

      {/* Archival Plate Labels */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 sm:p-5">
        <div className="flex items-center justify-between text-[10px] tracking-[0.18em] uppercase font-archival opacity-75">
          <span>{work.plateNumber ?? `CAT. ${work.catalogNumber}`}</span>
          <span>
            {work.status === 'archive' ? 'ARCHIVAL PLATE' : 'DIFFUSE EDITION'} · {work.year}
          </span>
        </div>
        {!compact && (
          <div className="flex items-end justify-between gap-4">
            <div className="max-w-[78%]">
              <div className="font-display text-2xl sm:text-3xl leading-none tracking-tight">
                {work.title.en}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {work.palette.map((hex) => (
                <span
                  key={hex}
                  className="h-2.5 w-2.5 rounded-full border border-white/30"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
