import { useEffect, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
  type PanInfo,
} from 'motion/react';
import {
  Calendar,
  Check,
  ChevronDown,
  Copy,
  FileDown,
  Plus,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { computeMultiFunctionGrandTotal, formatINR, formatQty } from '../lib/calculator';
import { resolveCustomerFormConfig } from '../lib/customerForm';
import { getSlipStrings } from '../lib/slipI18n';
import { buildPdfCodeWhatsAppHref, formatEventDate } from '../lib/whatsapp';
import { sendSlipToGoogleSheet } from '../lib/sheetSync';
import { generateBrandedMenuPdf } from '../lib/pdfGenerator';
import {
  buildSubmissionPayload,
  generateMenuCode,
  saveMenuSubmission,
} from '../lib/submissionStore';
import {
  isUnlimitedSlotLimit,
  resolveSlipSections,
  type ResolvedSlipSections,
} from '../lib/slipSections';
import type {
  CatererConfig,
  EstimateBreakdown,
  EventContext,
  EventSession,
  MealSlot,
  PackageDefinition,
  SelectionState,
} from '../types/menuslip';

const MEAL_SLOTS: Exclude<MealSlot, ''>[] = [
  'Breakfast',
  'Lunch',
  'Hi-Tea',
  'Dinner',
];

interface ReceiptDrawerProps {
  open: boolean;
  slug?: string;
  defaultExpandDetails?: boolean;
  config: CatererConfig;
  activePackage?: PackageDefinition;
  context: EventContext;
  estimate: EstimateBreakdown;
  selection?: SelectionState;
  multiFunctionSummary?: ReturnType<typeof computeMultiFunctionGrandTotal>;
  sections?: ResolvedSlipSections;
  catererWhatsAppHref: string;
  groupShareHref: string;
  copiedState: 'none' | 'link' | 'text';
  onUpdateContext: (patch: Partial<EventContext>) => void;
  onCopyShareLink: () => void;
  onClose: () => void;
}

function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ReceiptDrawer({
  open,
  slug = '',
  defaultExpandDetails = false,
  config,
  activePackage,
  context,
  estimate,
  selection,
  multiFunctionSummary,
  sections: sectionsProp,
  catererWhatsAppHref,
  groupShareHref,
  copiedState,
  onUpdateContext,
  onCopyShareLink,
  onClose,
}: ReceiptDrawerProps) {
  const sections = sectionsProp ?? resolveSlipSections(config.slipSections);
  const prefersReducedMotion = useReducedMotion();
  const dragControls = useDragControls();
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [generatedSlip, setGeneratedSlip] = useState<{
    code: string;
    waHref: string;
  } | null>(null);
  const [submittedConfirmation, setSubmittedConfirmation] = useState<{
    code: string;
  } | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const extraSessions = context.extraSessions ?? [];
  const resolvedFormConfig = resolveCustomerFormConfig(config);
  const isLinearFlow = Boolean(config.enableLinearWeddingFlow);
  const enabledFormFields = resolvedFormConfig.fields.filter(
    (f) => f.enabled && (!isLinearFlow || (f.id !== 'date' && f.id !== 'mealSlot'))
  );
  const customFieldValues = context.customFieldValues ?? {};

  const validateRequiredFields = (): boolean => {
    const missing = enabledFormFields.filter((f) => {
      if (!f.required) return false;
      if (f.kind === 'custom') return !(customFieldValues[f.id] ?? '').trim();
      switch (f.id) {
        case 'date':
          return !(context.eventDate ?? '').trim();
        case 'location':
          return !(context.locality ?? '').trim();
        case 'mealSlot':
          return !(context.mealSlot ?? '').trim();
        case 'occasion':
          return !(context.eventType ?? '').trim();
        case 'notes':
          return !(context.notes ?? '').trim();
        default:
          return false;
      }
    });
    if (missing.length > 0) {
      setDetailsExpanded(true);
      setFieldError(`Please fill in: ${missing.map((m) => m.label).join(', ')}`);
      return false;
    }
    setFieldError(null);
    return true;
  };

  useEffect(() => {
    if (!open) return;
    setFieldError(null);
    setSubmittedConfirmation(null);
    setCopiedUpi(false);
    setDetailsExpanded(
      Boolean(
        defaultExpandDetails ||
          resolvedFormConfig.defaultExpanded ||
          (config.allowMultiSession && !config.enableMultiFunctionMenus && extraSessions.length > 0)
      )
    );
  }, [
    open,
    defaultExpandDetails,
    resolvedFormConfig.defaultExpanded,
    config.allowMultiSession,
    config.enableMultiFunctionMenus,
    extraSessions.length,
  ]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const strings = getSlipStrings(config.slipLanguage);
  const isMobileUa =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const waTarget = isMobileUa ? undefined : '_blank';
  const waRel = isMobileUa ? undefined : 'noopener noreferrer';
  const todayIso = getTodayIsoLocal();

  const foodTotal = estimate.foodSubtotal;
  const addOnsTotal =
    estimate.fixedFeeSubtotal +
    estimate.perGuestAddOnSubtotal +
    estimate.unitAddOnSubtotal;
  const hasQuoteItems = estimate.quoteRequiredAddOns.length > 0;
  const hasValidWhatsApp =
    (config.whatsappNumber ?? '').replace(/[^\d]/g, '').length >= 6;

  const hasMrpOnlyItems = (estimate.selectedBulkItems ?? []).some(
    (entry) => Boolean(entry.priceLabel && entry.unitRate === 0)
  );
  const mrpSampleLabel =
    (estimate.selectedBulkItems ?? []).find((e) => e.priceLabel && e.unitRate === 0)
      ?.priceLabel ?? 'MRP';

  const enteredGuestLabel =
    estimate.enteredGuests === 1 ? strings.guestSingular : strings.guestsPlural;
  const effectiveGuestLabel =
    estimate.effectiveGuests === 1 ? strings.guestSingular : strings.guestsPlural;

  const selectedAddOnNames = [
    ...estimate.selectedFlatAddOns.map((f) => f.name),
    ...estimate.selectedPerGuestAddOns.map((p) => p.name),
    ...estimate.selectedUnitAddOns.map((u) => `${u.item.name} × ${u.quantity}`),
    ...estimate.quoteRequiredAddOns.map((q) => `${q.name} (Quote)`),
  ];

  const eventSummaryParts = [
    context.eventDate ? formatEventDate(context.eventDate) : '',
    context.mealSlot || '',
    context.locality.trim(),
    context.eventType.trim(),
    extraSessions.length > 0 ? `+${extraSessions.length} function` : '',
    context.notes?.trim() ? 'Note added' : '',
  ].filter(Boolean);

  const handleAddSession = () => {
    if (extraSessions.length >= 5) return;
    const next: EventSession = {
      id: `sess-${Date.now().toString(36)}`,
      label: '',
      date: context.eventDate || '',
      mealSlot: '',
      guests: sections.showGuestCount ? context.guestCount || 1 : 1,
    };
    onUpdateContext({ extraSessions: [...extraSessions, next] });
  };
  const handleUpdateSession = (id: string, patch: Partial<EventSession>) => {
    onUpdateContext({
      extraSessions: extraSessions.map((s) =>
        s.id === id ? { ...s, ...patch } : s
      ),
    });
  };
  const handleRemoveSession = (id: string) => {
    onUpdateContext({
      extraSessions: extraSessions.filter((s) => s.id !== id),
    });
  };

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 85 || info.velocity.y > 420) {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={strings.reviewSlipTitle}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.01 : 0.18 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[1px]"
          onClick={onClose}
        >
          <motion.div
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.45 }}
            onDragEnd={handleDragEnd}
            initial={prefersReducedMotion ? { opacity: 0 } : { y: '100%' }}
            animate={prefersReducedMotion ? { opacity: 1 } : { y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { y: '100%' }}
            transition={
              prefersReducedMotion
                ? { duration: 0.01 }
                : { type: 'spring', damping: 32, stiffness: 360, mass: 0.9 }
            }
            className="flex max-h-[78dvh] sm:max-h-[80dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-[10px] border-x border-t border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] shadow-[0_-12px_36px_rgba(0,0,0,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Bottom-Sheet Drag Handle + Compact Header */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="shrink-0 touch-none select-none border-b border-[var(--slip-border)] px-4 pt-2 pb-3 cursor-grab active:cursor-grabbing"
            >
              <div
                aria-hidden="true"
                className="mx-auto mb-2 h-1 w-9 rounded-full bg-[var(--ink-secondary)]/25"
              />
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-[15.5px] font-semibold leading-[1.25] text-[var(--ink-primary)]">
                    {config.businessType === 'tent-decor'
                      ? 'Review Your Inquiry'
                      : strings.reviewSlipTitle}
                  </h2>
                  <p className="mt-0.5 truncate text-[12.5px] text-[var(--ink-secondary)] tabular-nums">
                    {estimate.bulkOrderMode
                      ? `${
                          config.businessType === 'tent-decor'
                            ? 'Selected Designs'
                            : config.catalogType === 'bulk'
                              ? strings.directMenuTab
                              : strings.bulkBoxesTab
                        } · ${estimate.totalBulkCount ?? 0} ${
                          (estimate.totalBulkCount ?? 0) === 1
                            ? strings.itemSingular
                            : strings.itemsUnit
                        }`
                      : `${activePackage?.name ?? strings.menuTitle}${
                          sections.showGuestCount
                            ? ` · ${
                                estimate.isSplitDiet
                                  ? `${estimate.vegGuests ?? 0} ${strings.vegDiet} + ${estimate.nonVegGuests ?? 0} ${strings.nonVegGuests}`
                                  : `${estimate.enteredGuests} ${enteredGuestLabel}`
                              }`
                            : ''
                        }`}
                  </p>
                </div>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  aria-label="Close"
                  className="slip-tap flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-primary)] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-3">
              {/* Configurable Customer & Event Details */}
              {(enabledFormFields.length > 0 || (config.allowMultiSession && !config.enableMultiFunctionMenus)) && (
              <div className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)]/65">
                <button
                  type="button"
                  aria-expanded={detailsExpanded}
                  onClick={() => setDetailsExpanded((prev) => !prev)}
                  className="flex min-h-[42px] w-full items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Calendar
                      className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span className="truncate text-[12.5px] font-medium text-[var(--ink-primary)]">
                      {eventSummaryParts.length > 0
                        ? eventSummaryParts.join(' · ')
                        : resolvedFormConfig.sectionTitle?.trim() || strings.eventDetailsHint}
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-[var(--accent)]">
                    <span>
                      {detailsExpanded
                        ? strings.doneLabel
                        : eventSummaryParts.length > 0
                          ? strings.editLabel
                          : strings.addDetailsLabel}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        detailsExpanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {detailsExpanded && (
                  <div className="border-t border-[var(--slip-border)] bg-[var(--slip-surface)] px-3 py-3 space-y-2.5">
                    {enabledFormFields.length > 0 && (
                      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5">
                        {enabledFormFields.map((field) => {
                          if (field.kind === 'builtin') {
                            if (field.id === 'date') {
                              return (
                                <div key={field.id} className="min-w-0">
                                  <label
                                    htmlFor="review-date"
                                    className="block text-[12px] text-[var(--ink-secondary)]"
                                  >
                                    {field.label}
                                    {field.required ? ' *' : ''}
                                  </label>
                                  <input
                                    id="review-date"
                                    type="date"
                                    min={todayIso}
                                    value={context.eventDate}
                                    onChange={(e) => {
                                      if (fieldError) setFieldError(null);
                                      onUpdateContext({ eventDate: e.target.value });
                                    }}
                                    className="mt-1 h-[38px] w-full min-w-0 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[16px] sm:text-[13px] tabular-nums text-[var(--ink-primary)]"
                                  />
                                </div>
                              );
                            }
                            if (field.id === 'location') {
                              return (
                                <div key={field.id} className="min-w-0">
                                  <label
                                    htmlFor="review-area"
                                    className="block text-[12px] text-[var(--ink-secondary)]"
                                  >
                                    {field.label}
                                    {field.required ? ' *' : ''}
                                  </label>
                                  <input
                                    id="review-area"
                                    type="text"
                                    placeholder={field.placeholder || 'Area or venue'}
                                    value={context.locality}
                                    onChange={(e) => {
                                      if (fieldError) setFieldError(null);
                                      onUpdateContext({ locality: e.target.value });
                                    }}
                                    className="mt-1 h-[38px] w-full min-w-0 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[16px] sm:text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
                                  />
                                </div>
                              );
                            }
                            if (field.id === 'mealSlot') {
                              return (
                                <div key={field.id} className="min-w-0 min-[380px]:col-span-2">
                                  <span className="block text-[12px] text-[var(--ink-secondary)]">
                                    {field.label}
                                    {field.required ? ' *' : ''}
                                  </span>
                                  <div
                                    role="group"
                                    aria-label={field.label}
                                    className="mt-1 grid grid-cols-4 gap-1.5"
                                  >
                                    {MEAL_SLOTS.map((slot) => {
                                      const active = context.mealSlot === slot;
                                      return (
                                        <button
                                          key={slot}
                                          type="button"
                                          aria-pressed={active}
                                          onClick={() => {
                                            if (fieldError) setFieldError(null);
                                            onUpdateContext({ mealSlot: active ? '' : slot });
                                          }}
                                          className={`slip-tap h-[34px] rounded-[6px] text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                                            active
                                              ? 'bg-[var(--accent)] font-medium text-[var(--accent-ink)]'
                                              : 'border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                                          }`}
                                        >
                                          {slot}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            }
                            if (field.id === 'occasion') {
                              return (
                                <div key={field.id} className="min-w-0 min-[380px]:col-span-2">
                                  <label
                                    htmlFor="review-occasion"
                                    className="block text-[12px] text-[var(--ink-secondary)]"
                                  >
                                    {field.label}
                                    {field.required ? ' *' : ''}
                                  </label>
                                  <input
                                    id="review-occasion"
                                    type="text"
                                    maxLength={80}
                                    placeholder={
                                      field.placeholder ||
                                      'e.g. Housewarming, Birthday, Office Lunch'
                                    }
                                    value={context.eventType}
                                    onChange={(e) => {
                                      if (fieldError) setFieldError(null);
                                      onUpdateContext({ eventType: e.target.value });
                                    }}
                                    className="mt-1 h-[38px] w-full rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[16px] sm:text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
                                  />
                                </div>
                              );
                            }
                            if (field.id === 'notes') {
                              return (
                                <div key={field.id} className="min-w-0 min-[380px]:col-span-2">
                                  <label
                                    htmlFor="review-notes"
                                    className="block text-[12px] text-[var(--ink-secondary)]"
                                  >
                                    {field.label}
                                    {field.required ? ' *' : ''}
                                  </label>
                                  <textarea
                                    id="review-notes"
                                    rows={2}
                                    maxLength={240}
                                    placeholder={
                                      field.placeholder ||
                                      'e.g. Serving at 1 PM, less spicy for elders, separate Jain counter'
                                    }
                                    value={context.notes ?? ''}
                                    onChange={(e) => {
                                      if (fieldError) setFieldError(null);
                                      onUpdateContext({ notes: e.target.value });
                                    }}
                                    className="mt-1 w-full rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] p-2.5 text-[16px] sm:text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
                                  />
                                </div>
                              );
                            }
                            return null;
                          }

                          const val = customFieldValues[field.id] ?? '';
                          const updateVal = (nextVal: string) => {
                            if (fieldError) setFieldError(null);
                            onUpdateContext({
                              customFieldValues: {
                                ...customFieldValues,
                                [field.id]: nextVal,
                              },
                            });
                          };
                          const isWideCustom =
                            field.type === 'textarea' ||
                            field.type === 'radio' ||
                            field.type === 'checkbox';
                          const selectedMulti =
                            field.type === 'checkbox'
                              ? val
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                              : [];
                          return (
                            <div
                              key={field.id}
                              className={`min-w-0 ${isWideCustom ? 'min-[380px]:col-span-2' : ''}`}
                            >
                              <label
                                htmlFor={`cf-${field.id}`}
                                className="block text-[12px] text-[var(--ink-secondary)]"
                              >
                                {field.label}
                                {field.required ? ' *' : ''}
                              </label>
                              {field.type === 'select' ? (
                                <select
                                  id={`cf-${field.id}`}
                                  value={val}
                                  onChange={(e) => updateVal(e.target.value)}
                                  className="mt-1 h-[38px] w-full min-w-0 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[16px] sm:text-[13px] text-[var(--ink-primary)]"
                                >
                                  <option value="">Select...</option>
                                  {(field.options ?? []).map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              ) : field.type === 'radio' ? (
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                  {(field.options ?? []).map((opt) => {
                                    const active = val === opt;
                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => updateVal(active ? '' : opt)}
                                        className={`slip-tap h-[34px] rounded-[6px] px-3 text-[12px] cursor-pointer transition-colors ${
                                          active
                                            ? 'bg-[var(--accent)] font-medium text-[var(--accent-ink)]'
                                            : 'border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                                        }`}
                                      >
                                        {opt}
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : field.type === 'checkbox' ? (
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                  {(field.options ?? []).map((opt) => {
                                    const active = selectedMulti.includes(opt);
                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => {
                                          const next = active
                                            ? selectedMulti.filter((s) => s !== opt)
                                            : [...selectedMulti, opt];
                                          updateVal(next.join(', '));
                                        }}
                                        className={`slip-tap inline-flex h-[34px] items-center gap-1.5 rounded-[6px] px-3 text-[12px] cursor-pointer transition-colors ${
                                          active
                                            ? 'bg-[var(--accent)] font-medium text-[var(--accent-ink)]'
                                            : 'border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                                        }`}
                                      >
                                        {active && <Check className="h-3 w-3" aria-hidden="true" />}
                                        <span>{opt}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : field.type === 'textarea' ? (
                                <textarea
                                  id={`cf-${field.id}`}
                                  rows={2}
                                  maxLength={240}
                                  placeholder={field.placeholder || ''}
                                  value={val}
                                  onChange={(e) => updateVal(e.target.value)}
                                  className="mt-1 w-full rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] p-2.5 text-[16px] sm:text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
                                />
                              ) : (
                                <input
                                  id={`cf-${field.id}`}
                                  type={
                                    field.type === 'tel'
                                      ? 'tel'
                                      : field.type === 'number'
                                        ? 'number'
                                        : field.type === 'date'
                                          ? 'date'
                                          : 'text'
                                  }
                                  maxLength={120}
                                  placeholder={field.placeholder || ''}
                                  value={val}
                                  onChange={(e) => updateVal(e.target.value)}
                                  className="mt-1 h-[38px] w-full min-w-0 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[16px] sm:text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {config.allowMultiSession && !config.enableMultiFunctionMenus && (
                      <div className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)]/60 p-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-medium text-[var(--ink-primary)]">
                            {strings.additionalFunctions}
                          </span>
                          {extraSessions.length < 5 && (
                            <button
                              type="button"
                              onClick={handleAddSession}
                              className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{strings.addAnotherFunction}</span>
                            </button>
                          )}
                        </div>

                        {extraSessions.length > 0 && (
                          <div className="space-y-2">
                            {extraSessions.map((sess) => (
                              <div
                                key={sess.id}
                                className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] p-2 space-y-2"
                              >
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    maxLength={40}
                                    placeholder="e.g. Mehendi, Sangeet, Reception"
                                    value={sess.label}
                                    onChange={(e) =>
                                      handleUpdateSession(sess.id, {
                                        label: e.target.value,
                                      })
                                    }
                                    className="h-[34px] flex-1 min-w-0 rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[16px] sm:text-[12.5px] text-[var(--ink-primary)]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSession(sess.id)}
                                    aria-label="Remove function"
                                    className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[5px] border border-[var(--slip-border)] text-[var(--ink-secondary)] hover:text-[#9E2A2B] cursor-pointer"
                                  >
                                    <Trash2
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  </button>
                                </div>
                                <div
                                  className={`grid gap-1.5 ${
                                    sections.showGuestCount ? 'grid-cols-3' : 'grid-cols-2'
                                  }`}
                                >
                                  <input
                                    type="date"
                                    min={todayIso}
                                    value={sess.date}
                                    onChange={(e) =>
                                      handleUpdateSession(sess.id, {
                                        date: e.target.value,
                                      })
                                    }
                                    className="h-[34px] min-w-0 rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-1.5 text-[13px] sm:text-[11.5px] tabular-nums text-[var(--ink-primary)]"
                                  />
                                  <select
                                    value={sess.mealSlot ?? ''}
                                    onChange={(e) =>
                                      handleUpdateSession(sess.id, {
                                        mealSlot: e.target.value as MealSlot,
                                      })
                                    }
                                    className="h-[34px] min-w-0 rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-1.5 text-[13px] sm:text-[11.5px] text-[var(--ink-primary)]"
                                  >
                                    <option value="">Meal</option>
                                    {MEAL_SLOTS.map((m) => (
                                      <option key={m} value={m}>
                                        {m}
                                      </option>
                                    ))}
                                  </select>
                                  {sections.showGuestCount && (
                                    <input
                                      type="number"
                                      min={1}
                                      max={2000}
                                      placeholder={strings.guests}
                                      value={sess.guests}
                                      onChange={(e) =>
                                        handleUpdateSession(sess.id, {
                                          guests: Math.max(
                                            1,
                                            Math.min(
                                              2000,
                                              Number.parseInt(e.target.value, 10) ||
                                                1
                                            )
                                          ),
                                        })
                                      }
                                      className="h-[34px] min-w-0 rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2 text-[14px] sm:text-[12px] tabular-nums text-[var(--ink-primary)]"
                                    />
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                  </div>
                )}
              </div>
              )}

              {/* Cost Summary Right Up Top When Available */}
              {config.operatingMode === 'A' && (estimate.exactTotal > 0 || hasMrpOnlyItems) && (
                <div className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] px-3 py-2.5 space-y-1 text-[13px] tabular-nums">
                  {estimate.exactTotal > 0 && (
                    <div className="flex justify-between gap-2 text-[var(--ink-secondary)]">
                      <span>
                        {estimate.bulkOrderMode
                          ? `${strings.itemsUnit} (${estimate.totalBulkCount ?? 0})`
                          : !sections.showGuestCount
                            ? strings.food
                            : estimate.isSplitDiet
                              ? `${strings.food} (${estimate.vegGuests ?? 0} ${strings.vegDiet} + ${estimate.nonVegGuests ?? 0} ${strings.nonVegGuests}${
                                  estimate.isBelowMinGuests
                                    ? ` · ${strings.minShort.toLowerCase()} ${estimate.minGuests}`
                                    : ''
                                })`
                              : `${strings.food} (${estimate.effectiveGuests} ${effectiveGuestLabel}${
                                  estimate.isBelowMinGuests ? ` ${strings.minShort.toLowerCase()}.` : ''
                                })`}
                      </span>
                      <span className="shrink-0 text-[var(--ink-primary)]">
                        {formatINR(foodTotal)}
                      </span>
                    </div>
                  )}

                  {sections.showGuestCount &&
                    estimate.isSplitDiet &&
                    estimate.nonVegPlateRate &&
                    estimate.nonVegPlateRate > estimate.baseRatePerGuest && (
                      <p className="text-[11.5px] text-[var(--ink-secondary)]">
                        Veg {formatINR(estimate.baseRatePerGuest)}/plate · Non-Veg{' '}
                        {formatINR(estimate.nonVegPlateRate)}/plate
                      </p>
                    )}

                  {sections.showGuestCount &&
                    !estimate.bulkOrderMode &&
                    estimate.isBelowMinGuests &&
                    activePackage && (
                      <p className="text-[11.5px] text-[var(--ink-secondary)]">
                        Minimum billing for {activePackage.name} is{' '}
                        {estimate.minGuests}{' '}
                        {estimate.minGuests === 1 ? 'guest' : 'guests'}.
                      </p>
                    )}

                  {!estimate.bulkOrderMode &&
                    estimate.totalDishSurchargePerGuest > 0 && (
                      <p className="text-[11.5px] text-[var(--ink-secondary)]">
                        Includes +{formatINR(estimate.totalDishSurchargePerGuest)}
                        /person for extra or premium dishes.
                      </p>
                    )}

                  {addOnsTotal > 0 && (
                    <div className="flex justify-between text-[var(--ink-secondary)]">
                      <span>{strings.addOnsHeading}</span>
                      <span className="text-[var(--ink-primary)]">
                        {formatINR(addOnsTotal)}
                      </span>
                    </div>
                  )}

                  {!estimate.taxInclusive && estimate.taxRate > 0 && estimate.exactTotal > 0 && (
                    <div className="flex justify-between text-[var(--ink-secondary)]">
                      <span>GST ({Math.round(estimate.taxRate * 100)}%)</span>
                      <span className="text-[var(--ink-primary)]">
                        {formatINR(estimate.taxAmount)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between border-t border-[var(--slip-divider)] pt-1.5 text-[15px] font-semibold text-[var(--ink-primary)]">
                    <span>
                      {strings.estimateLabel}
                      {estimate.taxInclusive && estimate.exactTotal > 0 ? (
                        <span className="ml-1.5 text-[11px] font-normal text-[var(--ink-secondary)]">
                          (incl. GST)
                        </span>
                      ) : null}
                    </span>
                    <span>
                      {estimate.exactTotal > 0
                        ? `${formatINR(estimate.exactTotal)}${hasMrpOnlyItems ? ` + ${mrpSampleLabel}` : ''}`
                        : mrpSampleLabel}
                    </span>
                  </div>

                  {hasQuoteItems && (
                    <p className="text-[11.5px] text-[var(--ink-secondary)]">
                      + Quote-on-call add-ons
                    </p>
                  )}
                </div>
              )}

              {config.operatingMode === 'C' && estimate.rangeHigh > 0 && (
                <div className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] px-3 py-2.5 tabular-nums">
                  <p className="text-[12px] text-[var(--ink-secondary)]">
                    {strings.estimatedRangeLabel}
                    {sections.showGuestCount &&
                    !estimate.bulkOrderMode &&
                    estimate.isBelowMinGuests
                      ? ` (${strings.minShort.toLowerCase()}. ${estimate.minGuests} ${strings.guestsPlural})`
                      : ''}
                  </p>
                  <p className="mt-0.5 text-[17px] font-semibold text-[var(--ink-primary)]">
                    {formatINR(estimate.rangeLow)} – {formatINR(estimate.rangeHigh)}
                  </p>
                  {hasQuoteItems && (
                    <p className="mt-0.5 text-[11.5px] text-[var(--ink-secondary)]">
                      + Quote-on-call add-ons
                    </p>
                  )}
                </div>
              )}

              {/* Multi-Function / Day-by-Day Combined Summary (opt-in) */}
              {multiFunctionSummary &&
                (isLinearFlow
                  ? multiFunctionSummary.entries.length >= 1
                  : multiFunctionSummary.entries.length > 1) && (
                <div className="rounded-[6px] border border-[var(--accent)]/35 bg-[var(--accent-soft)]/45 px-3 py-2.5 space-y-2 text-[12.5px]">
                  <div className="flex items-center justify-between font-semibold text-[var(--ink-primary)]">
                    <span>
                      {isLinearFlow
                        ? `Selected Programme (${multiFunctionSummary.entries.length})`
                        : `All Functions (${multiFunctionSummary.entries.length})`}
                    </span>
                    {config.operatingMode === 'A' && multiFunctionSummary.grandExactTotal > 0 && (
                      <span className="tabular-nums text-[var(--accent)]">
                        {formatINR(multiFunctionSummary.grandExactTotal)} Total
                      </span>
                    )}
                    {config.operatingMode === 'C' && multiFunctionSummary.grandRangeHigh > 0 && (
                      <span className="tabular-nums text-[var(--accent)]">
                        {formatINR(multiFunctionSummary.grandRangeLow)} – {formatINR(multiFunctionSummary.grandRangeHigh)}
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-[var(--slip-divider)] text-[11.5px] text-[var(--ink-secondary)]">
                    {multiFunctionSummary.entries.map(({ fn, estimate: fnEst }) => (
                      <div key={fn.id} className="py-1.5 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-[var(--ink-primary)]">
                            {fn.label}
                            {fn.date ? ` · ${formatEventDate(fn.date)}` : ''}
                            {fnEst.enteredGuests > 0 ? ` · ${fnEst.enteredGuests}g` : ''}
                          </span>
                          <span className="shrink-0 tabular-nums font-medium">
                            {config.operatingMode === 'A' && fnEst.exactTotal > 0
                              ? formatINR(fnEst.exactTotal)
                              : fnEst.totalSelectedDishes > 0
                                ? `${fnEst.totalSelectedDishes} picked`
                                : 'Pending'}
                          </span>
                        </div>
                        {isLinearFlow && (
                          <p className="text-[11px] leading-[1.35] text-[var(--ink-secondary)]">
                            {fnEst.slotBreakdowns
                              .filter((s) => s.selectedDishes.length > 0)
                              .map(
                                (s) =>
                                  `${s.shortLabel ?? s.label}: ${s.selectedDishes.map((d) => d.name).join(', ')}`
                              )
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Selected Items / Dishes Summary */}
              {isLinearFlow ? (
                (!multiFunctionSummary || multiFunctionSummary.entries.length === 0) && (
                  <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3 py-2.5 text-[12.5px] leading-[1.4] text-[var(--accent)]">
                    <span>
                      No dishes picked yet — tap any meal inside Day 1 to select items.
                    </span>
                    <button
                      type="button"
                      onClick={onClose}
                      className="shrink-0 font-semibold underline underline-offset-2 cursor-pointer"
                    >
                      Pick items
                    </button>
                  </div>
                )
              ) : estimate.bulkOrderMode ? (
                <>
                  {(estimate.selectedBulkItems?.length ?? 0) === 0 ? (
                    <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3 py-2.5 text-[12.5px] leading-[1.4] text-[var(--accent)]">
                      <span>
                        No items picked yet — send an inquiry or pick items first.
                      </span>
                      <button
                        type="button"
                        onClick={onClose}
                        className="shrink-0 font-semibold underline underline-offset-2 cursor-pointer"
                      >
                        Pick items
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--slip-divider)] border-y border-[var(--slip-divider)] text-[13px]">
                      {(estimate.selectedBulkItems ?? []).map((entry) => {
                        const isMrpOnly = Boolean(entry.priceLabel && entry.unitRate === 0);
                        return (
                          <div
                            key={entry.key}
                            className="flex items-center justify-between gap-2 py-2"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-[var(--ink-primary)]">
                                {entry.item.name}
                                {entry.variantLabel ? (
                                  <span className="ml-1.5 text-[12px] font-normal text-[var(--ink-secondary)]">
                                    ({entry.variantLabel})
                                  </span>
                                ) : null}
                                {(customFieldValues[`item:${entry.item.id}`] ?? '').trim() ? (
                                  <span className="ml-1.5 text-[12px] font-semibold text-[var(--accent)]">
                                    [{(customFieldValues[`item:${entry.item.id}`] ?? '').trim()}]
                                  </span>
                                ) : null}
                              </p>
                              <p className="text-[12px] text-[var(--ink-secondary)] tabular-nums">
                                {formatQty(entry.quantity)}
                                {!entry.variantLabel && entry.item.unitLabel.trim()
                                  ? ` ${entry.item.unitLabel.trim()}`
                                  : ''}
                                {config.operatingMode === 'A' && !isMrpOnly && entry.unitRate > 0
                                  ? ` × ${formatINR(entry.unitRate)}`
                                  : ''}
                              </p>
                            </div>
                            {config.operatingMode === 'A' && (
                              <span className="shrink-0 font-medium tabular-nums text-[var(--ink-primary)]">
                                {isMrpOnly
                                  ? entry.priceLabel
                                  : entry.subtotal > 0
                                    ? formatINR(entry.subtotal)
                                    : ''}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <>
                  {estimate.totalSelectedDishes === 0 && (
                    <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3 py-2.5 text-[12.5px] leading-[1.4] text-[var(--accent)]">
                      <span>
                        No dishes picked yet — send an inquiry or pick dishes first.
                      </span>
                      <button
                        type="button"
                        onClick={onClose}
                        className="shrink-0 font-semibold underline underline-offset-2 cursor-pointer"
                      >
                        Pick dishes
                      </button>
                    </div>
                  )}

                  {activePackage?.fixedItems &&
                    activePackage.fixedItems.length > 0 && (
                      <div className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] px-3 py-2 text-[12.5px]">
                        <p className="font-medium text-[var(--accent)]">
                          {strings.alwaysIncluded}
                        </p>
                        <p className="mt-0.5 text-[var(--ink-secondary)]">
                          {activePackage.fixedItems.join(', ')}
                        </p>
                      </div>
                    )}

                  <div className="divide-y divide-[var(--slip-divider)] border-y border-[var(--slip-divider)] text-[13px]">
                    {estimate.slotBreakdowns.map((slot) => (
                      <div key={slot.categoryId} className="py-2">
                        <p className="font-medium text-[var(--ink-primary)]">
                          {slot.shortLabel ?? slot.label}{' '}
                          <span className="font-normal text-[var(--ink-secondary)] tabular-nums">
                            (
                            {isUnlimitedSlotLimit(slot.limit)
                              ? `${slot.selectedDishes.length} ${strings.selectedUnit}`
                              : `${slot.selectedDishes.length}/${slot.limit}`}
                            )
                          </span>
                        </p>
                        <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
                          {slot.selectedDishes.length > 0
                            ? slot.selectedDishes.map((d) => d.name).join(', ')
                            : 'Not selected'}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* Selected Add-Ons */}
              {selectedAddOnNames.length > 0 && (
                <div className="text-[13px]">
                  <p className="font-medium text-[var(--ink-primary)]">
                    {strings.addOnsHeading}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
                    {selectedAddOnNames.join(', ')}
                  </p>
                </div>
              )}

              <p className="text-[11.5px] leading-[1.45] text-[var(--ink-secondary)]">
                {config.disclaimer}
              </p>
            </div>

            {/* Slim Sticky Bottom Actions */}
            <div className="shrink-0 border-t border-[var(--slip-border)] bg-[var(--slip-highlight)] px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] space-y-2">
              {sections.showCustomDishRequest && (
                <div>
                  <label htmlFor="review-custom-dish" className="sr-only">
                    {strings.customDishLabel}
                  </label>
                  <input
                    id="review-custom-dish"
                    type="text"
                    maxLength={200}
                    placeholder={
                      config.businessType === 'tent-decor'
                        ? 'Any custom tent size, colour, or decor note...'
                        : strings.customDishPlaceholder
                    }
                    value={context.customDishRequest ?? ''}
                    onChange={(e) =>
                      onUpdateContext({ customDishRequest: e.target.value })
                    }
                    className="h-[36px] w-full rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3 text-[15px] sm:text-[12.5px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/75"
                  />
                </div>
              )}

              {fieldError && (
                <p className="rounded-[6px] border border-[#d70015]/30 bg-[#fff2f2] px-3 py-2 text-[12px] font-medium text-[#d70015]">
                  {fieldError}
                </p>
              )}

              {submittedConfirmation &&
                (config.enableBookingConfirmation || config.enableAdvanceUpi) && (
                  <div className="rounded-[8px] border border-[#167c3b]/35 bg-[#e8f7ee] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-[#126630]">
                        Inquiry Confirmed · Ref {submittedConfirmation.code}
                      </span>
                      {config.responseSlaLabel && (
                        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[#126630]">
                          {config.responseSlaLabel}
                        </span>
                      )}
                    </div>
                    {config.confirmationNote && (
                      <p className="text-[12px] leading-[1.4] text-[#14532d]">
                        {config.confirmationNote}
                      </p>
                    )}
                    {config.enableAdvanceUpi &&
                      ((config.upiId ?? '').trim() || (config.upiQrUrl ?? '').trim()) && (
                        <div className="rounded-[7px] border border-[#167c3b]/25 bg-white p-2.5 flex items-center justify-between gap-2.5">
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-[12px] font-semibold text-[#1d1d1f]">
                              {config.upiTokenLabel?.trim() || 'Optional Booking Token (UPI)'}
                            </p>
                            {config.upiPayeeName && (
                              <p className="text-[11px] text-[#6e6e73] truncate">
                                Payee: {config.upiPayeeName}
                              </p>
                            )}
                            {config.upiId && (
                              <div className="flex items-center gap-1.5">
                                <span className="truncate font-mono text-[11.5px] font-medium text-[#1d1d1f]">
                                  {config.upiId}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void navigator.clipboard?.writeText(config.upiId || '');
                                    setCopiedUpi(true);
                                    window.setTimeout(() => setCopiedUpi(false), 1800);
                                  }}
                                  className="shrink-0 rounded px-1.5 py-0.5 text-[10.5px] font-semibold bg-[#f2f2f7] text-[#1d1d1f] cursor-pointer"
                                >
                                  {copiedUpi ? 'Copied' : 'Copy UPI'}
                                </button>
                              </div>
                            )}
                            {config.upiId && (
                              <a
                                href={`upi://pay?pa=${encodeURIComponent(config.upiId)}&pn=${encodeURIComponent(config.upiPayeeName || config.brandName)}&cu=INR`}
                                className="inline-flex h-[28px] items-center rounded-[5px] bg-[#167c3b] px-2.5 text-[11px] font-semibold text-white"
                              >
                                Pay via UPI App
                              </a>
                            )}
                          </div>
                          {config.upiQrUrl && (
                            <img
                              src={config.upiQrUrl}
                              alt="UPI QR Code"
                              referrerPolicy="no-referrer"
                              className="h-[64px] w-[64px] shrink-0 rounded-[6px] border border-[#e5e5ea] object-contain bg-white"
                            />
                          )}
                        </div>
                      )}
                  </div>
                )}

              {config.enablePdfSlip && generatedSlip && (
                <div className="rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] text-[var(--ink-secondary)]">
                      Menu Code Ready
                    </span>
                    <span className="rounded bg-[var(--slip-surface)] px-2 py-0.5 font-mono text-[13px] font-bold text-[var(--ink-primary)] border border-[var(--slip-border)]">
                      {generatedSlip.code}
                    </span>
                  </div>
                  {hasValidWhatsApp && (
                    <a
                      href={generatedSlip.waHref}
                      target={waTarget}
                      rel={waRel}
                      className="slip-tap flex h-[38px] w-full items-center justify-center rounded-[6px] bg-[#167c3b] px-3 text-[13px] font-semibold text-white"
                    >
                      Send Code on WhatsApp ({generatedSlip.code})
                    </a>
                  )}
                </div>
              )}

              {config.enablePdfSlip ? (
                <button
                  type="button"
                  disabled={pdfBusy}
                  onClick={async () => {
                    if (!validateRequiredFields()) return;
                    setPdfBusy(true);
                    try {
                      const effectiveSlug =
                        slug ||
                        window.location.pathname.split('/').filter(Boolean)[0] ||
                        'menu';
                      const code = generateMenuCode();
                      const submission = buildSubmissionPayload(
                        effectiveSlug,
                        config,
                        activePackage,
                        context,
                        estimate,
                        code,
                        selection
                      );
                      await saveMenuSubmission(submission);
                      sendSlipToGoogleSheet(config, activePackage, context, estimate);
                      await generateBrandedMenuPdf(submission);
                      const codeUrl = `${window.location.origin}/${effectiveSlug}?code=${encodeURIComponent(code)}`;
                      const waHref = buildPdfCodeWhatsAppHref(
                        config.whatsappNumber,
                        submission,
                        codeUrl
                      );
                      setGeneratedSlip({ code, waHref });
                      setSubmittedConfirmation({ code });
                      if (hasValidWhatsApp) {
                        window.open(waHref, waTarget, 'noopener,noreferrer');
                      }
                    } finally {
                      setPdfBusy(false);
                    }
                  }}
                  className="slip-tap flex h-[44px] w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--accent)] px-4 text-[14.5px] font-medium text-[var(--accent-ink)] disabled:opacity-60 cursor-pointer"
                >
                  <FileDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {pdfBusy
                      ? 'Preparing PDF...'
                      : hasValidWhatsApp
                        ? 'Download PDF & Send Code'
                        : 'Download Branded Menu PDF'}
                  </span>
                </button>
              ) : hasValidWhatsApp ? (
                <a
                  href={catererWhatsAppHref}
                  target={waTarget}
                  rel={waRel}
                  onClick={(e) => {
                    if (!validateRequiredFields()) {
                      e.preventDefault();
                      return;
                    }
                    sendSlipToGoogleSheet(config, activePackage, context, estimate);
                    if (config.enableBookingConfirmation || config.enableAdvanceUpi) {
                      setSubmittedConfirmation({ code: generateMenuCode() });
                    }
                  }}
                  className="slip-tap flex h-[44px] w-full items-center justify-center rounded-[6px] bg-[var(--accent)] px-4 text-[14.5px] font-medium text-[var(--accent-ink)]"
                >
                  {strings.sendOnWhatsApp}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onCopyShareLink}
                  className="slip-tap flex h-[44px] w-full items-center justify-center rounded-[6px] bg-[var(--accent)] px-4 text-[14.5px] font-medium text-[var(--accent-ink)] cursor-pointer"
                >
                  {copiedState === 'link' ? strings.copied : strings.copyLink}
                </button>
              )}

              <div className="grid grid-cols-3 gap-2">
                <a
                  href={groupShareHref}
                  target={waTarget}
                  rel={waRel}
                  className="slip-tap flex h-[38px] items-center justify-center gap-1.5 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[12px] font-medium text-[var(--ink-primary)] whitespace-nowrap"
                >
                  <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{strings.shareWithFamily}</span>
                </a>

                <button
                  type="button"
                  disabled={pdfBusy}
                  onClick={async () => {
                    if (!validateRequiredFields()) return;
                    setPdfBusy(true);
                    try {
                      const effectiveSlug =
                        slug ||
                        window.location.pathname.split('/').filter(Boolean)[0] ||
                        'menu';
                      const code = generatedSlip?.code || generateMenuCode();
                      const submission = buildSubmissionPayload(
                        effectiveSlug,
                        config,
                        activePackage,
                        context,
                        estimate,
                        code,
                        selection
                      );
                      await generateBrandedMenuPdf(submission);
                      if (config.enableBookingConfirmation || config.enableAdvanceUpi) {
                        setSubmittedConfirmation({ code });
                      }
                    } finally {
                      setPdfBusy(false);
                    }
                  }}
                  className="slip-tap flex h-[38px] items-center justify-center gap-1.5 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[12px] font-medium text-[var(--ink-primary)] whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{pdfBusy ? 'PDF...' : 'Save PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={onCopyShareLink}
                  className="slip-tap flex h-[38px] items-center justify-center gap-1.5 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[12px] font-medium text-[var(--ink-primary)] whitespace-nowrap cursor-pointer"
                >
                  {copiedState === 'link' ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span className="text-[var(--accent)]">
                        {strings.copied}
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{strings.copyLink}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
