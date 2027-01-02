import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  FileJson,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  addBusinessManagerForAdmin,
  fetchBusinessGallery,
  formatFriendlyError,
  isValidManagerEmail,
  listBusinessManagersForAdmin,
  MAX_DISHES,
  removeBusinessManagerForAdmin,
  slugifyBrandName,
} from '../../lib/catererStore';
import { isUnlimitedSlotLimit } from '../../lib/slipSections';
import { resolveManagePermissions } from '../../lib/managePermissions';
import { resolveSlipTheme, SLIP_THEMES } from '../../lib/themes';
import type {
  AddOnItem,
  AddOnType,
  BulkCatalogItem,
  BulkItemVariant,
  CatalogType,
  CatererBusiness,
  DishDiet,
  DishItem,
  OperatingMode,
  PackageDefinition,
} from '../../types/menuslip';
import { StaffPrefillBuilder } from '../portal/StaffPrefillBuilder';
import { GalleryEditorSection } from './GalleryEditorSection';
import { SectionCustomizerCard } from './SectionCustomizerCard';
import { CustomInfoFieldsEditor } from './CustomInfoFieldsEditor';
import { BusinessPatchModal } from './BusinessPatchModal';
import { DishImporterModal } from './DishImporterModal';
import { ImageImporterModal } from './ImageImporterModal';
import { OptionalModulesEditor } from './OptionalModulesEditor';
import { TentCatalogImporterModal } from './TentCatalogImporterModal';
import { UnifiedImageInput } from '../UnifiedImageInput';

const MAX_PACKAGES = 8;
const MAX_BULK_ITEMS = 120;
const MAX_ADDONS = 30;
const DISH_PAGE_SIZE = 150;

export type EditorStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

interface BusinessEditorProps {
  business: CatererBusiness;
  saving: boolean;
  saveFeedback: string | null;
  isSuperadmin?: boolean;
  portalMode?: boolean;
  currentUser?: User | null;
  hideBackButton?: boolean;
  compactHeader?: boolean;
  requestedStep?: { step: EditorStep; nonce: number };
  onStepChange?: (step: EditorStep) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onSave: (biz: CatererBusiness, previousSlug?: string) => Promise<boolean>;
  onDelete?: (slug: string) => void;
  onBack?: () => void;
  onOpenCustomerPreview: (slug: string) => void;
}

const ADMIN_STEPS: Array<{ id: EditorStep; label: string; secondary?: boolean }> = [
  { id: 1, label: 'Business Info' },
  { id: 2, label: 'Pricing' },
  { id: 8, label: 'Customize' },
  { id: 3, label: 'Packages' },
  { id: 4, label: 'Dishes' },
  { id: 5, label: 'Add-Ons' },
  { id: 6, label: 'Gallery' },
];

