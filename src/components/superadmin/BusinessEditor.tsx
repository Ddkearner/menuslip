import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { DEFAULT_CATERER_CONFIG } from '../../data/catererConfig';
import {
  addBusinessManagerForAdmin,
  fetchBusinessGallery,
  formatFriendlyError,
  isValidManagerEmail,
  listBusinessManagersForAdmin,
  removeBusinessManagerForAdmin,
} from '../../lib/catererStore';
import {
  compressGalleryImages,
  MAX_TOTAL_GALLERY_CHARS,
} from '../../lib/imageUpload';
import { resolveSlipTheme, SLIP_THEMES } from '../../lib/themes';
import type {
  AddOnItem,
  AddOnType,
  CatererBusiness,
  DishDiet,
  DishItem,
  GalleryCategory,
  GalleryPhoto,
  OperatingMode,
  PackageDefinition,
} from '../../types/menuslip';

const MAX_PACKAGES = 8;
const MAX_DISHES = 150;
const MAX_ADDONS = 30;
const MAX_GALLERY = 12;

export type EditorStep = 1 | 2 | 3 | 4 | 5 | 6;

interface BusinessEditorProps {
  business: CatererBusiness;
  saving: boolean;
  saveFeedback: string | null;
  isSuperadmin?: boolean;
  currentUser?: User | null;
  hideBackButton?: boolean;
  compactHeader?: boolean;
  requestedStep?: { step: EditorStep; nonce: number };
  onStepChange?: (step: EditorStep) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onSave: (biz: CatererBusiness) => Promise<boolean>;
  onDelete?: (slug: string) => void;
  onBack?: () => void;
  onOpenCustomerPreview: (slug: string) => void;
}

const STEPS: Array<{ id: EditorStep; label: string }> = [
  { id: 1, label: 'Identity' },
  { id: 2, label: 'Pricing' },
  { id: 3, label: 'Packages' },
  { id: 4, label: 'Dishes' },
  { id: 5, label: 'Add-Ons' },
  { id: 6, label: 'Gallery' },
];

const GALLERY_CATEGORIES: GalleryCategory[] = [
  'Buffet Setup',
  'Live Counters',
  'Crockery Quality',
  'Past Events',
];

