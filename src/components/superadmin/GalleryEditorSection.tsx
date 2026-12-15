import { useCallback, useEffect, useRef, useState } from 'react';
import { ImageOff, ImagePlus, Link2, RefreshCw, Trash2, X } from 'lucide-react';
import { isSafeImageSrc } from '../../lib/catererStore';
import {
  compressGalleryImages,
  MAX_TOTAL_GALLERY_CHARS,
  normalizeImageLink,
} from '../../lib/imageUpload';
import type { GalleryPhoto } from '../../types/menuslip';

const MAX_GALLERY = 12;

interface GalleryEditorSectionProps {
  photos: GalleryPhoto[];
  loadingGallery: boolean;
  galleryLoadError: string | null;
  onRetryHydrateGallery: () => void;
  onChangePhotos: (next: GalleryPhoto[]) => void;
}

export function GalleryEditorSection({
  photos,
  loadingGallery,
  galleryLoadError,
  onRetryHydrateGallery,
  onChangePhotos,
}: GalleryEditorSectionProps) {
  const [linkInput, setLinkInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'error' } | null>(
    null
  );
  const [dragActive, setDragActive] = useState(false);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  const showNotice = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setNotice({ text, tone });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  }, []);

  const addImageFiles = useCallback(
    async (files: FileList | File[] | null) => {
      if (!files || files.length === 0) return;
      const current = photosRef.current;
      const remaining = Math.max(0, MAX_GALLERY - current.length);
      if (remaining === 0) {
        showNotice(`You can add up to ${MAX_GALLERY} photos. Remove one first.`, 'error');
        return;
      }

      const existingDataChars = current.reduce(
        (sum, g) => sum + (g.src.startsWith('data:') ? g.src.length : 0),
        0
      );

      if (existingDataChars >= MAX_TOTAL_GALLERY_CHARS) {
        showNotice('Remove a photo or paste a photo link to add more.', 'error');
        return;
      }

      setUploading(true);
      try {
        const { images, skippedForBudget } = await compressGalleryImages(
          files,
          remaining,
          existingDataChars
        );

        if (images.length === 0) {
          showNotice(
            skippedForBudget > 0
              ? 'Could not fit more uploaded photos. Remove one or paste a photo link.'
              : 'Please select a valid image file.',
            'error'
          );
          return;
        }

        const now = Date.now().toString(36);
        const added: GalleryPhoto[] = images.map((src, i) => ({
          id: `gal-${now}-${i}`,
          src,
        }));

        onChangePhotos([...photosRef.current, ...added]);
        if (skippedForBudget > 0) {
          showNotice(
            `Added ${added.length} ${added.length === 1 ? 'photo' : 'photos'}. Remove a photo to fit more.`,
            'info'
          );
        } else {
          showNotice(
            `Added ${added.length} ${added.length === 1 ? 'photo' : 'photos'}`,
            'info'
          );
        }
      } finally {
        setUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    },
    [onChangePhotos, showNotice]
  );

  const addImageLinksFromText = useCallback(
    (rawText: string): boolean => {
      const current = photosRef.current;
      const remaining = Math.max(0, MAX_GALLERY - current.length);
      if (remaining === 0) {
        showNotice(`You can add up to ${MAX_GALLERY} photos. Remove one first.`, 'error');
        return false;
      }

      const tokens = rawText
        .split(/[\n\r\s,]+/)
        .map((t) => t.trim())
        .filter(Boolean);

      if (tokens.length === 0) return false;

      const existingSrcs = new Set(current.map((p) => p.src));
      const added: GalleryPhoto[] = [];
      const now = Date.now().toString(36);

      for (const token of tokens) {
        if (added.length >= remaining) break;
        const normalized = normalizeImageLink(token);
        if (!normalized || !isSafeImageSrc(normalized)) continue;
        if (existingSrcs.has(normalized)) continue;
        existingSrcs.add(normalized);
        added.push({
          id: `gal-${now}-${added.length}`,
          src: normalized,
        });
      }

      if (added.length === 0) {
        showNotice('Paste a valid photo link starting with https://', 'error');
        return false;
      }

      onChangePhotos([...current, ...added]);
      showNotice(
        `Added ${added.length} ${added.length === 1 ? 'photo' : 'photos'}`,
        'info'
      );
      return true;
    },
    [onChangePhotos, showNotice]
  );

  const handleLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkInput.trim()) return;
    const ok = addImageLinksFromText(linkInput);
    if (ok) {
      setLinkInput('');
    }
  };

  // Global paste handler on Gallery view: paste screenshots/copied images or photo links directly
  useEffect(() => {
    const onWindowPaste = (e: ClipboardEvent) => {
      const clipboard = e.clipboardData;
      if (!clipboard) return;

      const imageFiles: File[] = [];
      for (const item of Array.from(clipboard.items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }

      if (imageFiles.length > 0) {
        e.preventDefault();
        void addImageFiles(imageFiles);
        return;
      }

      // If not focused inside a text input, also allow pasting an image link directly with Ctrl+V / Cmd+V
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (!isEditable) {
        const text = clipboard.getData('text/plain')?.trim();
        if (text && /^https?:\/\//i.test(text)) {
          e.preventDefault();
          addImageLinksFromText(text);
        }
      }
    };

    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [addImageFiles, addImageLinksFromText]);

  // Close full-screen preview on Escape
  useEffect(() => {
    if (!previewSrc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewSrc(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewSrc]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void addImageFiles(e.dataTransfer.files);
      return;
    }

    const droppedUrl =
      e.dataTransfer.getData('text/uri-list') ||
      e.dataTransfer.getData('text/plain');
    if (droppedUrl && droppedUrl.trim()) {
      addImageLinksFromText(droppedUrl);
    }
  };

  const atLimit = photos.length >= MAX_GALLERY;

  return (
    <section className="py-5 sm:py-7">
      <div className="mx-auto max-w-[960px] px-4 space-y-5">
        {/* Clean Light Upload / Drop / Paste Card */}
        <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#1d1d1f]">
              Photos
            </h2>
            <span className="text-[13px] text-[#6e6e73] tabular-nums">
              {photos.length} of {MAX_GALLERY}
            </span>
          </div>

          {galleryLoadError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#f5d0a9] bg-[#fff8eb] px-3.5 py-2.5 text-[13px] text-[#7c4a03]"
            >
              <span>{galleryLoadError}</span>
              <button
                type="button"
                onClick={onRetryHydrateGallery}
                className="inline-flex h-[32px] items-center gap-1.5 rounded-full bg-[#1d1d1f] px-3.5 text-[12px] font-medium text-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {/* Drag, Drop, Tap Upload, or Paste Image Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!atLimit) setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => {
              if (!atLimit && !uploading) {
                fileInputRef.current?.click();
              }
            }}
            role="button"
            tabIndex={atLimit ? -1 : 0}
            aria-label="Upload or drop photos"
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !atLimit && !uploading) {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`flex flex-col items-center justify-center rounded-[14px] border border-dashed px-5 py-7 text-center transition-colors ${
              atLimit
                ? 'border-[#e5e5ea] bg-[#fafafc] cursor-default'
                : dragActive
                  ? 'border-[#0071e3] bg-[#0071e3]/[0.05] cursor-copy'
                  : 'border-[#d2d2d7] bg-[#fafafc] hover:border-[#0071e3]/60 hover:bg-[#f5f8fc] cursor-pointer'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              disabled={uploading || atLimit}
              onChange={(e) => void addImageFiles(e.target.files)}
              className="sr-only"
              tabIndex={-1}
            />

            <div className="flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white border border-[#e5e5ea] text-[#1d1d1f]">
              <ImagePlus className="h-5 w-5" aria-hidden="true" />
            </div>

            <p className="mt-3 text-[14px] font-medium text-[#1d1d1f]">
              {uploading
                ? 'Adding photos...'
                : atLimit
                  ? `All ${MAX_GALLERY} photo slots filled`
                  : 'Tap to upload or drop photos here'}
            </p>

            <p className="mt-1 text-[12.5px] text-[#6e6e73]">
              {loadingGallery
                ? 'Loading your photos...'
                : atLimit
                  ? 'Remove a photo below to add a new one'
                  : 'You can also paste a copied photo with Ctrl+V'}
            </p>
          </div>

          {/* Paste Photo Link Row */}
          {!atLimit && (
            <form
              onSubmit={handleLinkSubmit}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <div className="relative flex-1">
                <Link2
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868b]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  inputMode="url"
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  placeholder="Or paste a photo link (https://...)"
                  aria-label="Paste photo link"
                  className="h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white pl-10 pr-3.5 text-[14px] text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#0071e3] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!linkInput.trim()}
                className="sa-press inline-flex h-[42px] shrink-0 items-center justify-center rounded-[10px] bg-[#1d1d1f] px-5 text-[13.5px] font-medium text-white hover:bg-[#333336] whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Add Link
              </button>
            </form>
          )}

          {notice && (
            <p
              role={notice.tone === 'error' ? 'alert' : 'status'}
              className={`text-[13px] ${
                notice.tone === 'error' ? 'text-[#b42318]' : 'text-[#0066cc]'
              }`}
            >
              {notice.text}
            </p>
          )}
        </div>

        {/* Pure Photo Grid — No Captions, No Labels, No Tags */}
        {loadingGallery ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[4/3] rounded-[12px] bg-[#e5e5ea] animate-pulse"
              />
            ))}
          </div>
        ) : photos.length === 0 ? (
          <div className="rounded-[18px] border border-[#e0e0e0] bg-white px-6 py-12 text-center">
            <p className="text-[14px] text-[#6e6e73]">
              No photos yet. Upload, drop, paste an image, or add a photo link above.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((photo, idx) => {
              const failed = Boolean(failedIds[photo.id]);
              return (
                <div
                  key={photo.id}
                  className="group relative aspect-[4/3] overflow-hidden rounded-[12px] border border-black/[0.08] bg-[#ececee]"
                >
                  {failed ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-3 text-center text-[#6e6e73]">
                      <ImageOff className="h-5 w-5 opacity-60" aria-hidden="true" />
                      <span className="text-[12px]">Could not load photo</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPreviewSrc(photo.src)}
                      aria-label={`View photo ${idx + 1}`}
                      className="block h-full w-full cursor-zoom-in"
                    >
                      <img
                        src={photo.src}
                        alt={`Gallery photo ${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedIds((prev) => ({ ...prev, [photo.id]: true }))
                        }
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setFailedIds((prev) => {
                        if (!prev[photo.id]) return prev;
                        const next = { ...prev };
                        delete next[photo.id];
                        return next;
                      });
                      onChangePhotos(photos.filter((p) => p.id !== photo.id));
                    }}
                    aria-label={`Remove photo ${idx + 1}`}
                    className="sa-press absolute right-2 top-2 flex h-[34px] w-[34px] items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-sm hover:bg-[#b42318] transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Simple Full-Screen Preview */}
      {previewSrc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo preview"
          onClick={() => setPreviewSrc(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        >
          <button
            type="button"
            onClick={() => setPreviewSrc(null)}
            aria-label="Close preview"
            className="absolute right-4 top-4 flex h-[40px] w-[40px] items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <img
            src={previewSrc}
            alt="Full photo preview"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-[8px] object-contain"
          />
        </div>
      )}
    </section>
  );
}