export function BusinessEditor({
  business: initialBusiness,
  saving,
  saveFeedback,
  isSuperadmin = true,
  portalMode = false,
  currentUser = null,
  hideBackButton = false,
  compactHeader = false,
  requestedStep,
  onStepChange,
  onDirtyChange,
  onSave,
  onDelete,
  onBack,
  onOpenCustomerPreview,
}: BusinessEditorProps) {
  const [business, setBusiness] = useState<CatererBusiness>(initialBusiness);
  const [originalSlug, setOriginalSlug] = useState<string>(initialBusiness.slug);
  const [isDirty, setIsDirty] = useState(false);
  const [confirmDiscardBack, setConfirmDiscardBack] = useState(false);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const [editingDishId, setEditingDishId] = useState<string | null>(null);
  const [dishImporterOpen, setDishImporterOpen] = useState(false);
  const [imageImporterOpen, setImageImporterOpen] = useState(false);
  const [tentImporterOpen, setTentImporterOpen] = useState(false);
  const [patchModalOpen, setPatchModalOpen] = useState(false);
  const [permsOpen, setPermsOpen] = useState(false);
  const [dishImportSummary, setDishImportSummary] = useState<string | null>(null);
  const [visibleDishCount, setVisibleDishCount] = useState(DISH_PAGE_SIZE);
  const [editingBulkId, setEditingBulkId] = useState<string | null>(null);
  const [editingAddOnId, setEditingAddOnId] = useState<string | null>(null);
  const [menuSubTab, setMenuSubTab] = useState<'dishes' | 'bulk'>(() =>
    initialBusiness.catalogType === 'bulk' ? 'bulk' : 'dishes'
  );
  const portalAllowedSteps: ReadonlyArray<EditorStep> = [4, 8, 6, 7];
  const initialPortalStep: EditorStep =
    requestedStep && portalAllowedSteps.includes(requestedStep.step)
      ? requestedStep.step
      : 4;
  const [step, setStepState] = useState<EditorStep>(
    portalMode ? initialPortalStep : (requestedStep?.step ?? 1)
  );
  const [activePkgIndex, setActivePkgIndex] = useState(0);

  const setStep = (next: EditorStep | ((prev: EditorStep) => EditorStep)) => {
    setStepState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      if (resolved !== prev) {
        onStepChange?.(resolved);
      }
      return resolved;
    });
  };

  useEffect(() => {
    if (requestedStep) {
      if (portalMode && !portalAllowedSteps.includes(requestedStep.step)) {
        setStepState(4);
      } else {
        setStepState(requestedStep.step);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedStep, portalMode]);
  const [dishSearch, setDishSearch] = useState('');
  const [dishCategoryFilter, setDishCategoryFilter] = useState<string>('all');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedPortalUrl, setCopiedPortalUrl] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [managers, setManagers] = useState<string[]>([]);
  const [loadingManagers, setLoadingManagers] = useState(false);
  const [newManagerEmail, setNewManagerEmail] = useState('');
  const [managerBusy, setManagerBusy] = useState(false);
  const [managerError, setManagerError] = useState<string | null>(null);

  const needsGalleryHydration =
    initialBusiness.gallery.length === 0 &&
    (initialBusiness.galleryCount ?? 0) > 0;
  const [loadingGallery, setLoadingGallery] = useState<boolean>(
    needsGalleryHydration
  );
  const [galleryLoadError, setGalleryLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!needsGalleryHydration) {
      setLoadingGallery(false);
      setGalleryLoadError(null);
      return;
    }
    let active = true;
    setLoadingGallery(true);
    setGalleryLoadError(null);
    fetchBusinessGallery(initialBusiness.slug).then((res) => {
      if (!active) return;
      if (res.status === 'ok') {
        setBusiness((prev) =>
          prev.gallery.length === 0
            ? {
                ...prev,
                gallery: res.photos,
                galleryCount: res.photos.length,
              }
            : prev
        );
        setGalleryLoadError(null);
      } else {
        setGalleryLoadError(res.message);
      }
      setLoadingGallery(false);
    });
    return () => {
      active = false;
    };
  }, [initialBusiness.slug, needsGalleryHydration]);

  const retryHydrateGallery = async () => {
    setLoadingGallery(true);
    setGalleryLoadError(null);
    const res = await fetchBusinessGallery(business.slug);
    if (res.status === 'ok') {
      setBusiness((prev) => ({
        ...prev,
        gallery: res.photos,
        galleryCount: res.photos.length,
      }));
      setGalleryLoadError(null);
    } else {
      setGalleryLoadError(res.message);
    }
    setLoadingGallery(false);
  };

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => {
      onDirtyChange?.(false);
    };
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (!isSuperadmin || !currentUser) return;
    let active = true;
    setLoadingManagers(true);
    listBusinessManagersForAdmin(initialBusiness.slug, currentUser)
      .then((list) => {
        if (active) setManagers(list);
      })
      .catch(() => {
        if (active) setManagers([]);
      })
      .finally(() => {
        if (active) setLoadingManagers(false);
      });
    return () => {
      active = false;
    };
  }, [isSuperadmin, currentUser, initialBusiness.slug]);

  const handleAddManager = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isSuperadmin) return;
    setManagerError(null);
    if (!isValidManagerEmail(newManagerEmail)) {
      setManagerError('Enter a valid Google email address.');
      return;
    }
    setManagerBusy(true);
    try {
      const added = await addBusinessManagerForAdmin(
        business.slug,
        newManagerEmail,
        currentUser
      );
      setManagers((prev) => (prev.includes(added) ? prev : [...prev, added].sort()));
      setNewManagerEmail('');
    } catch (err) {
      setManagerError(formatFriendlyError(err, 'Could not grant access.'));
    } finally {
      setManagerBusy(false);
    }
  };

  const handleRemoveManager = async (email: string) => {
    if (!currentUser || !isSuperadmin) return;
    setManagerError(null);
    setManagerBusy(true);
    try {
      await removeBusinessManagerForAdmin(business.slug, email, currentUser);
      setManagers((prev) => prev.filter((item) => item !== email));
    } catch (err) {
      setManagerError(formatFriendlyError(err, 'Could not remove access.'));
    } finally {
      setManagerBusy(false);
    }
  };

  const copyPortalLink = async () => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/${business.slug}/manage`
      );
      setCopiedPortalUrl(true);
      window.setTimeout(() => setCopiedPortalUrl(false), 1800);
    } catch {
      // Ignore
    }
  };

  const onChange = (next: CatererBusiness) => {
    setBusiness(next);
    setIsDirty(true);
    setConfirmDiscardBack(false);
  };

  const handleSave = async () => {
    const cleanSlug = isSuperadmin
      ? slugifyBrandName(business.slug || business.brandName)
      : originalSlug;
    const payload = cleanSlug === business.slug ? business : { ...business, slug: cleanSlug };
    const previousSlug = cleanSlug !== originalSlug ? originalSlug : undefined;
    const ok = await onSave(payload, previousSlug);
    if (ok) {
      setBusiness(payload);
      setOriginalSlug(cleanSlug);
      setIsDirty(false);
      setConfirmDiscardBack(false);
    }
  };

  const handleBackClick = () => {
    if (!onBack) return;
    if (isDirty) {
      setConfirmDiscardBack(true);
      return;
    }
    onBack();
  };

  const [newDishName, setNewDishName] = useState('');
  const [newDishCategory, setNewDishCategory] = useState(
    initialBusiness.packages[0]?.slots[0]?.categoryId ?? 'starters-1'
  );
  const [newDishDiet, setNewDishDiet] = useState<DishDiet>('veg');
  const [newDishJain, setNewDishJain] = useState(true);
  const [newDishPremium, setNewDishPremium] = useState('');
  const [newDishNote, setNewDishNote] = useState('');
  const [newDishPackageIds, setNewDishPackageIds] = useState<string[]>([]);

  const [newBulkName, setNewBulkName] = useState('');
  const [newBulkCategory, setNewBulkCategory] = useState('Biryani & Pulao');
  const [newBulkDiet, setNewBulkDiet] = useState<DishDiet>('veg');
  const [newBulkJain, setNewBulkJain] = useState(true);
  const [newBulkUnit, setNewBulkUnit] = useState('plate');
  const [newBulkRate, setNewBulkRate] = useState('');
  const [newBulkPriceLabel, setNewBulkPriceLabel] = useState('');
  const [newBulkVariantsText, setNewBulkVariantsText] = useState('');
  const [newBulkMinQty, setNewBulkMinQty] = useState('1');
  const [newBulkStep, setNewBulkStep] = useState('1');
  const [newBulkServes, setNewBulkServes] = useState('');
  const [newBulkNote, setNewBulkNote] = useState('');

  const [newAddOnType, setNewAddOnType] = useState<AddOnType>('flat');
  const [newAddOnName, setNewAddOnName] = useState('');
  const [newAddOnDetail, setNewAddOnDetail] = useState('');
  const [newAddOnRate, setNewAddOnRate] = useState('');
  const [newAddOnUnitLabel, setNewAddOnUnitLabel] = useState('unit');

  const resolvedTheme = useMemo(
    () => resolveSlipTheme(business.themePreset, business.customAccent),
    [business.themePreset, business.customAccent]
  );

  const visibleSteps = useMemo(() => {
    const dishLabel =
      business.catalogType === 'bulk'
        ? 'Menu & Rates'
        : business.catalogType === 'hybrid'
          ? 'Menu & Rates'
          : 'Dishes';

    if (portalMode) {
      // Keep /manage super simple and non-tech friendly:
      // Dishes/Menu + light Customize controls + Photos + Share Link.
      // All complex Pricing, Packages, Add-Ons, and Slug settings stay in Superadmin.
      return [
        { id: 4 as EditorStep, label: dishLabel },
        { id: 8 as EditorStep, label: 'Customize' },
        { id: 6 as EditorStep, label: 'Photos' },
        { id: 7 as EditorStep, label: 'Share Link', secondary: true },
      ];
    }

    return ADMIN_STEPS.map((s) =>
      s.id === 4 ? { ...s, label: dishLabel } : s
    );
  }, [portalMode, business.catalogType]);

  const allCategoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const pkg of business.packages) {
      for (const slot of pkg.slots) {
        if (!map.has(slot.categoryId)) {
          map.set(slot.categoryId, slot.shortLabel || slot.label);
        }
      }
    }
    for (const dish of business.dishes) {
      if (!map.has(dish.categoryId)) {
        map.set(dish.categoryId, dish.categoryId);
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [business.packages, business.dishes]);

  const customerLiveUrl = `${window.location.origin}/${business.slug}`;

  const copyCustomerLink = async () => {
    try {
      await navigator.clipboard.writeText(customerLiveUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore
    }
  };

  const activePkg: PackageDefinition | undefined =
    business.packages[activePkgIndex] ?? business.packages[0];

  const updatePackage = (
    index: number,
    updater: (pkg: PackageDefinition) => PackageDefinition
  ) => {
    const nextPackages = business.packages.map((p, idx) =>
      idx === index ? updater(p) : p
    );
    onChange({ ...business, packages: nextPackages });
  };

  const handleAddPackage = () => {
    if (business.packages.length >= MAX_PACKAGES) return;
    const count = business.packages.length + 1;
    const newPkg: PackageDefinition = {
      id: `pkg-${Date.now().toString(36)}`,
      name: `Tier ${count}`,
      tagline: 'Custom package',
      minGuests: 30,
      serviceDuration: '3.5 hrs',
      slabs: [
        { min: 30, max: 50, rate: 850 },
        { min: 51, max: 100, rate: 780 },
        { min: 101, max: null, rate: 720 },
      ],
      slots: [
        {
          categoryId: 'starters-1',
          label: 'Starters',
          shortLabel: 'Starters',
          helperText: 'Pick 2 starters',
          limit: 2,
          extraDishRate: 90,
        },
        {
          categoryId: 'paneer-mains',
          label: 'Main Courses',
          shortLabel: 'Mains',
          helperText: 'Pick 2 main courses',
          limit: 2,
          extraDishRate: 100,
        },
        {
          categoryId: 'dal-rice',
          label: 'Dal & Rice',
          shortLabel: 'Dal & Rice',
          helperText: 'Pick 2 dal or rice dishes',
          limit: 2,
          extraDishRate: 75,
        },
        {
          categoryId: 'breads',
          label: 'Breads',
          shortLabel: 'Breads',
          helperText: 'Pick 2 breads',
          limit: 2,
          extraDishRate: 45,
        },
        {
          categoryId: 'desserts',
          label: 'Desserts',
          shortLabel: 'Desserts',
          helperText: 'Pick 1 dessert',
          limit: 1,
          extraDishRate: 80,
        },
      ],
      inclusions: [
        'Buffet chafers with fuel and standard servingware',
        'Uniformed service staff during active service',
      ],
      exclusions: ['Outstation transport', 'Guest seating furniture'],
    };
    const nextList = [...business.packages, newPkg];
    onChange({ ...business, packages: nextList });
    setActivePkgIndex(nextList.length - 1);
  };

  const handleDeletePackage = (index: number) => {
    if (business.packages.length <= 1) return;
    const nextList = business.packages.filter((_, i) => i !== index);
    onChange({ ...business, packages: nextList });
    setActivePkgIndex(Math.max(0, index - 1));
  };

  const handleAddDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (business.dishes.length >= MAX_DISHES) return;
    const trimmed = newDishName.trim();
    if (!trimmed) return;
    const premiumNum = Number.parseInt(newDishPremium, 10);
    const validPkgSet = new Set(business.packages.map((p) => p.id));
    const cleanPkgIds = newDishPackageIds.filter((id) => validPkgSet.has(id));
    const dish: DishItem = {
      id: `dish-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      categoryId: newDishCategory || allCategoryOptions[0]?.id || 'starters-1',
      name: trimmed,
      diet: newDishDiet,
      jainAvailable: newDishDiet === 'veg' ? newDishJain : false,
      ...(cleanPkgIds.length > 0 ? { packageIds: cleanPkgIds } : {}),
      ...(Number.isFinite(premiumNum) && premiumNum > 0
        ? { premiumUpgradePerGuest: premiumNum }
        : {}),
      ...(newDishNote.trim() ? { note: newDishNote.trim() } : {}),
    };
    onChange({ ...business, dishes: [dish, ...business.dishes] });
    setNewDishName('');
    setNewDishPremium('');
    setNewDishNote('');
    setNewDishPackageIds([]);
  };

  const handleAddBulkItem = (e: React.FormEvent) => {
    e.preventDefault();
    const existing = business.bulkItems ?? [];
    if (existing.length >= MAX_BULK_ITEMS) return;
    const trimmed = newBulkName.trim();
    if (!trimmed) return;
    const rateNum = Number.parseInt(newBulkRate, 10);
    const minNum = Number.parseFloat(newBulkMinQty);
    const stepNum = Number.parseFloat(newBulkStep);
    const parsedVariants: BulkItemVariant[] = newBulkVariantsText
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .slice(0, 6)
      .map((part, idx) => {
        const [rawLabel, rawPrice] = part.split(':').map((s) => s.trim());
        const num = Number.parseInt(rawPrice ?? '', 10);
        const isNumeric = Number.isFinite(num) && /^\d+$/.test(rawPrice ?? '');
        const label = rawLabel || `Option ${idx + 1}`;
        const slugId =
          label
            .toLowerCase()
            .replace(/[^a-z0-9\u0900-\u097f]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 20) || `v-${idx + 1}`;
        return {
          id: `${slugId}-${idx + 1}`,
          label: label.slice(0, 32),
          rate: isNumeric ? Math.max(0, num) : 0,
          ...(!isNumeric && rawPrice ? { priceLabel: rawPrice.slice(0, 24) } : {}),
        };
      });
    const cleanPriceLabel = newBulkPriceLabel.trim().slice(0, 24);
    const item: BulkCatalogItem = {
      id: `bulk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      category: newBulkCategory.trim() || 'Specials',
      name: trimmed,
      diet: newBulkDiet,
      jainAvailable: newBulkDiet === 'veg' ? newBulkJain : false,
      unitLabel: newBulkUnit.trim() || 'plate',
      rate: Number.isFinite(rateNum) && rateNum >= 0 ? rateNum : 0,
      ...(cleanPriceLabel ? { priceLabel: cleanPriceLabel } : {}),
      ...(parsedVariants.length > 0 ? { variants: parsedVariants } : {}),
      minQty: Number.isFinite(minNum) && minNum > 0 ? minNum : 1,
      step: Number.isFinite(stepNum) && stepNum > 0 ? stepNum : 1,
      ...(newBulkServes.trim() ? { servesHint: newBulkServes.trim() } : {}),
      ...(newBulkNote.trim() ? { note: newBulkNote.trim() } : {}),
    };
    onChange({ ...business, bulkItems: [item, ...existing] });
    setNewBulkName('');
    setNewBulkRate('');
    setNewBulkPriceLabel('');
    setNewBulkVariantsText('');
    setNewBulkServes('');
    setNewBulkNote('');
  };

  const handleAddAddOn = (e: React.FormEvent) => {
    e.preventDefault();
    if (business.addOns.length >= MAX_ADDONS) return;
    const trimmed = newAddOnName.trim();
    if (!trimmed) return;
    const rateNum = Number.parseInt(newAddOnRate, 10);
    const item: AddOnItem = {
      id: `ao-${Date.now().toString(36)}`,
      type: newAddOnType,
      name: trimmed,
      detail: newAddOnDetail.trim() || 'Optional event service',
      ...(newAddOnType !== 'quote'
        ? { rate: Number.isFinite(rateNum) && rateNum >= 0 ? rateNum : 0 }
        : {}),
      ...(newAddOnType === 'unit'
        ? { unitLabel: newAddOnUnitLabel.trim() || 'unit', maxQuantity: 50 }
        : {}),
    };
    onChange({ ...business, addOns: [...business.addOns, item] });
    setNewAddOnName('');
    setNewAddOnDetail('');
    setNewAddOnRate('');
  };

  const dietOptionLabel = (business.dietOptionLabel ?? '').trim() || 'Jain';

  const filteredDishes = business.dishes.filter((d) => {
    if (dishCategoryFilter !== 'all' && d.categoryId !== dishCategoryFilter) {
      return false;
    }
    if (dishSearch.trim()) {
      const q = dishSearch.trim().toLowerCase();
      return (
        d.name.toLowerCase().includes(q) ||
        (d.note ?? '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div
      className={`bg-[#f5f5f7] text-[#1d1d1f] ${isDirty ? 'pb-20' : ''}`}
    >
      {/* Sticky Single-Line Editor Header */}
      <div className="sticky top-0 z-30 sa-frosted border-b border-black/[0.08]">
        {!compactHeader && (
          <div className="mx-auto flex h-[48px] max-w-[1160px] items-center justify-between gap-2 px-3 sm:px-4">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {!hideBackButton && onBack && (
                <button
                  type="button"
                  onClick={handleBackClick}
                  aria-label="Back to businesses"
                  className="sa-press flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-[#0066cc] hover:bg-black/[0.05] cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <span className="sa-display truncate text-[16px] font-semibold tracking-[-0.015em] text-[#1d1d1f]">
                {business.brandName || 'Untitled'}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setPatchModalOpen(true)}
                aria-label="Partial update JSON"
                className="sa-press inline-flex h-[34px] items-center gap-1 rounded-full border border-[#d2d2d7] bg-white px-3 text-[12.5px] font-medium text-[#1d1d1f] hover:bg-[#f5f5f7] whitespace-nowrap cursor-pointer"
              >
                <FileJson className="h-3.5 w-3.5 text-[#0066cc]" aria-hidden="true" />
                <span className="hidden sm:inline">Update JSON</span>
                <span className="sm:hidden">Patch</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenCustomerPreview(originalSlug)}
                aria-label="Preview customer slip"
                className="sa-press inline-flex h-[34px] items-center gap-1 rounded-full px-2.5 text-[13px] text-[#0066cc] hover:bg-black/[0.04] whitespace-nowrap cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Preview</span>
              </button>
              <button
                type="button"
                disabled={saving || loadingGallery || Boolean(galleryLoadError)}
                onClick={() => void handleSave()}
                className="sa-press inline-flex h-[34px] items-center justify-center rounded-full bg-[#0066cc] px-4 text-[13px] text-white whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {saving
                  ? 'Saving...'
                  : loadingGallery
                    ? 'Loading...'
                    : !isDirty && saveFeedback
                      ? 'Saved'
                      : isDirty
                        ? 'Save*'
                        : 'Save'}
              </button>
            </div>
          </div>
        )}

        {/* Compact Single-Line Section Tabs */}
        <nav
          aria-label="Editor sections"
          className={`${compactHeader ? '' : 'border-t border-black/[0.06]'} bg-white/95`}
        >
          <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-2 px-3 sm:px-4">
            <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto no-scrollbar">
              {visibleSteps.map((s, idx) => {
                const active = step === s.id;
                const prevWasPrimary =
                  idx > 0 && !visibleSteps[idx - 1]?.secondary && Boolean(s.secondary);
                return (
                  <div key={s.id} className="flex shrink-0 items-center">
                    {prevWasPrimary && (
                      <span
                        aria-hidden="true"
                        className="mx-1.5 h-4 w-px shrink-0 bg-black/10"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setStep(s.id)}
                      className={`relative h-[44px] shrink-0 px-3 text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'font-semibold text-[#0066cc]'
                          : s.secondary
                            ? 'font-normal text-[#86868b] hover:text-[#1d1d1f]'
                            : 'font-medium text-[#4a4a4f] hover:text-[#1d1d1f]'
                      }`}
                    >
                      {s.label}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#0071e3]"
                        />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {compactHeader && (step !== 7 || isDirty) && (
              <button
                type="button"
                disabled={saving || loadingGallery || Boolean(galleryLoadError)}
                onClick={() => void handleSave()}
                className="sa-press inline-flex h-[32px] shrink-0 items-center justify-center rounded-full bg-[#0066cc] px-3.5 text-[12.5px] font-medium text-white whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {saving
                  ? 'Saving...'
                  : loadingGallery
                    ? 'Loading...'
                    : !isDirty && saveFeedback
                      ? 'Saved'
                      : isDirty
                        ? 'Save*'
                        : 'Save'}
              </button>
            )}
          </div>
        </nav>

        {confirmDiscardBack && onBack && (
          <div
            role="alert"
            className="border-t border-[#f5d0a9] bg-[#fff8eb] px-4 py-2.5"
          >
            <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-2 text-[13px] text-[#7c4a03]">
              <span>You have unsaved changes. Leave without saving?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDiscardBack(false)}
                  className="h-[30px] rounded-full border border-[#e0c49f] bg-white px-3 text-[12px] font-medium text-[#1d1d1f] cursor-pointer"
                >
                  Stay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsDirty(false);
                    setConfirmDiscardBack(false);
                    onBack();
                  }}
                  className="h-[30px] rounded-full bg-[#b42318] px-3 text-[12px] font-medium text-white cursor-pointer"
                >
                  Discard &amp; Leave
                </button>
              </div>
            </div>
          </div>
        )}

        {galleryLoadError && (
          <div
            role="alert"
            className="border-t border-[#f5d0a9] bg-[#fff8eb] px-4 py-2.5"
          >
            <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-2 text-[13px] text-[#7c4a03]">
              <span>
                Could not load existing gallery photos ({galleryLoadError}). Retry before saving so photos are preserved.
              </span>
              <button
                type="button"
                onClick={() => void retryHydrateGallery()}
                className="h-[30px] rounded-full bg-[#1d1d1f] px-3 text-[12px] font-medium text-white cursor-pointer"
              >
                Retry Photos
              </button>
            </div>
          </div>
        )}
      </div>

      {/* STEP 1: Identity */}
      {step === 1 && (
        <section className="py-5 sm:py-7">
          <div className="mx-auto max-w-[820px] px-4">
            <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                    Business Name
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={business.brandName}
                    onChange={(e) =>
                      onChange({ ...business, brandName: e.target.value })
                    }
                    className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[15px]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                    City
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={business.city}
                    onChange={(e) => onChange({ ...business, city: e.target.value })}
                    className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[15px]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                    WhatsApp
                  </label>
                  <input
                    type="text"
                    maxLength={20}
                    placeholder="919845012345"
                    value={business.whatsappNumber}
                    onChange={(e) =>
                      onChange({ ...business, whatsappNumber: e.target.value })
                    }
                    className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[15px] tabular-nums"
                  />
                  {(() => {
                    const digits = (business.whatsappNumber ?? '').replace(/[^\d]/g, '');
                    if (digits.length === 10) {
                      return (
                        <div className="mt-1.5 flex items-center justify-between gap-2 rounded-[8px] border border-[#f5d0a9] bg-[#fff8eb] px-2.5 py-1.5 text-[12px] text-[#7c4a03]">
                          <span>Missing country code (WhatsApp needs e.g. 91).</span>
                          <button
                            type="button"
                            onClick={() =>
                              onChange({ ...business, whatsappNumber: `91${digits}` })
                            }
                            className="shrink-0 rounded-full bg-[#1d1d1f] px-2.5 py-0.5 text-[11px] font-medium text-white cursor-pointer"
                          >
                            Add 91
                          </button>
                        </div>
                      );
                    }
                    if (digits.length > 0 && digits.length < 10) {
                      return (
                        <p className="mt-1 text-[12px] text-[#b42318]">
                          Include country code (e.g. 919845012345) so WhatsApp opens reliably.
                        </p>
                      );
                    }
                    return null;
                  })()}
                </div>

                <div>
                  <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                    Call Phone
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    placeholder="+91 98450 12345"
                    value={business.displayPhone}
                    onChange={(e) =>
                      onChange({ ...business, displayPhone: e.target.value })
                    }
                    className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[15px] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Coverage Note
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={business.serviceWindowNote}
                  onChange={(e) =>
                    onChange({ ...business, serviceWindowNote: e.target.value })
                  }
                  className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[15px]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Quote Disclaimer
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={business.disclaimer}
                  onChange={(e) =>
                    onChange({ ...business, disclaimer: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-[10px] border border-[#e0e0e0] bg-white p-3 text-[14px]"
                />
              </div>

              {isSuperadmin && (
                <div className="border-t border-[#f0f0f0] pt-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="business-slug-input"
                      className="block text-[13px] font-semibold text-[#1d1d1f]"
                    >
                      Link Slug
                    </label>
                    {business.brandName.trim() &&
                      slugifyBrandName(business.brandName) !== business.slug && (
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              ...business,
                              slug: slugifyBrandName(business.brandName),
                            })
                          }
                          className="text-[12px] font-medium text-[#0066cc] hover:underline cursor-pointer"
                        >
                          Match Business Name
                        </button>
                      )}
                  </div>
                  <div className="flex h-[42px] items-center rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 focus-within:border-[#0071e3]">
                    <span className="text-[14px] text-[#7a7a7a] select-none">/</span>
                    <input
                      id="business-slug-input"
                      type="text"
                      maxLength={60}
                      placeholder="mehta-caterer"
                      value={business.slug}
                      onChange={(e) =>
                        onChange({
                          ...business,
                          slug: e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9-]/g, '')
                            .slice(0, 60),
                        })
                      }
                      className="h-full w-full bg-transparent pl-1 text-[14px] text-[#1d1d1f] outline-none"
                    />
                  </div>
                  {business.slug &&
                    slugifyBrandName(business.slug) !== originalSlug && (
                      <p className="text-[12px] text-[#7c4a03]">
                        Saving will move this slip from /{originalSlug} to /
                        {slugifyBrandName(business.slug)}.
                      </p>
                    )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f0f0f0] pt-4">
                <span className="truncate text-[13px] text-[#7a7a7a]">
                  /{business.slug || originalSlug}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={copyCustomerLink}
                    className="sa-press inline-flex h-[36px] items-center gap-1.5 rounded-full border border-[#0066cc] bg-white px-3.5 text-[13px] text-[#0066cc] whitespace-nowrap cursor-pointer"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (business.isPublished) {
                        setConfirmUnpublish(true);
                      } else {
                        setConfirmUnpublish(false);
                        onChange({ ...business, isPublished: true });
                      }
                    }}
                    className={`sa-press inline-flex h-[36px] items-center rounded-full px-3.5 text-[13px] whitespace-nowrap cursor-pointer ${
                      business.isPublished
                        ? 'bg-[#1d1d1f] text-white'
                        : 'border border-[#e0e0e0] bg-[#fafafc] text-[#333333]'
                    }`}
                  >
                    {business.isPublished ? 'Live' : 'Draft'}
                  </button>
                </div>
              </div>

              {confirmUnpublish && business.isPublished && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#f5d0a9] bg-[#fff8eb] px-3.5 py-2.5 text-[12.5px] text-[#7c4a03]"
                >
                  <span>
                    Switch to Draft? Customer links already sent on WhatsApp will show &ldquo;Not found&rdquo; until you publish again.
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmUnpublish(false)}
                      className="h-[28px] rounded-full border border-[#e0c49f] bg-white px-3 text-[12px] font-medium text-[#1d1d1f] cursor-pointer"
                    >
                      Keep Live
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmUnpublish(false);
                        onChange({ ...business, isPublished: false });
                      }}
                      className="h-[28px] rounded-full bg-[#b42318] px-3 text-[12px] font-medium text-white cursor-pointer"
                    >
                      Switch to Draft
                    </button>
                  </div>
                </div>
              )}

              {isSuperadmin && onDelete && (
                <div className="border-t border-[#f0f0f0] pt-3 text-right">
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="text-[12.5px] text-[#7a7a7a] hover:text-[#b42318] cursor-pointer"
                    >
                      Delete business
                    </button>
                  ) : (
                    <div className="inline-flex flex-wrap items-center justify-end gap-2.5 rounded-full border border-[#ffd2d2] bg-[#fff5f5] px-3.5 py-1.5 text-[12.5px] text-[#b42318]">
                      <span>Delete {business.brandName}?</span>
                      <button
                        type="button"
                        onClick={() => onDelete(originalSlug)}
                        className="font-semibold underline cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="text-[#1d1d1f] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Owner & Staff Portal Access (Superadmin only) */}
            {isSuperadmin && currentUser && (
              <div className="mt-4 rounded-[18px] border border-[#e0e0e0] bg-white p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-semibold text-[#1d1d1f]">
                      Owner &amp; Staff Portal Access
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#7a7a7a]">
                      Authorized Google accounts can update menus, upload photos, and build pre-filled links at /{business.slug}/manage
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={copyPortalLink}
                    className="sa-press inline-flex h-[34px] items-center gap-1.5 rounded-full border border-[#0066cc] bg-white px-3.5 text-[12px] text-[#0066cc] whitespace-nowrap cursor-pointer"
                  >
                    {copiedPortalUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Portal Link Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy Portal Link</span>
                      </>
                    )}
                  </button>
                </div>

                <form
                  onSubmit={(e) => void handleAddManager(e)}
                  className="flex flex-col gap-2 sm:flex-row"
                >
                  <input
                    type="email"
                    required
                    placeholder="owner@gmail.com"
                    value={newManagerEmail}
                    onChange={(e) => {
                      setNewManagerEmail(e.target.value);
                      setManagerError(null);
                    }}
                    className="h-[40px] flex-1 rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[14px]"
                  />
                  <button
                    type="submit"
                    disabled={managerBusy}
                    className="sa-press inline-flex h-[40px] items-center justify-center gap-1.5 rounded-full bg-[#0066cc] px-4 text-[13px] text-white whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{managerBusy ? 'Adding...' : 'Add Access'}</span>
                  </button>
                </form>

                {managerError && (
                  <p role="alert" className="text-[12px] text-[#b42318]">
                    {managerError}
                  </p>
                )}

                {loadingManagers ? (
                  <p className="text-[12px] text-[#7a7a7a]">Loading access list...</p>
                ) : managers.length === 0 ? (
                  <p className="text-[12px] text-[#7a7a7a]">
                    No owner or staff emails assigned yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#f0f0f0] rounded-[12px] border border-[#f0f0f0]">
                    {managers.map((email) => (
                      <li
                        key={email}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]"
                      >
                        <span className="truncate text-[#1d1d1f]">{email}</span>
                        <button
                          type="button"
                          disabled={managerBusy}
                          onClick={() => void handleRemoveManager(email)}
                          aria-label={`Remove ${email}`}
                          className="text-[12px] text-[#7a7a7a] hover:text-[#b42318] whitespace-nowrap cursor-pointer disabled:opacity-40"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Slip Theme Customization Card */}
            <div className="mt-4 rounded-[18px] border border-[#e0e0e0] bg-white p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-semibold text-[#1d1d1f]">
                  Slip Theme
                </span>
                <span className="text-[12px] text-[#7a7a7a]">
                  {resolvedTheme.name}
                  {business.customAccent ? ` · ${business.customAccent}` : ''}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {SLIP_THEMES.map((preset) => {
                  const active = (business.themePreset ?? 'apple') === preset.id;
                  const v = preset.styleVariant;
                  const swatchBorder =
                    v === 'utility'
                      ? `1.5px solid ${preset.slipBorder}`
                      : `1px solid ${preset.slipBorder}`;
                  const swatchRadius =
                    v === 'apple' || v === 'material' || v === 'bento'
                      ? 10
                      : v === 'swiss' || v === 'utility'
                        ? 4
                        : 8;
                  const swatchShadow =
                    v === 'material'
                      ? '0 1px 3px rgba(0,0,0,0.08)'
                      : v === 'fluent'
                        ? '0 2px 6px rgba(15,23,42,0.06)'
                        : undefined;
                  const innerRadius =
                    v === 'apple' || v === 'material'
                      ? 9999
                      : v === 'swiss' || v === 'utility'
                        ? 3
                        : 6;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...business,
                          themePreset: preset.id,
                          customAccent: '',
                        })
                      }
                      className={`sa-press flex items-center gap-2.5 rounded-[12px] p-2.5 text-left cursor-pointer ${
                        active
                          ? 'border-2 border-[#0071e3] bg-white'
                          : 'border border-[#e0e0e0] bg-[#fafafc]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="flex h-[32px] w-[32px] shrink-0 items-center justify-center"
                        style={{
                          backgroundColor: preset.deskBg,
                          border: swatchBorder,
                          borderRadius: swatchRadius,
                          boxShadow: swatchShadow,
                        }}
                      >
                        <span
                          className="h-[14px] w-[16px]"
                          style={{
                            backgroundColor: preset.accent,
                            borderRadius: innerRadius,
                          }}
                        />
                      </span>
                      <div className="min-w-0">
                        <span className="block truncate text-[13px] font-semibold text-[#1d1d1f]">
                          {preset.name}
                        </span>
                        <span className="block truncate text-[11px] text-[#7a7a7a]">
                          {preset.subtitle}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f0f0f0] pt-3.5">
                <label className="inline-flex items-center gap-2.5 text-[13px] text-[#333333] cursor-pointer">
                  <input
                    type="color"
                    aria-label="Custom brand accent color"
                    value={resolvedTheme.accent}
                    onChange={(e) =>
                      onChange({
                        ...business,
                        customAccent: e.target.value,
                      })
                    }
                    className="h-[32px] w-[36px] cursor-pointer rounded-[6px] border border-[#e0e0e0] bg-white p-0.5"
                  />
                  <span>Custom Accent</span>
                </label>

                <div className="flex items-center gap-2.5">
                  {business.customAccent && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ ...business, customAccent: '' })
                      }
                      className="text-[12px] text-[#0066cc] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}

                  {/* Compact Live Slip Swatch Preview */}
                  <div
                    className="flex items-center gap-2.5 px-3 py-1.5"
                    style={{
                      backgroundColor: resolvedTheme.deskBg,
                      border: `1px solid ${resolvedTheme.slipBorder}`,
                      borderRadius:
                        resolvedTheme.styleVariant === 'apple' ||
                        resolvedTheme.styleVariant === 'material' ||
                        resolvedTheme.styleVariant === 'bento'
                          ? 14
                          : resolvedTheme.styleVariant === 'swiss' ||
                              resolvedTheme.styleVariant === 'utility'
                            ? 6
                            : 10,
                    }}
                  >
                    <span
                      className={`text-[13px] font-semibold ${
                        resolvedTheme.styleVariant === 'editorial'
                          ? 'font-serif-brand'
                          : ''
                      }`}
                      style={{ color: resolvedTheme.inkPrimary }}
                    >
                      {business.brandName || 'Preview'}
                    </span>
                    <span
                      className="px-2.5 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: resolvedTheme.accent,
                        color: resolvedTheme.accentInk,
                        borderRadius:
                          resolvedTheme.styleVariant === 'apple' ||
                          resolvedTheme.styleVariant === 'material'
                            ? 9999
                            : 6,
                      }}
                    >
                      Slip
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* STEP 2: Pricing & Catering Model */}
      {step === 2 && (
        <section className="py-5 sm:py-7">
          <div className="mx-auto max-w-[820px] px-4 space-y-4">
            {/* Catering Business Model */}
            <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 space-y-3">
              <div>
                <p className="text-[14px] font-semibold text-[#1d1d1f]">
                  Catalog &amp; Pricing Model
                </p>
                <p className="mt-0.5 text-[12px] text-[#7a7a7a]">
                  Choose how customers pick items on your slip.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    {
                      type: 'packages' as CatalogType,
                      title: 'Per-Plate Packages',
                      desc: 'Buffets, weddings, thali & banana leaf menus',
                    },
                    {
                      type: 'bulk' as CatalogType,
                      title: 'Direct Menu / Per-Item',
                      desc: 'No packages — single price, Half/Full, kg, tray, box, or MRP',
                    },
                    {
                      type: 'hybrid' as CatalogType,
                      title: 'Hybrid (Both)',
                      desc: 'Customers switch between packages & direct menu',
                    },
                  ]
                ).map((opt) => {
                  const selected = (business.catalogType ?? 'packages') === opt.type;
                  return (
                    <button
                      key={opt.type}
                      type="button"
                      onClick={() => {
                        onChange({ ...business, catalogType: opt.type });
                        if (opt.type === 'bulk') setMenuSubTab('bulk');
                        if (opt.type === 'packages') setMenuSubTab('dishes');
                      }}
                      className={`rounded-[14px] p-3.5 text-left cursor-pointer transition-colors ${
                        selected
                          ? 'border-2 border-[#0071e3] bg-white'
                          : 'border border-[#e0e0e0] bg-[#fafafc]'
                      }`}
                    >
                      <p className="text-[14px] font-semibold text-[#1d1d1f]">
                        {opt.title}
                      </p>
                      <p className="mt-1 text-[12px] leading-[1.35] text-[#6e6e73]">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    mode: 'A' as OperatingMode,
                    title: 'Mode A · Open',
                    desc: 'Exact rates & itemized receipt',
                  },
                  {
                    mode: 'B' as OperatingMode,
                    title: 'Mode B · No Price',
                    desc: 'Shortlist only, prices hidden',
                  },
                  {
                    mode: 'C' as OperatingMode,
                    title: 'Mode C · Range',
                    desc: 'Rounded ±% total estimate',
                  },
                ]
              ).map((item) => {
                const selected = business.operatingMode === item.mode;
                return (
                  <button
                    key={item.mode}
                    type="button"
                    onClick={() =>
                      onChange({ ...business, operatingMode: item.mode })
                    }
                    className={`rounded-[16px] bg-white p-4 text-left cursor-pointer transition-colors ${
                      selected
                        ? 'border-2 border-[#0071e3]'
                        : 'border border-[#e0e0e0]'
                    }`}
                  >
                    <p className="sa-display text-[16px] font-semibold text-[#1d1d1f]">
                      {item.title}
                    </p>
                    <p className="mt-1 text-[13px] text-[#7a7a7a]">{item.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 space-y-4">
                <p className="text-[14px] font-semibold text-[#1d1d1f]">
                  Extra Dishes
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChange({ ...business, dishBoundaryMode: 'paid-upgrade' })
                    }
                    className={`sa-press h-[40px] rounded-full text-[13px] whitespace-nowrap cursor-pointer ${
                      business.dishBoundaryMode === 'paid-upgrade'
                        ? 'border-2 border-[#0071e3] bg-white font-semibold text-[#1d1d1f]'
                        : 'border border-[#e0e0e0] bg-[#fafafc] text-[#333333]'
                    }`}
                  >
                    Paid Extra
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({ ...business, dishBoundaryMode: 'strict' })
                    }
                    className={`sa-press h-[40px] rounded-full text-[13px] whitespace-nowrap cursor-pointer ${
                      business.dishBoundaryMode === 'strict'
                        ? 'border-2 border-[#0071e3] bg-white font-semibold text-[#1d1d1f]'
                        : 'border border-[#e0e0e0] bg-[#fafafc] text-[#333333]'
                    }`}
                  >
                    Strict Lock
                  </button>
                </div>

                {business.operatingMode === 'C' && (
                  <div className="border-t border-[#f0f0f0] pt-4">
                    <p className="text-[13px] font-semibold text-[#1d1d1f]">
                      Range Spread
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {[0.05, 0.08, 0.1].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => onChange({ ...business, rangeVariance: v })}
                          className={`sa-press h-[36px] rounded-full text-[13px] tabular-nums cursor-pointer ${
                            business.rangeVariance === v
                              ? 'border-2 border-[#0071e3] bg-white font-semibold text-[#1d1d1f]'
                              : 'border border-[#e0e0e0] bg-[#fafafc] text-[#333333]'
                          }`}
                        >
                          ±{Math.round(v * 100)}%
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 space-y-4">
                <p className="text-[14px] font-semibold text-[#1d1d1f]">GST</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChange({ ...business, taxInclusive: false })}
                    className={`sa-press h-[40px] rounded-full text-[13px] whitespace-nowrap cursor-pointer ${
                      !business.taxInclusive
                        ? 'border-2 border-[#0071e3] bg-white font-semibold text-[#1d1d1f]'
                        : 'border border-[#e0e0e0] bg-[#fafafc] text-[#333333]'
                    }`}
                  >
                    GST Extra
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ ...business, taxInclusive: true })}
                    className={`sa-press h-[40px] rounded-full text-[13px] whitespace-nowrap cursor-pointer ${
                      business.taxInclusive
                        ? 'border-2 border-[#0071e3] bg-white font-semibold text-[#1d1d1f]'
                        : 'border border-[#e0e0e0] bg-[#fafafc] text-[#333333]'
                    }`}
                  >
                    Included
                  </button>
                </div>

                {!business.taxInclusive && (
                  <div className="border-t border-[#f0f0f0] pt-4">
                    <p className="text-[13px] font-semibold text-[#1d1d1f]">
                      Rate
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {[0.05, 0.12, 0.18].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => onChange({ ...business, taxRate: rate })}
                          className={`sa-press h-[36px] rounded-full text-[13px] tabular-nums cursor-pointer ${
                            business.taxRate === rate
                              ? 'border-2 border-[#0071e3] bg-white font-semibold text-[#1d1d1f]'
                              : 'border border-[#e0e0e0] bg-[#fafafc] text-[#333333]'
                          }`}
                        >
                          {Math.round(rate * 100)}%
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* STEP 3: Packages */}
      {step === 3 && activePkg && (
        <section className="py-5 sm:py-7">
          <div className="mx-auto max-w-[1160px] px-4">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {business.packages.map((pkg, idx) => (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setActivePkgIndex(idx)}
                  className={`sa-press h-[36px] shrink-0 rounded-full px-4 text-[13px] whitespace-nowrap cursor-pointer ${
                    idx === activePkgIndex
                      ? 'border-2 border-[#0071e3] bg-white font-semibold text-[#1d1d1f]'
                      : 'border border-[#e0e0e0] bg-white text-[#333333]'
                  }`}
                >
                  {pkg.name}
                </button>
              ))}
              <button
                type="button"
                disabled={business.packages.length >= MAX_PACKAGES}
                onClick={handleAddPackage}
                className="sa-press inline-flex h-[36px] shrink-0 items-center gap-1 rounded-full bg-[#0066cc] px-3.5 text-[13px] text-white whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {business.packages.length >= MAX_PACKAGES
                    ? `Max (${MAX_PACKAGES})`
                    : `Tier (${business.packages.length}/${MAX_PACKAGES})`}
                </span>
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold">Tier Details</span>
                    {business.packages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeletePackage(activePkgIndex)}
                        className="text-[12px] text-[#7a7a7a] hover:text-[#1d1d1f] cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2">
                      <label className="block text-[12px] text-[#7a7a7a]">
                        Name
                      </label>
                      <input
                        type="text"
                        value={activePkg.name}
                        onChange={(e) =>
                          updatePackage(activePkgIndex, (p) => ({
                            ...p,
                            name: e.target.value,
                          }))
                        }
                        className="mt-1 h-[38px] w-full rounded-[9px] border border-[#e0e0e0] px-3 text-[14px]"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[12px] text-[#7a7a7a]">
                        Tagline
                      </label>
                      <input
                        type="text"
                        value={activePkg.tagline}
                        onChange={(e) =>
                          updatePackage(activePkgIndex, (p) => ({
                            ...p,
                            tagline: e.target.value,
                          }))
                        }
                        className="mt-1 h-[38px] w-full rounded-[9px] border border-[#e0e0e0] px-3 text-[14px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] text-[#7a7a7a]">
                        Min Guests
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={activePkg.minGuests}
                        onChange={(e) =>
                          updatePackage(activePkgIndex, (p) => ({
                            ...p,
                            minGuests: Math.max(
                              1,
                              Number.parseInt(e.target.value, 10) || 1
                            ),
                          }))
                        }
                        className="mt-1 h-[38px] w-full rounded-[9px] border border-[#e0e0e0] px-3 text-[14px] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] text-[#7a7a7a]">
                        Duration
                      </label>
                      <input
                        type="text"
                        value={activePkg.serviceDuration}
                        onChange={(e) =>
                          updatePackage(activePkgIndex, (p) => ({
                            ...p,
                            serviceDuration: e.target.value,
                          }))
                        }
                        className="mt-1 h-[38px] w-full rounded-[9px] border border-[#e0e0e0] px-3 text-[14px]"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[12px] text-[#7a7a7a]">
                        Capacity / Ideal Guest Fit Hint (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        placeholder="e.g. Ideal for 100–300 guests"
                        value={activePkg.capacityHint ?? ''}
                        onChange={(e) =>
                          updatePackage(activePkgIndex, (p) => ({
                            ...p,
                            capacityHint: e.target.value || undefined,
                          }))
                        }
                        className="mt-1 h-[38px] w-full rounded-[9px] border border-[#e0e0e0] px-3 text-[14px]"
                      />
                    </div>
                    {business.allowSplitDietGuests && (
                      <div className="col-span-2">
                        <label className="block text-[12px] text-[#7a7a7a]">
                          Non-Veg Plate Add-On (+₹/plate, optional)
                        </label>
                        <input
                          type="number"
                          min={0}
                          placeholder="e.g. 200 (0 = same rate as Veg)"
                          value={activePkg.nonVegRateAddOn ?? ''}
                          onChange={(e) => {
                            const parsed = Number.parseInt(e.target.value, 10);
                            updatePackage(activePkgIndex, (p) => ({
                              ...p,
                              nonVegRateAddOn:
                                Number.isFinite(parsed) && parsed > 0
                                  ? parsed
                                  : undefined,
                            }));
                          }}
                          className="mt-1 h-[38px] w-full rounded-[9px] border border-[#e0e0e0] px-3 text-[14px] tabular-nums"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Guest Slabs */}
                <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold">Guest Slabs</span>
                    <button
                      type="button"
                      onClick={() =>
                        updatePackage(activePkgIndex, (p) => ({
                          ...p,
                          slabs: [
                            ...p.slabs,
                            {
                              min: 101,
                              max: null,
                              rate: p.slabs[p.slabs.length - 1]?.rate ?? 700,
                            },
                          ],
                        }))
                      }
                      className="text-[13px] text-[#0066cc] hover:underline cursor-pointer"
                    >
                      + Slab
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-12 gap-2 text-[11px] text-[#7a7a7a]">
                    <span className="col-span-3">Min</span>
                    <span className="col-span-3">Max</span>
                    <span className="col-span-4">₹ / Guest</span>
                    <span className="col-span-2" />
                  </div>

                  <div className="mt-1.5 space-y-2">
                    {activePkg.slabs.map((slab, sIdx) => (
                      <div
                        key={sIdx}
                        className="grid grid-cols-12 items-center gap-2 text-[14px]"
                      >
                        <input
                          type="number"
                          aria-label="Min guests"
                          value={slab.min}
                          onChange={(e) =>
                            updatePackage(activePkgIndex, (p) => ({
                              ...p,
                              slabs: p.slabs.map((sl, i) =>
                                i === sIdx
                                  ? {
                                      ...sl,
                                      min: Number.parseInt(e.target.value, 10) || 1,
                                    }
                                  : sl
                              ),
                            }))
                          }
                          className="col-span-3 h-[36px] rounded-[8px] border border-[#e0e0e0] px-2.5 tabular-nums"
                        />
                        <input
                          type="number"
                          aria-label="Max guests"
                          placeholder="∞"
                          value={slab.max ?? ''}
                          onChange={(e) =>
                            updatePackage(activePkgIndex, (p) => ({
                              ...p,
                              slabs: p.slabs.map((sl, i) =>
                                i === sIdx
                                  ? {
                                      ...sl,
                                      max:
                                        e.target.value === ''
                                          ? null
                                          : Number.parseInt(e.target.value, 10) ||
                                            null,
                                    }
                                  : sl
                              ),
                            }))
                          }
                          className="col-span-3 h-[36px] rounded-[8px] border border-[#e0e0e0] px-2.5 tabular-nums"
                        />
                        <input
                          type="number"
                          aria-label="Rate"
                          value={slab.rate}
                          onChange={(e) =>
                            updatePackage(activePkgIndex, (p) => ({
                              ...p,
                              slabs: p.slabs.map((sl, i) =>
                                i === sIdx
                                  ? {
                                      ...sl,
                                      rate: Number.parseInt(e.target.value, 10) || 0,
                                    }
                                  : sl
                              ),
                            }))
                          }
                          className="col-span-4 h-[36px] rounded-[8px] border border-[#e0e0e0] px-2.5 tabular-nums font-semibold"
                        />
                        <button
                          type="button"
                          disabled={activePkg.slabs.length <= 1}
                          onClick={() =>
                            updatePackage(activePkgIndex, (p) => ({
                              ...p,
                              slabs: p.slabs.filter((_, i) => i !== sIdx),
                            }))
                          }
                          aria-label="Remove slab"
                          className="col-span-2 flex h-[36px] items-center justify-center text-[#7a7a7a] hover:text-[#1d1d1f] disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Fixed Staples, Inclusions & Exclusions */}
                <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 space-y-3">
                  <div>
                    <label className="block text-[12px] font-semibold text-[#1d1d1f]">
                      Always-Included Food Items (optional, 1 per line)
                    </label>
                    <p className="mt-0.5 text-[11px] text-[#7a7a7a]">
                      Great for Banana Leaf / Sadhya / Thali staples (e.g. Rice, Sambar, Rasam, Papad, Pickle, Curd)
                    </p>
                    <textarea
                      rows={3}
                      placeholder={'Steamed Rice\nSambar\nRasam\nPapad & Pickle'}
                      value={(activePkg.fixedItems ?? []).join('\n')}
                      onChange={(e) =>
                        updatePackage(activePkgIndex, (p) => ({
                          ...p,
                          fixedItems: e.target.value.split('\n'),
                        }))
                      }
                      onBlur={() =>
                        updatePackage(activePkgIndex, (p) => {
                          const cleaned = (p.fixedItems ?? [])
                            .map((l) => l.trim())
                            .filter(Boolean);
                          return {
                            ...p,
                            fixedItems: cleaned.length > 0 ? cleaned : undefined,
                          };
                        })
                      }
                      className="mt-1 w-full rounded-[9px] border border-[#e0e0e0] p-2.5 text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#1d1d1f]">
                      Inclusions (1 per line)
                    </label>
                    <textarea
                      rows={3}
                      value={activePkg.inclusions.join('\n')}
                      onChange={(e) =>
                        updatePackage(activePkgIndex, (p) => ({
                          ...p,
                          inclusions: e.target.value.split('\n'),
                        }))
                      }
                      onBlur={() =>
                        updatePackage(activePkgIndex, (p) => ({
                          ...p,
                          inclusions: p.inclusions
                            .map((l) => l.trim())
                            .filter(Boolean),
                        }))
                      }
                      className="mt-1 w-full rounded-[9px] border border-[#e0e0e0] p-2.5 text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#1d1d1f]">
                      Exclusions (1 per line)
                    </label>
                    <textarea
                      rows={2}
                      value={activePkg.exclusions.join('\n')}
                      onChange={(e) =>
                        updatePackage(activePkgIndex, (p) => ({
                          ...p,
                          exclusions: e.target.value.split('\n'),
                        }))
                      }
                      onBlur={() =>
                        updatePackage(activePkgIndex, (p) => ({
                          ...p,
                          exclusions: p.exclusions
                            .map((l) => l.trim())
                            .filter(Boolean),
                        }))
                      }
                      className="mt-1 w-full rounded-[9px] border border-[#e0e0e0] p-2.5 text-[13px]"
                    />
                  </div>
                </div>
              </div>

              {/* Course Slot Rules */}
              <div className="lg:col-span-7">
                <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold">
                      Course Slots ({activePkg.slots.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updatePackage(activePkgIndex, (p) => ({
                          ...p,
                          slots: [
                            ...p.slots,
                            {
                              categoryId: `course-${Date.now().toString(36)}`,
                              label: 'New Course',
                              shortLabel: 'Course',
                              helperText: 'Pick 1 item',
                              limit: 1,
                              extraDishRate: 80,
                            },
                          ],
                        }))
                      }
                      className="text-[13px] text-[#0066cc] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      + Course
                    </button>
                  </div>

                  <div className="mt-3 divide-y divide-[#f0f0f0]">
                    {activePkg.slots.map((slot, slotIdx) => (
                      <div key={slot.categoryId} className="py-3 space-y-2">
                        <div className="grid grid-cols-12 items-end gap-2">
                          <div className="col-span-12 sm:col-span-5">
                            <label className="block text-[11px] text-[#7a7a7a]">
                              Course
                            </label>
                            <input
                              type="text"
                              value={slot.label}
                              onChange={(e) =>
                                updatePackage(activePkgIndex, (p) => ({
                                  ...p,
                                  slots: p.slots.map((s, i) =>
                                    i === slotIdx
                                      ? {
                                          ...s,
                                          label: e.target.value,
                                          shortLabel: e.target.value
                                            .split('—')[0]
                                            .trim(),
                                        }
                                      : s
                                  ),
                                }))
                              }
                              className="mt-1 h-[36px] w-full rounded-[8px] border border-[#e0e0e0] px-2.5 text-[14px] font-semibold"
                            />
                          </div>
                          <div className="col-span-5 sm:col-span-3">
                            <div className="flex items-center justify-between gap-1">
                              <label className="block text-[11px] text-[#7a7a7a]">
                                Limit
                              </label>
                              <label className="inline-flex items-center gap-1 text-[10.5px] text-[#555555] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={isUnlimitedSlotLimit(slot.limit)}
                                  onChange={(e) =>
                                    updatePackage(activePkgIndex, (p) => ({
                                      ...p,
                                      slots: p.slots.map((s, i) =>
                                        i === slotIdx
                                          ? {
                                              ...s,
                                              limit: e.target.checked ? null : 1,
                                            }
                                          : s
                                      ),
                                    }))
                                  }
                                  className="h-3 w-3 accent-[#0066cc]"
                                />
                                <span>Any</span>
                              </label>
                            </div>
                            {isUnlimitedSlotLimit(slot.limit) ? (
                              <div className="mt-1 flex h-[36px] w-full items-center justify-center rounded-[8px] border border-dashed border-[#c7c7cc] bg-[#f5f5f7] text-[12px] font-medium text-[#6e6e73]">
                                Unlimited
                              </div>
                            ) : (
                              <input
                                type="number"
                                min={1}
                                max={100}
                                value={slot.limit ?? 1}
                                onChange={(e) =>
                                  updatePackage(activePkgIndex, (p) => ({
                                    ...p,
                                    slots: p.slots.map((s, i) =>
                                      i === slotIdx
                                        ? {
                                            ...s,
                                            limit: Math.max(
                                              1,
                                              Math.min(
                                                100,
                                                Number.parseInt(e.target.value, 10) || 1
                                              )
                                            ),
                                          }
                                        : s
                                    ),
                                  }))
                                }
                                className="mt-1 h-[36px] w-full rounded-[8px] border border-[#e0e0e0] px-2.5 text-[14px] tabular-nums"
                              />
                            )}
                          </div>
                          <div className="col-span-5 sm:col-span-3">
                            <label className="block text-[11px] text-[#7a7a7a]">
                              Extra ₹/pax
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={slot.extraDishRate}
                              onChange={(e) =>
                                updatePackage(activePkgIndex, (p) => ({
                                  ...p,
                                  slots: p.slots.map((s, i) =>
                                    i === slotIdx
                                      ? {
                                          ...s,
                                          extraDishRate: Math.max(
                                            0,
                                            Number.parseInt(e.target.value, 10) || 0
                                          ),
                                        }
                                      : s
                                  ),
                                }))
                              }
                              className="mt-1 h-[36px] w-full rounded-[8px] border border-[#e0e0e0] px-2.5 text-[14px] tabular-nums"
                            />
                          </div>
                          <div className="col-span-2 sm:col-span-1 flex justify-end">
                            <button
                              type="button"
                              disabled={activePkg.slots.length <= 1}
                              onClick={() =>
                                updatePackage(activePkgIndex, (p) => ({
                                  ...p,
                                  slots: p.slots.filter((_, i) => i !== slotIdx),
                                }))
                              }
                              aria-label="Remove slot"
                              className="flex h-[36px] w-[36px] items-center justify-center text-[#7a7a7a] hover:text-[#1d1d1f] disabled:opacity-30 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <input
                          type="text"
                          placeholder="Customer prompt (optional)"
                          value={slot.helperText ?? ''}
                          onChange={(e) =>
                            updatePackage(activePkgIndex, (p) => ({
                              ...p,
                              slots: p.slots.map((s, i) =>
                                i === slotIdx
                                  ? { ...s, helperText: e.target.value }
                                  : s
                              ),
                            }))
                          }
                          className="h-[34px] w-full rounded-[8px] border border-[#f0f0f0] bg-[#fafafc] px-2.5 text-[13px] text-[#333333]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* STEP 4: Dishes & Bulk/Box Catalog */}
      {step === 4 && (
        <section className="py-5 sm:py-7">
          <div className="mx-auto max-w-[1160px] px-4 space-y-4">
            {business.catalogType === 'hybrid' && (
              <div className="inline-flex rounded-full border border-[#e0e0e0] bg-white p-1">
                <button
                  type="button"
                  onClick={() => setMenuSubTab('dishes')}
                  className={`h-[34px] rounded-full px-4 text-[13px] cursor-pointer ${
                    menuSubTab === 'dishes'
                      ? 'bg-[#1d1d1f] font-medium text-white'
                      : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                  }`}
                >
                  Per-Plate Dishes ({business.dishes.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMenuSubTab('bulk')}
                  className={`h-[34px] rounded-full px-4 text-[13px] cursor-pointer ${
                    menuSubTab === 'bulk'
                      ? 'bg-[#1d1d1f] font-medium text-white'
                      : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                  }`}
                >
                  Bulk / KG / Boxes ({(business.bulkItems ?? []).length})
                </button>
              </div>
            )}

            {(business.catalogType === 'bulk' ||
              (business.catalogType === 'hybrid' && menuSubTab === 'bulk')) ? (
              <>
                <form
                  onSubmit={handleAddBulkItem}
                  className="rounded-[18px] border border-[#e0e0e0] bg-white p-4 space-y-3"
                >
                  <p className="text-[13px] font-semibold text-[#1d1d1f]">
                    Add Menu Item / Direct Rate ({(business.bulkItems ?? []).length}/{MAX_BULK_ITEMS})
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                    <input
                      type="text"
                      required
                      maxLength={80}
                      placeholder="Item name (e.g. Butter Chicken, बटर चिकन)"
                      value={newBulkName}
                      onChange={(e) => setNewBulkName(e.target.value)}
                      className="sm:col-span-4 h-[40px] rounded-[10px] border border-[#e0e0e0] px-3 text-[14px]"
                    />
                    <input
                      type="text"
                      maxLength={48}
                      placeholder="Category (e.g. Main Course, स्टार्टर)"
                      value={newBulkCategory}
                      onChange={(e) => setNewBulkCategory(e.target.value)}
                      className="sm:col-span-3 h-[40px] rounded-[10px] border border-[#e0e0e0] px-3 text-[13px]"
                    />
                    <select
                      value={newBulkDiet}
                      onChange={(e) => setNewBulkDiet(e.target.value as DishDiet)}
                      className="sm:col-span-2 h-[40px] rounded-[10px] border border-[#e0e0e0] bg-white px-2.5 text-[13px]"
                    >
                      <option value="veg">Veg</option>
                      <option value="non-veg">Non-Veg</option>
                      <option value="egg">Egg</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      placeholder="₹ Rate (0 if MRP/variants)"
                      value={newBulkRate}
                      onChange={(e) => setNewBulkRate(e.target.value)}
                      className="sm:col-span-3 h-[40px] rounded-[10px] border border-[#e0e0e0] px-3 text-[14px] tabular-nums"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                    <input
                      type="text"
                      maxLength={240}
                      placeholder="Variants (optional): Half:130, Full:250 or 250g:140, 500g:250, 1kg:550"
                      value={newBulkVariantsText}
                      onChange={(e) => setNewBulkVariantsText(e.target.value)}
                      className="sm:col-span-8 h-[38px] rounded-[10px] border border-[#e0e0e0] px-3 text-[13px]"
                    />
                    <input
                      type="text"
                      maxLength={24}
                      placeholder="Price label (e.g. MRP)"
                      value={newBulkPriceLabel}
                      onChange={(e) => setNewBulkPriceLabel(e.target.value)}
                      className="sm:col-span-4 h-[38px] rounded-[10px] border border-[#e0e0e0] px-3 text-[13px]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-12">
                    <input
                      type="text"
                      maxLength={24}
                      placeholder="Unit (plate, kg, box, pc)"
                      value={newBulkUnit}
                      onChange={(e) => setNewBulkUnit(e.target.value)}
                      className="sm:col-span-2 h-[38px] rounded-[10px] border border-[#e0e0e0] px-3 text-[13px]"
                    />
                    <input
                      type="number"
                      step="0.25"
                      min="0.25"
                      placeholder="Min qty"
                      value={newBulkMinQty}
                      onChange={(e) => setNewBulkMinQty(e.target.value)}
                      className="sm:col-span-2 h-[38px] rounded-[10px] border border-[#e0e0e0] px-3 text-[13px] tabular-nums"
                    />
                    <input
                      type="number"
                      step="0.25"
                      min="0.25"
                      placeholder="Step"
                      value={newBulkStep}
                      onChange={(e) => setNewBulkStep(e.target.value)}
                      className="sm:col-span-2 h-[38px] rounded-[10px] border border-[#e0e0e0] px-3 text-[13px] tabular-nums"
                    />
                    <input
                      type="text"
                      maxLength={60}
                      placeholder="Serves hint (optional)"
                      value={newBulkServes}
                      onChange={(e) => setNewBulkServes(e.target.value)}
                      className="col-span-2 sm:col-span-3 h-[38px] rounded-[10px] border border-[#e0e0e0] px-3 text-[13px]"
                    />
                    <input
                      type="text"
                      maxLength={120}
                      placeholder="Note (optional)"
                      value={newBulkNote}
                      onChange={(e) => setNewBulkNote(e.target.value)}
                      className="col-span-2 sm:col-span-3 h-[38px] rounded-[10px] border border-[#e0e0e0] px-3 text-[13px]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    {newBulkDiet === 'veg' ? (
                      <div className="inline-flex items-center gap-2 text-[13px] text-[#333333]">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newBulkJain}
                            onChange={(e) => setNewBulkJain(e.target.checked)}
                            className="h-4 w-4 accent-[#0066cc]"
                          />
                          <span>{dietOptionLabel} available</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setStep(8)}
                          className="text-[11.5px] font-medium text-[#0066cc] hover:underline cursor-pointer"
                        >
                          Rename
                        </button>
                      </div>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      disabled={(business.bulkItems ?? []).length >= MAX_BULK_ITEMS}
                      className="sa-press inline-flex h-[38px] items-center gap-1 rounded-full bg-[#0066cc] px-4 text-[13px] text-white whitespace-nowrap cursor-pointer disabled:opacity-45"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Item</span>
                    </button>
                    {!portalMode && (
                      <button
                        type="button"
                        onClick={() => setTentImporterOpen(true)}
                        className="sa-press inline-flex h-[38px] items-center gap-1.5 rounded-full border border-[#167c3b]/30 bg-[#e8f7ee] px-3.5 text-[13px] font-medium text-[#167c3b] hover:bg-[#d7f0e1] whitespace-nowrap cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>AI Tent &amp; Decor Importer</span>
                      </button>
                    )}
                  </div>
                </form>

                <div className="overflow-hidden rounded-[18px] border border-[#e0e0e0] bg-white">
                  {(business.bulkItems ?? []).length === 0 ? (
                    <div className="px-4 py-8 text-center text-[13px] text-[#7a7a7a]">
                      No bulk or meal-box items yet. Add items above (e.g. Biryani by kg, Curries by tray, Corporate Meal Boxes).
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#f0f0f0]">
                      {(business.bulkItems ?? []).map((item) => {
                        const isEditing = editingBulkId === item.id;
                        const updateThisBulk = (patch: Partial<BulkCatalogItem>) => {
                          onChange({
                            ...business,
                            bulkItems: (business.bulkItems ?? []).map((b) =>
                              b.id === item.id ? { ...b, ...patch } : b
                            ),
                          });
                        };

                        if (isEditing) {
                          return (
                            <li key={item.id} className="bg-[#fafafc] p-3.5 space-y-2.5">
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                                <input
                                  type="text"
                                  maxLength={80}
                                  value={item.name}
                                  onChange={(e) =>
                                    updateThisBulk({ name: e.target.value })
                                  }
                                  className="sm:col-span-4 h-[38px] rounded-[9px] border border-[#e0e0e0] bg-white px-3 text-[14px]"
                                />
                                <input
                                  type="text"
                                  maxLength={48}
                                  value={item.category}
                                  onChange={(e) =>
                                    updateThisBulk({ category: e.target.value })
                                  }
                                  className="sm:col-span-3 h-[38px] rounded-[9px] border border-[#e0e0e0] bg-white px-3 text-[13px]"
                                />
                                <input
                                  type="text"
                                  maxLength={24}
                                  value={item.unitLabel}
                                  onChange={(e) =>
                                    updateThisBulk({ unitLabel: e.target.value })
                                  }
                                  className="sm:col-span-2 h-[38px] rounded-[9px] border border-[#e0e0e0] bg-white px-2.5 text-[13px]"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  value={item.rate}
                                  onChange={(e) =>
                                    updateThisBulk({
                                      rate: Math.max(
                                        0,
                                        Number.parseInt(e.target.value, 10) || 0
                                      ),
                                    })
                                  }
                                  className="sm:col-span-3 h-[38px] rounded-[9px] border border-[#e0e0e0] bg-white px-3 text-[14px] tabular-nums"
                                />
                              </div>

                              {/* Inline Variants & Price Label editor */}
                              <div className="space-y-2 rounded-[10px] border border-[#ececef] bg-white p-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11.5px] font-semibold text-[#6e6e73]">
                                    Variants (Half / Full, 250g / 500g / 1kg) & Price Label
                                  </span>
                                  {(item.variants?.length ?? 0) < 6 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateThisBulk({
                                          variants: [
                                            ...(item.variants ?? []),
                                            {
                                              id: `v-${Date.now().toString(36).slice(-4)}`,
                                              label: 'Half',
                                              rate: 0,
                                            },
                                          ],
                                        })
                                      }
                                      className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#0066cc] hover:underline cursor-pointer"
                                    >
                                      <Plus className="h-3 w-3" aria-hidden="true" />
                                      <span>Add Variant</span>
                                    </button>
                                  )}
                                </div>
                                {(item.variants ?? []).length > 0 && (
                                  <div className="space-y-1.5">
                                    {(item.variants ?? []).map((v, vIdx) => (
                                      <div key={v.id} className="flex items-center gap-1.5">
                                        <input
                                          type="text"
                                          maxLength={32}
                                          placeholder="Label (Half / Full)"
                                          value={v.label}
                                          onChange={(e) => {
                                            const next = [...(item.variants ?? [])];
                                            next[vIdx] = { ...v, label: e.target.value };
                                            updateThisBulk({ variants: next });
                                          }}
                                          className="h-[32px] min-w-0 flex-1 rounded-[7px] border border-[#e0e0e0] px-2 text-[12.5px]"
                                        />
                                        <input
                                          type="number"
                                          min={0}
                                          placeholder="₹"
                                          value={v.rate}
                                          onChange={(e) => {
                                            const next = [...(item.variants ?? [])];
                                            next[vIdx] = {
                                              ...v,
                                              rate: Math.max(0, Number.parseInt(e.target.value, 10) || 0),
                                            };
                                            updateThisBulk({ variants: next });
                                          }}
                                          className="h-[32px] w-[76px] rounded-[7px] border border-[#e0e0e0] px-2 text-[12.5px] tabular-nums"
                                        />
                                        <input
                                          type="text"
                                          maxLength={24}
                                          placeholder="MRP"
                                          value={v.priceLabel ?? ''}
                                          onChange={(e) => {
                                            const next = [...(item.variants ?? [])];
                                            next[vIdx] = {
                                              ...v,
                                              priceLabel: e.target.value || undefined,
                                            };
                                            updateThisBulk({ variants: next });
                                          }}
                                          className="h-[32px] w-[72px] rounded-[7px] border border-[#e0e0e0] px-2 text-[12px]"
                                        />
                                        <button
                                          type="button"
                                          aria-label="Remove variant"
                                          onClick={() =>
                                            updateThisBulk({
                                              variants: (item.variants ?? []).filter(
                                                (_, i) => i !== vIdx
                                              ),
                                            })
                                          }
                                          className="flex h-[32px] w-[28px] shrink-0 items-center justify-center rounded-[6px] text-[#7a7a7a] hover:text-[#b42318] cursor-pointer"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                                <input
                                  type="text"
                                  maxLength={24}
                                  placeholder="Item price label (e.g. MRP — leave blank for numeric ₹ rate)"
                                  value={item.priceLabel ?? ''}
                                  onChange={(e) =>
                                    updateThisBulk({
                                      priceLabel: e.target.value || undefined,
                                    })
                                  }
                                  className="h-[32px] w-full rounded-[7px] border border-[#e0e0e0] px-2.5 text-[12.5px]"
                                />
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="number"
                                    step="0.25"
                                    min="0.25"
                                    aria-label="Min qty"
                                    placeholder="Min"
                                    value={item.minQty ?? 1}
                                    onChange={(e) =>
                                      updateThisBulk({
                                        minQty: Math.max(
                                          0.25,
                                          Number.parseFloat(e.target.value) || 1
                                        ),
                                      })
                                    }
                                    className="h-[34px] w-[76px] rounded-[8px] border border-[#e0e0e0] bg-white px-2 text-[13px] tabular-nums"
                                  />
                                  <input
                                    type="number"
                                    step="0.25"
                                    min="0.25"
                                    aria-label="Step"
                                    placeholder="Step"
                                    value={item.step ?? 1}
                                    onChange={(e) =>
                                      updateThisBulk({
                                        step: Math.max(
                                          0.25,
                                          Number.parseFloat(e.target.value) || 1
                                        ),
                                      })
                                    }
                                    className="h-[34px] w-[76px] rounded-[8px] border border-[#e0e0e0] bg-white px-2 text-[13px] tabular-nums"
                                  />
                                  <input
                                    type="text"
                                    maxLength={60}
                                    placeholder="Serves hint"
                                    value={item.servesHint ?? ''}
                                    onChange={(e) =>
                                      updateThisBulk({
                                        servesHint: e.target.value || undefined,
                                      })
                                    }
                                    className="h-[34px] w-[140px] rounded-[8px] border border-[#e0e0e0] bg-white px-2.5 text-[13px]"
                                  />
                                  <input
                                    type="text"
                                    maxLength={60}
                                    placeholder="Capacity fit (e.g. 200 guests)"
                                    value={item.capacityHint ?? ''}
                                    onChange={(e) =>
                                      updateThisBulk({
                                        capacityHint: e.target.value || undefined,
                                      })
                                    }
                                    className="h-[34px] w-[180px] rounded-[8px] border border-[#e0e0e0] bg-white px-2.5 text-[13px]"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setEditingBulkId(null)}
                                  className="sa-press inline-flex h-[34px] items-center gap-1 rounded-full bg-[#1d1d1f] px-3.5 text-[12px] font-medium text-white cursor-pointer"
                                >
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Done</span>
                                </button>
                              </div>
                            </li>
                          );
                        }

                        const summaryRate =
                          item.variants && item.variants.length > 0
                            ? item.variants
                                .map((v) =>
                                  v.priceLabel && v.rate === 0
                                    ? `${v.label} ${v.priceLabel}`
                                    : `${v.label} ₹${v.rate}`
                                )
                                .join(' / ')
                            : item.priceLabel && item.rate === 0
                              ? item.priceLabel
                              : `₹${item.rate}/${item.unitLabel}`;

                        return (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-3 px-4 py-2.5"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[14px] font-semibold text-[#1d1d1f]">
                                {item.name}
                              </p>
                              <p className="truncate text-[12px] text-[#7a7a7a] tabular-nums">
                                {item.category} · {summaryRate}
                                {item.minQty && item.minQty > 1
                                  ? ` · min ${item.minQty} ${item.unitLabel}`
                                  : ''}
                                {item.servesHint ? ` · ${item.servesHint}` : ''}
                                {' · '}
                                <span className="capitalize">{item.diet}</span>
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingBulkId(item.id)}
                                aria-label={`Edit ${item.name}`}
                                className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#7a7a7a] hover:bg-[#f5f5f7] hover:text-[#0066cc] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onChange({
                                    ...business,
                                    bulkItems: (business.bulkItems ?? []).filter(
                                      (b) => b.id !== item.id
                                    ),
                                  })
                                }
                                aria-label={`Delete ${item.name}`}
                                className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#7a7a7a] hover:bg-[#f5f5f7] hover:text-[#b42318] cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </>
            ) : (
              <>
            <form
              onSubmit={handleAddDish}
              className="rounded-[18px] border border-[#e0e0e0] bg-white p-4 space-y-3"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <input
                  type="text"
                  required
                  placeholder="Dish name"
                  value={newDishName}
                  onChange={(e) => setNewDishName(e.target.value)}
                  className="sm:col-span-4 h-[40px] rounded-[10px] border border-[#e0e0e0] px-3 text-[14px]"
                />
                <select
                  value={newDishCategory}
                  onChange={(e) => setNewDishCategory(e.target.value)}
                  className="sm:col-span-3 h-[40px] rounded-[10px] border border-[#e0e0e0] bg-white px-2.5 text-[13px]"
                >
                  {allCategoryOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  value={newDishDiet}
                  onChange={(e) => setNewDishDiet(e.target.value as DishDiet)}
                  className="sm:col-span-2 h-[40px] rounded-[10px] border border-[#e0e0e0] bg-white px-2.5 text-[13px]"
                >
                  <option value="veg">Veg</option>
                  <option value="non-veg">Non-Veg</option>
                  <option value="egg">Egg</option>
                </select>
                <input
                  type="number"
                  min={0}
                  placeholder="+₹/pax"
                  value={newDishPremium}
                  onChange={(e) => setNewDishPremium(e.target.value)}
                  className="sm:col-span-3 h-[40px] rounded-[10px] border border-[#e0e0e0] px-3 text-[14px] tabular-nums"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-1 flex-wrap items-center gap-3">
                  <input
                    type="text"
                    placeholder="Short note (optional)"
                    value={newDishNote}
                    onChange={(e) => setNewDishNote(e.target.value)}
                    className="h-[38px] flex-1 min-w-[180px] rounded-[10px] border border-[#e0e0e0] px-3 text-[13px]"
                  />
                  {newDishDiet === 'veg' && (
                    <div className="inline-flex items-center gap-2 text-[13px] text-[#333333] whitespace-nowrap">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newDishJain}
                          onChange={(e) => setNewDishJain(e.target.checked)}
                          className="h-4 w-4 accent-[#0066cc]"
                        />
                        <span>{dietOptionLabel}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setStep(8)}
                        className="text-[11.5px] font-medium text-[#0066cc] hover:underline cursor-pointer"
                      >
                        Rename
                      </button>
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={business.dishes.length >= MAX_DISHES}
                  className="sa-press inline-flex h-[38px] items-center gap-1 rounded-full bg-[#0066cc] px-4 text-[13px] text-white whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {business.dishes.length >= MAX_DISHES
                      ? `Limit (${MAX_DISHES})`
                      : 'Add Dish'}
                  </span>
                </button>
              </div>

              {business.packages.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[11.5px] text-[#7a7a7a]">
                    Tiers (blank = all):
                  </span>
                  {business.packages.map((pkg) => {
                    const active = newDishPackageIds.includes(pkg.id);
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() =>
                          setNewDishPackageIds((prev) =>
                            prev.includes(pkg.id)
                              ? prev.filter((id) => id !== pkg.id)
                              : [...prev, pkg.id]
                          )
                        }
                        className={`h-[26px] rounded-full px-2.5 text-[11.5px] cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#0066cc] font-medium text-white'
                            : 'border border-[#d8d8dd] bg-[#fafafc] text-[#4a4a4f] hover:bg-[#f0f0f5]'
                        }`}
                      >
                        {pkg.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </form>

            {/* Filter Bar + Dedicated Dish Importer */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-[240px]">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a7a7a]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  placeholder="Filter dishes..."
                  value={dishSearch}
                  onChange={(e) => {
                    setDishSearch(e.target.value);
                    setVisibleDishCount(DISH_PAGE_SIZE);
                  }}
                  className="h-[38px] w-full rounded-full border border-black/[0.08] bg-white pl-9 pr-3.5 text-[14px]"
                />
              </div>

              <button
                type="button"
                onClick={() => setDishImporterOpen(true)}
                className="sa-press inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[#0066cc]/30 bg-[#f0f7ff] px-3.5 text-[13px] font-medium text-[#0066cc] hover:bg-[#e3f0ff] whitespace-nowrap cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Import Dishes</span>
              </button>

              {!portalMode && (
                <button
                  type="button"
                  onClick={() => setImageImporterOpen(true)}
                  className="sa-press inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[#167c3b]/30 bg-[#e8f7ee] px-3.5 text-[13px] font-medium text-[#167c3b] hover:bg-[#d7f0e1] whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>AI Image Importer</span>
                </button>
              )}

              {dishImportSummary && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f7ee] px-3 py-1 text-[12px] font-medium text-[#167c3b]">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{dishImportSummary}</span>
                </span>
              )}

              <div className="flex w-full sm:w-auto sm:flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    setDishCategoryFilter('all');
                    setVisibleDishCount(DISH_PAGE_SIZE);
                  }}
                  className={`sa-press h-[34px] shrink-0 rounded-full px-3.5 text-[12px] whitespace-nowrap cursor-pointer ${
                    dishCategoryFilter === 'all'
                      ? 'bg-[#1d1d1f] text-white font-semibold'
                      : 'border border-[#e0e0e0] bg-white text-[#333333]'
                  }`}
                >
                  All ({business.dishes.length.toLocaleString()}/{MAX_DISHES.toLocaleString()})
                </button>
                {allCategoryOptions.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setDishCategoryFilter(cat.id);
                      setVisibleDishCount(DISH_PAGE_SIZE);
                    }}
                    className={`sa-press h-[34px] shrink-0 rounded-full px-3.5 text-[12px] whitespace-nowrap cursor-pointer ${
                      dishCategoryFilter === cat.id
                        ? 'bg-[#1d1d1f] text-white font-semibold'
                        : 'border border-[#e0e0e0] bg-white text-[#333333]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Dish List with Inline Edit */}
            <div className="overflow-hidden rounded-[18px] border border-[#e0e0e0] bg-white">
              <ul className="divide-y divide-[#f0f0f0]">
                {filteredDishes.slice(0, visibleDishCount).map((dish) => {
                  const isEditing = editingDishId === dish.id;
                  const updateThisDish = (patch: Partial<DishItem>) => {
                    onChange({
                      ...business,
                      dishes: business.dishes.map((d) =>
                        d.id === dish.id ? { ...d, ...patch } : d
                      ),
                    });
                  };

                  if (isEditing) {
                    return (
                      <li key={dish.id} className="bg-[#fafafc] p-3.5 space-y-2.5">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                          <input
                            type="text"
                            maxLength={80}
                            aria-label="Edit dish name"
                            value={dish.name}
                            onChange={(e) =>
                              updateThisDish({ name: e.target.value })
                            }
                            className="sm:col-span-4 h-[38px] rounded-[9px] border border-[#e0e0e0] bg-white px-3 text-[14px]"
                          />
                          <select
                            aria-label="Edit dish category"
                            value={dish.categoryId}
                            onChange={(e) =>
                              updateThisDish({ categoryId: e.target.value })
                            }
                            className="sm:col-span-3 h-[38px] rounded-[9px] border border-[#e0e0e0] bg-white px-2.5 text-[13px]"
                          >
                            {allCategoryOptions.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Edit dish diet"
                            value={dish.diet}
                            onChange={(e) => {
                              const nextDiet = e.target.value as DishDiet;
                              updateThisDish({
                                diet: nextDiet,
                                jainAvailable:
                                  nextDiet === 'veg' ? dish.jainAvailable : false,
                              });
                            }}
                            className="sm:col-span-2 h-[38px] rounded-[9px] border border-[#e0e0e0] bg-white px-2.5 text-[13px]"
                          >
                            <option value="veg">Veg</option>
                            <option value="non-veg">Non-Veg</option>
                            <option value="egg">Egg</option>
                          </select>
                          <input
                            type="number"
                            min={0}
                            aria-label="Edit premium rate per person"
                            placeholder="+₹/pax"
                            value={dish.premiumUpgradePerGuest ?? ''}
                            onChange={(e) => {
                              const parsed = Number.parseInt(e.target.value, 10);
                              updateThisDish({
                                premiumUpgradePerGuest:
                                  Number.isFinite(parsed) && parsed > 0
                                    ? parsed
                                    : undefined,
                              });
                            }}
                            className="sm:col-span-3 h-[38px] rounded-[9px] border border-[#e0e0e0] bg-white px-3 text-[14px] tabular-nums"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-1 flex-wrap items-center gap-3">
                            <input
                              type="text"
                              maxLength={140}
                              aria-label="Edit dish note"
                              placeholder="Short note (optional)"
                              value={dish.note ?? ''}
                              onChange={(e) =>
                                updateThisDish({
                                  note: e.target.value || undefined,
                                })
                              }
                              className="h-[36px] flex-1 min-w-[180px] rounded-[9px] border border-[#e0e0e0] bg-white px-3 text-[13px]"
                            />
                            {dish.diet === 'veg' && (
                              <label className="inline-flex items-center gap-1.5 text-[13px] text-[#333333] whitespace-nowrap cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={dish.jainAvailable}
                                  onChange={(e) =>
                                    updateThisDish({
                                      jainAvailable: e.target.checked,
                                    })
                                  }
                                  className="h-4 w-4 accent-[#0066cc]"
                                />
                                <span>{dietOptionLabel}</span>
                              </label>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => setEditingDishId(null)}
                            className="sa-press inline-flex h-[34px] items-center gap-1 rounded-full bg-[#1d1d1f] px-3.5 text-[12px] font-medium text-white cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Done</span>
                          </button>
                        </div>

                        <UnifiedImageInput
                          label="Dish Photo (optional)"
                          value={dish.imageUrl ?? ''}
                          onChange={(url) =>
                            updateThisDish({ imageUrl: url || undefined })
                          }
                        />

                        {business.packages.length > 1 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <span className="text-[11.5px] text-[#7a7a7a]">
                              Tiers (blank = all):
                            </span>
                            {business.packages.map((pkg) => {
                              const currentIds = dish.packageIds ?? [];
                              const active = currentIds.includes(pkg.id);
                              return (
                                <button
                                  key={pkg.id}
                                  type="button"
                                  onClick={() => {
                                    const nextIds = active
                                      ? currentIds.filter((id) => id !== pkg.id)
                                      : [...currentIds, pkg.id];
                                    updateThisDish({
                                      packageIds:
                                        nextIds.length > 0 ? nextIds : undefined,
                                    });
                                  }}
                                  className={`h-[26px] rounded-full px-2.5 text-[11.5px] cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-[#0066cc] font-medium text-white'
                                      : 'border border-[#d8d8dd] bg-white text-[#4a4a4f] hover:bg-[#f0f0f5]'
                                  }`}
                                >
                                  {pkg.name}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </li>
                    );
                  }

                  const lockedPkgNames =
                    dish.packageIds && dish.packageIds.length > 0
                      ? dish.packageIds
                          .map((pid) => business.packages.find((p) => p.id === pid)?.name)
                          .filter(Boolean)
                          .join(', ')
                      : '';

                  return (
                    <li
                      key={dish.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-[#1d1d1f]">
                          {dish.name}
                        </p>
                        <p className="truncate text-[12px] text-[#7a7a7a]">
                          {allCategoryOptions.find((c) => c.id === dish.categoryId)
                            ?.label ?? dish.categoryId}
                          {' · '}
                          <span className="capitalize">{dish.diet}</span>
                          {dish.jainAvailable ? ` · ${dietOptionLabel}` : ''}
                          {lockedPkgNames ? ` · Only: ${lockedPkgNames}` : ''}
                          {dish.premiumUpgradePerGuest
                            ? ` · +₹${dish.premiumUpgradePerGuest}/pax`
                            : ''}
                          {dish.note ? ` · ${dish.note}` : ''}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingDishId(dish.id)}
                          aria-label={`Edit ${dish.name}`}
                          className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#7a7a7a] hover:bg-[#f5f5f7] hover:text-[#0066cc] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              ...business,
                              dishes: business.dishes.filter(
                                (d) => d.id !== dish.id
                              ),
                            })
                          }
                          aria-label={`Delete ${dish.name}`}
                          className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#7a7a7a] hover:bg-[#f5f5f7] hover:text-[#b42318] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {filteredDishes.length > visibleDishCount && (
                <div className="flex items-center justify-between gap-2 border-t border-[#f0f0f0] bg-[#fafafc] px-4 py-2.5 text-[12.5px] text-[#6e6e73]">
                  <span className="tabular-nums">
                    Showing {visibleDishCount.toLocaleString()} of {filteredDishes.length.toLocaleString()} dishes
                  </span>
                  <button
                    type="button"
                    onClick={() => setVisibleDishCount((prev) => prev + DISH_PAGE_SIZE)}
                    className="rounded-full border border-[#d2d2d7] bg-white px-3 py-1 text-[12px] font-medium text-[#1d1d1f] hover:bg-[#f2f2f7] cursor-pointer"
                  >
                    Show {Math.min(DISH_PAGE_SIZE, filteredDishes.length - visibleDishCount)} more
                  </button>
                </div>
              )}
            </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* STEP 5: Add-Ons */}
      {step === 5 && (
        <section className="py-5 sm:py-7">
          <div className="mx-auto max-w-[820px] px-4 space-y-4">
            <form
              onSubmit={handleAddAddOn}
              className="rounded-[18px] border border-[#e0e0e0] bg-white p-4 space-y-2.5"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <select
                  value={newAddOnType}
                  onChange={(e) => setNewAddOnType(e.target.value as AddOnType)}
                  className="sm:col-span-3 h-[40px] rounded-[10px] border border-[#e0e0e0] bg-white px-2.5 text-[13px]"
                >
                  <option value="flat">Flat Fee</option>
                  <option value="per-guest">Per Guest</option>
                  <option value="unit">Per Unit</option>
                  <option value="quote">Quote on Call</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Add-on name"
                  value={newAddOnName}
                  onChange={(e) => setNewAddOnName(e.target.value)}
                  className="sm:col-span-5 h-[40px] rounded-[10px] border border-[#e0e0e0] px-3 text-[14px]"
                />
                {newAddOnType !== 'quote' && (
                  <input
                    type="number"
                    min={0}
                    required
                    placeholder="₹ Rate"
                    value={newAddOnRate}
                    onChange={(e) => setNewAddOnRate(e.target.value)}
                    className="sm:col-span-2 h-[40px] rounded-[10px] border border-[#e0e0e0] px-2.5 text-[14px] tabular-nums"
                  />
                )}
                {newAddOnType === 'unit' && (
                  <input
                    type="text"
                    placeholder="Unit"
                    value={newAddOnUnitLabel}
                    onChange={(e) => setNewAddOnUnitLabel(e.target.value)}
                    className="sm:col-span-2 h-[40px] rounded-[10px] border border-[#e0e0e0] px-2.5 text-[13px]"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  placeholder="Short detail (optional)"
                  value={newAddOnDetail}
                  onChange={(e) => setNewAddOnDetail(e.target.value)}
                  className="h-[38px] flex-1 min-w-[180px] rounded-[10px] border border-[#e0e0e0] px-3 text-[13px]"
                />
                <button
                  type="submit"
                  disabled={business.addOns.length >= MAX_ADDONS}
                  className="sa-press inline-flex h-[38px] items-center gap-1 rounded-full bg-[#0066cc] px-4 text-[13px] text-white whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {business.addOns.length >= MAX_ADDONS
                      ? `Limit (${MAX_ADDONS})`
                      : `Add (${business.addOns.length}/${MAX_ADDONS})`}
                  </span>
                </button>
              </div>
            </form>

            <div className="overflow-hidden rounded-[18px] border border-[#e0e0e0] bg-white">
              <ul className="divide-y divide-[#f0f0f0]">
                {business.addOns.map((item) => {
                  const isEditing = editingAddOnId === item.id;
                  const updateThisAddOn = (patch: Partial<AddOnItem>) => {
                    onChange({
                      ...business,
                      addOns: business.addOns.map((a) =>
                        a.id === item.id ? { ...a, ...patch } : a
                      ),
                    });
                  };

                  if (isEditing) {
                    return (
                      <li key={item.id} className="bg-[#fafafc] p-3.5 space-y-2.5">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                          <select
                            aria-label="Edit add-on type"
                            value={item.type}
                            onChange={(e) => {
                              const nextType = e.target.value as AddOnType;
                              updateThisAddOn({
                                type: nextType,
                                ...(nextType === 'quote'
                                  ? { rate: undefined }
                                  : { rate: item.rate ?? 0 }),
                                ...(nextType === 'unit'
                                  ? {
                                      unitLabel: item.unitLabel || 'unit',
                                      maxQuantity: item.maxQuantity ?? 50,
                                    }
                                  : {}),
                              });
                            }}
                            className="sm:col-span-3 h-[38px] rounded-[9px] border border-[#e0e0e0] bg-white px-2.5 text-[13px]"
                          >
                            <option value="flat">Flat Fee</option>
                            <option value="per-guest">Per Guest</option>
                            <option value="unit">Per Unit</option>
                            <option value="quote">Quote on Call</option>
                          </select>
                          <input
                            type="text"
                            maxLength={80}
                            aria-label="Edit add-on name"
                            value={item.name}
                            onChange={(e) =>
                              updateThisAddOn({ name: e.target.value })
                            }
                            className="sm:col-span-5 h-[38px] rounded-[9px] border border-[#e0e0e0] bg-white px-3 text-[14px]"
                          />
                          {item.type !== 'quote' && (
                            <input
                              type="number"
                              min={0}
                              aria-label="Edit add-on rate"
                              value={item.rate ?? 0}
                              onChange={(e) => {
                                const parsed = Number.parseInt(
                                  e.target.value,
                                  10
                                );
                                updateThisAddOn({
                                  rate:
                                    Number.isFinite(parsed) && parsed >= 0
                                      ? parsed
                                      : 0,
                                });
                              }}
                              className="sm:col-span-2 h-[38px] rounded-[9px] border border-[#e0e0e0] bg-white px-2.5 text-[14px] tabular-nums"
                            />
                          )}
                          {item.type === 'unit' && (
                            <input
                              type="text"
                              maxLength={24}
                              aria-label="Edit add-on unit label"
                              value={item.unitLabel ?? 'unit'}
                              onChange={(e) =>
                                updateThisAddOn({ unitLabel: e.target.value })
                              }
                              className="sm:col-span-2 h-[38px] rounded-[9px] border border-[#e0e0e0] bg-white px-2.5 text-[13px]"
                            />
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            maxLength={140}
                            aria-label="Edit add-on detail"
                            placeholder="Short detail (optional)"
                            value={item.detail ?? ''}
                            onChange={(e) =>
                              updateThisAddOn({ detail: e.target.value })
                            }
                            className="h-[36px] flex-1 min-w-[180px] rounded-[9px] border border-[#e0e0e0] bg-white px-3 text-[13px]"
                          />
                          <button
                            type="button"
                            onClick={() => setEditingAddOnId(null)}
                            className="sa-press inline-flex h-[34px] items-center gap-1 rounded-full bg-[#1d1d1f] px-3.5 text-[12px] font-medium text-white cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Done</span>
                          </button>
                        </div>
                      </li>
                    );
                  }

                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-[#1d1d1f]">
                          {item.name}
                        </p>
                        <p className="truncate text-[12px] text-[#7a7a7a]">
                          {item.type === 'quote'
                            ? 'Quote on call'
                            : item.type === 'per-guest'
                            ? `₹${item.rate ?? 0}/pax`
                            : item.type === 'unit'
                            ? `₹${item.rate ?? 0}/${item.unitLabel ?? 'unit'}`
                            : `₹${item.rate ?? 0} flat`}
                          {item.detail ? ` · ${item.detail}` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingAddOnId(item.id)}
                          aria-label={`Edit ${item.name}`}
                          className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#7a7a7a] hover:bg-[#f5f5f7] hover:text-[#0066cc] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              ...business,
                              addOns: business.addOns.filter(
                                (a) => a.id !== item.id
                              ),
                            })
                          }
                          aria-label={`Remove ${item.name}`}
                          className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#7a7a7a] hover:bg-[#f5f5f7] hover:text-[#b42318] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* STEP 6: Clean Photo-Only Gallery */}
      {step === 6 && (
        <>
          <GalleryEditorSection
            photos={business.gallery}
            loadingGallery={loadingGallery}
            galleryLoadError={galleryLoadError}
            onRetryHydrateGallery={() => void retryHydrateGallery()}
            onChangePhotos={(nextPhotos) =>
              onChange({
                ...business,
                gallery: nextPhotos,
                galleryCount: nextPhotos.length,
              })
            }
          />

          {isSuperadmin && onDelete && (
            <div className="mx-auto max-w-[960px] px-4 pb-8 pt-2 text-center">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="text-[13px] text-[#7a7a7a] hover:text-[#b42318] cursor-pointer"
                >
                  Delete business
                </button>
              ) : (
                <div className="inline-flex items-center gap-3 rounded-full border border-[#ffd2d2] bg-[#fff5f5] px-4 py-2 text-[13px] text-[#b42318]">
                  <span>Delete {business.brandName}?</span>
                  <button
                    type="button"
                    onClick={() => onDelete(originalSlug)}
                    className="font-semibold underline cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-[#1d1d1f] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* STEP 7: Secondary Quick Link Builder (Manager Portal) */}
      {step === 7 && portalMode && <StaffPrefillBuilder business={business} />}

      {/* STEP 8: Unified Customize, Features, Permissions & Branding */}
      {step === 8 && (
        <section className="py-5 sm:py-7">
          <div className="mx-auto max-w-[820px] px-4 space-y-4">
            {!portalMode && (
              <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 space-y-3">
                <div>
                  <p className="text-[14px] font-semibold text-[#1d1d1f]">
                    Business Type
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#7a7a7a]">
                    Pick Catering or Tent &amp; Decoration — unrelated options auto-collapse so nothing gets in your way.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(
                    [
                      {
                        id: 'catering' as const,
                        title: 'Catering Business',
                        desc: 'Per-plate packages, bulk food, Veg/Jain filters & guest counters',
                      },
                      {
                        id: 'tent-decor' as const,
                        title: 'Tent & Decoration',
                        desc: 'Setup photo slider, decor designs, custom sizes & inquiry form',
                      },
                    ]
                  ).map((opt) => {
                    const active = (business.businessType ?? 'catering') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          if (opt.id === 'tent-decor') {
                            onChange({
                              ...business,
                              businessType: 'tent-decor',
                              catalogType: 'bulk',
                              isPureVeg: false,
                              slipSections: {
                                ...(business.slipSections ?? {}),
                                showDietFilter: false,
                                showGuestCount: false,
                              },
                            });
                            setMenuSubTab('bulk');
                          } else {
                            onChange({
                              ...business,
                              businessType: 'catering',
                            });
                          }
                        }}
                        className={`rounded-[14px] p-3.5 text-left cursor-pointer transition-colors ${
                          active
                            ? 'border-2 border-[#0071e3] bg-white'
                            : 'border border-[#e0e0e0] bg-[#fafafc]'
                        }`}
                      >
                        <p className="text-[14px] font-semibold text-[#1d1d1f]">
                          {opt.title}
                        </p>
                        <p className="mt-1 text-[12px] leading-[1.35] text-[#6e6e73]">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-2.5 border-t border-[#f0f0f0] pt-3.5 sm:grid-cols-2">
                  <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(business.enablePdfSlip)}
                      onChange={(e) =>
                        onChange({ ...business, enablePdfSlip: e.target.checked })
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
                    />
                    <span>
                      <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                        Branded PDF + Slip Code
                      </span>
                      <span className="block text-[11.5px] text-[#6e6e73]">
                        Clients download a branded PDF &amp; send a short code on WhatsApp.
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(business.enableDishImages)}
                      onChange={(e) =>
                        onChange({ ...business, enableDishImages: e.target.checked })
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
                    />
                    <span>
                      <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                        Item &amp; Category Photos
                      </span>
                      <span className="block text-[11.5px] text-[#6e6e73]">
                        Show dish/setup photos on the slip and inside PDFs.
                      </span>
                    </span>
                  </label>

                  {(business.businessType ?? 'catering') !== 'tent-decor' && (
                    <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(business.allowSplitDietGuests)}
                        onChange={(e) =>
                          onChange({ ...business, allowSplitDietGuests: e.target.checked })
                        }
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
                      />
                      <span>
                        <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                          Separate Veg &amp; Non-Veg Guest Count
                        </span>
                        <span className="block text-[11.5px] text-[#6e6e73]">
                          Let clients enter Veg + Non-Veg plates separately.
                        </span>
                      </span>
                    </label>
                  )}

                  {!business.enableMultiFunctionMenus && (
                    <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(business.allowMultiSession)}
                        onChange={(e) =>
                          onChange({ ...business, allowMultiSession: e.target.checked })
                        }
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
                      />
                      <span>
                        <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                          Simple Extra Function Notes
                        </span>
                        <span className="block text-[11.5px] text-[#6e6e73]">
                          Quick Mehendi/Sangeet date &amp; guest note inside Review &amp; Send.
                        </span>
                      </span>
                    </label>
                  )}
                </div>
              </div>
            )}

            {!portalMode && (
              <OptionalModulesEditor
                business={business}
                onChange={onChange}
                isAdmin
              />
            )}

            {!portalMode && (() => {
              const resolvedPerms = resolveManagePermissions(business.managePermissions);
              const permCount = Object.values(resolvedPerms).filter(Boolean).length;
              return (
              <div className="rounded-[18px] border border-[#e0e0e0] bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setPermsOpen((v) => !v)}
                  aria-expanded={permsOpen}
                  className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#fafafc] cursor-pointer"
                >
                  <div>
                    <p className="text-[14px] font-semibold text-[#1d1d1f]">
                      Client /manage Access Control
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#6e6e73]">
                      Choose what the business owner can edit on their own /manage link.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="rounded-full bg-[#f5f5f7] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#1d1d1f]">
                      {permCount} allowed
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#6e6e73] transition-transform ${permsOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </div>
                </button>
                {permsOpen && (
                <div className="border-t border-[#f0f0f0] p-5 pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {(
                    [
                      { key: 'allowDishImages', label: 'Dish & Section Photo Editor' },
                      { key: 'allowPdfMode', label: 'Branded PDF + Menu Code' },
                      { key: 'allowCustomerForm', label: 'Customer Info Form Builder' },
                      { key: 'allowGoogleSheet', label: 'Google Sheet Sync' },
                      { key: 'allowBulkImport', label: 'Bulk Dish Importer' },
                      { key: 'allowPackages', label: 'Packages & Limits' },
                      { key: 'allowAddOns', label: 'Add-Ons & Extras' },
                      { key: 'allowTheme', label: 'Visual Style & Colors' },
                      { key: 'allowGallery', label: 'Photos / Gallery' },
                      { key: 'allowStaffShare', label: 'Share Pre-filled Link' },
                      { key: 'allowMultiFunctionMenus', label: 'Multi-Function Menus' },
                      { key: 'allowTrustProof', label: 'Trust Proof, Maps & Reviews' },
                      { key: 'allowPackageCompare', label: 'Compare & Inline Inclusions' },
                      { key: 'allowEventDays', label: 'Event Days Multiplier' },
                      { key: 'allowThemeSwatches', label: 'Colour / Decor Swatches' },
                      { key: 'allowBookingTerms', label: 'Booking Terms Banner' },
                      { key: 'allowAdvanceUpi', label: 'Advance UPI Token / QR' },
                    ] as const
                  ).map((item) => {
                    const resolvedPerms = resolveManagePermissions(business.managePermissions);
                    const checked = resolvedPerms[item.key];
                    return (
                      <label
                        key={item.key}
                        className="flex items-center gap-2 rounded-[10px] border border-[#ececef] bg-[#fafafc] px-3 py-2 text-[12.5px] font-medium text-[#1d1d1f] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            onChange({
                              ...business,
                              managePermissions: {
                                ...resolvedPerms,
                                [item.key]: e.target.checked,
                              },
                            })
                          }
                          className="h-4 w-4 shrink-0 accent-[#0066cc]"
                        />
                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
                )}
              </div>
              );
            })()}

            <SectionCustomizerCard
              simplified={portalMode}
              showBrandingTextFields={portalMode}
              slipSections={business.slipSections}
              onChange={(nextSections) =>
                onChange({ ...business, slipSections: nextSections })
              }
              previewSurface={resolvedTheme.slipSurface}
              previewInk={resolvedTheme.inkPrimary}
              previewSubInk={resolvedTheme.inkSecondary}
              previewBorder={resolvedTheme.slipBorder}
              previewAccent={resolvedTheme.accent}
              options={{
                brandName: business.brandName,
                city: business.city,
                brandLogoUrl: business.brandLogoUrl,
                headerBrandDisplay: business.headerBrandDisplay,
                headerLogoSize: business.headerLogoSize,
                headerTagline: business.headerTagline,
                headerLinksStyle: business.headerLinksStyle,
                headerCustomButtons: business.headerCustomButtons,
                headerCredentials: business.headerCredentials,
                isPureVeg: business.isPureVeg,
                dietOptionLabel: business.dietOptionLabel,
                defaultGuestCount: business.defaultGuestCount,
                lockMinGuests: business.lockMinGuests,
                slipLanguage: business.slipLanguage,
                whatsappNumber: business.whatsappNumber,
                displayPhone: business.displayPhone,
              }}
              onChangeOptions={(patch) =>
                onChange({
                  ...business,
                  ...(patch.brandName !== undefined
                    ? { brandName: patch.brandName }
                    : {}),
                  ...(patch.city !== undefined ? { city: patch.city } : {}),
                  ...(patch.brandLogoUrl !== undefined
                    ? { brandLogoUrl: patch.brandLogoUrl }
                    : {}),
                  ...(patch.headerBrandDisplay !== undefined
                    ? { headerBrandDisplay: patch.headerBrandDisplay }
                    : {}),
                  ...(patch.headerLogoSize !== undefined
                    ? { headerLogoSize: patch.headerLogoSize }
                    : {}),
                  ...(patch.headerTagline !== undefined
                    ? { headerTagline: patch.headerTagline }
                    : {}),
                  ...(patch.headerLinksStyle !== undefined
                    ? { headerLinksStyle: patch.headerLinksStyle }
                    : {}),
                  ...(patch.headerCustomButtons !== undefined
                    ? { headerCustomButtons: patch.headerCustomButtons }
                    : {}),
                  ...(patch.headerCredentials !== undefined
                    ? { headerCredentials: patch.headerCredentials }
                    : {}),
                  ...(patch.isPureVeg !== undefined
                    ? { isPureVeg: patch.isPureVeg }
                    : {}),
                  ...(patch.dietOptionLabel !== undefined
                    ? { dietOptionLabel: patch.dietOptionLabel }
                    : {}),
                  ...(patch.defaultGuestCount !== undefined
                    ? { defaultGuestCount: patch.defaultGuestCount }
                    : {}),
                  ...(patch.lockMinGuests !== undefined
                    ? { lockMinGuests: patch.lockMinGuests }
                    : {}),
                  ...(patch.slipLanguage !== undefined
                    ? { slipLanguage: patch.slipLanguage }
                    : {}),
                })
              }
            />

            <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 space-y-3">
              <div>
                <p className="text-[14px] font-semibold text-[#1d1d1f]">
                  Profile Cover Banner (optional · ideal for Tent &amp; Decor)
                </p>
                <p className="mt-0.5 text-[12px] text-[#7a7a7a]">
                  Displayed behind the profile header at the top of the page.
                </p>
              </div>
              <UnifiedImageInput
                label="Header Cover Banner URL or Upload"
                value={business.headerBannerUrl ?? ''}
                onChange={(url) =>
                  onChange({ ...business, headerBannerUrl: url })
                }
              />
            </div>

            <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5">
              <CustomInfoFieldsEditor
                formConfig={business.customerFormConfig}
                legacyCustomFields={business.customInfoFields}
                onChange={(nextFormConfig, nextLegacyCustomFields) =>
                  onChange({
                    ...business,
                    customerFormConfig: nextFormConfig,
                    customInfoFields: nextLegacyCustomFields,
                  })
                }
              />
            </div>

            {portalMode && (
              <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-semibold text-[#1d1d1f]">
                      Color Theme &amp; Brand Accent
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#7a7a7a]">
                      Pick a look or match your brand color.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-2 text-[12px] text-[#333333] cursor-pointer">
                      <input
                        type="color"
                        aria-label="Custom brand accent color"
                        value={resolvedTheme.accent}
                        onChange={(e) =>
                          onChange({ ...business, customAccent: e.target.value })
                        }
                        className="h-[28px] w-[32px] cursor-pointer rounded-[6px] border border-[#e0e0e0] bg-white p-0.5"
                      />
                      <span>Accent</span>
                    </label>
                    {business.customAccent && (
                      <button
                        type="button"
                        onClick={() => onChange({ ...business, customAccent: '' })}
                        className="text-[12px] font-medium text-[#0066cc] hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                  {SLIP_THEMES.map((t) => {
                    const active = (business.themePreset ?? 'forest') === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...business,
                            themePreset: t.id,
                            customAccent: '',
                          })
                        }
                        className={`sa-press flex items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-[12px] cursor-pointer ${
                          active
                            ? 'border-2 border-[#0071e3] bg-[#f5f9ff] font-semibold text-[#1d1d1f]'
                            : 'border border-[#e0e0e0] bg-[#fafafc] text-[#333333] hover:bg-[#f2f2f6]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border border-black/15"
                          style={{ backgroundColor: t.deskBg }}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: t.accent }}
                          />
                        </span>
                        <span className="truncate">{t.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Compact Bottom Stepper (Superadmin setup flow only) */}
      {!portalMode && (() => {
        const currentIdx = Math.max(
          0,
          ADMIN_STEPS.findIndex((s) => s.id === step)
        );
        const isFirst = currentIdx <= 0;
        const isLast = currentIdx >= ADMIN_STEPS.length - 1;
        return (
          <div className="border-t border-[#e0e0e0] bg-white py-3">
            <div className="mx-auto flex max-w-[1160px] items-center justify-between px-4">
              <button
                type="button"
                disabled={isFirst}
                onClick={() => {
                  if (!isFirst) setStep(ADMIN_STEPS[currentIdx - 1].id);
                }}
                className="sa-press inline-flex h-[36px] items-center gap-1 rounded-full border border-[#e0e0e0] bg-white px-4 text-[13px] text-[#1d1d1f] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Prev</span>
              </button>

              <span className="text-[12px] tabular-nums text-[#7a7a7a]">
                {currentIdx + 1} / {ADMIN_STEPS.length}
              </span>

              {!isLast ? (
                <button
                  type="button"
                  onClick={() => setStep(ADMIN_STEPS[currentIdx + 1].id)}
                  className="sa-press inline-flex h-[36px] items-center gap-1 rounded-full bg-[#0066cc] px-4 text-[13px] text-white cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving || loadingGallery || Boolean(galleryLoadError)}
                  onClick={() => void handleSave()}
                  className="sa-press inline-flex h-[36px] items-center rounded-full bg-[#0066cc] px-5 text-[13px] text-white cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : loadingGallery ? 'Loading...' : 'Save'}
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Floating Unsaved Changes Bar so non-technical owners never forget to save */}
      {isDirty && !galleryLoadError && (
        <div className="fixed inset-x-0 bottom-0 z-40 pointer-events-none flex justify-center px-4 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
          <div className="pointer-events-auto flex w-full max-w-[480px] items-center justify-between gap-3 rounded-full bg-[#1d1d1f] py-2 pl-5 pr-2 text-white shadow-lg">
            <span className="text-[13px] text-[#d2d2d7]">
              You have unsaved changes
            </span>
            <button
              type="button"
              disabled={saving || loadingGallery}
              onClick={() => void handleSave()}
              className="sa-press inline-flex h-[34px] shrink-0 items-center justify-center rounded-full bg-[#0071e3] px-4 text-[13px] font-medium text-white hover:bg-[#0077ed] cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      )}
      <DishImporterModal
        open={dishImporterOpen}
        business={business}
        defaultCategoryId={
          dishCategoryFilter !== 'all' ? dishCategoryFilter : allCategoryOptions[0]?.id
        }
        onClose={() => setDishImporterOpen(false)}
        onApply={(nextBiz, summary) => {
          onChange(nextBiz);
          setDishImportSummary(summary);
          setVisibleDishCount(DISH_PAGE_SIZE);
          window.setTimeout(() => setDishImportSummary(null), 5000);
        }}
      />
      <ImageImporterModal
        open={imageImporterOpen}
        business={business}
        onClose={() => setImageImporterOpen(false)}
        onApply={(patch, summary) => {
          onChange({
            ...business,
            sectionImages: patch.sectionImages,
            ...(patch.updatedPackages ? { packages: patch.updatedPackages } : {}),
            ...(patch.updatedDishes ? { dishes: patch.updatedDishes } : {}),
            ...(patch.updatedBulkItems ? { bulkItems: patch.updatedBulkItems } : {}),
            ...(patch.enableDishImages ? { enableDishImages: true } : {}),
          });
          setDishImportSummary(summary);
          window.setTimeout(() => setDishImportSummary(null), 5000);
        }}
      />
      <TentCatalogImporterModal
        open={tentImporterOpen}
        business={business}
        onClose={() => setTentImporterOpen(false)}
        onApply={(patch, summary) => {
          onChange({
            ...business,
            bulkItems: patch.bulkItems,
            sectionImages: patch.sectionImages,
            enableDishImages: patch.enableDishImages,
            catalogType: patch.catalogType,
            businessType: patch.businessType,
          });
          setMenuSubTab('bulk');
          setDishImportSummary(summary);
          window.setTimeout(() => setDishImportSummary(null), 5000);
        }}
      />
      {!portalMode && (
        <BusinessPatchModal
          open={patchModalOpen}
          business={business}
          onClose={() => setPatchModalOpen(false)}
          onApply={(updated, summary) => {
            onChange(updated);
            setDishImportSummary(summary.join(' · '));
            window.setTimeout(() => setDishImportSummary(null), 5000);
          }}
        />
      )}
    </div>
  );
}
