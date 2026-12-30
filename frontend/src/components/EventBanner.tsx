import { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { resolveAssetUrl } from '../services';

interface EventBannerProps {
  src: string;
  alt: string;
  className?: string;
}

export function EventBanner({ src, alt, className = '' }: EventBannerProps) {
  const resolvedSrc = resolveAssetUrl(src);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  if (hasError || !resolvedSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 text-slate-400 ${className}`}
      >
        <CalendarDays className="h-9 w-9 text-teal-600/60 mb-1.5" />
        <span className="text-xs font-medium text-slate-500 px-4 text-center line-clamp-1">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading="lazy"
      onError={() => setHasError(true)}
      className={`object-cover ${className}`}
    />
  );
}
