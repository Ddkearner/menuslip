import { useEffect, useState } from 'react';

interface ShimmerImageProps {
  src: string;
  alt?: string;
  className?: string;
  wrapperClassName?: string;
  loading?: 'lazy' | 'eager';
  onError?: () => void;
}

export function ShimmerImage({
  src,
  alt = '',
  className = 'h-full w-full object-cover',
  wrapperClassName = 'relative overflow-hidden bg-[var(--slip-highlight)]',
  loading = 'lazy',
  onError,
}: ShimmerImageProps) {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
  }, [src]);

  return (
    <span className={`block ${wrapperClassName}`}>
      {!loaded && (
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-gradient-to-r from-[var(--slip-highlight)] via-[var(--slip-border)]/45 to-[var(--slip-highlight)]"
        />
      )}
      <img
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setLoaded(true);
          onError?.();
        }}
        className={`${className} transition-opacity duration-200 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </span>
  );
}
