import { useEffect, useState } from 'react';
import { resolveAssetUrl } from '../services';

type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

interface UserAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: AvatarSize;
  className?: string;
}

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-lg',
  xl: 'h-20 w-20 text-2xl',
};

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function UserAvatar({
  name,
  avatarUrl,
  size = 'md',
  className = '',
}: UserAvatarProps) {
  const resolvedSrc = resolveAssetUrl(avatarUrl);
  const [hasError, setHasError] = useState(false);

  // Reset error state setiap kali sumber gambar berubah
  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  const sizeClass = SIZE_CLASSES[size];

  if (resolvedSrc && !hasError) {
    return (
      <img
        src={resolvedSrc}
        alt={`Foto profil ${name}`}
        onError={() => setHasError(true)}
        className={`${sizeClass} shrink-0 rounded-full object-cover border border-slate-200 bg-slate-100 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClass} shrink-0 inline-flex items-center justify-center rounded-full bg-teal-600 font-bold text-white select-none shadow-sm ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
