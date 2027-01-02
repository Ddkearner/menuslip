import { useEffect, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Image,
  Info,
  MapPin,
  MessageCircle,
  Minus,
  Pencil,
  Phone,
  Play,
  Plus,
  ShieldCheck,
  Star,
} from 'lucide-react';
import {
  fetchBusinessGallery,
  normalizeHeaderButtonUrl,
} from '../lib/catererStore';
import { resolveCustomerFormConfig } from '../lib/customerForm';
import { getSlipStrings } from '../lib/slipI18n';
import { configHasNonVegOrEgg } from '../lib/urlState';
import { formatEventDate, normalizeWhatsAppDigits } from '../lib/whatsapp';
import {
  resolveDietOptionLabel,
  resolveSlipSections,
  type ResolvedSlipSections,
} from '../lib/slipSections';
import { HeaderCredentialsSheet } from './HeaderCredentialsSheet';
import { ShimmerImage } from './ShimmerImage';
import { renderHeaderButtonIcon } from './superadmin/HeaderCustomButtonsEditor';
import type {
  CatererConfig,
  DietPreference,
  EstimateBreakdown,
  EventContext,
  GalleryPhoto,
  OrderMode,
} from '../types/menuslip';

interface SlipHeaderAndEventProps {
  slug?: string;
  config: CatererConfig;
  context: EventContext;
  orderMode: OrderMode;
  estimate: EstimateBreakdown;
  sections?: ResolvedSlipSections;
  onUpdateContext: (patch: Partial<EventContext>) => void;
  onChangeOrderMode: (mode: OrderMode) => void;
  onOpenPhotos: () => void;
  onOpenEventDetails?: () => void;
  editHooks?: {
    activeSection?: 'header' | 'controls' | null;
    onEditHeader: () => void;
    onEditControls: () => void;
  };
}

const MIN_GUESTS = 1;
const MAX_GUESTS = 2000;

