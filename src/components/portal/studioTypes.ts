import type {
  AddOnItem,
  BulkCatalogItem,
  CatererBusiness,
  PackageDefinition,
} from '../../types/menuslip';

export type StudioTarget =
  | { kind: 'header' }
  | { kind: 'controls' }
  | { kind: 'packages'; packageId?: string }
  | { kind: 'dish'; dishId: string; categoryId: string }
  | { kind: 'newDish'; categoryId: string }
  | { kind: 'category'; categoryId: string }
  | { kind: 'bulkItem'; itemId: string }
  | { kind: 'newBulkItem'; category: string }
  | { kind: 'bulkCategory'; category: string }
  | { kind: 'addons'; addOnId?: string }
  | { kind: 'bottomBar' }
  | { kind: 'footer' }
  | { kind: 'theme' }
  | { kind: 'photos' }
  | { kind: 'share' }
  | { kind: 'sheets' }
  | { kind: 'submissions' }
  | { kind: 'customerForm' }
  | { kind: 'modules' }
  | { kind: 'hidden' };

export function makeStudioId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getTargetTitle(
  target: StudioTarget,
  business: CatererBusiness
): string {
  switch (target.kind) {
    case 'header':
      return 'Header & Branding';
    case 'controls':
      return 'Guests & Diet';
    case 'packages': {
      if (target.packageId) {
        const pkg = business.packages.find((p) => p.id === target.packageId);
        return pkg ? pkg.name || 'Edit Package' : 'Packages';
      }
      return 'Packages';
    }
    case 'dish': {
      const dish = business.dishes.find((d) => d.id === target.dishId);
      return dish ? 'Edit Dish' : 'Dish';
    }
    case 'newDish':
      return 'Add New Dish';
    case 'category': {
      for (const pkg of business.packages) {
        const slot = pkg.slots.find((s) => s.categoryId === target.categoryId);
        if (slot) return slot.shortLabel || slot.label;
      }
      return 'Menu Section';
    }
    case 'bulkItem':
      return 'Edit Item';
    case 'newBulkItem':
      return 'Add New Item';
    case 'bulkCategory':
      return target.category || 'Category';
    case 'addons':
      return target.addOnId ? 'Edit Add-On' : 'Add-Ons & Extras';
    case 'bottomBar':
      return 'Bottom Bar & Send';
    case 'footer':
      return 'Footer & Status';
    case 'theme':
      return 'Theme & Colors';
    case 'photos':
      return 'Photos';
    case 'share':
      return 'Share Link';
    case 'sheets':
      return 'Google Sheet';
    case 'submissions':
      return 'Received Slips';
    case 'customerForm':
      return 'Customer Info Form';
    case 'modules':
      return 'Optional Add-Ons & Proof';
    case 'hidden':
      return 'Hidden Sections';
  }
}

export function createDefaultAddOn(): AddOnItem {
  return {
    id: makeStudioId('ao'),
    type: 'flat',
    name: 'Live Counter',
    detail: '',
    rate: 5000,
    unitLabel: 'event',
    maxQuantity: 10,
  };
}

export function createDefaultPackage(existingCount: number): PackageDefinition {
  return {
    id: makeStudioId('pkg'),
    name: `Package ${existingCount + 1}`,
    tagline: '',
    minGuests: 50,
    serviceDuration: '3 hours',
    slabs: [{ min: 50, max: null, rate: 500 }],
    slots: [
      {
        categoryId: makeStudioId('cat'),
        label: 'Starters',
        shortLabel: 'Starters',
        limit: 2,
        extraDishRate: 0,
      },
      {
        categoryId: makeStudioId('cat'),
        label: 'Main Course',
        shortLabel: 'Mains',
        limit: 3,
        extraDishRate: 0,
      },
    ],
    inclusions: [],
    exclusions: [],
  };
}

export function createDefaultBulkItem(category: string): BulkCatalogItem {
  return {
    id: makeStudioId('blk'),
    category: category.trim() || 'Menu Items',
    name: '',
    diet: 'veg',
    jainAvailable: false,
    unitLabel: 'kg',
    rate: 0,
    minQty: 1,
    step: 1,
  };
}
