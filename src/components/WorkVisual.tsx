import { useEffect, useState } from 'react';
import { resolveWorkPreviewUrl, type WorkItem } from '../data/works';
import { GenerativePlate } from './GenerativePlate';

interface WorkVisualProps {
  work: WorkItem;
  compact?: boolean;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
}

export function WorkVisual({
  work,
  compact = false,
  className = '',
  imgClassName = '',
  priority = false,
}: WorkVisualProps) {
  const src = resolveWorkPreviewUrl(work);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className={`relative aspect-[16/10] w-full overflow-hidden ${className}`}>
        <GenerativePlate work={work} compact={compact} />
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-[16/10] w-full overflow-hidden ${className}`}
      style={{ backgroundColor: `${work.palette[0]}18` }}
    >
      <img
        src={src}
        alt={`${work.title.zh} / ${work.title.en} preview`}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover object-top transition-transform duration-700 ease-out ${imgClassName}`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/8 dark:ring-white/10"
      />
    </div>
  );
}
