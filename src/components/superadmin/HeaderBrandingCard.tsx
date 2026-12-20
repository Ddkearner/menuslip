import { useRef, useState } from 'react';
import { ChevronRight, ImagePlus, Info, Link2, ShieldCheck, Trash2 } from 'lucide-react';
import { isSafeLogoSrc } from '../../lib/catererStore';
import { compressLogoImage, normalizeImageLink } from '../../lib/imageUpload';
import type { HeaderBrandDisplay, HeaderLogoSize } from '../../types/menuslip';

export interface HeaderBrandingValue {
  brandName?: string;
  city?: string;
  brandLogoUrl?: string;
  headerBrandDisplay?: HeaderBrandDisplay;
  headerLogoSize?: HeaderLogoSize;
}

interface HeaderBrandingCardProps {
  value: HeaderBrandingValue;
  onChange: (patch: Partial<HeaderBrandingValue>) => void;
  showTextFields?: boolean;
  showCityInHeader?: boolean;
  previewSurface?: string;
  previewInk?: string;
  previewSubInk?: string;
  previewBorder?: string;
  previewAccent?: string;
  previewStripText?: string;
  previewHasCredentials?: boolean;
}

const DISPLAY_OPTIONS: Array<{ id: HeaderBrandDisplay; label: string }> = [
  { id: 'logo-and-name', label: 'Logo + Name' },
  { id: 'logo-only', label: 'Logo Only' },
  { id: 'name-only', label: 'Name Only' },
];

const SIZE_OPTIONS: Array<{ id: HeaderLogoSize; label: string }> = [
  { id: 'sm', label: 'Small' },
  { id: 'md', label: 'Medium' },
  { id: 'lg', label: 'Large' },
];

function getPreviewLogoClasses(
  size: HeaderLogoSize,
  display: HeaderBrandDisplay
): string {
  if (display === 'logo-only') {
    if (size === 'sm') return 'h-[30px] max-w-[140px]';
    if (size === 'lg') return 'h-[50px] max-w-[210px]';
    return 'h-[40px] max-w-[175px]';
  }
  if (size === 'sm') return 'h-[26px] max-w-[96px]';
  if (size === 'lg') return 'h-[44px] max-w-[140px]';
  return 'h-[34px] max-w-[116px]';
}

