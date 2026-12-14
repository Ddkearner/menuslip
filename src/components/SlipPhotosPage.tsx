import { useMemo, useState, type CSSProperties } from 'react';
import { ArrowLeft, ImageOff } from 'lucide-react';
import type { CatererConfig } from '../types/menuslip';

interface SlipPhotosPageProps {
  config: CatererConfig;
  themeVars: CSSProperties;
  variantClass: string;
  onBack: () => void;
}

export function SlipPhotosPage({
  config,
  themeVars,
  variantClass,
  onBack,
}: SlipPhotosPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  const categories = useMemo(() => {
    const unique: string[] = [];
    for (const photo of config.gallery) {
      if (photo.category && !unique.includes(photo.category)) {
        unique.push(photo.category);
      }
    }
    return unique;
  }, [config.gallery]);

  const visiblePhotos = useMemo(() => {
    if (selectedCategory === 'All') return config.gallery;
    return config.gallery.filter((p) => p.category === selectedCategory);
  }, [config.gallery, selectedCategory]);

  return (
    <div
      style={themeVars}
      className={`min-h-screen bg-[var(--desk-bg)] text-[var(--ink-primary)] ${variantClass}`}
    >
      {/* Sticky Single-Row Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--slip-border)] bg-[var(--slip-surface)]">
        <div className="mx-auto flex h-[54px] w-full max-w-[920px] items-center justify-between gap-3 px-4">
          <button
            type="button"
            onClick={onBack}
            className="slip-tap inline-flex min-h-[44px] items-center gap-1.5 pr-2 text-[14px] font-medium text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Menu</span>
          </button>

          <div className="min-w-0 text-center">
            <h1 className="font-serif-brand truncate text-[16px] font-medium text-[var(--ink-primary)]">
              {config.brandName}
            </h1>
          </div>

          <a
            href={`tel:${config.displayPhone.replace(/\s+/g, '')}`}
            className="slip-tap inline-flex h-[34px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3 text-[13px] font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0"
          >
            Call
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[920px] px-4 py-6 pb-14">
        {/* Clean Page Title & Unboxed Count */}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif-brand text-[24px] leading-[1.2] font-medium tracking-[-0.01em] text-[var(--ink-primary)]">
            Photos
          </h2>
          <span className="text-[13px] text-[var(--ink-secondary)] tabular-nums">
            {visiblePhotos.length}{' '}
            {visiblePhotos.length === 1 ? 'photo' : 'photos'}
            {config.city ? ` · ${config.city}` : ''}
          </span>
        </div>

        {/* Category Filter Tabs (only when multiple categories exist) */}
        {categories.length > 1 && (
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

        {/* Clean Responsive Photo Feed */}
        {visiblePhotos.length === 0 ? (
          <div className="mt-8 rounded-[10px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-6 py-12 text-center">
            <p className="text-[14px] text-[var(--ink-secondary)]">
              No photos available yet.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {visiblePhotos.map((photo) => {
              const failed = Boolean(failedIds[photo.id]);
              return (
                <figure
                  key={photo.id}
                  className="overflow-hidden rounded-[10px] border border-[var(--slip-border)] bg-[var(--slip-surface)]"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[var(--slip-highlight)]">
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
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedIds((prev) => ({ ...prev, [photo.id]: true }))
                        }
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>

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
    </div>
  );
}