export function SlipHeaderAndEvent({
  slug,
  config,
  context,
  orderMode,
  estimate,
  sections: sectionsProp,
  onUpdateContext,
  onChangeOrderMode,
  onOpenPhotos,
  onOpenEventDetails,
  editHooks,
}: SlipHeaderAndEventProps) {
  const sections = sectionsProp ?? resolveSlipSections(config.slipSections);
  const strings = getSlipStrings(config.slipLanguage);
  const [guestInput, setGuestInput] = useState(String(context.guestCount));
  const [logoFailed, setLogoFailed] = useState(false);
  const [failedHeroUrls, setFailedHeroUrls] = useState<Record<string, true>>({});
  const [slideIndex, setSlideIndex] = useState(0);
  const [credentialsOpen, setCredentialsOpen] = useState(false);
  const [lazyGallery, setLazyGallery] = useState<GalleryPhoto[] | null>(null);
  const [loadingLazyGallery, setLoadingLazyGallery] = useState<boolean>(
    () => config.gallery.length === 0 && (config.galleryCount ?? 0) > 0
  );
  const isTentDecor = config.businessType === 'tent-decor';

  const resolvedSlug = slug ?? (config as { slug?: string }).slug ?? '';

  useEffect(() => {
    if (config.gallery.length > 0) {
      setLazyGallery(null);
      setLoadingLazyGallery(false);
      return;
    }
    if ((config.galleryCount ?? 0) === 0 || !resolvedSlug) {
      setLazyGallery(null);
      setLoadingLazyGallery(false);
      return;
    }
    let cancelled = false;
    setLoadingLazyGallery(true);
    fetchBusinessGallery(resolvedSlug)
      .then((res) => {
        if (cancelled) return;
        if (res.status === 'ok') {
          setLazyGallery(res.photos);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingLazyGallery(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedSlug, config.gallery, config.galleryCount]);

  const effectiveGallery =
    config.gallery.length > 0 ? config.gallery : (lazyGallery ?? []);

  const heroSlides = Array.from(
    new Set(
      [
        (config.headerBannerUrl ?? '').trim(),
        ...effectiveGallery.map((g) => g.src.trim()),
      ].filter((u) => u.length > 0 && !failedHeroUrls[u])
    )
  );

  useEffect(() => {
    setGuestInput(String(context.guestCount));
  }, [context.guestCount]);

  useEffect(() => {
    setLogoFailed(false);
  }, [config.brandLogoUrl]);

  useEffect(() => {
    setSlideIndex(0);
  }, [heroSlides.length]);

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % heroSlides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [heroSlides.length]);

  const effectiveMinGuests =
    config.lockMinGuests && !config.strictPackageMinGuests && !estimate.bulkOrderMode
      ? Math.max(MIN_GUESTS, estimate.minGuests || MIN_GUESTS)
      : MIN_GUESTS;

  const adjustGuests = (delta: number) => {
    let next: number;
    if (delta > 0 && context.guestCount < 5) {
      next = 5;
    } else if (delta < 0 && context.guestCount <= 5) {
      next = Math.max(effectiveMinGuests, context.guestCount - 1);
    } else {
      next = context.guestCount + delta;
    }
    next = Math.max(effectiveMinGuests, Math.min(MAX_GUESTS, next));
    onUpdateContext({ guestCount: next });
  };

  const hasCallablePhone =
    (config.displayPhone ?? '').replace(/[^\d+]/g, '').length >= 6;
  const rawWaDigits = normalizeWhatsAppDigits(config.whatsappNumber ?? '');
  const phoneWaDigits = normalizeWhatsAppDigits(config.displayPhone ?? '');
  const waDigits =
    rawWaDigits.length >= 6 && !/^0+$/.test(rawWaDigits)
      ? rawWaDigits
      : phoneWaDigits.length >= 6 && !/^0+$/.test(phoneWaDigits)
        ? phoneWaDigits
        : '';
  const hasValidWhatsApp = waDigits.length >= 6;
  const hasGalleryPhotos =
    Math.max(config.gallery.length, config.galleryCount ?? 0) > 0;
  const showPhotosBtn = sections.showPhotosButton && hasGalleryPhotos;
  const showCallBtn = sections.showCallButton && hasCallablePhone;
  const showWhatsAppBtn = sections.showWhatsAppButton && hasValidWhatsApp;
  const allCustomLinks = (config.headerCustomButtons ?? [])
    .map((btn) => ({
      ...btn,
      safeUrl: normalizeHeaderButtonUrl(btn.url ?? ''),
    }))
    .filter((btn) => btn.label.trim().length > 0 && btn.safeUrl.length > 0)
    .slice(0, 8);
  const credentials = (config.headerCredentials ?? [])
    .filter((c) => c && c.label.trim().length > 0)
    .slice(0, 8);
  const headerTagline = (config.headerTagline ?? '').trim();
  const linksStyle =
    config.headerLinksStyle ?? (allCustomLinks.length > 0 ? 'inline' : 'sheet');

  const inlineLinks = linksStyle === 'inline' ? allCustomLinks.slice(0, 3) : [];
  const overflowInlineLinkCount =
    linksStyle === 'inline' ? Math.max(0, allCustomLinks.length - 3) : 0;

  const safeMapUrl =
    config.enableTrustProof && config.googleMapsUrl
      ? normalizeHeaderButtonUrl(config.googleMapsUrl)
      : '';
  const safeReelUrl =
    config.enableTrustProof && config.videoReelUrl
      ? normalizeHeaderButtonUrl(config.videoReelUrl)
      : '';
  const trustStats = config.enableTrustProof ? (config.trustStats ?? []).slice(0, 6) : [];
  const clientReviews = config.enableTrustProof ? (config.clientReviews ?? []).slice(0, 10) : [];

  const hasSheetContent =
    credentials.length > 0 ||
    allCustomLinks.length > 0 ||
    headerTagline.length > 0 ||
    Boolean(safeMapUrl) ||
    Boolean(safeReelUrl) ||
    clientReviews.length > 0;
  const showCredentialsStrip =
    sections.showCredentialsStrip &&
    (credentials.length > 0 ||
      (linksStyle === 'sheet' && allCustomLinks.length > 0));

  const headerButtonCount =
    (showPhotosBtn ? 1 : 0) +
    (showCallBtn ? 1 : 0) +
    (showWhatsAppBtn ? 1 : 0) +
    (safeMapUrl ? 1 : 0) +
    (safeReelUrl ? 1 : 0) +
    inlineLinks.length +
    (overflowInlineLinkCount > 0 ? 1 : 0);

  const stripSummaryText = (() => {
    if (credentials.length > 0) {
      const shown = credentials.slice(0, 3).map((c) => c.label.trim());
      const rest = credentials.length - shown.length;
      const base = shown.join(' · ');
      return rest > 0 ? `${base} +${rest}` : base;
    }
    if (linksStyle === 'sheet' && allCustomLinks.length > 0) {
      const shown = allCustomLinks.slice(0, 3).map((l) => l.label.trim());
      const rest = allCustomLinks.length - shown.length;
      const base = shown.join(' · ');
      return rest > 0 ? `${base} +${rest}` : base;
    }
    return '';
  })();

  const isMobileUa =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const waTarget = isMobileUa ? undefined : '_blank';
  const waRel = isMobileUa ? undefined : 'noopener noreferrer';

  const hasNonVegOrEgg = configHasNonVegOrEgg(config);
  const hasJainDishes =
    config.dishes.some((d) => d.diet === 'veg' && d.jainAvailable) ||
    (config.bulkItems ?? []).some((b) => b.diet === 'veg' && b.jainAvailable);
  const dietOptionLabel = resolveDietOptionLabel(config, strings.jain);

  const dietOptions: Array<{ value: DietPreference; label: string }> = [
    { value: 'veg-nonveg', label: strings.allDiet },
    { value: 'veg', label: strings.vegDiet },
    { value: 'jain', label: dietOptionLabel },
  ];

  const availableDietOptions = dietOptions.filter((opt) => {
    if (opt.value === 'veg-nonveg') return hasNonVegOrEgg;
    if (opt.value === 'jain') return hasJainDishes;
    return true;
  });

  const canOfferSplitDiet = Boolean(
    config.allowSplitDietGuests &&
      !estimate.bulkOrderMode &&
      hasNonVegOrEgg &&
      context.diet === 'veg-nonveg'
  );
  const isSplitActive =
    canOfferSplitDiet &&
    (context.vegGuests !== undefined || context.nonVegGuests !== undefined);

  const vegCount = context.vegGuests ?? 0;
  const nonVegCount = context.nonVegGuests ?? 0;

  const handleEnableSplit = () => {
    const total = Math.max(1, context.guestCount);
    const defaultVeg = Math.round(total * 0.6);
    const defaultNonVeg = Math.max(0, total - defaultVeg);
    onUpdateContext({
      vegGuests: defaultVeg,
      nonVegGuests: defaultNonVeg,
      guestCount: Math.max(1, defaultVeg + defaultNonVeg),
    });
  };

  const handleDisableSplit = () => {
    const total = Math.max(1, vegCount + nonVegCount || context.guestCount);
    onUpdateContext({
      vegGuests: undefined,
      nonVegGuests: undefined,
      guestCount: total,
    });
  };

  const updateSplitCount = (kind: 'veg' | 'nonveg', nextVal: number) => {
    const clamped = Math.max(0, Math.min(MAX_GUESTS, Math.round(nextVal)));
    const nextVeg = kind === 'veg' ? clamped : vegCount;
    const nextNonVeg = kind === 'nonveg' ? clamped : nonVegCount;
    onUpdateContext({
      vegGuests: nextVeg,
      nonVegGuests: nextNonVeg,
      guestCount: Math.max(1, nextVeg + nextNonVeg),
    });
  };

  const canDecreaseGuests = context.guestCount > effectiveMinGuests;
  const canIncreaseGuests = context.guestCount < MAX_GUESTS;

  const showEventDaysControl = Boolean(config.enableEventDaysMultiplier);
  const showSwatchControl = Boolean(
    config.enableThemeSwatches && (config.themeSwatches?.length ?? 0) > 0
  );
  const showControlsCard =
    sections.showGuestCount ||
    (!isTentDecor && sections.showDietFilter) ||
    showEventDaysControl ||
    showSwatchControl;
  const showModeTabs =
    sections.showOrderModeTabs &&
    config.catalogType === 'hybrid' &&
    (config.bulkItems?.length ?? 0) > 0;

  return (
    <header className="space-y-3.5">
      {/* Quiet Top Bar: Brand / Logo + Photos + Call + WhatsApp */}
      {sections.showHeader && (() => {
        const rawLogoUrl = (config.brandLogoUrl ?? '').trim();
        const logoUrl = rawLogoUrl === 'media:logo' ? '' : rawLogoUrl;
        const displayMode =
          config.headerBrandDisplay ?? (logoUrl ? 'logo-and-name' : 'name-only');
        const logoSize = config.headerLogoSize ?? 'md';
        const showLogo =
          Boolean(logoUrl) && !logoFailed && displayMode !== 'name-only';
        const showBrandText = displayMode !== 'logo-only' || !showLogo;
        const logoSizeClass =
          displayMode === 'logo-only'
            ? logoSize === 'sm'
              ? 'h-[34px] max-w-[155px]'
              : logoSize === 'lg'
                ? 'h-[54px] max-w-[230px]'
                : 'h-[44px] max-w-[190px]'
            : logoSize === 'sm'
              ? 'h-[30px] max-w-[110px]'
              : logoSize === 'lg'
                ? 'h-[48px] max-w-[155px]'
                : 'h-[38px] max-w-[132px]';

        const isHeaderActive = editHooks?.activeSection === 'header';
        // Stack buttons cleanly below brand whenever 3+ buttons, custom links exist,
        // or a long brand name + logo would otherwise get squeezed on phone width.
        const useStackedHeader =
          headerButtonCount >= 3 ||
          inlineLinks.length > 0 ||
          overflowInlineLinkCount > 0 ||
          (headerButtonCount >= 2 &&
            showLogo &&
            showBrandText &&
            config.brandName.trim().length > 16);

        const renderActionButtons = (stacked: boolean) => (
          <div
            className={
              stacked
                ? 'flex flex-wrap items-center gap-1.5 border-t border-[var(--slip-divider)] pt-2.5'
                : 'flex shrink-0 items-center gap-1.5 sm:gap-2'
            }
          >
            {showCallBtn && (
              <a
                href={`tel:${config.displayPhone.replace(/\s+/g, '')}`}
                onClick={
                  editHooks
                    ? (e) => {
                        e.preventDefault();
                        editHooks.onEditHeader();
                      }
                    : undefined
                }
                className="slip-tap inline-flex h-[32px] sm:h-[34px] items-center justify-center gap-1.5 rounded-[7px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[12.5px] sm:text-[13px] font-medium text-[var(--ink-primary)] whitespace-nowrap"
              >
                <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" aria-hidden="true" />
                <span>{strings.call}</span>
              </a>
            )}
            {showWhatsAppBtn && (
              <a
                href={`https://wa.me/${waDigits}`}
                target={waTarget}
                rel={waRel}
                onClick={
                  editHooks
                    ? (e) => {
                        e.preventDefault();
                        editHooks.onEditHeader();
                      }
                    : undefined
                }
                aria-label={strings.whatsapp}
                className="slip-tap inline-flex h-[32px] sm:h-[34px] items-center gap-1.5 rounded-[7px] border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-2.5 text-[12.5px] sm:text-[13px] font-medium text-[var(--accent)] whitespace-nowrap"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{strings.whatsapp}</span>
              </a>
            )}
            {showPhotosBtn && (
              <button
                type="button"
                onClick={onOpenPhotos}
                aria-label={strings.photos}
                className="slip-tap inline-flex h-[32px] sm:h-[34px] items-center gap-1.5 rounded-[7px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[12.5px] sm:text-[13px] font-medium text-[var(--ink-primary)] whitespace-nowrap cursor-pointer"
              >
                <Image className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" aria-hidden="true" />
                <span>{strings.photos}</span>
              </button>
            )}
            {safeMapUrl && (
              <a
                href={safeMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={
                  editHooks
                    ? (e) => {
                        e.preventDefault();
                        editHooks.onEditHeader();
                      }
                    : undefined
                }
                className="slip-tap inline-flex h-[32px] sm:h-[34px] items-center gap-1.5 rounded-[7px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[12.5px] sm:text-[13px] font-medium text-[var(--ink-primary)] whitespace-nowrap"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" aria-hidden="true" />
                <span>Map</span>
              </a>
            )}
            {safeReelUrl && (
              <a
                href={safeReelUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={
                  editHooks
                    ? (e) => {
                        e.preventDefault();
                        editHooks.onEditHeader();
                      }
                    : undefined
                }
                className="slip-tap inline-flex h-[32px] sm:h-[34px] items-center gap-1.5 rounded-[7px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[12.5px] sm:text-[13px] font-medium text-[var(--ink-primary)] whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>{config.videoReelLabel?.trim() || 'Reel'}</span>
              </a>
            )}
            {inlineLinks.map((btn) => (
              <a
                key={btn.id}
                href={btn.safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={
                  editHooks
                    ? (e) => {
                        e.preventDefault();
                        editHooks.onEditHeader();
                      }
                    : undefined
                }
                className="slip-tap inline-flex h-[32px] sm:h-[34px] max-w-full items-center gap-1.5 rounded-[7px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[12.5px] sm:text-[13px] font-medium text-[var(--ink-primary)] whitespace-nowrap"
              >
                <span className="text-[var(--ink-secondary)]">
                  {renderHeaderButtonIcon(btn.icon, 'h-3.5 w-3.5 shrink-0')}
                </span>
                <span className="truncate">{btn.label}</span>
              </a>
            ))}
            {overflowInlineLinkCount > 0 && (
              <button
                type="button"
                onClick={
                  editHooks
                    ? () => editHooks.onEditHeader()
                    : () => setCredentialsOpen(true)
                }
                className="slip-tap inline-flex h-[32px] sm:h-[34px] items-center gap-1 rounded-[7px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] px-2.5 text-[12.5px] sm:text-[13px] font-medium text-[var(--ink-secondary)] whitespace-nowrap cursor-pointer"
              >
                <span>
                  +{overflowInlineLinkCount} {strings.moreLabel}
                </span>
              </button>
            )}
          </div>
        );

        const activeHeroUrl =
          heroSlides.length > 0
            ? heroSlides[slideIndex % heroSlides.length]
            : '';
        const showHeroPlaceholder = !activeHeroUrl && loadingLazyGallery;
        const showHeroSlider = Boolean(activeHeroUrl) || showHeroPlaceholder;

        return (
        <div
          onClick={
            editHooks
              ? (e) => {
                  const target = e.target as HTMLElement;
                  if (target.closest('button, a')) return;
                  editHooks.onEditHeader();
                }
              : undefined
          }
          className={`relative border-b border-[var(--slip-border)] bg-[var(--slip-surface)] ${
            showHeroSlider ? 'overflow-hidden' : ''
          } ${
            editHooks
              ? `cursor-pointer transition-all ${
                  isHeaderActive
                    ? 'ring-2 ring-inset ring-[#0071e3] bg-[#0071e3]/[0.03]'
                    : 'hover:ring-1 hover:ring-inset hover:ring-[#0071e3]/50'
                }`
              : ''
          }`}
        >
          {showHeroSlider && (
            <div className="relative h-[180px] sm:h-[210px] w-full bg-[var(--slip-highlight)]">
              {activeHeroUrl ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenPhotos();
                  }}
                  aria-label="Open work proof gallery"
                  className="block h-full w-full cursor-pointer"
                >
                  <ShimmerImage
                    src={activeHeroUrl}
                    alt={`${config.brandName} work sample`}
                    loading="eager"
                    wrapperClassName="relative h-full w-full overflow-hidden bg-[var(--slip-highlight)]"
                    onError={() =>
                      setFailedHeroUrls((prev) => ({
                        ...prev,
                        [activeHeroUrl]: true,
                      }))
                    }
                  />
                </button>
              ) : (
                <div
                  aria-hidden="true"
                  className="h-full w-full animate-pulse bg-gradient-to-r from-[var(--slip-highlight)] via-[var(--slip-surface)] to-[var(--slip-highlight)]"
                />
              )}

              {heroSlides.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous work photo"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSlideIndex(
                        (prev) => (prev - 1 + heroSlides.length) % heroSlides.length
                      );
                    }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#1d1d1f] border border-black/10 hover:bg-white cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next work photo"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSlideIndex((prev) => (prev + 1) % heroSlides.length);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#1d1d1f] border border-black/10 hover:bg-white cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-white/90 px-2 py-1 border border-black/10">
                    {heroSlides.slice(0, 8).map((u, idx) => (
                      <button
                        key={u}
                        type="button"
                        aria-label={`Show photo ${idx + 1}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSlideIndex(idx);
                        }}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          idx === slideIndex % heroSlides.length
                            ? 'w-4 bg-[var(--accent)]'
                            : 'w-1.5 bg-[#1d1d1f]/30'
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          <div
            className={`px-4 ${
              showHeroSlider
                ? 'pt-3 pb-3.5'
                : editHooks
                  ? 'pt-6 pb-3.5'
                  : 'py-3.5'
            } ${
              useStackedHeader
                ? 'space-y-2.5'
                : 'flex flex-wrap items-center justify-between gap-2.5'
            }`}
          >
          {editHooks && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                editHooks.onEditHeader();
              }}
              className={`absolute right-2 top-0 z-10 inline-flex items-center gap-1 rounded-b-[6px] px-2 py-0.5 text-[10.5px] font-medium transition-colors cursor-pointer ${
                isHeaderActive
                  ? 'bg-[#0071e3] text-white'
                  : 'bg-[#1d1d1f]/80 text-white hover:bg-[#0071e3]'
              }`}
            >
              <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Edit header</span>
            </button>
          )}
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {showLogo && (
              <img
                src={logoUrl}
                alt={config.brandName}
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className={`${logoSizeClass} w-auto shrink-0 object-contain`}
              />
            )}
            {showBrandText ? (
              <div className="min-w-0 flex-1">
                <h1 className="font-serif-brand line-clamp-2 break-words text-[17.5px] sm:text-[20px] leading-[1.2] font-medium tracking-[-0.01em] text-[var(--ink-primary)]">
                  {config.brandName}
                </h1>
                {sections.showCityInHeader && config.city && (
                  <p className="mt-0.5 truncate text-[12px] text-[var(--ink-secondary)]">
                    {config.city}
                  </p>
                )}
                {headerTagline && (
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-[1.35] text-[var(--ink-secondary)]">
                    {headerTagline}
                  </p>
                )}
              </div>
            ) : (
              <div className="min-w-0 flex-1">
                <h1 className="sr-only">{config.brandName}</h1>
                {sections.showCityInHeader && config.city && (
                  <p className="truncate text-[12px] text-[var(--ink-secondary)]">
                    {config.city}
                  </p>
                )}
                {headerTagline && (
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-[1.35] text-[var(--ink-secondary)]">
                    {headerTagline}
                  </p>
                )}
              </div>
            )}
          </div>

          {headerButtonCount > 0 && renderActionButtons(useStackedHeader)}

          {showCredentialsStrip && stripSummaryText && (
            <button
              type="button"
              onClick={
                editHooks
                  ? () => editHooks.onEditHeader()
                  : () => setCredentialsOpen(true)
              }
              className="slip-tap flex w-full items-center justify-between gap-2 border-t border-[var(--slip-divider)] pt-2.5 text-left text-[12px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <span className="flex min-w-0 flex-1 items-center gap-1.5">
                {credentials.length > 0 ? (
                  <ShieldCheck
                    className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                    aria-hidden="true"
                  />
                ) : (
                  <Info
                    className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">{stripSummaryText}</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-[var(--accent)] whitespace-nowrap">
                <span>{strings.detailsLabel}</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          )}

          {(trustStats.length > 0 || clientReviews.length > 0) && (
            <div className="border-t border-[var(--slip-divider)] pt-2.5 space-y-2">
              {trustStats.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {trustStats.map((st, idx) => (
                    <span
                      key={`${st.label}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] px-2.5 py-1 text-[11.5px] text-[var(--ink-primary)]"
                    >
                      <strong className="font-semibold text-[var(--accent)]">{st.value}</strong>
                      <span className="text-[var(--ink-secondary)]">{st.label}</span>
                    </span>
                  ))}
                </div>
              )}
              {clientReviews.length > 0 && (
                <button
                  type="button"
                  onClick={() => (editHooks ? editHooks.onEditHeader() : setCredentialsOpen(true))}
                  className="flex w-full items-center justify-between gap-2 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)]/60 px-2.5 py-2 text-left text-[12px] cursor-pointer hover:border-[var(--accent)]/40"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Star className="h-3.5 w-3.5 shrink-0 fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
                    <span className="truncate text-[var(--ink-primary)]">
                      &ldquo;{clientReviews[0].quote}&rdquo; —{' '}
                      <span className="font-medium text-[var(--ink-secondary)]">
                        {clientReviews[0].author}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 font-medium text-[var(--accent)]">
                    {clientReviews.length > 1 ? `All ${clientReviews.length}` : 'View'}
                  </span>
                </button>
              )}
            </div>
          )}
          </div>
        </div>
        );
      })()}

      {/* Hybrid Order Mode Switcher */}
      {showModeTabs && (
        <div className={`mx-3.5 ${!sections.showHeader ? 'pt-3.5' : ''}`}>
          <div
            role="tablist"
            aria-label="Order style"
            className="grid grid-cols-2 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={orderMode === 'packages'}
              onClick={() => onChangeOrderMode('packages')}
              className={`slip-tap h-[36px] rounded-[6px] text-[13px] font-medium transition-colors cursor-pointer ${
                orderMode === 'packages'
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {strings.perPlateTab}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={orderMode === 'bulk'}
              onClick={() => onChangeOrderMode('bulk')}
              className={`slip-tap h-[36px] rounded-[6px] text-[13px] font-medium transition-colors cursor-pointer ${
                orderMode === 'bulk'
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {strings.bulkBoxesTab}
            </button>
          </div>
        </div>
      )}

      {/* Calm 2-Row Card: Guests & Diet */}
      {showControlsCard && (() => {
        const isControlsActive = editHooks?.activeSection === 'controls';
        return (
        <div
          onClick={
            editHooks
              ? (e) => {
                  const target = e.target as HTMLElement;
                  if (target.closest('button, input, label')) return;
                  editHooks.onEditControls();
                }
              : undefined
          }
          className={`relative mx-3.5 rounded-[8px] border bg-[var(--slip-surface)] px-4 py-3.5 ${
            !sections.showHeader && !showModeTabs ? 'mt-3.5' : ''
          } ${
            editHooks
              ? `cursor-pointer transition-all ${
                  isControlsActive
                    ? 'border-[#0071e3] ring-2 ring-[#0071e3]/25'
                    : 'border-dashed border-[#0071e3]/45 hover:border-[#0071e3]'
                }`
              : 'border-[var(--slip-border)]'
          }`}
        >
          {editHooks && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                editHooks.onEditControls();
              }}
              className={`mb-2 inline-flex items-center gap-1 rounded-[5px] px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                isControlsActive
                  ? 'bg-[#0071e3] text-white'
                  : 'bg-[#0071e3]/10 text-[#0071e3] hover:bg-[#0071e3]/20'
              }`}
            >
              <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Edit guests &amp; food options</span>
            </button>
          )}
        {sections.showGuestCount && (!isSplitActive ? (
          <div className="flex items-center justify-between gap-3">
            <div>
              <label
                htmlFor="slip-guest-input"
                className="text-[15px] font-medium text-[var(--ink-primary)]"
              >
                {strings.guests}
              </label>
              {estimate.isBelowMinGuests && !estimate.bulkOrderMode && (
                <p className="text-[11px] text-[var(--ink-secondary)] tabular-nums">
                  {strings.minShort} {estimate.minGuests} {strings.guestsBilled}
                </p>
              )}
              {!estimate.isBelowMinGuests &&
                config.lockMinGuests &&
                !estimate.bulkOrderMode &&
                effectiveMinGuests > 1 && (
                  <p className="text-[11px] text-[var(--ink-secondary)] tabular-nums">
                    {strings.minGuestsLockedHint} {effectiveMinGuests}{' '}
                    {effectiveMinGuests === 1 ? strings.guestSingular : strings.guestsPlural}
                  </p>
                )}
              {estimate.bulkOrderMode && (
                <p className="text-[11px] text-[var(--ink-secondary)]">
                  {strings.forReference}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canDecreaseGuests}
                onClick={() => adjustGuests(-5)}
                aria-label="Decrease guests"
                className="slip-tap flex h-[36px] w-[36px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-primary)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <input
                id="slip-guest-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                enterKeyHint="done"
                aria-label="Number of guests"
                value={guestInput}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/[^\d]/g, '').slice(0, 4);
                  setGuestInput(digitsOnly);
                  if (digitsOnly === '') return;
                  const parsed = Number.parseInt(digitsOnly, 10);
                  if (Number.isFinite(parsed) && parsed >= effectiveMinGuests) {
                    const clamped = Math.min(MAX_GUESTS, parsed);
                    onUpdateContext({ guestCount: clamped });
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                onBlur={() => {
                  const parsed = Number.parseInt(guestInput, 10);
                  if (!Number.isFinite(parsed) || parsed < effectiveMinGuests) {
                    const safeFallback = Math.max(effectiveMinGuests, context.guestCount);
                    onUpdateContext({ guestCount: safeFallback });
                    setGuestInput(String(safeFallback));
                  } else {
                    const clamped = Math.min(MAX_GUESTS, parsed);
                    onUpdateContext({ guestCount: clamped });
                    setGuestInput(String(clamped));
                  }
                }}
                className="h-[36px] w-[64px] rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-center text-[15px] font-semibold tabular-nums text-[var(--ink-primary)]"
              />
              <button
                type="button"
                disabled={!canIncreaseGuests}
                onClick={() => adjustGuests(5)}
                aria-label="Increase guests"
                className="slip-tap flex h-[36px] w-[36px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-primary)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          /* Split Veg + Non-Veg Guest Steppers */
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px] font-medium text-[var(--ink-primary)] tabular-nums">
                {strings.guests}: {estimate.enteredGuests}
                {estimate.isBelowMinGuests && (
                  <span className="ml-1.5 text-[11px] font-normal text-[var(--ink-secondary)]">
                    ({strings.minShort} {estimate.minGuests})
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={handleDisableSplit}
                className="text-[12px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                {strings.singleCount}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)]/60 p-2">
                <span className="block text-[11.5px] font-medium text-[#1E7E3E]">
                  {strings.vegGuests}
                </span>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    disabled={vegCount <= 0}
                    onClick={() => updateSplitCount('veg', vegCount - 5)}
                    aria-label="Decrease veg guests"
                    className="slip-tap flex h-[30px] w-[30px] items-center justify-center rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={MAX_GUESTS}
                    aria-label="Veg guest count"
                    value={vegCount}
                    onChange={(e) =>
                      updateSplitCount('veg', Number.parseInt(e.target.value, 10) || 0)
                    }
                    className="h-[30px] w-[46px] rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-center text-[14px] font-semibold tabular-nums text-[var(--ink-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => updateSplitCount('veg', vegCount + 5)}
                    aria-label="Increase veg guests"
                    className="slip-tap flex h-[30px] w-[30px] items-center justify-center rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)]/60 p-2">
                <span className="block text-[11.5px] font-medium text-[#8C3B2B]">
                  {strings.nonVegGuests}
                </span>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    disabled={nonVegCount <= 0}
                    onClick={() => updateSplitCount('nonveg', nonVegCount - 5)}
                    aria-label="Decrease non-veg guests"
                    className="slip-tap flex h-[30px] w-[30px] items-center justify-center rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={MAX_GUESTS}
                    aria-label="Non-veg guest count"
                    value={nonVegCount}
                    onChange={(e) =>
                      updateSplitCount('nonveg', Number.parseInt(e.target.value, 10) || 0)
                    }
                    className="h-[30px] w-[46px] rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-center text-[14px] font-semibold tabular-nums text-[var(--ink-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => updateSplitCount('nonveg', nonVegCount + 5)}
                    aria-label="Increase non-veg guests"
                    className="slip-tap flex h-[30px] w-[30px] items-center justify-center rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}

        {/* Unified Segmented Diet Control */}
        {!isTentDecor && sections.showDietFilter && (
          <div
            className={`flex items-center justify-between gap-3 ${
              sections.showGuestCount
                ? 'mt-3.5 border-t border-[var(--slip-divider)] pt-3.5'
                : ''
            }`}
          >
            <span className="text-[15px] font-medium text-[var(--ink-primary)]">
              {strings.food}
            </span>
            {availableDietOptions.length > 1 ? (
              <div
                role="group"
                aria-label="Dietary preference"
                className="inline-flex rounded-[6px] border border-[var(--slip-border)] bg-[var(--desk-bg)] p-0.5"
              >
                {availableDietOptions.map((opt) => {
                  const active = context.diet === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onUpdateContext({
                          diet: opt.value,
                          ...(opt.value !== 'veg-nonveg'
                            ? { vegGuests: undefined, nonVegGuests: undefined }
                            : {}),
                        })
                      }
                      className={`slip-tap h-[32px] rounded-[5px] px-3 text-[13px] whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[var(--slip-surface)] font-semibold text-[var(--accent)] shadow-xs'
                          : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
                {!hasNonVegOrEgg ? strings.pureVeg : strings.allDiet}
              </span>
            )}
          </div>
        )}

        {/* Multi-Day Event Duration Stepper (opt-in) */}
        {showEventDaysControl && (
          <div
            className={`flex items-center justify-between gap-3 ${
              sections.showGuestCount || (!isTentDecor && sections.showDietFilter)
                ? 'mt-3.5 border-t border-[var(--slip-divider)] pt-3.5'
                : ''
            }`}
          >
            <div>
              <span className="block text-[15px] font-medium text-[var(--ink-primary)]">
                Event Duration
              </span>
              <span className="text-[11.5px] text-[var(--ink-secondary)]">
                Multiplies daily setup / rental rates
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={(context.eventDays ?? 1) <= 1}
                onClick={() =>
                  onUpdateContext({ eventDays: Math.max(1, (context.eventDays ?? 1) - 1) })
                }
                aria-label="Decrease event days"
                className="slip-tap flex h-[34px] w-[34px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="min-w-[58px] text-center text-[13.5px] font-semibold tabular-nums text-[var(--ink-primary)]">
                {context.eventDays ?? 1} {(context.eventDays ?? 1) === 1 ? 'Day' : 'Days'}
              </span>
              <button
                type="button"
                disabled={(context.eventDays ?? 1) >= 30}
                onClick={() =>
                  onUpdateContext({ eventDays: Math.min(30, (context.eventDays ?? 1) + 1) })
                }
                aria-label="Increase event days"
                className="slip-tap flex h-[34px] w-[34px] items-center justify-center rounded-[6px] border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer disabled:opacity-35"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Visual Colour / Theme Swatches (opt-in) */}
        {showSwatchControl && (
          <div
            className={`space-y-2 ${
              sections.showGuestCount || (!isTentDecor && sections.showDietFilter) || showEventDaysControl
                ? 'mt-3.5 border-t border-[var(--slip-divider)] pt-3.5'
                : ''
            }`}
          >
            <span className="block text-[13px] font-medium text-[var(--ink-primary)]">
              Pick Colour / Decor Theme
            </span>
            <div className="grid grid-cols-2 gap-2">
              {config.themeSwatches!.map((sw) => {
                const active = context.selectedThemeSwatch === sw.label;
                const swPhoto = (sw.photoUrl ?? '').trim();
                const showPhoto = Boolean(swPhoto) && !failedHeroUrls[swPhoto];
                return (
                  <button
                    key={sw.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onUpdateContext({
                        selectedThemeSwatch: active ? '' : sw.label,
                      })
                    }
                    className={`slip-tap overflow-hidden rounded-[8px] border text-left cursor-pointer transition-colors ${
                      active
                        ? 'border-2 border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--ink-primary)]'
                        : 'border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {showPhoto && (
                      <ShimmerImage
                        src={swPhoto}
                        alt={sw.label}
                        wrapperClassName="relative aspect-[16/10] w-full overflow-hidden bg-[var(--slip-highlight)]"
                        onError={() =>
                          setFailedHeroUrls((prev) => ({ ...prev, [swPhoto]: true }))
                        }
                      />
                    )}
                    <div className="flex items-center gap-2 px-2.5 py-2 text-[12px]">
                      <span className="flex shrink-0 items-center -space-x-1">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: sw.primaryHex }}
                        />
                        {sw.secondaryHex && (
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: sw.secondaryHex }}
                          />
                        )}
                      </span>
                      <span className="truncate">{sw.label}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quiet 1-tap toggle to split Veg / Non-Veg plates when enabled by caterer */}
        {sections.showGuestCount && canOfferSplitDiet && !isSplitActive && (
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={handleEnableSplit}
              className="text-[12px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
            >
              + {strings.splitVegNonVeg}
            </button>
          </div>
        )}

        {/* Quiet Prefilled Event Summary (only shown for enabled fields, and hidden when multi-function tabs are active) */}
        {(() => {
          if (!onOpenEventDetails || config.enableMultiFunctionMenus) return null;
          const formCfg = resolveCustomerFormConfig(config);
          const isEnabledBuiltin = (id: string) =>
            formCfg.fields.some((f) => f.kind === 'builtin' && f.id === id && f.enabled);
          const summaryBits = [
            isEnabledBuiltin('date') && context.eventDate
              ? formatEventDate(context.eventDate)
              : '',
            isEnabledBuiltin('mealSlot') ? context.mealSlot || '' : '',
            isEnabledBuiltin('location') ? context.locality.trim() : '',
            isEnabledBuiltin('occasion') ? context.eventType.trim() : '',
          ].filter(Boolean);
          if (summaryBits.length === 0) return null;
          return (
            <button
              type="button"
              onClick={onOpenEventDetails}
              className="mt-3 flex w-full items-center justify-between gap-2 border-t border-[var(--slip-divider)] pt-3 text-left text-[12.5px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <Calendar className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
                <span className="truncate">{summaryBits.join(' · ')}</span>
              </span>
              <span className="shrink-0 font-medium text-[var(--accent)]">
                {strings.editLabel}
              </span>
            </button>
          );
        })()}
        </div>
        );
      })()}
      {config.showBookingTerms &&
        (config.bookingTerms?.included || config.bookingTerms?.excluded) && (
          <div className="mx-3.5 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-highlight)]/70 px-3.5 py-2.5 text-[12px] leading-[1.45] space-y-1">
            {config.bookingTerms?.included && (
              <p className="text-[var(--ink-secondary)]">
                <span className="font-semibold text-[var(--ink-primary)]">Included: </span>
                {config.bookingTerms.included}
              </p>
            )}
            {config.bookingTerms?.excluded && (
              <p className="text-[var(--ink-secondary)]">
                <span className="font-semibold text-[var(--ink-primary)]">Extra / Excluded: </span>
                {config.bookingTerms.excluded}
              </p>
            )}
          </div>
        )}

      {hasSheetContent && !editHooks && (
        <HeaderCredentialsSheet
          open={credentialsOpen}
          config={config}
          credentials={credentials}
          links={allCustomLinks}
          onClose={() => setCredentialsOpen(false)}
        />
      )}
    </header>
  );
}
