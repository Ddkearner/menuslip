import { useLayoutEffect, useRef, useState } from 'react';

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
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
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
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        decoding={loading === 'eager' ? 'sync' : 'async'}
        fetchPriority={loading === 'eager' ? 'high' : undefined}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setLoaded(true);
          onError?.();
        }}
        className={`${className} transition-opacity duration-150 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </span>
  );
}