export function BusinessEditor({
  business: initialBusiness,
  saving,
  saveFeedback,
  isSuperadmin = true,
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
  const [isDirty, setIsDirty] = useState(false);
  const [confirmDiscardBack, setConfirmDiscardBack] = useState(false);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const [editingDishId, setEditingDishId] = useState<string | null>(null);
  const [editingAddOnId, setEditingAddOnId] = useState<string | null>(null);
  const [failedPhotoIds, setFailedPhotoIds] = useState<Record<string, boolean>>({});
  const [step, setStepState] = useState<EditorStep>(requestedStep?.step ?? 1);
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
      setStepState(requestedStep.step);
    }
  }, [requestedStep]);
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
    const ok = await onSave(business);
    if (ok) {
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

  const [newAddOnType, setNewAddOnType] = useState<AddOnType>('flat');
  const [newAddOnName, setNewAddOnName] = useState('');
  const [newAddOnDetail, setNewAddOnDetail] = useState('');
  const [newAddOnRate, setNewAddOnRate] = useState('');
  const [newAddOnUnitLabel, setNewAddOnUnitLabel] = useState('unit');

  const [newPhotoSrc, setNewPhotoSrc] = useState(
    DEFAULT_CATERER_CONFIG.gallery[0]?.src ?? ''
  );
  const [newPhotoCategory, setNewPhotoCategory] =
    useState<GalleryCategory>('Buffet Setup');
  const [newPhotoContext, setNewPhotoContext] = useState('60 guests');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const approxGalleryKb = useMemo(() => {
    try {
      return Math.round(
        new Blob([JSON.stringify({ photos: business.gallery })]).size / 1024
      );
    } catch {
      return Math.round(
        JSON.stringify({ photos: business.gallery }).length / 1024
      );
    }
  }, [business.gallery]);

  const resolvedTheme = useMemo(
    () => resolveSlipTheme(business.themePreset, business.customAccent),
    [business.themePreset, business.customAccent]
  );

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
    const dish: DishItem = {
      id: `dish-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      categoryId: newDishCategory || allCategoryOptions[0]?.id || 'starters-1',
      name: trimmed,
      diet: newDishDiet,
      jainAvailable: newDishDiet === 'veg' ? newDishJain : false,
      ...(Number.isFinite(premiumNum) && premiumNum > 0
        ? { premiumUpgradePerGuest: premiumNum }
        : {}),
      ...(newDishNote.trim() ? { note: newDishNote.trim() } : {}),
    };
    onChange({ ...business, dishes: [dish, ...business.dishes] });
    setNewDishName('');
    setNewDishPremium('');
    setNewDishNote('');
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

  const handleUploadFiles = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    const remaining = Math.max(0, MAX_GALLERY - business.gallery.length);
    if (remaining === 0) {
      setUploadNotice(`Max ${MAX_GALLERY} photos reached`);
      window.setTimeout(() => setUploadNotice(null), 2400);
      return;
    }

    const existingGalleryChars = business.gallery.reduce(
      (sum, g) => sum + (g.src.startsWith('data:') ? g.src.length : 0),
      0
    );

    if (existingGalleryChars >= MAX_TOTAL_GALLERY_CHARS) {
      setUploadNotice('Photo storage budget reached. Remove a photo to add more.');
      window.setTimeout(() => setUploadNotice(null), 3200);
      return;
    }

    setUploadingPhotos(true);
    setUploadNotice(null);
    try {
      const { images, skippedForBudget } = await compressGalleryImages(
        files,
        remaining,
        existingGalleryChars
      );
      if (images.length === 0) {
        setUploadNotice(
          skippedForBudget > 0
            ? 'Skipped — gallery storage limit reached. Remove a photo first.'
            : 'No valid images selected'
        );
      } else {
        const added: GalleryPhoto[] = images.map((img, i) => ({
          id: `gal-${Date.now().toString(36)}-${i}`,
          category: newPhotoCategory,
          src: img.src,
          caption: img.caption,
          guestsContext: newPhotoContext.trim() || 'Event setup',
        }));
        onChange({ ...business, gallery: [...business.gallery, ...added] });
        setUploadNotice(
          skippedForBudget > 0
            ? `Added ${added.length} photo${added.length === 1 ? '' : 's'} (${skippedForBudget} skipped for 1 MB cloud limit)`
            : `Added ${added.length} ${added.length === 1 ? 'photo' : 'photos'}`
        );
      }
      window.setTimeout(() => setUploadNotice(null), 3200);
    } finally {
      setUploadingPhotos(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAddSamplePhoto = () => {
    if (!newPhotoSrc.trim() || business.gallery.length >= MAX_GALLERY) return;
    const preset = DEFAULT_CATERER_CONFIG.gallery.find(
      (g) => g.src === newPhotoSrc
    );
    const photo: GalleryPhoto = {
      id: `gal-${Date.now().toString(36)}`,
      category: newPhotoCategory,
      src: newPhotoSrc.trim(),
      caption: preset?.caption ?? 'Event setup',
      guestsContext: newPhotoContext.trim() || 'Event setup',
    };
    onChange({ ...business, gallery: [...business.gallery, photo] });
  };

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
                onClick={() => onOpenCustomerPreview(business.slug)}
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
            <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto no-scrollbar">
              {STEPS.map((s) => {
                const active = step === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStep(s.id)}
                    className={`relative h-[42px] shrink-0 px-3 text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'font-semibold text-[#0066cc]'
                        : 'font-normal text-[#7a7a7a] hover:text-[#1d1d1f]'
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
                );
              })}
            </div>

            {compactHeader && (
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

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f0f0f0] pt-4">
                <span className="truncate text-[13px] text-[#7a7a7a]">
                  /{business.slug}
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
                  const active = (business.themePreset ?? 'forest') === preset.id;
                  const v = preset.styleVariant;
                  const swatchBorder =
                    v === 'doodle'
                      ? '2px solid #232020'
                      : v === 'brutal'
                        ? '2px solid #111111'
                        : v === 'receipt'
                          ? `1px dashed ${preset.slipBorder}`
                          : `1px solid ${preset.slipBorder}`;
                  const swatchRadius =
                    v === 'doodle' || v === 'apple'
                      ? 10
                      : v === 'pastel'
                        ? 14
                        : v === 'brutal' || v === 'receipt'
                          ? 0
                          : v === 'zen'
                            ? 2
                            : 6;
                  const swatchShadow =
                    v === 'doodle'
                      ? '0 2px 0 #232020'
                      : v === 'brutal'
                        ? '2px 2px 0 #111111'
                        : v === 'royal'
                          ? 'inset 0 0 0 2px #FFFDF9, inset 0 0 0 3px #CFAF72'
                          : v === 'pastel'
                            ? '0 3px 8px rgba(199,73,120,0.16)'
                            : undefined;
                  const innerRadius =
                    v === 'apple' || v === 'pastel'
                      ? 9999
                      : v === 'brutal' || v === 'receipt'
                        ? 0
                        : v === 'zen'
                          ? 2
                          : 4;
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
                      border:
                        resolvedTheme.styleVariant === 'doodle'
                          ? '2px solid #232020'
                          : resolvedTheme.styleVariant === 'brutal'
                            ? '2px solid #111111'
                            : resolvedTheme.styleVariant === 'receipt'
                              ? `1px dashed ${resolvedTheme.slipBorder}`
                              : `1px solid ${resolvedTheme.slipBorder}`,
                      borderRadius:
                        resolvedTheme.styleVariant === 'apple' ||
                        resolvedTheme.styleVariant === 'pastel'
                          ? 14
                          : resolvedTheme.styleVariant === 'doodle'
                            ? 12
                            : resolvedTheme.styleVariant === 'brutal' ||
                                resolvedTheme.styleVariant === 'receipt'
                              ? 0
                              : resolvedTheme.styleVariant === 'zen'
                                ? 2
                                : 8,
                      boxShadow:
                        resolvedTheme.styleVariant === 'doodle'
                          ? '0 2px 0 #232020'
                          : resolvedTheme.styleVariant === 'brutal'
                            ? '2px 2px 0 #111111'
                            : undefined,
                    }}
                  >
                    <span
                      className={`text-[13px] font-medium ${
                        resolvedTheme.styleVariant === 'apple'
                          ? 'sa-display font-semibold'
                          : resolvedTheme.styleVariant === 'receipt'
                            ? 'font-mono'
                            : 'font-serif-brand'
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
                          resolvedTheme.styleVariant === 'pastel'
                            ? 9999
                            : resolvedTheme.styleVariant === 'brutal' ||
                                resolvedTheme.styleVariant === 'receipt'
                              ? 0
                              : 4,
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

      {/* STEP 2: Pricing */}
      {step === 2 && (
        <section className="py-5 sm:py-7">
          <div className="mx-auto max-w-[820px] px-4 space-y-4">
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

                {/* Inclusions & Exclusions */}
                <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 space-y-3">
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
                            <label className="block text-[11px] text-[#7a7a7a]">
                              Limit
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={slot.limit}
                              onChange={(e) =>
                                updatePackage(activePkgIndex, (p) => ({
                                  ...p,
                                  slots: p.slots.map((s, i) =>
                                    i === slotIdx
                                      ? {
                                          ...s,
                                          limit: Math.max(
                                            1,
                                            Number.parseInt(e.target.value, 10) || 1
                                          ),
                                        }
                                      : s
                                  ),
                                }))
                              }
                              className="mt-1 h-[36px] w-full rounded-[8px] border border-[#e0e0e0] px-2.5 text-[14px] tabular-nums"
                            />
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

      {/* STEP 4: Dishes */}
      {step === 4 && (
        <section className="py-5 sm:py-7">
          <div className="mx-auto max-w-[1160px] px-4 space-y-4">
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
                    <label className="inline-flex items-center gap-1.5 text-[13px] text-[#333333] whitespace-nowrap cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newDishJain}
                        onChange={(e) => setNewDishJain(e.target.checked)}
                        className="h-4 w-4 accent-[#0066cc]"
                      />
                      <span>Jain</span>
                    </label>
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
            </form>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-[260px]">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a7a7a]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  placeholder="Filter dishes..."
                  value={dishSearch}
                  onChange={(e) => setDishSearch(e.target.value)}
                  className="h-[38px] w-full rounded-full border border-black/[0.08] bg-white pl-9 pr-3.5 text-[14px]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setDishCategoryFilter('all')}
                  className={`sa-press h-[34px] shrink-0 rounded-full px-3.5 text-[12px] whitespace-nowrap cursor-pointer ${
                    dishCategoryFilter === 'all'
                      ? 'bg-[#1d1d1f] text-white font-semibold'
                      : 'border border-[#e0e0e0] bg-white text-[#333333]'
                  }`}
                >
                  All ({business.dishes.length}/{MAX_DISHES})
                </button>
                {allCategoryOptions.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setDishCategoryFilter(cat.id)}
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
                {filteredDishes.map((dish) => {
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
                                <span>Jain</span>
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
                      </li>
                    );
                  }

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
                          {dish.jainAvailable ? ' · Jain' : ''}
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
            </div>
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

      {/* STEP 6: Gallery & Publish */}
      {step === 6 && (
        <>
          <section className="bg-[#272729] py-6 text-white sm:py-8">
            <div className="mx-auto max-w-[1160px] px-4 space-y-5">
              {/* Multi-Photo Upload Panel */}
              <div className="rounded-[16px] bg-[#2a2a2c] p-4 space-y-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <select
                    aria-label="Upload category"
                    value={newPhotoCategory}
                    onChange={(e) =>
                      setNewPhotoCategory(e.target.value as GalleryCategory)
                    }
                    className="h-[40px] rounded-[10px] border border-white/15 bg-[#252527] px-3 text-[13px] text-white"
                  >
                    {GALLERY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Guests context (e.g. 80 guests)"
                    value={newPhotoContext}
                    onChange={(e) => setNewPhotoContext(e.target.value)}
                    className="h-[40px] rounded-[10px] border border-white/15 bg-[#252527] px-3 text-[13px] text-white placeholder:text-[#cccccc]/60"
                  />
                </div>

                {/* Multi-file Drop / Tap Upload Zone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    void handleUploadFiles(e.dataTransfer.files);
                  }}
                  className={`flex flex-col items-center justify-center rounded-[12px] border border-dashed px-4 py-6 text-center transition-colors ${
                    dragActive
                      ? 'border-[#2997ff] bg-[#2997ff]/10'
                      : 'border-white/20 bg-[#252527]'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploadingPhotos || business.gallery.length >= 12}
                    onChange={(e) => void handleUploadFiles(e.target.files)}
                    className="sr-only"
                    id="gallery-multi-upload"
                  />
                  <label
                    htmlFor="gallery-multi-upload"
                    className={`sa-press inline-flex h-[40px] items-center gap-2 rounded-full px-5 text-[13px] text-white whitespace-nowrap ${
                      business.gallery.length >= 12
                        ? 'bg-white/15 text-[#cccccc] cursor-not-allowed'
                        : 'bg-[#0066cc] cursor-pointer'
                    }`}
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {uploadingPhotos
                        ? 'Uploading...'
                        : business.gallery.length >= 12
                        ? 'Limit Reached (12/12)'
                        : 'Upload Multiple Photos'}
                    </span>
                  </label>
                  <p className="mt-2 text-[12px] text-[#cccccc] tabular-nums">
                    {loadingGallery
                      ? 'Loading existing gallery photos...'
                      : uploadNotice ??
                        `${business.gallery.length} / ${MAX_GALLERY} photos · Select or drop multiple images`}
                  </p>
                  {galleryLoadError && (
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[12px] text-[#ff7b72]">
                      <span>{galleryLoadError}</span>
                      <button
                        type="button"
                        onClick={() => void retryHydrateGallery()}
                        className="rounded-full border border-white/25 px-3 py-0.5 text-[11px] text-white cursor-pointer"
                      >
                        Retry
                      </button>
                    </div>
                  )}
                  <p
                    className={`mt-1 text-[11px] tabular-nums ${
                      approxGalleryKb > 850 ? 'text-[#ff7b72] font-medium' : 'text-[#9e9ea4]'
                    }`}
                  >
                    Gallery storage: ~{approxGalleryKb} KB / 900 KB (loaded lazily on Photos page)
                  </p>
                </div>

                {/* Secondary Sample Picker */}
                {business.gallery.length < MAX_GALLERY && (
                  <div className="flex items-center gap-2 border-t border-white/10 pt-3">
                    <select
                      aria-label="Sample setup photo"
                      value={newPhotoSrc}
                      onChange={(e) => setNewPhotoSrc(e.target.value)}
                      className="h-[36px] min-w-0 flex-1 rounded-[9px] border border-white/15 bg-[#252527] px-2.5 text-[12px] text-[#cccccc]"
                    >
                      {DEFAULT_CATERER_CONFIG.gallery.map((preset) => (
                        <option key={preset.id} value={preset.src}>
                          Sample: {preset.category} — {preset.caption.slice(0, 32)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddSamplePhoto}
                      className="sa-press inline-flex h-[36px] shrink-0 items-center gap-1 rounded-full border border-white/20 px-3.5 text-[12px] text-white whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sample</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Gallery Grid with Inline Caption & Category Edit */}
              {business.gallery.length > 0 && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {business.gallery.map((photo) => (
                    <div key={photo.id} className="space-y-2">
                      <div className="relative aspect-[4/3] overflow-hidden rounded-[8px] bg-[#252527] sa-photo-shadow">
                        {failedPhotoIds[photo.id] ? (
                          <div className="flex h-full w-full items-center justify-center text-[12px] text-[#9e9ea4]">
                            Photo unavailable
                          </div>
                        ) : (
                          <img
                            src={photo.src}
                            alt={photo.caption}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedPhotoIds((prev) => ({
                                ...prev,
                                [photo.id]: true,
                              }))
                            }
                            className="h-full w-full object-cover"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              ...business,
                              gallery: business.gallery.filter(
                                (g) => g.id !== photo.id
                              ),
                            })
                          }
                          aria-label={`Remove ${photo.caption}`}
                          className="sa-press absolute right-2.5 top-2.5 flex h-[34px] w-[34px] items-center justify-center rounded-full bg-[#d2d2d7]/85 text-[#1d1d1f] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      <input
                        type="text"
                        aria-label="Photo caption"
                        value={photo.caption}
                        onChange={(e) =>
                          onChange({
                            ...business,
                            gallery: business.gallery.map((g) =>
                              g.id === photo.id
                                ? { ...g, caption: e.target.value }
                                : g
                            ),
                          })
                        }
                        className="h-[34px] w-full rounded-[8px] border border-white/15 bg-[#252527] px-2.5 text-[13px] text-white"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <select
                          aria-label="Photo category"
                          value={photo.category}
                          onChange={(e) =>
                            onChange({
                              ...business,
                              gallery: business.gallery.map((g) =>
                                g.id === photo.id
                                  ? {
                                      ...g,
                                      category: e.target.value as GalleryCategory,
                                    }
                                  : g
                              ),
                            })
                          }
                          className="h-[32px] rounded-[8px] border border-white/15 bg-[#252527] px-2 text-[12px] text-[#cccccc]"
                        >
                          {GALLERY_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          aria-label="Guests context"
                          value={photo.guestsContext}
                          onChange={(e) =>
                            onChange({
                              ...business,
                              gallery: business.gallery.map((g) =>
                                g.id === photo.id
                                  ? { ...g, guestsContext: e.target.value }
                                  : g
                              ),
                            })
                          }
                          className="h-[32px] rounded-[8px] border border-white/15 bg-[#252527] px-2 text-[12px] text-[#cccccc]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="bg-white py-7">
            <div className="mx-auto flex max-w-[820px] flex-col items-center gap-4 px-4 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={saving || loadingGallery || Boolean(galleryLoadError)}
                  onClick={() => void handleSave()}
                  className="sa-press inline-flex h-[40px] items-center justify-center rounded-full bg-[#0066cc] px-6 text-[14px] text-white cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : loadingGallery ? 'Loading...' : 'Save & Publish'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCustomerPreview(business.slug)}
                  className="sa-press inline-flex h-[40px] items-center gap-1.5 rounded-full border border-[#0066cc] bg-white px-5 text-[14px] text-[#0066cc] cursor-pointer"
                >
                  <span>Open Slip</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {isSuperadmin && onDelete && (
                !confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="text-[13px] text-[#7a7a7a] hover:text-[#1d1d1f] cursor-pointer"
                  >
                    Delete business
                  </button>
                ) : (
                  <div className="flex items-center gap-3 text-[13px]">
                    <span>Delete {business.brandName}?</span>
                    <button
                      type="button"
                      onClick={() => onDelete(business.slug)}
                      className="font-semibold underline cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-[#0066cc] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )
              )}
            </div>
          </section>
        </>
      )}

      {/* Compact Bottom Stepper */}
      <div className="border-t border-[#e0e0e0] bg-white py-3">
        <div className="mx-auto flex max-w-[1160px] items-center justify-between px-4">
          <button
            type="button"
            disabled={step === 1}
            onClick={() =>
              setStep((prev) => Math.max(1, prev - 1) as EditorStep)
            }
            className="sa-press inline-flex h-[36px] items-center gap-1 rounded-full border border-[#e0e0e0] bg-white px-4 text-[13px] text-[#1d1d1f] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Prev</span>
          </button>

          <span className="text-[12px] tabular-nums text-[#7a7a7a]">
            {step} / 6
          </span>

          {step < 6 ? (
            <button
              type="button"
              onClick={() =>
                setStep((prev) => Math.min(6, prev + 1) as EditorStep)
              }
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
    </div>
  );
}
