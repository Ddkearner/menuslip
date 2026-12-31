import { useEffect, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  Play,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { normalizeHeaderButtonUrl } from '../lib/catererStore';
import { getSlipStrings } from '../lib/slipI18n';
import { normalizeWhatsAppDigits } from '../lib/whatsapp';
import { renderHeaderButtonIcon } from './superadmin/HeaderCustomButtonsEditor';
import type {
  CatererConfig,
  HeaderCredential,
  HeaderCustomButton,
} from '../types/menuslip';

interface HeaderCredentialsSheetProps {
  open: boolean;
  config: CatererConfig;
  credentials: HeaderCredential[];
  links: Array<HeaderCustomButton & { safeUrl: string }>;
  onClose: () => void;
}

export function HeaderCredentialsSheet({
  open,
  config,
  credentials,
  links,
  onClose,
}: HeaderCredentialsSheetProps) {
  const strings = getSlipStrings(config.slipLanguage);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [config.brandLogoUrl]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const licenses = credentials.filter((c) => c.kind === 'license');
  const certificates = credentials.filter((c) => c.kind === 'certificate');

  const rawLogoUrl = (config.brandLogoUrl ?? '').trim();
  const logoUrl = rawLogoUrl === 'media:logo' ? '' : rawLogoUrl;
  const showLogo = Boolean(logoUrl) && !logoFailed;

  const tagline = (config.headerTagline ?? '').trim();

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

  const isMobileUa =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const waTarget = isMobileUa ? undefined : '_blank';
  const waRel = isMobileUa ? undefined : 'noopener noreferrer';

  const handleCopyNumber = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1800);
  };

  const renderCredentialGroup = (
    title: string,
    items: HeaderCredential[],
    iconKind: 'license' | 'certificate'
  ) => {
    if (items.length === 0) return null;
    return (
      <section className="space-y-2">
        <h3 className="text-[12px] font-semibold tracking-[0.01em] text-[var(--ink-secondary)]">
          {title}
        </h3>
        <div className="divide-y divide-[var(--slip-divider)] rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)]">
          {items.map((item) => {
            const safeUrl = item.url ? normalizeHeaderButtonUrl(item.url) : '';
            const number = (item.number ?? '').trim();
            const issuer = (item.issuer ?? '').trim();
            const isCopied = copiedId === item.id;
            return (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 px-3.5 py-3"
              >
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)]"
                  >
                    {iconKind === 'license' ? (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Award className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold leading-[1.3] text-[var(--ink-primary)]">
                      {item.label}
                    </p>
                    {number && (
                      <p className="mt-0.5 break-all font-mono text-[12.5px] leading-[1.35] text-[var(--ink-primary)] tabular-nums">
                        {number}
                      </p>
                    )}
                    {issuer && (
                      <p className="mt-0.5 text-[12px] leading-[1.35] text-[var(--ink-secondary)]">
                        {issuer}
                      </p>
                    )}
                  </div>
                </div>

                {(number || safeUrl) && (
                  <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                    {number && (
                      <button
                        type="button"
                        onClick={() => void handleCopyNumber(item.id, number)}
                        aria-label={`Copy ${item.label} number`}
                        className="slip-tap inline-flex h-[32px] items-center gap-1 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] px-2.5 text-[11.5px] font-medium text-[var(--ink-primary)] whitespace-nowrap cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
                            <span className="text-[var(--accent)]">{strings.copied}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3 text-[var(--ink-secondary)]" aria-hidden="true" />
                            <span>{strings.copyLabel}</span>
                          </>
                        )}
                      </button>
                    )}
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="slip-tap inline-flex h-[32px] items-center gap-1 rounded-[6px] border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-2.5 text-[11.5px] font-medium text-[var(--accent)] whitespace-nowrap"
                      >
                        <span>{strings.viewDocument}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={`${config.brandName} — ${strings.aboutHeading}`}
    >
      <div
        className="absolute inset-0 bg-[#1C1A18]/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative flex max-h-[86vh] w-full max-w-[480px] flex-col rounded-t-[14px] border border-[var(--slip-border)] bg-[var(--desk-bg)] shadow-2xl sm:rounded-[12px]">
        {/* Mobile grab indicator */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-9 rounded-full bg-[var(--slip-border)]" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--slip-border)] bg-[var(--slip-surface)] px-4 py-3.5 sm:rounded-t-[12px]">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {showLogo && (
              <img
                src={logoUrl}
                alt={config.brandName}
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-[36px] max-w-[88px] w-auto shrink-0 object-contain"
              />
            )}
            <div className="min-w-0 flex-1">
              <h2 className="font-serif-brand truncate text-[17px] font-semibold leading-[1.2] text-[var(--ink-primary)]">
                {config.brandName}
              </h2>
              <p className="mt-0.5 truncate text-[12px] text-[var(--ink-secondary)]">
                {[config.city, strings.aboutHeading].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={strings.closeLabel}
            className="slip-tap flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {tagline && (
            <p className="text-[13.5px] leading-[1.5] text-[var(--ink-primary)]">
              {tagline}
            </p>
          )}

          {config.enableTrustProof &&
            ((config.googleMapsUrl ?? '').trim() || (config.videoReelUrl ?? '').trim()) && (
              <div className="flex flex-wrap gap-2">
                {config.googleMapsUrl?.trim() && (
                  <a
                    href={normalizeHeaderButtonUrl(config.googleMapsUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="slip-tap inline-flex h-[36px] items-center gap-1.5 rounded-[7px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3 text-[12.5px] font-medium text-[var(--ink-primary)]"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>Office / Maps Location</span>
                    <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
                  </a>
                )}
                {config.videoReelUrl?.trim() && (
                  <a
                    href={normalizeHeaderButtonUrl(config.videoReelUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="slip-tap inline-flex h-[36px] items-center gap-1.5 rounded-[7px] border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-3 text-[12.5px] font-medium text-[var(--accent)]"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{config.videoReelLabel?.trim() || 'Watch Work Reel'}</span>
                    <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}

          {renderCredentialGroup(strings.licensesHeading, licenses, 'license')}
          {renderCredentialGroup(strings.certificatesHeading, certificates, 'certificate')}

          {config.enableTrustProof && (config.clientReviews?.length ?? 0) > 0 && (
            <section className="space-y-2">
              <h3 className="text-[12px] font-semibold tracking-[0.01em] text-[var(--ink-secondary)]">
                Client Reviews &amp; Feedback
              </h3>
              <div className="space-y-2">
                {config.clientReviews!.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[var(--ink-primary)]">
                        {rev.author}
                        {rev.eventTag && (
                          <span className="ml-1.5 text-[11.5px] font-normal text-[var(--ink-secondary)]">
                            · {rev.eventTag}
                          </span>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[#D97706]">
                        <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
                        <span>{rev.rating}.0</span>
                      </span>
                    </div>
                    <p className="text-[12.5px] leading-[1.45] text-[var(--ink-secondary)]">
                      &ldquo;{rev.quote}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {links.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-[12px] font-semibold tracking-[0.01em] text-[var(--ink-secondary)]">
                {strings.linksHeading}
              </h3>
              <div className="divide-y divide-[var(--slip-divider)] rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)]">
                {links.map((btn) => (
                  <a
                    key={btn.id}
                    href={btn.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="slip-tap flex min-h-[48px] items-center justify-between gap-3 px-3.5 py-2.5 text-[14px] font-medium text-[var(--ink-primary)] hover:bg-[var(--slip-highlight)]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-[6px] bg-[var(--slip-highlight)] text-[var(--ink-secondary)]">
                        {renderHeaderButtonIcon(btn.icon, 'h-4 w-4 shrink-0')}
                      </span>
                      <span className="truncate">{btn.label}</span>
                    </span>
                    <ExternalLink
                      className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]"
                      aria-hidden="true"
                    />
                  </a>
                ))}
              </div>
            </section>
          )}

          {(hasCallablePhone || hasValidWhatsApp) && (
            <section className="space-y-2">
              <h3 className="text-[12px] font-semibold tracking-[0.01em] text-[var(--ink-secondary)]">
                {strings.contactHeading}
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {hasCallablePhone && (
                  <a
                    href={`tel:${config.displayPhone.replace(/\s+/g, '')}`}
                    className="slip-tap inline-flex h-[44px] items-center justify-center gap-1.5 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3 text-[13.5px] font-medium text-[var(--ink-primary)] whitespace-nowrap"
                  >
                    <Phone className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" aria-hidden="true" />
                    <span>{strings.call}</span>
                  </a>
                )}
                {hasValidWhatsApp && (
                  <a
                    href={`https://wa.me/${waDigits}`}
                    target={waTarget}
                    rel={waRel}
                    className="slip-tap inline-flex h-[44px] items-center justify-center gap-1.5 rounded-[8px] bg-[var(--accent)] px-3 text-[13.5px] font-medium text-[var(--accent-ink)] whitespace-nowrap"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{strings.whatsapp}</span>
                  </a>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