export function HeaderBrandingCard({
  value,
  onChange,
  showTextFields = false,
  showCityInHeader = true,
  previewSurface = '#FFFFFF',
  previewInk = '#1d1d1f',
  previewSubInk = '#6e6e73',
  previewBorder = '#e5e5ea',
  previewAccent = '#0071e3',
  previewStripText = '',
  previewHasCredentials = false,
}: HeaderBrandingCardProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewBroken, setPreviewBroken] = useState(false);

  const rawLogoUrl = (value.brandLogoUrl ?? '').trim();
  const logoUrl = rawLogoUrl === 'media:logo' ? '' : rawLogoUrl;
  const displayMode: HeaderBrandDisplay =
    value.headerBrandDisplay ?? (logoUrl ? 'logo-and-name' : 'name-only');
  const logoSize: HeaderLogoSize = value.headerLogoSize ?? 'md';
  const showLogoInPreview = Boolean(logoUrl) && !previewBroken && displayMode !== 'name-only';
  const showNameInPreview = displayMode !== 'logo-only' || !showLogoInPreview;
  const brandName = (value.brandName ?? '').trim() || 'Your Business Name';
  const city = (value.city ?? '').trim();

  const handleFileChange = async (file?: File) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const compressed = await compressLogoImage(file);
      setPreviewBroken(false);
      onChange({
        brandLogoUrl: compressed,
        ...(displayMode === 'name-only' ? { headerBrandDisplay: 'logo-and-name' } : {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process logo.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleApplyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    const normalized = normalizeImageLink(trimmed);
    if (!normalized || !isSafeLogoSrc(normalized)) {
      setError('Paste a valid https:// logo image link.');
      return;
    }
    setPreviewBroken(false);
    onChange({
      brandLogoUrl: normalized,
      ...(displayMode === 'name-only' ? { headerBrandDisplay: 'logo-and-name' } : {}),
    });
    setUrlInput('');
  };

  const handleRemoveLogo = () => {
    setError(null);
    setPreviewBroken(false);
    onChange({
      brandLogoUrl: '',
      ...(displayMode === 'logo-only' ? { headerBrandDisplay: 'name-only' } : {}),
    });
  };

  return (
    <div className="space-y-3 border-b border-[#f0f0f0] pb-5">
      <div>
        <p className="text-[14px] font-semibold text-[#1d1d1f]">
          Header Logo &amp; Branding
        </p>
        <p className="mt-0.5 text-[12px] text-[#7a7a7a]">
          Upload a transparent PNG, JPG, or WebP logo, or paste an image link. Choose whether to show logo only, logo with name, or text only.
        </p>
      </div>

      {/* Live Header Preview */}
      <div
        className="rounded-[12px] border px-3.5 py-2.5 space-y-2"
        style={{
          backgroundColor: previewSurface,
          borderColor: previewBorder,
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {showLogoInPreview && (
              <img
                src={logoUrl}
                alt={`${brandName} logo preview`}
                referrerPolicy="no-referrer"
                onError={() => setPreviewBroken(true)}
                className={`${getPreviewLogoClasses(logoSize, displayMode)} w-auto shrink-0 object-contain`}
              />
            )}
            {showNameInPreview && (
              <div className="min-w-0">
                <p
                  className="truncate text-[14.5px] font-semibold leading-[1.2]"
                  style={{ color: previewInk }}
                >
                  {brandName}
                </p>
                {showCityInHeader && city && (
                  <p
                    className="truncate text-[11px]"
                    style={{ color: previewSubInk }}
                  >
                    {city}
                  </p>
                )}
              </div>
            )}
            {!showNameInPreview && showCityInHeader && city && (
              <span
                className="hidden sm:inline truncate text-[11px]"
                style={{ color: previewSubInk }}
              >
                {city}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className="rounded-[5px] border px-2 py-1 text-[11px] font-medium"
              style={{ borderColor: previewBorder, color: previewInk }}
            >
              Call
            </span>
            <span
              className="rounded-[5px] border px-2 py-1 text-[11px] font-medium"
              style={{ borderColor: previewAccent, color: previewAccent }}
            >
              WhatsApp
            </span>
          </div>
        </div>

        {previewStripText && (
          <div
            className="flex items-center justify-between gap-2 border-t pt-2 text-[11px]"
            style={{ borderColor: previewBorder, color: previewSubInk }}
          >
            <span className="flex min-w-0 flex-1 items-center gap-1">
              {previewHasCredentials ? (
                <ShieldCheck
                  className="h-3 w-3 shrink-0"
                  style={{ color: previewAccent }}
                  aria-hidden="true"
                />
              ) : (
                <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{previewStripText}</span>
            </span>
            <span
              className="inline-flex shrink-0 items-center gap-0.5 font-medium whitespace-nowrap"
              style={{ color: previewAccent }}
            >
              <span>Details</span>
              <ChevronRight className="h-3 w-3" aria-hidden="true" />
            </span>
          </div>
        )}
      </div>

      {showTextFields && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="hb-brand-name"
              className="block text-[12px] font-medium text-[#555559]"
            >
              Business Name
            </label>
            <input
              id="hb-brand-name"
              type="text"
              maxLength={80}
              value={value.brandName ?? ''}
              onChange={(e) => onChange({ brandName: e.target.value })}
              className="mt-1 h-[38px] w-full rounded-[9px] border border-[#d2d2d7] bg-white px-3 text-[13px] text-[#1d1d1f]"
            />
          </div>
          <div>
            <label
              htmlFor="hb-city"
              className="block text-[12px] font-medium text-[#555559]"
            >
              City
            </label>
            <input
              id="hb-city"
              type="text"
              maxLength={80}
              value={value.city ?? ''}
              onChange={(e) => onChange({ city: e.target.value })}
              className="mt-1 h-[38px] w-full rounded-[9px] border border-[#d2d2d7] bg-white px-3 text-[13px] text-[#1d1d1f]"
            />
          </div>
        </div>
      )}

      {/* Upload + Link Row */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/*"
          disabled={busy}
          onChange={(e) => void handleFileChange(e.target.files?.[0])}
          className="sr-only"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="sa-press inline-flex h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-[9px] bg-[#0071e3] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#0077ed] whitespace-nowrap cursor-pointer disabled:opacity-60"
        >
          <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{busy ? 'Processing...' : logoUrl ? 'Change Logo' : 'Upload Logo'}</span>
        </button>

        <form onSubmit={handleApplyUrl} className="flex flex-1 gap-1.5">
          <div className="relative flex-1">
            <Link2
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#86868b]"
              aria-hidden="true"
            />
            <input
              type="text"
              inputMode="url"
              placeholder="Or paste logo URL (https://...)"
              aria-label="Logo image URL"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="h-[38px] w-full rounded-[9px] border border-[#d2d2d7] bg-white pl-8 pr-2.5 text-[12.5px] text-[#1d1d1f]"
            />
          </div>
          <button
            type="submit"
            disabled={!urlInput.trim()}
            className="inline-flex h-[38px] shrink-0 items-center rounded-[9px] border border-[#d2d2d7] bg-[#fafafc] px-3 text-[12.5px] font-medium text-[#1d1d1f] hover:bg-[#f0f0f3] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Use Link
          </button>
        </form>

        {logoUrl && (
          <button
            type="button"
            onClick={handleRemoveLogo}
            aria-label="Remove logo"
            className="inline-flex h-[38px] shrink-0 items-center justify-center gap-1 rounded-[9px] border border-[#ffd2d2] bg-[#fff5f5] px-3 text-[12.5px] font-medium text-[#b42318] hover:bg-[#ffeaea] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Remove</span>
          </button>
        )}
      </div>

      {previewBroken && logoUrl && (
        <p role="alert" className="text-[12px] text-[#b42318]">
          That logo link could not load. Upload a PNG/JPG/WebP file or paste a direct image URL.
        </p>
      )}
      {error && (
        <p role="alert" className="text-[12px] text-[#b42318]">
          {error}
        </p>
      )}

      {/* Display Style & Logo Size Controls */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-2.5 space-y-1.5">
          <p className="text-[12px] font-medium text-[#555559]">
            Header Display
          </p>
          <div className="grid grid-cols-3 gap-1">
            {DISPLAY_OPTIONS.map((opt) => {
              const active = displayMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ headerBrandDisplay: opt.id })}
                  className={`h-[32px] rounded-[7px] px-1.5 text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0071e3] text-white'
                      : 'border border-[#d2d2d7] bg-white text-[#1d1d1f] hover:bg-[#f2f2f6]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-2.5 space-y-1.5">
          <p className="text-[12px] font-medium text-[#555559]">
            Logo Size
          </p>
          <div className="grid grid-cols-3 gap-1">
            {SIZE_OPTIONS.map((opt) => {
              const active = logoSize === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!logoUrl}
                  onClick={() => onChange({ headerLogoSize: opt.id })}
                  className={`h-[32px] rounded-[7px] px-1.5 text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-[#0071e3] text-white'
                      : 'border border-[#d2d2d7] bg-white text-[#1d1d1f] hover:bg-[#f2f2f6]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
