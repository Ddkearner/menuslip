import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  RefreshCw,
  X,
} from 'lucide-react';
import { fetchBusinessGallery } from '../lib/catererStore';
import type { CatererConfig, GalleryPhoto } from '../types/menuslip';

interface SlipPhotosPageProps {
  slug: string;
  config: CatererConfig;
  themeVars: CSSProperties;
  variantClass: string;
  onBack: () => void;
}

export function SlipPhotosPage({
  slug,
  config,
  themeVars,
  variantClass,
  onBack,
}: SlipPhotosPageProps) {
  const needsLazyLoad =
    config.gallery.length === 0 && (config.galleryCount ?? 0) > 0;

  const [photos, setPhotos] = useState<GalleryPhoto[]>(config.gallery);
  const [loading, setLoading] = useState<boolean>(needsLazyLoad);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const loadLazyGallery = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    const res = await fetchBusinessGallery(slug);
    if (res.status === 'ok') {
      setPhotos(res.photos);
      setErrorMessage(null);
    } else {
      setErrorMessage(res.message);
    }
    setLoading(false);
  }, [slug]);

  useEffect(() => {
    if (config.gallery.length > 0) {
      setPhotos(config.gallery);
      setLoading(false);
      setErrorMessage(null);
      return;
    }
    if ((config.galleryCount ?? 0) > 0) {
      void loadLazyGallery();
    } else {
      setPhotos([]);
      setLoading(false);
      setErrorMessage(null);
    }
  }, [config.gallery, config.galleryCount, loadLazyGallery]);

  const categories = useMemo(() => {
    const unique: string[] = [];
    for (const photo of photos) {
      if (photo.category && !unique.includes(photo.category)) {
        unique.push(photo.category);
      }
    }
    return unique;
  }, [photos]);

  const visiblePhotos = useMemo(() => {
    if (selectedCategory === 'All') return photos;
    return photos.filter((p) => p.category === selectedCategory);
  }, [photos, selectedCategory]);

  // Reset lightbox when switching categories
  useEffect(() => {
    setLightboxIndex(null);
  }, [selectedCategory]);

  // Keyboard navigation & scroll lock when lightbox is open
  useEffect(() => {
    if (lightboxIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % visiblePhotos.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + visiblePhotos.length) % visiblePhotos.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxIndex, visiblePhotos.length]);

  const activeLightboxPhoto =
    lightboxIndex !== null ? visiblePhotos[lightboxIndex] ?? null : null;

  const hasCallablePhone =
    (config.displayPhone ?? '').replace(/[^\d+]/g, '').length >= 6;

  const skeletonCount = Math.min(6, Math.max(2, config.galleryCount ?? 4));

  return (
    <div
      style={themeVars}
      className={`min-h-screen bg-[var(--desk-bg)] text-[var(--ink-primary)] ${variantClass}`}
    >
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--slip-border)] bg-[var(--slip-surface)]">
        <div className="mx-auto flex min-h-[54px] w-full max-w-[920px] items-center justify-between gap-3 px-4 py-2">
          <button
            type="button"
            onClick={onBack}
            className="slip-tap inline-flex min-h-[40px] items-center gap-1.5 pr-2 text-[14px] font-medium text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Menu</span>
          </button>

          <div className="min-w-0 flex-1 text-center">
            <h1 className="font-serif-brand line-clamp-2 break-words text-[15px] sm:text-[16px] leading-[1.2] font-medium text-[var(--ink-primary)]">
              {config.brandName}
            </h1>
          </div>

          {hasCallablePhone ? (
            <a
              href={`tel:${config.displayPhone.replace(/\s+/g, '')}`}
              className="slip-tap inline-flex h-[34px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3 text-[13px] font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0"
            >
              Call
            </a>
          ) : (
            <div className="w-[54px] shrink-0" aria-hidden="true" />
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-[920px] px-4 py-6 pb-[calc(3.5rem+env(safe-area-inset-bottom))]">
        {/* Clean Page Title & Unboxed Count */}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif-brand text-[24px] leading-[1.2] font-medium tracking-[-0.01em] text-[var(--ink-primary)]">
            Photos
          </h2>
          <span className="text-[13px] text-[var(--ink-secondary)] tabular-nums">
            {loading
              ? `${config.galleryCount ?? 0} ${
                  (config.galleryCount ?? 0) === 1 ? 'photo' : 'photos'
                }`
              : `${visiblePhotos.length} ${
                  visiblePhotos.length === 1 ? 'photo' : 'photos'
                }`}
            {config.city ? ` · ${config.city}` : ''}
          </span>
        </div>

        {/* Category Filter Tabs (only when multiple categories exist) */}
        {!loading && categories.length > 1 && (
          <div
            role="tablist"
            aria-label="Filter photos by category"
            className="mt-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
          >
            {['All', ...categories].map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`slip-tap h-[36px] shrink-0 rounded-[6px] px-3.5 text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--accent)] font-medium text-[var(--accent-ink)]'
                      : 'border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Loading Skeleton, Error Retry, Empty State, or Photo Grid */}
        {loading ? (
          <div
            aria-label="Loading photos"
            className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2"
          >
            {Array.from({ length: skeletonCount }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] animate-pulse"
              >
                <div className="aspect-[4/3] w-full bg-[var(--slip-highlight)]" />
                <div className="space-y-2 px-4 py-3">
                  <div className="h-3.5 w-3/4 rounded bg-[var(--slip-highlight)]" />
                  <div className="h-3 w-1/2 rounded bg-[var(--slip-highlight)]" />
                </div>
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div className="mt-8 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-6 py-10 text-center">
            <p className="text-[14px] text-[var(--ink-primary)]">
              {errorMessage}
            </p>
            <button
              type="button"
              onClick={() => void loadLazyGallery()}
              className="slip-tap mt-4 inline-flex h-[40px] items-center justify-center gap-2 rounded-[8px] bg-[var(--accent)] px-5 text-[13px] font-medium text-[var(--accent-ink)] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : visiblePhotos.length === 0 ? (
          <div className="mt-8 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-6 py-12 text-center">
            <p className="text-[14px] text-[var(--ink-secondary)]">
              No photos available yet.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {visiblePhotos.map((photo, idx) => {
              const failed = Boolean(failedIds[photo.id]);
              return (
                <figure
                  key={photo.id}
                  className="overflow-hidden rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)]"
                >
                  <button
                    type="button"
                    disabled={failed}
                    onClick={() => setLightboxIndex(idx)}
                    aria-label={
                      photo.caption
                        ? `View full photo: ${photo.caption}`
                        : `View photo ${idx + 1} full screen`
                    }
                    className="group relative block aspect-[4/3] w-full overflow-hidden bg-[var(--slip-highlight)] cursor-zoom-in disabled:cursor-default"
                  >
                    {failed ? (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[var(--ink-secondary)]">
                        <ImageOff className="h-5 w-5 opacity-60" aria-hidden="true" />
                        <span className="text-[12px]">Photo unavailable</span>
                      </div>
                    ) : (
                      <img
                        src={photo.src}
                        alt={photo.caption || `${config.brandName} setup`}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedIds((prev) => ({ ...prev, [photo.id]: true }))
                        }
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    )}
                  </button>

                  {(photo.caption || photo.category || photo.guestsContext) && (
                    <figcaption className="px-4 py-3">
                      {photo.caption && (
                        <p className="text-[14px] font-medium leading-[1.4] text-[var(--ink-primary)]">
                          {photo.caption}
                        </p>
                      )}
                      {(photo.category || photo.guestsContext) && (
                        <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">
                          {[photo.category, photo.guestsContext]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </figcaption>
                  )}
                </figure>
              );
            })}
          </div>
        )}

        {/* Calm Bottom Return Action */}
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={onBack}
            className="slip-tap inline-flex h-[44px] items-center justify-center gap-2 rounded-[8px] bg-[var(--accent)] px-6 text-[14px] font-medium text-[var(--accent-ink)] whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Menu Slip</span>
          </button>
        </div>
      </main>

      {/* Full-Screen Photo Lightbox */}
      {activeLightboxPhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full screen photo view"
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-50 flex flex-col bg-black/92 text-white"
        >
          <div
            className="flex items-center justify-between px-4 py-3"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-[13px] text-white/75 tabular-nums">
              {lightboxIndex + 1} / {visiblePhotos.length}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close full screen photo"
              className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/20 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div
            className="relative flex flex-1 items-center justify-center px-3 py-2"
            onClick={(e) => e.stopPropagation()}
          >
            {visiblePhotos.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex(
                    (lightboxIndex - 1 + visiblePhotos.length) %
                      visiblePhotos.length
                  )
                }
                aria-label="Previous photo"
                className="absolute left-3 z-10 flex h-[42px] w-[42px] items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/80 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
            )}

            <img
              src={activeLightboxPhoto.src}
              alt={activeLightboxPhoto.caption || `${config.brandName} setup`}
              referrerPolicy="no-referrer"
              className="max-h-[75vh] max-w-full rounded-[6px] object-contain"
            />

            {visiblePhotos.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((lightboxIndex + 1) % visiblePhotos.length)
                }
                aria-label="Next photo"
                className="absolute right-3 z-10 flex h-[42px] w-[42px] items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/80 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>

          {(activeLightboxPhoto.caption ||
            activeLightboxPhoto.category ||
            activeLightboxPhoto.guestsContext) && (
            <div
              className="mx-auto w-full max-w-[680px] px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-center"
              onClick={(e) => e.stopPropagation()}
            >
              {activeLightboxPhoto.caption && (
                <p className="text-[14px] font-medium leading-[1.4] text-white">
                  {activeLightboxPhoto.caption}
                </p>
              )}
              {(activeLightboxPhoto.category ||
                activeLightboxPhoto.guestsContext) && (
                <p className="mt-1 text-[12px] text-white/70">
                  {[
                    activeLightboxPhoto.category,
                    activeLightboxPhoto.guestsContext,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default SlipPhotosPage;
