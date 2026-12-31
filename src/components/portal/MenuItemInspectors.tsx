import { useState } from 'react';
import { ArrowLeft, ChevronRight, Plus, Search, Trash2, Upload } from 'lucide-react';
import { isUnlimitedSlotLimit, resolveDietOptionLabel } from '../../lib/slipSections';
import { resolveManagePermissions } from '../../lib/managePermissions';
import { UnifiedImageInput } from '../UnifiedImageInput';
import type {
  AddOnItem,
  AddOnType,
  BulkCatalogItem,
  CatererBusiness,
  DishDiet,
  DishItem,
  GuestSlab,
  PackageDefinition,
  SlotRule,
} from '../../types/menuslip';
import {
  createDefaultAddOn,
  createDefaultBulkItem,
  createDefaultPackage,
  makeStudioId,
  type StudioTarget,
} from './studioTypes';

const inputCls =
  'mt-1 h-[42px] w-full rounded-[10px] border border-[#d2d2d7] bg-white px-3 text-[15px] sm:text-[14px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none';
const labelCls = 'block text-[12.5px] font-medium text-[#424245]';

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] px-3.5 py-2.5 text-left cursor-pointer hover:bg-[#f2f2f6]"
    >
      <div className="min-w-0">
        <p className="text-[14px] font-medium text-[#1d1d1f]">{label}</p>
        {hint && <p className="mt-0.5 text-[12px] text-[#6e6e73]">{hint}</p>}
      </div>
      <span
        aria-hidden="true"
        className={`relative h-[26px] w-[46px] shrink-0 rounded-full transition-colors ${
          checked ? 'bg-[#0071e3]' : 'bg-[#d2d2d7]'
        }`}
      >
        <span
          className={`absolute top-[3px] h-[20px] w-[20px] rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-[23px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );
}

function DietSegmented({
  value,
  onChange,
  pureVeg,
}: {
  value: DishDiet;
  onChange: (diet: DishDiet) => void;
  pureVeg?: boolean;
}) {
  const opts: Array<{ id: DishDiet; label: string }> = pureVeg
    ? [{ id: 'veg', label: 'Veg' }]
    : [
        { id: 'veg', label: 'Veg' },
        { id: 'egg', label: 'Egg' },
        { id: 'non-veg', label: 'Non-Veg' },
      ];
  return (
    <div className={`mt-1 grid gap-1.5 ${opts.length === 1 ? 'grid-cols-1' : 'grid-cols-3'}`}>
      {opts.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`h-[40px] rounded-[9px] text-[13.5px] font-medium cursor-pointer transition-colors ${
              active
                ? opt.id === 'veg'
                  ? 'bg-[#1E7E3E] text-white'
                  : opt.id === 'egg'
                    ? 'bg-[#9A6700] text-white'
                    : 'bg-[#8C3B2B] text-white'
                : 'border border-[#d2d2d7] bg-white text-[#1d1d1f] hover:bg-[#f2f2f6]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               DISH EDITOR                                  */
/* -------------------------------------------------------------------------- */

export function DishInspector({
  business,
  dishId,
  categoryId,
  isNew,
  onUpdateBusiness,
  onNavigate,
  onClose,
}: {
  business: CatererBusiness;
  dishId?: string;
  categoryId: string;
  isNew?: boolean;
  onUpdateBusiness: (fn: (prev: CatererBusiness) => CatererBusiness) => void;
  onNavigate: (target: StudioTarget) => void;
  onClose: () => void;
}) {
  const dietLabel = resolveDietOptionLabel(business, 'Jain');
  const canEditDishImages = resolveManagePermissions(business.managePermissions).allowDishImages;
  const existing = !isNew && dishId ? business.dishes.find((d) => d.id === dishId) : undefined;

  const [newName, setNewName] = useState('');
  const [newDiet, setNewDiet] = useState<DishDiet>('veg');
  const [newJain, setNewJain] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newPkgIds, setNewPkgIds] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const uniqueCategories = Array.from(
    new Map(
      business.packages.flatMap((p) => p.slots.map((s) => [s.categoryId, s.shortLabel || s.label]))
    ).entries()
  );

  if (isNew || !existing) {
    const handleAdd = (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = newName.trim();
      if (!trimmed) return;
      const dish: DishItem = {
        id: makeStudioId('dish'),
        categoryId,
        name: trimmed.slice(0, 100),
        diet: business.isPureVeg ? 'veg' : newDiet,
        jainAvailable: (business.isPureVeg || newDiet === 'veg') && newJain,
        ...(newNote.trim() ? { note: newNote.trim().slice(0, 140) } : {}),
        ...(newImageUrl.trim() ? { imageUrl: newImageUrl.trim() } : {}),
        ...(newPkgIds.length > 0 ? { packageIds: newPkgIds } : {}),
      };
      onUpdateBusiness((prev) => ({
        ...prev,
        dishes: [...prev.dishes, dish],
      }));
      setNewName('');
      setNewNote('');
      setNewImageUrl('');
      setNewJain(false);
      onNavigate({ kind: 'category', categoryId });
    };

    return (
      <form onSubmit={handleAdd} className="space-y-4">
        <button
          type="button"
          onClick={() => onNavigate({ kind: 'category', categoryId })}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0071e3] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to section</span>
        </button>

        <div>
          <label className={labelCls}>Dish Name</label>
          <input
            type="text"
            autoFocus
            required
            maxLength={100}
            placeholder="e.g. Paneer Butter Masala"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className={inputCls}
          />
        </div>

        <div>
          <span className={labelCls}>Food Type</span>
          <DietSegmented
            value={business.isPureVeg ? 'veg' : newDiet}
            onChange={setNewDiet}
            pureVeg={business.isPureVeg}
          />
        </div>

        {(business.isPureVeg || newDiet === 'veg') && (
          <ToggleRow
            label={`Available in ${dietLabel}`}
            hint={`Show this dish when customers pick ${dietLabel}`}
            checked={newJain}
            onChange={setNewJain}
          />
        )}

        <div>
          <label className={labelCls}>Short Note (optional)</label>
          <input
            type="text"
            maxLength={140}
            placeholder="e.g. Served hot with mint chutney"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            className={inputCls}
          />
        </div>

        {canEditDishImages && (
          <UnifiedImageInput
            label="Dish Photo (optional)"
            value={newImageUrl}
            onChange={setNewImageUrl}
          />
        )}

        {business.packages.length > 1 && (
          <div>
            <p className={labelCls}>Show in Packages</p>
            <p className="mt-0.5 text-[11.5px] text-[#6e6e73]">
              Leave all unchecked to show in every package.
            </p>
            <div className="mt-2 space-y-1.5">
              {business.packages.map((pkg) => {
                const checked = newPkgIds.includes(pkg.id);
                return (
                  <label
                    key={pkg.id}
                    className="flex min-h-[40px] items-center gap-2.5 rounded-[9px] border border-[#e5e5ea] bg-[#fafafc] px-3 py-2 text-[13.5px] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setNewPkgIds((prev) =>
                          prev.includes(pkg.id)
                            ? prev.filter((id) => id !== pkg.id)
                            : [...prev, pkg.id]
                        )
                      }
                      className="h-4 w-4 accent-[#0071e3]"
                    />
                    <span className="truncate text-[#1d1d1f]">{pkg.name}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={!newName.trim()}
          className="h-[46px] w-full rounded-[11px] bg-[#0071e3] text-[15px] font-medium text-white hover:bg-[#0077ed] cursor-pointer disabled:opacity-45"
        >
          Add Dish to Slip
        </button>
      </form>
    );
  }

  const updateDish = (patch: Partial<DishItem>) => {
    onUpdateBusiness((prev) => ({
      ...prev,
      dishes: prev.dishes.map((d) => (d.id === existing.id ? { ...d, ...patch } : d)),
    }));
  };

  const handleDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    onUpdateBusiness((prev) => ({
      ...prev,
      dishes: prev.dishes.filter((d) => d.id !== existing.id),
    }));
    onClose();
  };

  const selectedPkgIds = existing.packageIds ?? [];

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => onNavigate({ kind: 'category', categoryId: existing.categoryId })}
        className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0071e3] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>All dishes in this section</span>
      </button>

      <div>
        <label className={labelCls}>Dish Name</label>
        <input
          type="text"
          maxLength={100}
          value={existing.name}
          onChange={(e) => updateDish({ name: e.target.value })}
          className={inputCls}
        />
      </div>

      {uniqueCategories.length > 1 && (
        <div>
          <label className={labelCls}>Menu Section</label>
          <select
            value={existing.categoryId}
            onChange={(e) => updateDish({ categoryId: e.target.value })}
            className={inputCls}
          >
            {uniqueCategories.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <span className={labelCls}>Food Type</span>
        <DietSegmented
          value={existing.diet}
          onChange={(diet) =>
            updateDish({
              diet,
              ...(diet !== 'veg' ? { jainAvailable: false } : {}),
            })
          }
          pureVeg={business.isPureVeg}
        />
      </div>

      {existing.diet === 'veg' && (
        <ToggleRow
          label={`Available in ${dietLabel}`}
          hint={`Customers selecting ${dietLabel} will see this dish`}
          checked={Boolean(existing.jainAvailable)}
          onChange={(checked) => updateDish({ jainAvailable: checked })}
        />
      )}

      <div>
        <label className={labelCls}>Short Note (optional)</label>
        <input
          type="text"
          maxLength={140}
          placeholder="e.g. Chef special, mild spice"
          value={existing.note ?? ''}
          onChange={(e) => updateDish({ note: e.target.value })}
          className={inputCls}
        />
      </div>

      {canEditDishImages && (
        <UnifiedImageInput
          label="Dish Photo (optional · menu & PDF)"
          value={existing.imageUrl ?? ''}
          onChange={(url) => updateDish({ imageUrl: url || undefined })}
        />
      )}

      {business.operatingMode === 'A' && (
        <div>
          <label className={labelCls}>Extra Charge per Guest (₹, optional)</label>
          <input
            type="number"
            min={0}
            max={10000}
            value={existing.premiumUpgradePerGuest ?? 0}
            onChange={(e) => {
              const val = Math.max(0, Number(e.target.value) || 0);
              updateDish({ premiumUpgradePerGuest: val > 0 ? val : undefined });
            }}
            className={`${inputCls} tabular-nums`}
          />
        </div>
      )}

      {business.packages.length > 1 && (
        <div>
          <p className={labelCls}>Show in Packages</p>
          <p className="mt-0.5 text-[11.5px] text-[#6e6e73]">
            Leave all unchecked to include in every package.
          </p>
          <div className="mt-2 space-y-1.5">
            {business.packages.map((pkg) => {
              const checked = selectedPkgIds.includes(pkg.id);
              return (
                <label
                  key={pkg.id}
                  className="flex min-h-[40px] items-center gap-2.5 rounded-[9px] border border-[#e5e5ea] bg-[#fafafc] px-3 py-2 text-[13.5px] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      const next = checked
                        ? selectedPkgIds.filter((id) => id !== pkg.id)
                        : [...selectedPkgIds, pkg.id];
                      updateDish({ packageIds: next.length > 0 ? next : undefined });
                    }}
                    className="h-4 w-4 accent-[#0071e3]"
                  />
                  <span className="truncate text-[#1d1d1f]">{pkg.name}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      <div className="border-t border-[#e5e5ea] pt-4">
        <button
          type="button"
          onClick={handleDelete}
          className={`flex h-[44px] w-full items-center justify-center gap-1.5 rounded-[10px] text-[14px] font-medium cursor-pointer transition-colors ${
            confirmDelete
              ? 'bg-[#b42318] text-white'
              : 'border border-[#ffd2d2] bg-[#fff5f5] text-[#b42318] hover:bg-[#ffeaea]'
          }`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>{confirmDelete ? 'Tap again to remove dish' : 'Remove Dish'}</span>
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            CATEGORY INSPECTOR                              */
/* -------------------------------------------------------------------------- */

export function CategoryInspector({
  business,
  categoryId,
  onUpdateBusiness,
  onNavigate,
  onOpenDishImporter,
}: {
  business: CatererBusiness;
  categoryId: string;
  onUpdateBusiness: (fn: (prev: CatererBusiness) => CatererBusiness) => void;
  onNavigate: (target: StudioTarget) => void;
  onOpenDishImporter?: (categoryId?: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [quickName, setQuickName] = useState('');
  const canEditDishImages = resolveManagePermissions(business.managePermissions).allowDishImages;

  const matchingSlot = business.packages
    .flatMap((p) => p.slots)
    .find((s) => s.categoryId === categoryId);

  const dishes = business.dishes.filter((d) => d.categoryId === categoryId);
  const filteredDishes = search.trim()
    ? dishes.filter((d) => d.name.toLowerCase().includes(search.trim().toLowerCase()))
    : dishes;

  const updateSlotAcrossPackages = (patch: Partial<SlotRule>) => {
    onUpdateBusiness((prev) => ({
      ...prev,
      packages: prev.packages.map((pkg) => ({
        ...pkg,
        slots: pkg.slots.map((s) =>
          s.categoryId === categoryId ? { ...s, ...patch } : s
        ),
      })),
    }));
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickName.trim();
    if (!trimmed) return;
    const dish: DishItem = {
      id: makeStudioId('dish'),
      categoryId,
      name: trimmed.slice(0, 100),
      diet: 'veg',
      jainAvailable: false,
    };
    onUpdateBusiness((prev) => ({
      ...prev,
      dishes: [...prev.dishes, dish],
    }));
    setQuickName('');
  };

  const unlimited = isUnlimitedSlotLimit(matchingSlot?.limit);

  return (
    <div className="space-y-4">
      {matchingSlot && (
        <div className="space-y-3 rounded-[14px] border border-[#e5e5ea] bg-[#fafafc] p-3.5">
          <div>
            <label className={labelCls}>Section Title</label>
            <input
              type="text"
              maxLength={60}
              value={matchingSlot.shortLabel || matchingSlot.label}
              onChange={(e) =>
                updateSlotAcrossPackages({
                  label: e.target.value,
                  shortLabel: e.target.value,
                })
              }
              className={inputCls}
            />
          </div>

          {canEditDishImages && (
            <UnifiedImageInput
              label="Section Photo (optional)"
              value={matchingSlot.imageUrl || business.sectionImages?.[categoryId] || ''}
              onChange={(url) => {
                updateSlotAcrossPackages({ imageUrl: url || undefined });
                onUpdateBusiness((prev) => {
                  const nextMap = { ...(prev.sectionImages ?? {}) };
                  if (url) nextMap[categoryId] = url;
                  else delete nextMap[categoryId];
                  return { ...prev, sectionImages: nextMap };
                });
              }}
            />
          )}

          <ToggleRow
            label="Unlimited selection"
            hint="Let customers pick as many items as they want"
            checked={unlimited}
            onChange={(next) =>
              updateSlotAcrossPackages({ limit: next ? null : 2 })
            }
          />

          {!unlimited && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>How many can pick?</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={matchingSlot.limit ?? 1}
                  onChange={(e) =>
                    updateSlotAcrossPackages({
                      limit: Math.max(1, Math.min(50, Number(e.target.value) || 1)),
                    })
                  }
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              {business.operatingMode === 'A' && (
                <div>
                  <label className={labelCls}>Extra dish (₹/pax)</label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={matchingSlot.extraDishRate}
                    onChange={(e) =>
                      updateSlotAcrossPackages({
                        extraDishRate: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className={`${inputCls} tabular-nums`}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Quick Display Toggles */}
      <div className="space-y-2">
        <ToggleRow
          label="Show Search bar"
          checked={business.slipSections?.showSearch !== false}
          onChange={(val) =>
            onUpdateBusiness((prev) => ({
              ...prev,
              slipSections: { ...prev.slipSections, showSearch: val },
            }))
          }
        />
        <ToggleRow
          label="Keep all sections open"
          hint="Show dishes without needing to tap each heading"
          checked={business.slipSections?.menuExpandAll === true}
          onChange={(val) =>
            onUpdateBusiness((prev) => ({
              ...prev,
              slipSections: { ...prev.slipSections, menuExpandAll: val },
            }))
          }
        />
      </div>

      {/* Super fast inline dish add */}
      <form onSubmit={handleQuickAdd} className="space-y-2">
        <label className={labelCls}>Quick Add Dish</label>
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={100}
            placeholder="Type dish name..."
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            className="h-[42px] flex-1 rounded-[10px] border border-[#d2d2d7] bg-white px-3 text-[15px] sm:text-[14px] focus:border-[#0071e3] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!quickName.trim()}
            className="inline-flex h-[42px] shrink-0 items-center gap-1 rounded-[10px] bg-[#0071e3] px-3.5 text-[13.5px] font-medium text-white hover:bg-[#0077ed] cursor-pointer disabled:opacity-45"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate({ kind: 'newDish', categoryId })}
            className="text-[12.5px] font-medium text-[#0071e3] hover:underline cursor-pointer"
          >
            + Add dish with note, Non-Veg, or Jain option
          </button>
          {onOpenDishImporter && (
            <button
              type="button"
              onClick={() => onOpenDishImporter(categoryId)}
              className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#1d1d1f] hover:text-[#0071e3] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Import list/JSON</span>
            </button>
          )}
        </div>
      </form>

      {/* Dishes in this section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-[#1d1d1f] tabular-nums">
            Dishes ({dishes.length})
          </p>
        </div>

        {dishes.length > 5 && (
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#86868b]"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Filter dishes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-[38px] w-full rounded-[9px] border border-[#d2d2d7] bg-white pl-8 pr-3 text-[14px]"
            />
          </div>
        )}

        <div className="divide-y divide-[#ececef] overflow-hidden rounded-[12px] border border-[#e5e5ea] bg-white">
          {filteredDishes.length === 0 ? (
            <p className="px-4 py-6 text-center text-[13px] text-[#6e6e73]">
              No dishes here yet. Add your first dish above.
            </p>
          ) : (
            filteredDishes.map((dish) => (
              <button
                key={dish.id}
                type="button"
                onClick={() =>
                  onNavigate({
                    kind: 'dish',
                    dishId: dish.id,
                    categoryId: dish.categoryId,
                  })
                }
                className="flex min-h-[48px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[#f5f8fc] cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-[#1d1d1f]">
                    {dish.name}
                  </p>
                  <p className="text-[11.5px] text-[#6e6e73]">
                    {dish.diet === 'veg' ? 'Veg' : dish.diet === 'egg' ? 'Egg' : 'Non-Veg'}
                    {dish.jainAvailable ? ' · Jain' : ''}
                    {dish.note ? ` · ${dish.note}` : ''}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#86868b]" aria-hidden="true" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                           PACKAGES INSPECTOR                               */
/* -------------------------------------------------------------------------- */

export function PackagesInspector({
  business,
  packageId,
  onUpdateBusiness,
  onNavigate,
}: {
  business: CatererBusiness;
  packageId?: string;
  onUpdateBusiness: (fn: (prev: CatererBusiness) => CatererBusiness) => void;
  onNavigate: (target: StudioTarget) => void;
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newFixedItem, setNewFixedItem] = useState('');
  const [newCatName, setNewCatName] = useState('');

  const selectedPkg = packageId
    ? business.packages.find((p) => p.id === packageId)
    : undefined;

  const handleAddPackage = () => {
    const pkg = createDefaultPackage(business.packages.length);
    onUpdateBusiness((prev) => ({
      ...prev,
      packages: [...prev.packages, pkg],
    }));
    onNavigate({ kind: 'packages', packageId: pkg.id });
  };

  if (!selectedPkg) {
    return (
      <div className="space-y-4">
        <ToggleRow
          label="Show Packages section"
          hint="Turn off if you only want a simple menu list"
          checked={business.slipSections?.showPackages !== false}
          onChange={(val) =>
            onUpdateBusiness((prev) => ({
              ...prev,
              slipSections: { ...prev.slipSections, showPackages: val },
            }))
          }
        />

        <div className="divide-y divide-[#ececef] overflow-hidden rounded-[12px] border border-[#e5e5ea] bg-white">
          {business.packages.map((pkg) => (
            <button
              key={pkg.id}
              type="button"
              onClick={() => onNavigate({ kind: 'packages', packageId: pkg.id })}
              className="flex min-h-[54px] w-full items-center justify-between gap-2 px-3.5 py-3 text-left hover:bg-[#f5f8fc] cursor-pointer"
            >
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-semibold text-[#1d1d1f]">
                  {pkg.name}
                </p>
                <p className="text-[12px] text-[#6e6e73] tabular-nums">
                  {pkg.slots.length} sections · Min {pkg.minGuests} guests
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#86868b]" aria-hidden="true" />
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleAddPackage}
          className="inline-flex h-[44px] w-full items-center justify-center gap-1.5 rounded-[11px] bg-[#0071e3] text-[14px] font-medium text-white hover:bg-[#0077ed] cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add New Package</span>
        </button>
      </div>
    );
  }

  const updatePkg = (patch: Partial<PackageDefinition>) => {
    onUpdateBusiness((prev) => ({
      ...prev,
      packages: prev.packages.map((p) => (p.id === selectedPkg.id ? { ...p, ...patch } : p)),
    }));
  };

  const updateSlab = (idx: number, patch: Partial<GuestSlab>) => {
    updatePkg({
      slabs: selectedPkg.slabs.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    });
  };

  const addFixedItem = () => {
    const trimmed = newFixedItem.trim();
    if (!trimmed) return;
    updatePkg({ fixedItems: [...(selectedPkg.fixedItems ?? []), trimmed] });
    setNewFixedItem('');
  };

  const addCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const catId = makeStudioId('cat');
    updatePkg({
      slots: [
        ...selectedPkg.slots,
        {
          categoryId: catId,
          label: trimmed,
          shortLabel: trimmed,
          limit: 2,
          extraDishRate: 0,
        },
      ],
    });
    setNewCatName('');
  };

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => onNavigate({ kind: 'packages' })}
        className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0071e3] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>All packages</span>
      </button>

      <div className="space-y-3">
        <div>
          <label className={labelCls}>Package Name</label>
          <input
            type="text"
            maxLength={60}
            value={selectedPkg.name}
            onChange={(e) => updatePkg({ name: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Short Description (optional)</label>
          <input
            type="text"
            maxLength={100}
            placeholder="e.g. Ideal for family gatherings"
            value={selectedPkg.tagline}
            onChange={(e) => updatePkg({ tagline: e.target.value })}
            className={inputCls}
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className={labelCls}>Min Guests</label>
            <input
              type="number"
              min={1}
              max={2000}
              value={selectedPkg.minGuests}
              onChange={(e) =>
                updatePkg({ minGuests: Math.max(1, Number(e.target.value) || 1) })
              }
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Service Time</label>
            <input
              type="text"
              maxLength={40}
              placeholder="e.g. 3 hours"
              value={selectedPkg.serviceDuration}
              onChange={(e) => updatePkg({ serviceDuration: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* Prices by Guest Count */}
      {business.operatingMode !== 'B' && (
        <div className="space-y-2.5 border-t border-[#ececef] pt-4">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-semibold text-[#1d1d1f]">
              Price per Plate (₹)
            </p>
            <button
              type="button"
              onClick={() =>
                updatePkg({
                  slabs: [
                    ...selectedPkg.slabs,
                    { min: (selectedPkg.slabs.at(-1)?.max ?? 100) + 1, max: null, rate: 500 },
                  ],
                })
              }
              className="text-[12.5px] font-medium text-[#0071e3] cursor-pointer"
            >
              + Add tier
            </button>
          </div>
          <div className="space-y-2">
            {selectedPkg.slabs.map((slab, idx) => (
              <div
                key={idx}
                className="grid grid-cols-[1fr_1fr_1.2fr_auto] items-end gap-1.5"
              >
                <div>
                  <span className="text-[11px] text-[#6e6e73]">From</span>
                  <input
                    type="number"
                    min={1}
                    value={slab.min}
                    onChange={(e) =>
                      updateSlab(idx, { min: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="mt-0.5 h-[38px] w-full rounded-[8px] border border-[#d2d2d7] bg-white px-2 text-[13.5px] tabular-nums"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-[#6e6e73]">To (blank=∞)</span>
                  <input
                    type="number"
                    min={1}
                    placeholder="∞"
                    value={slab.max ?? ''}
                    onChange={(e) =>
                      updateSlab(idx, {
                        max: e.target.value === '' ? null : Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="mt-0.5 h-[38px] w-full rounded-[8px] border border-[#d2d2d7] bg-white px-2 text-[13.5px] tabular-nums"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-[#6e6e73]">Rate ₹</span>
                  <input
                    type="number"
                    min={0}
                    value={slab.rate}
                    onChange={(e) =>
                      updateSlab(idx, { rate: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="mt-0.5 h-[38px] w-full rounded-[8px] border border-[#d2d2d7] bg-white px-2 text-[13.5px] font-medium tabular-nums"
                  />
                </div>
                <button
                  type="button"
                  disabled={selectedPkg.slabs.length <= 1}
                  onClick={() =>
                    updatePkg({ slabs: selectedPkg.slabs.filter((_, i) => i !== idx) })
                  }
                  aria-label="Remove tier"
                  className="flex h-[38px] w-[34px] items-center justify-center rounded-[8px] border border-[#e5e5ea] text-[#6e6e73] hover:text-[#b42318] disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Menu Sections & Limits */}
      <div className="space-y-2.5 border-t border-[#ececef] pt-4">
        <p className="text-[13px] font-semibold text-[#1d1d1f]">
          Menu Sections in This Package
        </p>
        <div className="divide-y divide-[#ececef] overflow-hidden rounded-[12px] border border-[#e5e5ea] bg-white">
          {selectedPkg.slots.map((slot) => (
            <div
              key={slot.categoryId}
              className="flex items-center justify-between gap-2 px-3 py-2.5"
            >
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'category', categoryId: slot.categoryId })}
                className="min-w-0 flex-1 text-left cursor-pointer"
              >
                <p className="truncate text-[13.5px] font-medium text-[#1d1d1f]">
                  {slot.shortLabel || slot.label}
                </p>
                <p className="text-[11.5px] text-[#6e6e73]">
                  {isUnlimitedSlotLimit(slot.limit)
                    ? 'Unlimited picks'
                    : `Pick ${slot.limit}`}
                  {' · Tap to edit dishes'}
                </p>
              </button>
              <button
                type="button"
                onClick={() =>
                  updatePkg({
                    slots: selectedPkg.slots.filter((s) => s.categoryId !== slot.categoryId),
                  })
                }
                aria-label={`Remove ${slot.label}`}
                className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[7px] text-[#6e6e73] hover:bg-[#fff5f5] hover:text-[#b42318] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={60}
            placeholder="New section (e.g. Desserts)"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            className="h-[40px] flex-1 rounded-[9px] border border-[#d2d2d7] bg-white px-3 text-[14px]"
          />
          <button
            type="button"
            disabled={!newCatName.trim()}
            onClick={addCategory}
            className="inline-flex h-[40px] items-center gap-1 rounded-[9px] bg-[#1d1d1f] px-3.5 text-[13px] font-medium text-white cursor-pointer disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Fixed Always-Included Items */}
      <div className="space-y-2 border-t border-[#ececef] pt-4">
        <p className="text-[13px] font-semibold text-[#1d1d1f]">
          Always Included Items (optional)
        </p>
        <p className="text-[12px] text-[#6e6e73]">
          Items served automatically with this package (like Salad, Pickle, Papad).
        </p>
        {(selectedPkg.fixedItems ?? []).length > 0 && (
          <div className="space-y-1.5">
            {(selectedPkg.fixedItems ?? []).map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-[9px] border border-[#e5e5ea] bg-[#fafafc] px-3 py-2 text-[13.5px]"
              >
                <span className="truncate">{item}</span>
                <button
                  type="button"
                  onClick={() =>
                    updatePkg({
                      fixedItems: (selectedPkg.fixedItems ?? []).filter((_, i) => i !== idx),
                    })
                  }
                  aria-label={`Remove ${item}`}
                  className="text-[#6e6e73] hover:text-[#b42318] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={60}
            placeholder="e.g. Green Salad"
            value={newFixedItem}
            onChange={(e) => setNewFixedItem(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addFixedItem();
              }
            }}
            className="h-[40px] flex-1 rounded-[9px] border border-[#d2d2d7] bg-white px-3 text-[14px]"
          />
          <button
            type="button"
            disabled={!newFixedItem.trim()}
            onClick={addFixedItem}
            className="h-[40px] rounded-[9px] border border-[#d2d2d7] bg-white px-3.5 text-[13px] font-medium text-[#1d1d1f] cursor-pointer disabled:opacity-40"
          >
            Add
          </button>
        </div>
      </div>

      {business.packages.length > 1 && (
        <div className="border-t border-[#ececef] pt-4">
          <button
            type="button"
            onClick={() => {
              if (confirmDeleteId !== selectedPkg.id) {
                setConfirmDeleteId(selectedPkg.id);
                return;
              }
              onUpdateBusiness((prev) => ({
                ...prev,
                packages: prev.packages.filter((p) => p.id !== selectedPkg.id),
              }));
              onNavigate({ kind: 'packages' });
            }}
            className={`flex h-[44px] w-full items-center justify-center gap-1.5 rounded-[10px] text-[14px] font-medium cursor-pointer ${
              confirmDeleteId === selectedPkg.id
                ? 'bg-[#b42318] text-white'
                : 'border border-[#ffd2d2] bg-[#fff5f5] text-[#b42318]'
            }`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>
              {confirmDeleteId === selectedPkg.id
                ? 'Tap again to remove package'
                : 'Remove Package'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            ADD-ONS INSPECTOR                               */
/* -------------------------------------------------------------------------- */

const ADDON_TYPE_OPTIONS: Array<{ id: AddOnType; label: string }> = [
  { id: 'flat', label: 'Fixed Fee' },
  { id: 'per-guest', label: 'Per Guest' },
  { id: 'unit', label: 'Per Item/Unit' },
  { id: 'quote', label: 'Ask Quote' },
];

export function AddOnsInspector({
  business,
  addOnId,
  onUpdateBusiness,
  onNavigate,
}: {
  business: CatererBusiness;
  addOnId?: string;
  onUpdateBusiness: (fn: (prev: CatererBusiness) => CatererBusiness) => void;
  onNavigate: (target: StudioTarget) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const selected = addOnId ? business.addOns.find((a) => a.id === addOnId) : undefined;

  const handleAdd = () => {
    const ao = createDefaultAddOn();
    onUpdateBusiness((prev) => ({ ...prev, addOns: [...prev.addOns, ao] }));
    onNavigate({ kind: 'addons', addOnId: ao.id });
  };

  if (!selected) {
    return (
      <div className="space-y-4">
        <ToggleRow
          label="Show Add-Ons section"
          hint="Optional extras like live counters, crockery, or service staff"
          checked={business.slipSections?.showAddOns !== false}
          onChange={(val) =>
            onUpdateBusiness((prev) => ({
              ...prev,
              slipSections: { ...prev.slipSections, showAddOns: val },
            }))
          }
        />

        <div className="divide-y divide-[#ececef] overflow-hidden rounded-[12px] border border-[#e5e5ea] bg-white">
          {business.addOns.length === 0 ? (
            <p className="px-4 py-6 text-center text-[13px] text-[#6e6e73]">
              No add-ons yet.
            </p>
          ) : (
            business.addOns.map((ao) => (
              <button
                key={ao.id}
                type="button"
                onClick={() => onNavigate({ kind: 'addons', addOnId: ao.id })}
                className="flex min-h-[52px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[#f5f8fc] cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-medium text-[#1d1d1f]">
                    {ao.name}
                  </p>
                  <p className="text-[12px] text-[#6e6e73] tabular-nums">
                    {ao.type === 'quote'
                      ? 'Quote on call'
                      : `₹${ao.rate ?? 0} · ${ao.type === 'per-guest' ? 'per guest' : ao.type === 'unit' ? `per ${ao.unitLabel || 'unit'}` : 'flat'}`}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#86868b]" aria-hidden="true" />
              </button>
            ))
          )}
        </div>

        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex h-[44px] w-full items-center justify-center gap-1.5 rounded-[11px] bg-[#0071e3] text-[14px] font-medium text-white hover:bg-[#0077ed] cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add New Extra / Add-On</span>
        </button>
      </div>
    );
  }

  const updateAo = (patch: Partial<AddOnItem>) => {
    onUpdateBusiness((prev) => ({
      ...prev,
      addOns: prev.addOns.map((a) => (a.id === selected.id ? { ...a, ...patch } : a)),
    }));
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => onNavigate({ kind: 'addons' })}
        className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0071e3] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>All add-ons</span>
      </button>

      <div>
        <label className={labelCls}>Name</label>
        <input
          type="text"
          maxLength={80}
          value={selected.name}
          onChange={(e) => updateAo({ name: e.target.value })}
          className={inputCls}
        />
      </div>

      <div>
        <label className={labelCls}>Short Description (optional)</label>
        <input
          type="text"
          maxLength={140}
          value={selected.detail}
          onChange={(e) => updateAo({ detail: e.target.value })}
          className={inputCls}
        />
      </div>

      <div>
        <span className={labelCls}>Pricing Style</span>
        <div className="mt-1 grid grid-cols-2 gap-1.5">
          {ADDON_TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => updateAo({ type: opt.id })}
              className={`h-[38px] rounded-[9px] text-[13px] font-medium cursor-pointer ${
                selected.type === opt.id
                  ? 'bg-[#0071e3] text-white'
                  : 'border border-[#d2d2d7] bg-white text-[#1d1d1f]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {selected.type !== 'quote' && (
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className={labelCls}>Price (₹)</label>
            <input
              type="number"
              min={0}
              value={selected.rate ?? 0}
              onChange={(e) => updateAo({ rate: Math.max(0, Number(e.target.value) || 0) })}
              className={`${inputCls} tabular-nums`}
            />
          </div>
          {selected.type === 'unit' && (
            <div>
              <label className={labelCls}>Unit Label</label>
              <input
                type="text"
                maxLength={24}
                placeholder="e.g. counter"
                value={selected.unitLabel ?? ''}
                onChange={(e) => updateAo({ unitLabel: e.target.value })}
                className={inputCls}
              />
            </div>
          )}
        </div>
      )}

      <div className="border-t border-[#ececef] pt-4">
        <button
          type="button"
          onClick={() => {
            if (!confirmDelete) {
              setConfirmDelete(true);
              return;
            }
            onUpdateBusiness((prev) => ({
              ...prev,
              addOns: prev.addOns.filter((a) => a.id !== selected.id),
            }));
            onNavigate({ kind: 'addons' });
          }}
          className={`flex h-[44px] w-full items-center justify-center gap-1.5 rounded-[10px] text-[14px] font-medium cursor-pointer ${
            confirmDelete
              ? 'bg-[#b42318] text-white'
              : 'border border-[#ffd2d2] bg-[#fff5f5] text-[#b42318]'
          }`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>{confirmDelete ? 'Tap again to remove' : 'Remove Add-On'}</span>
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                       BULK ITEM & CATEGORY INSPECTOR                       */
/* -------------------------------------------------------------------------- */

export function BulkInspector({
  business,
  itemId,
  category,
  isNew,
  onUpdateBusiness,
  onNavigate,
  onClose,
}: {
  business: CatererBusiness;
  itemId?: string;
  category?: string;
  isNew?: boolean;
  onUpdateBusiness: (fn: (prev: CatererBusiness) => CatererBusiness) => void;
  onNavigate: (target: StudioTarget) => void;
  onClose: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draft, setDraft] = useState<BulkCatalogItem>(() =>
    createDefaultBulkItem(category ?? 'Menu Items')
  );
  const [newCatName, setNewCatName] = useState(category ?? '');

  const items = business.bulkItems ?? [];
  const canEditDishImages = resolveManagePermissions(business.managePermissions).allowDishImages;

  if (isNew) {
    const handleAdd = (e: React.FormEvent) => {
      e.preventDefault();
      if (!draft.name.trim()) return;
      onUpdateBusiness((prev) => ({
        ...prev,
        bulkItems: [...(prev.bulkItems ?? []), { ...draft, name: draft.name.trim() }],
      }));
      onNavigate({ kind: 'bulkCategory', category: draft.category });
    };
    return (
      <form onSubmit={handleAdd} className="space-y-4">
        <div>
          <label className={labelCls}>Item Name</label>
          <input
            type="text"
            autoFocus
            required
            maxLength={100}
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Category</label>
          <input
            type="text"
            maxLength={60}
            value={draft.category}
            onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <span className={labelCls}>Food Type</span>
          <DietSegmented
            value={business.isPureVeg ? 'veg' : draft.diet}
            onChange={(diet) => setDraft({ ...draft, diet })}
            pureVeg={business.isPureVeg}
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className={labelCls}>Price (₹)</label>
            <input
              type="number"
              min={0}
              value={draft.rate}
              onChange={(e) => setDraft({ ...draft, rate: Math.max(0, Number(e.target.value) || 0) })}
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Unit (kg, box, pc)</label>
            <input
              type="text"
              maxLength={24}
              value={draft.unitLabel}
              onChange={(e) => setDraft({ ...draft, unitLabel: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
        {canEditDishImages && (
          <UnifiedImageInput
            label="Item Photo (optional)"
            value={draft.imageUrl ?? ''}
            onChange={(url) => setDraft({ ...draft, imageUrl: url || undefined })}
          />
        )}
        <button
          type="submit"
          disabled={!draft.name.trim()}
          className="h-[46px] w-full rounded-[11px] bg-[#0071e3] text-[15px] font-medium text-white cursor-pointer disabled:opacity-45"
        >
          Add Item to Slip
        </button>
      </form>
    );
  }

  if (category && !itemId) {
    const catItems = items.filter((b) => (b.category.trim() || 'Menu Items') === category);
    const renameCategory = () => {
      const trimmed = newCatName.trim();
      if (!trimmed || trimmed === category) return;
      onUpdateBusiness((prev) => ({
        ...prev,
        bulkItems: (prev.bulkItems ?? []).map((b) =>
          (b.category.trim() || 'Menu Items') === category ? { ...b, category: trimmed } : b
        ),
      }));
      onNavigate({ kind: 'bulkCategory', category: trimmed });
    };

    return (
      <div className="space-y-4">
        {canEditDishImages && (
          <UnifiedImageInput
            label="Section Photo (optional)"
            value={business.sectionImages?.[category] ?? ''}
            onChange={(url) =>
              onUpdateBusiness((prev) => {
                const nextMap = { ...(prev.sectionImages ?? {}) };
                if (url) nextMap[category] = url;
                else delete nextMap[category];
                return { ...prev, sectionImages: nextMap };
              })
            }
          />
        )}
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={60}
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            className="h-[42px] flex-1 rounded-[10px] border border-[#d2d2d7] bg-white px-3 text-[14px]"
          />
          <button
            type="button"
            onClick={renameCategory}
            className="h-[42px] rounded-[10px] border border-[#d2d2d7] bg-white px-3.5 text-[13px] font-medium cursor-pointer"
          >
            Rename
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigate({ kind: 'newBulkItem', category })}
          className="inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-[10px] bg-[#0071e3] text-[13.5px] font-medium text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Item in {category}</span>
        </button>

        <div className="divide-y divide-[#ececef] overflow-hidden rounded-[12px] border border-[#e5e5ea] bg-white">
          {catItems.map((it) => (
            <button
              key={it.id}
              type="button"
              onClick={() => onNavigate({ kind: 'bulkItem', itemId: it.id })}
              className="flex min-h-[48px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[#f5f8fc] cursor-pointer"
            >
              <div className="min-w-0">
                <p className="truncate text-[14px] font-medium text-[#1d1d1f]">{it.name}</p>
                <p className="text-[12px] text-[#6e6e73] tabular-nums">
                  {it.rate > 0 ? `₹${it.rate}/${it.unitLabel}` : it.priceLabel || it.unitLabel}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#86868b]" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  const existing = items.find((b) => b.id === itemId);
  if (!existing) return null;

  const updateItem = (patch: Partial<BulkCatalogItem>) => {
    onUpdateBusiness((prev) => ({
      ...prev,
      bulkItems: (prev.bulkItems ?? []).map((b) => (b.id === existing.id ? { ...b, ...patch } : b)),
    }));
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() =>
          onNavigate({
            kind: 'bulkCategory',
            category: existing.category.trim() || 'Menu Items',
          })
        }
        className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0071e3] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to {existing.category || 'category'}</span>
      </button>

      <div>
        <label className={labelCls}>Item Name</label>
        <input
          type="text"
          maxLength={100}
          value={existing.name}
          onChange={(e) => updateItem({ name: e.target.value })}
          className={inputCls}
        />
      </div>

      <div>
        <label className={labelCls}>Category</label>
        <input
          type="text"
          maxLength={60}
          value={existing.category}
          onChange={(e) => updateItem({ category: e.target.value })}
          className={inputCls}
        />
      </div>

      <div>
        <span className={labelCls}>Food Type</span>
        <DietSegmented
          value={existing.diet}
          onChange={(diet) => updateItem({ diet })}
          pureVeg={business.isPureVeg}
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className={labelCls}>Price (₹)</label>
          <input
            type="number"
            min={0}
            value={existing.rate}
            onChange={(e) => updateItem({ rate: Math.max(0, Number(e.target.value) || 0) })}
            className={`${inputCls} tabular-nums`}
          />
        </div>
        <div>
          <label className={labelCls}>Unit (kg, box, pc)</label>
          <input
            type="text"
            maxLength={24}
            value={existing.unitLabel}
            onChange={(e) => updateItem({ unitLabel: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      <div>
        <label className={labelCls}>Short Note (optional)</label>
        <input
          type="text"
          maxLength={140}
          value={existing.note ?? ''}
          onChange={(e) => updateItem({ note: e.target.value })}
          className={inputCls}
        />
      </div>

      <div>
        <label className={labelCls}>Customer Input Box Label (optional)</label>
        <p className="mt-0.5 text-[11px] text-[#6e6e73]">
          Show a typing box on this item (e.g. Enter Size 90x90, KV, or Colour).
        </p>
        <input
          type="text"
          maxLength={60}
          placeholder="e.g. Enter Size (ft) or Spec"
          value={existing.customInputLabel ?? ''}
          onChange={(e) =>
            updateItem({ customInputLabel: e.target.value || undefined })
          }
          className={inputCls}
        />
      </div>

      <div>
        <label className={labelCls}>Capacity / Guest Fit Hint (optional)</label>
        <input
          type="text"
          maxLength={60}
          placeholder="e.g. Fits 250–300 guests"
          value={existing.capacityHint ?? ''}
          onChange={(e) =>
            updateItem({ capacityHint: e.target.value || undefined })
          }
          className={inputCls}
        />
      </div>

      {canEditDishImages && (
        <UnifiedImageInput
          label="Item Photo (optional · menu & PDF)"
          value={existing.imageUrl ?? ''}
          onChange={(url) => updateItem({ imageUrl: url || undefined })}
        />
      )}

      <div className="border-t border-[#ececef] pt-4">
        <button
          type="button"
          onClick={() => {
            if (!confirmDelete) {
              setConfirmDelete(true);
              return;
            }
            onUpdateBusiness((prev) => ({
              ...prev,
              bulkItems: (prev.bulkItems ?? []).filter((b) => b.id !== existing.id),
            }));
            onClose();
          }}
          className={`flex h-[44px] w-full items-center justify-center gap-1.5 rounded-[10px] text-[14px] font-medium cursor-pointer ${
            confirmDelete
              ? 'bg-[#b42318] text-white'
              : 'border border-[#ffd2d2] bg-[#fff5f5] text-[#b42318]'
          }`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>{confirmDelete ? 'Tap again to remove' : 'Remove Item'}</span>
        </button>
      </div>
    </div>
  );
}
