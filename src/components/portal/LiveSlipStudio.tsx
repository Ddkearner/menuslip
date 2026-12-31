import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Eye,
  FileDown,
  FileSpreadsheet,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Monitor,
  Palette,
  Pencil,
  RotateCcw,
  Share2,
  Smartphone,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { SLIP_SECTION_KEYS, resolveSlipSections } from '../../lib/slipSections';
import { resolveCustomerFormConfig } from '../../lib/customerForm';
import { resolveManagePermissions } from '../../lib/managePermissions';
import type { CatererBusiness } from '../../types/menuslip';
import { DishImporterModal } from '../superadmin/DishImporterModal';
import { LiveSlipCanvas } from './LiveSlipCanvas';
import { PortalInspector } from './PortalInspector';
import { getTargetTitle, type StudioTarget } from './studioTypes';

interface LiveSlipStudioProps {
  business: CatererBusiness;
  saving: boolean;
  saveFeedback: string | null;
  onSave: (updated: CatererBusiness) => Promise<boolean>;
}

export function LiveSlipStudio({
  business,
  saving,
  saveFeedback,
  onSave,
}: LiveSlipStudioProps) {
  const prefersReducedMotion = useReducedMotion();
  const [draft, setDraft] = useState<CatererBusiness>(business);
  const [baselineJson, setBaselineJson] = useState<string>(() => JSON.stringify(business));
  const [editMode, setEditMode] = useState(true);
  const [previewWidth, setPreviewWidth] = useState<'phone' | 'wide'>('phone');
  const [activeTarget, setActiveTarget] = useState<StudioTarget | null>(null);
  const [drawerOpenOnMobile, setDrawerOpenOnMobile] = useState(false);
  const [dishImporterOpen, setDishImporterOpen] = useState(false);
  const [dishImporterCategory, setDishImporterCategory] = useState<string | undefined>(undefined);
  const [dishImportToast, setDishImportToast] = useState<string | null>(null);

  // Sync only when a saved/new business prop arrives from parent
  useEffect(() => {
    const incoming = JSON.stringify(business);
    setDraft(business);
    setBaselineJson(incoming);
  }, [business]);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== baselineJson,
    [draft, baselineJson]
  );

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  // Escape closes active mobile drawer or desktop wide sheet
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpenOnMobile(false);
        if (activeTarget?.kind === 'photos' || activeTarget?.kind === 'share') {
          setActiveTarget(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTarget]);

  const sections = useMemo(
    () => resolveSlipSections(draft.slipSections),
    [draft.slipSections]
  );

  const hiddenCount = useMemo(
    () =>
      SLIP_SECTION_KEYS.filter(
        (key) => key !== 'menuExpandAll' && !sections[key]
      ).length,
    [sections]
  );

  const handleUpdateDraft = (fn: (prev: CatererBusiness) => CatererBusiness) => {
    setDraft((prev) => fn(prev));
  };

  const handleSelectTarget = (target: StudioTarget) => {
    setActiveTarget(target);
    setDrawerOpenOnMobile(true);
  };

  const handleClosePanel = () => {
    setDrawerOpenOnMobile(false);
    setActiveTarget(null);
  };

  const handleOpenDishImporter = (categoryId?: string) => {
    setDishImporterCategory(categoryId);
    setDrawerOpenOnMobile(false);
    setDishImporterOpen(true);
  };

  const handleDiscard = () => {
    try {
      setDraft(JSON.parse(baselineJson) as CatererBusiness);
    } catch {
      setDraft(business);
    }
  };

  const handleSaveClick = async () => {
    if (saving || !isDirty) return;
    const ok = await onSave(draft);
    if (ok) {
      setBaselineJson(JSON.stringify(draft));
    }
  };

  const isWideOverlay =
    activeTarget?.kind === 'photos' || activeTarget?.kind === 'share';

  const panelTitle = activeTarget
    ? getTargetTitle(activeTarget, draft)
    : 'Customize Slip';

  return (
    <div className="flex min-h-[calc(100vh-44px)] flex-col bg-[#f2f2f7]">
      {/* Clean Single-Row Sticky Studio Toolbar */}
      <div className="sticky top-0 z-30 border-b border-[#d8d8de] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[54px] max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-4">
          {/* Left: Edit vs Test mode switch + desktop width toggle */}
          <div className="flex items-center gap-2">
            <div
              role="tablist"
              aria-label="Preview mode"
              className="inline-flex rounded-[9px] border border-[#d8d8de] bg-[#f2f2f7] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={editMode}
                onClick={() => setEditMode(true)}
                className={`inline-flex h-[32px] items-center gap-1.5 rounded-[7px] px-2.5 sm:px-3 text-[12.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  editMode
                    ? 'bg-white text-[#1d1d1f] shadow-xs'
                    : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                }`}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!editMode}
                onClick={() => {
                  setEditMode(false);
                  setDrawerOpenOnMobile(false);
                }}
                className={`inline-flex h-[32px] items-center gap-1.5 rounded-[7px] px-2.5 sm:px-3 text-[12.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  !editMode
                    ? 'bg-white text-[#1d1d1f] shadow-xs'
                    : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                }`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Test</span>
              </button>
            </div>

            <div className="hidden lg:inline-flex items-center rounded-[9px] border border-[#d8d8de] bg-[#f2f2f7] p-0.5">
              <button
                type="button"
                onClick={() => setPreviewWidth('phone')}
                aria-label="Phone width preview"
                title="Phone view"
                className={`inline-flex h-[32px] w-[32px] items-center justify-center rounded-[7px] cursor-pointer ${
                  previewWidth === 'phone'
                    ? 'bg-white text-[#1d1d1f] shadow-xs'
                    : 'text-[#6e6e73]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewWidth('wide')}
                aria-label="Wide preview"
                title="Wide mobile view"
                className={`inline-flex h-[32px] w-[32px] items-center justify-center rounded-[7px] cursor-pointer ${
                  previewWidth === 'wide'
                    ? 'bg-white text-[#1d1d1f] shadow-xs'
                    : 'text-[#6e6e73]'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right: Quick Tools + Save */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => handleSelectTarget({ kind: 'theme' })}
              aria-label="Theme and colors"
              className={`inline-flex h-[34px] items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer ${
                activeTarget?.kind === 'theme'
                  ? 'bg-[#0071e3]/10 text-[#0071e3]'
                  : 'text-[#1d1d1f] hover:bg-[#f2f2f7]'
              }`}
            >
              <Palette className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Theme</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectTarget({ kind: 'photos' })}
              aria-label="Photos"
              className={`inline-flex h-[34px] items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer ${
                activeTarget?.kind === 'photos'
                  ? 'bg-[#0071e3]/10 text-[#0071e3]'
                  : 'text-[#1d1d1f] hover:bg-[#f2f2f7]'
              }`}
            >
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Photos</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectTarget({ kind: 'share' })}
              aria-label="Share link"
              className={`inline-flex h-[34px] items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer ${
                activeTarget?.kind === 'share'
                  ? 'bg-[#0071e3]/10 text-[#0071e3]'
                  : 'text-[#1d1d1f] hover:bg-[#f2f2f7]'
              }`}
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Share</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectTarget({ kind: 'sheets' })}
              aria-label="Connect Google Sheet"
              className={`inline-flex h-[34px] items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer ${
                activeTarget?.kind === 'sheets'
                  ? 'bg-[#0071e3]/10 text-[#0071e3]'
                  : draft.sheetWebhookUrl
                    ? 'bg-[#e8f7ee] text-[#167c3b]'
                    : 'text-[#1d1d1f] hover:bg-[#f2f2f7]'
              }`}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sheet</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectTarget({ kind: 'submissions' })}
              aria-label="Received menu slips"
              className={`inline-flex h-[34px] items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer ${
                activeTarget?.kind === 'submissions'
                  ? 'bg-[#0071e3]/10 text-[#0071e3]'
                  : 'text-[#1d1d1f] hover:bg-[#f2f2f7]'
              }`}
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Slips</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectTarget({ kind: 'hidden' })}
              aria-label="Show or hide sections"
              className={`inline-flex h-[34px] items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer ${
                activeTarget?.kind === 'hidden'
                  ? 'bg-[#0071e3]/10 text-[#0071e3]'
                  : hiddenCount > 0
                    ? 'bg-[#fff8eb] text-[#9a5b00] border border-[#f5d0a9]'
                    : 'text-[#1d1d1f] hover:bg-[#f2f2f7]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">
                {hiddenCount > 0 ? `Sections (${hiddenCount} off)` : 'Sections'}
              </span>
            </button>

            {isDirty && (
              <button
                type="button"
                onClick={handleDiscard}
                aria-label="Undo unsaved changes"
                title="Undo unsaved changes"
                className="hidden sm:inline-flex h-[34px] items-center gap-1 rounded-[8px] border border-[#d8d8de] bg-white px-2.5 text-[12.5px] font-medium text-[#424245] hover:bg-[#f2f2f7] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Undo</span>
              </button>
            )}

            <button
              type="button"
              disabled={saving || !isDirty}
              onClick={() => void handleSaveClick()}
              className={`inline-flex h-[36px] shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:cursor-default ${
                saving
                  ? 'bg-[#0071e3]/70 text-white'
                  : isDirty
                    ? 'bg-[#0071e3] text-white hover:bg-[#0077ed]'
                    : saveFeedback
                      ? 'bg-[#e8f7ee] text-[#167c3b]'
                      : 'bg-[#e8e8ed] text-[#86868b]'
              }`}
            >
              {saveFeedback && !isDirty ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{saveFeedback}</span>
                </>
              ) : (
                <span>{saving ? 'Saving...' : isDirty ? 'Save' : 'Saved'}</span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Studio Workspace */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 items-start">
        {/* Live Slip Preview Stage */}
        <div className="min-w-0 flex-1 pb-24 lg:pb-12">
          <LiveSlipCanvas
            business={draft}
            editMode={editMode}
            previewWidth={previewWidth}
            activeTarget={activeTarget}
            onSelectTarget={handleSelectTarget}
          />
        </div>

        {/* Desktop / Laptop Docked Inspector Sidebar */}
        <aside className="hidden lg:flex lg:w-[400px] xl:w-[430px] shrink-0 flex-col sticky top-[54px] h-[calc(100vh-98px)] border-l border-[#d8d8de] bg-white">
          {!activeTarget || isWideOverlay ? (
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div>
                <h2 className="sa-display text-[20px] font-semibold tracking-[-0.015em] text-[#1d1d1f]">
                  Edit your slip live
                </h2>
                <p className="mt-1.5 text-[13.5px] leading-[1.45] text-[#6e6e73]">
                  Click any part of your slip on the left to edit it right away. Changes show live before you press Save.
                </p>
              </div>

              <div className="space-y-2">
                {(() => {
                  const perms = resolveManagePermissions(draft.managePermissions);
                  return [
                    {
                      target: { kind: 'header' } as StudioTarget,
                      title: 'Header, Logo & Phone',
                      hint: 'Business name, logo, city, Call & WhatsApp',
                      icon: LayoutTemplate,
                    },
                    {
                      target: { kind: 'controls' } as StudioTarget,
                      title: 'Guests & Food Filter',
                      hint: 'Guest counter, Pure Veg, Jain label, language',
                      icon: SlidersHorizontal,
                    },
                    ...(draft.catalogType !== 'bulk' && perms.allowPackages
                      ? [
                          {
                            target: { kind: 'packages' } as StudioTarget,
                            title: 'Packages & Prices',
                            hint: 'Names, guest tiers, pick limits, menu sections',
                            icon: Layers,
                          },
                        ]
                      : []),
                    ...(perms.allowAddOns
                      ? [
                          {
                            target: { kind: 'addons' } as StudioTarget,
                            title: 'Add-Ons & Extras',
                            hint: 'Live counters, crockery, staff & charges',
                            icon: Pencil,
                          },
                        ]
                      : []),
                    ...(perms.allowTheme
                      ? [
                          {
                            target: { kind: 'theme' } as StudioTarget,
                            title: 'Theme & Colors',
                            hint: 'Change style and brand color in one tap',
                            icon: Palette,
                          },
                        ]
                      : []),
                    ...(perms.allowGallery
                      ? [
                          {
                            target: { kind: 'photos' } as StudioTarget,
                            title: 'Photos',
                            hint: `${draft.gallery.length} photos added`,
                            icon: ImageIcon,
                          },
                        ]
                      : []),
                    ...(perms.allowStaffShare
                      ? [
                          {
                            target: { kind: 'share' } as StudioTarget,
                            title: 'Share Pre-filled Link',
                            hint: 'Send a ready link to a customer on WhatsApp',
                            icon: Share2,
                          },
                        ]
                      : []),
                    ...(perms.allowCustomerForm
                      ? [
                          {
                            target: { kind: 'customerForm' } as StudioTarget,
                            title: 'Customer Info Form',
                            hint: (() => {
                              const formCfg = resolveCustomerFormConfig(draft);
                              const activeCount = formCfg.fields.filter((f) => f.enabled).length;
                              return `${activeCount} fields · ${
                                formCfg.defaultExpanded ? 'Expanded' : 'Collapsed'
                              } by default`;
                            })(),
                            icon: SlidersHorizontal,
                          },
                        ]
                      : []),
                    ...(perms.allowGoogleSheet
                      ? [
                          {
                            target: { kind: 'sheets' } as StudioTarget,
                            title: 'Connect Google Sheet',
                            hint: draft.sheetWebhookUrl
                              ? 'Connected — WhatsApp slips auto-sync'
                              : 'Auto-save every WhatsApp enquiry to your sheet',
                            icon: FileSpreadsheet,
                          },
                        ]
                      : []),
                    ...(perms.allowPdfMode
                      ? [
                          {
                            target: { kind: 'submissions' } as StudioTarget,
                            title: 'Received Slips & PDFs',
                            hint: 'View submitted menu codes & download branded PDFs',
                            icon: FileDown,
                          },
                        ]
                      : []),
                    ...((perms.allowTrustProof ||
                      perms.allowMultiFunctionMenus ||
                      perms.allowPackageCompare ||
                      perms.allowEventDays ||
                      perms.allowThemeSwatches ||
                      perms.allowBookingTerms ||
                      perms.allowAdvanceUpi)
                      ? [
                          {
                            target: { kind: 'modules' } as StudioTarget,
                            title: 'Optional Add-Ons & Proof',
                            hint: 'Reviews, reels, swatches, booking terms & UPI',
                            icon: SlidersHorizontal,
                          },
                        ]
                      : []),
                  ];
                })().map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => handleSelectTarget(item.target)}
                      className="flex w-full items-center gap-3 rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] px-3.5 py-3 text-left hover:border-[#0071e3]/50 hover:bg-[#f5f9ff] transition-colors cursor-pointer"
                    >
                      <span className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[10px] bg-white border border-[#e5e5ea] text-[#1d1d1f]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-semibold text-[#1d1d1f]">
                          {item.title}
                        </p>
                        <p className="truncate text-[12px] text-[#6e6e73]">
                          {item.hint}
                        </p>
                      </div>
                    </button>
                  );
                })}

                {draft.catalogType !== 'bulk' && resolveManagePermissions(draft.managePermissions).allowBulkImport && (
                  <button
                    type="button"
                    onClick={() => handleOpenDishImporter()}
                    className="flex w-full items-center gap-3 rounded-[12px] border border-[#0071e3]/25 bg-[#f5f9ff] px-3.5 py-3 text-left hover:border-[#0071e3]/50 hover:bg-[#ebf3ff] transition-colors cursor-pointer"
                  >
                    <span className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[10px] bg-white border border-[#0071e3]/25 text-[#0071e3]">
                      <Upload className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold text-[#1d1d1f]">
                        Import Dishes in Bulk
                      </p>
                      <p className="truncate text-[12px] text-[#6e6e73]">
                        {draft.dishes.length.toLocaleString()} dishes · JSON, CSV, or list (up to 5,000)
                      </p>
                    </div>
                  </button>
                )}

                {dishImportToast && (
                  <div className="flex items-center gap-1.5 rounded-[10px] border border-[#b7e4c7] bg-[#e8f7ee] px-3 py-2 text-[12.5px] font-medium text-[#167c3b]">
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{dishImportToast}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#ececef] px-5 py-3.5">
                <h2 className="truncate text-[16px] font-semibold text-[#1d1d1f]">
                  {panelTitle}
                </h2>
                <button
                  type="button"
                  onClick={handleClosePanel}
                  aria-label="Close editor panel"
                  className="inline-flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-[#f2f2f7] text-[#424245] hover:bg-[#e5e5ea] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4">
                <PortalInspector
                  business={draft}
                  target={activeTarget}
                  onUpdateBusiness={handleUpdateDraft}
                  onNavigate={handleSelectTarget}
                  onClose={handleClosePanel}
                  onOpenDishImporter={handleOpenDishImporter}
                />
              </div>

              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#ececef] bg-[#fafafc] px-5 py-3">
                <span className="text-[12px] text-[#6e6e73]">
                  {isDirty ? 'Unsaved changes' : 'All changes saved'}
                </span>
                <button
                  type="button"
                  onClick={handleClosePanel}
                  className="h-[36px] rounded-[9px] bg-[#1d1d1f] px-4 text-[13px] font-medium text-white cursor-pointer"
                >
                  Done
                </button>
              </div>
            </>
          )}
        </aside>
      </div>

      {/* Desktop Full-Width Overlay for Photos & Share Link */}
      <AnimatePresence>
        {isWideOverlay && activeTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.01 : 0.16 }}
            onClick={handleClosePanel}
            className="hidden lg:flex fixed inset-0 z-50 items-center justify-center bg-black/40 p-6 backdrop-blur-[2px]"
          >
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[88vh] w-full max-w-[920px] flex-col overflow-hidden rounded-[20px] bg-[#f5f5f7] shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-[#e0e0e0] bg-white px-5 py-3.5">
                <h2 className="text-[16px] font-semibold text-[#1d1d1f]">
                  {panelTitle}
                </h2>
                <button
                  type="button"
                  onClick={handleClosePanel}
                  className="inline-flex h-[34px] items-center gap-1 rounded-full bg-[#f2f2f7] px-3.5 text-[13px] font-medium text-[#1d1d1f] hover:bg-[#e5e5ea] cursor-pointer"
                >
                  <span>Done</span>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-4 py-3">
                <PortalInspector
                  business={draft}
                  target={activeTarget}
                  onUpdateBusiness={handleUpdateDraft}
                  onNavigate={handleSelectTarget}
                  onClose={handleClosePanel}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Phone & Tablet Bottom Sheet Editor */}
      <AnimatePresence>
        {drawerOpenOnMobile && activeTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.01 : 0.16 }}
            onClick={() => setDrawerOpenOnMobile(false)}
            className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[1px]"
          >
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { y: '100%' }}
              animate={prefersReducedMotion ? { opacity: 1 } : { y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { y: '100%' }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.01 }
                  : { type: 'spring', damping: 32, stiffness: 360, mass: 0.9 }
              }
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-t-[22px] bg-white shadow-2xl"
            >
              <div className="shrink-0 border-b border-[#ececef] px-4 pt-2 pb-3">
                <div
                  aria-hidden="true"
                  className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-[#d2d2d7]"
                />
                <div className="flex items-center justify-between gap-2">
                  <h2 className="truncate text-[16px] font-semibold text-[#1d1d1f]">
                    {panelTitle}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setDrawerOpenOnMobile(false)}
                    className="inline-flex h-[36px] shrink-0 items-center rounded-full bg-[#f2f2f7] px-4 text-[13.5px] font-semibold text-[#1d1d1f] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                <PortalInspector
                  business={draft}
                  target={activeTarget}
                  onUpdateBusiness={handleUpdateDraft}
                  onNavigate={handleSelectTarget}
                  onClose={() => setDrawerOpenOnMobile(false)}
                  onOpenDishImporter={handleOpenDishImporter}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Floating Unsaved Bar (only when bottom sheet is closed) */}
      <AnimatePresence>
        {isDirty && !drawerOpenOnMobile && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            className="lg:hidden fixed inset-x-0 bottom-3 z-40 flex justify-center px-4 pointer-events-none"
          >
            <div className="pointer-events-auto flex w-full max-w-[420px] items-center justify-between gap-2 rounded-full bg-[#1d1d1f] py-1.5 pl-4 pr-1.5 text-white shadow-xl">
              <span className="truncate text-[13px] font-medium">
                Unsaved changes
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleDiscard}
                  className="h-[36px] rounded-full px-3 text-[12.5px] text-white/80 hover:text-white cursor-pointer"
                >
                  Undo
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveClick()}
                  className="h-[36px] rounded-full bg-[#0071e3] px-4 text-[13px] font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <DishImporterModal
        open={dishImporterOpen}
        business={draft}
        defaultCategoryId={dishImporterCategory}
        onClose={() => setDishImporterOpen(false)}
        onApply={(nextBiz, summary) => {
          setDraft(nextBiz);
          setDishImportToast(summary);
          window.setTimeout(() => setDishImportToast(null), 5000);
        }}
      />
    </div>
  );
}
