export type OperatingMode = 'A' | 'B' | 'C';

export type DishBoundaryMode = 'strict' | 'paid-upgrade';

export type DietPreference = 'veg' | 'veg-nonveg' | 'jain';

export type DishDiet = 'veg' | 'non-veg' | 'egg';

export type GalleryCategory =
  | 'Buffet Setup'
  | 'Live Counters'
  | 'Crockery Quality'
  | 'Past Events';

export interface GalleryPhoto {
  id: string;
  category: GalleryCategory;
  src: string;
  caption: string;
  guestsContext: string;
}

export interface GuestSlab {
  min: number;
  max: number | null;
  rate: number;
}

export interface SlotRule {
  categoryId: string;
  label: string;
  shortLabel?: string;
  helperText?: string;
  limit: number;
  extraDishRate: number;
  allowNonVeg?: boolean;
}

export interface PackageDefinition {
  id: string;
  name: string;
  tagline: string;
  minGuests: number;
  serviceDuration: string;
  slabs: GuestSlab[];
  slots: SlotRule[];
  inclusions: string[];
  exclusions: string[];
}

export interface DishItem {
  id: string;
  categoryId: string;
  name: string;
  diet: DishDiet;
  jainAvailable: boolean;
  premiumUpgradePerGuest?: number;
  note?: string;
}

export type AddOnType = 'flat' | 'per-guest' | 'unit' | 'quote';

export interface AddOnItem {
  id: string;
  type: AddOnType;
  name: string;
  detail: string;
  rate?: number;
  unitLabel?: string;
  maxQuantity?: number;
}

export type ThemePresetId =
  | 'forest'
  | 'apple'
  | 'doodle'
  | 'noir'
  | 'royal'
  | 'zen'
  | 'receipt'
  | 'pastel'
  | 'brutal'
  | 'olive'
  | 'terracotta'
  | 'slate'
  | 'saffron'
  | 'obsidian';

export interface CatererConfig {
  brandName: string;
  city: string;
  serviceWindowNote: string;
  whatsappNumber: string;
  displayPhone: string;
  operatingMode: OperatingMode;
  rangeVariance: number;
  taxInclusive: boolean;
  taxRate: number;
  dishBoundaryMode: DishBoundaryMode;
  disclaimer: string;
  themePreset?: ThemePresetId;
  customAccent?: string;
  gallery: GalleryPhoto[];
  galleryCount?: number;
  packages: PackageDefinition[];
  dishes: DishItem[];
  addOns: AddOnItem[];
}

export interface CatererBusiness extends CatererConfig {
  slug: string;
  isPublished: boolean;
  ownerId?: string;
  syncedToCloud?: boolean;
}

export interface OnboardingRequest {
  id: string;
  brandName: string;
  city: string;
  desiredSlug: string;
  whatsappNumber: string;
  status: 'new' | 'reviewed';
  createdAt?: unknown;
}

export type MealSlot = '' | 'Breakfast' | 'Lunch' | 'Hi-Tea' | 'Dinner';

export interface EventContext {
  eventType: string;
  eventDate: string;
  mealSlot?: MealSlot;
  locality: string;
  notes?: string;
  guestCount: number;
  diet: DietPreference;
}

export interface SelectionState {
  context: EventContext;
  packageId: string;
  selectedDishIds: string[];
  selectedAddOnIds: string[];
  unitAddOnQuantities: Record<string, number>;
}

export interface SlotBreakdown {
  categoryId: string;
  label: string;
  shortLabel?: string;
  limit: number;
  selectedDishes: DishItem[];
  extraCount: number;
  extraDishRate: number;
  extraSurchargePerGuest: number;
  premiumSurchargePerGuest: number;
}

export interface EstimateBreakdown {
  enteredGuests: number;
  minGuests: number;
  effectiveGuests: number;
  isBelowMinGuests: boolean;
  baseRatePerGuest: number;
  activeSlabLabel: string;
  extraDishPerGuest: number;
  premiumDishPerGuest: number;
  totalDishSurchargePerGuest: number;
  foodSubtotal: number;
  perGuestAddOnRate: number;
  perGuestAddOnSubtotal: number;
  unitAddOnSubtotal: number;
  fixedFeeSubtotal: number;
  preTaxSubtotal: number;
  taxRate: number;
  taxInclusive: boolean;
  taxAmount: number;
  exactTotal: number;
  rangeLow: number;
  rangeHigh: number;
  quoteRequiredAddOns: AddOnItem[];
  selectedFlatAddOns: AddOnItem[];
  selectedPerGuestAddOns: AddOnItem[];
  selectedUnitAddOns: Array<{ item: AddOnItem; quantity: number; subtotal: number }>;
  slotBreakdowns: SlotBreakdown[];
  totalSelectedDishes: number;
  totalAllowedDishes: number;
  extraDishesCount: number;
}
