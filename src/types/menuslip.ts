export type OperatingMode = 'A' | 'B' | 'C';

export type DishBoundaryMode = 'strict' | 'paid-upgrade';

export type DietPreference = 'veg' | 'veg-nonveg' | 'jain';

export type DishDiet = 'veg' | 'non-veg' | 'egg';

export type CatalogType = 'packages' | 'bulk' | 'hybrid';

export type BusinessType = 'catering' | 'tent-decor';

export type SlipLanguage = 'en' | 'hi' | 'hinglish';

export type OrderMode = 'packages' | 'bulk';

export interface GalleryPhoto {
  id: string;
  src: string;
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
  limit: number | null;
  extraDishRate: number;
  allowNonVeg?: boolean;
  imageUrl?: string;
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
  fixedItems?: string[];
  nonVegRateAddOn?: number;
  capacityHint?: string;
}

export interface DishItem {
  id: string;
  categoryId: string;
  name: string;
  diet: DishDiet;
  jainAvailable: boolean;
  packageIds?: string[];
  premiumUpgradePerGuest?: number;
  note?: string;
  imageUrl?: string;
}

export interface BulkItemVariant {
  id: string;
  label: string;
  rate: number;
  priceLabel?: string;
}

export interface BulkCatalogItem {
  id: string;
  category: string;
  name: string;
  diet: DishDiet;
  jainAvailable: boolean;
  unitLabel: string;
  rate: number;
  priceLabel?: string;
  variants?: BulkItemVariant[];
  minQty?: number;
  step?: number;
  servesHint?: string;
  note?: string;
  imageUrl?: string;
  customInputLabel?: string;
  customInputPlaceholder?: string;
  capacityHint?: string;
}

export interface SlipSections {
  showHeader?: boolean;
  showCityInHeader?: boolean;
  showCredentialsStrip?: boolean;
  showPhotosButton?: boolean;
  showCallButton?: boolean;
  showWhatsAppButton?: boolean;
  showGuestCount?: boolean;
  showDietFilter?: boolean;
  showOrderModeTabs?: boolean;
  showPackages?: boolean;
  showAddOns?: boolean;
  showSearch?: boolean;
  showCustomDishRequest?: boolean;
  showBottomBar?: boolean;
  showFooter?: boolean;
  menuExpandAll?: boolean;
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
  | 'apple'
  | 'material'
  | 'bento'
  | 'swiss'
  | 'utility'
  | 'editorial'
  | 'fluent'
  | 'forest'
  | 'doodle'
  | 'noir'
  | 'royal'
  | 'zen'
  | 'receipt'
  | 'pastel'
  | 'brutal'
  | 'olive'
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter'
  | 'terracotta'
  | 'slate'
  | 'saffron'
  | 'obsidian';

export type HeaderBrandDisplay = 'logo-and-name' | 'logo-only' | 'name-only';

export type HeaderLogoSize = 'sm' | 'md' | 'lg';

export type HeaderButtonIcon =
  | 'instagram'
  | 'map'
  | 'globe'
  | 'youtube'
  | 'facebook'
  | 'file'
  | 'star'
  | 'link';

export interface HeaderCustomButton {
  id: string;
  label: string;
  url: string;
  icon?: HeaderButtonIcon;
}

export type HeaderCredentialKind = 'license' | 'certificate';

export interface HeaderCredential {
  id: string;
  kind: HeaderCredentialKind;
  label: string;
  number?: string;
  issuer?: string;
  url?: string;
}

export type HeaderLinksStyle = 'sheet' | 'inline';

export type CustomerInfoFieldType =
  | 'text'
  | 'textarea'
  | 'tel'
  | 'number'
  | 'date'
  | 'select'
  | 'radio'
  | 'checkbox';

export interface CustomerInfoField {
  id: string;
  label: string;
  type: CustomerInfoFieldType;
  placeholder?: string;
  options?: string[];
  required?: boolean;
}

export type BuiltinCustomerFieldId = 'date' | 'location' | 'mealSlot' | 'occasion' | 'notes';

export interface CustomerFormFieldConfig {
  id: string;
  kind: 'builtin' | 'custom';
  label: string;
  enabled: boolean;
  required?: boolean;
  type?: CustomerInfoFieldType;
  placeholder?: string;
  options?: string[];
}

export interface CustomerFormConfig {
  defaultExpanded: boolean;
  sectionTitle?: string;
  fields: CustomerFormFieldConfig[];
}

export interface ManagePermissions {
  allowDishImages?: boolean;
  allowPdfMode?: boolean;
  allowCustomerForm?: boolean;
  allowGoogleSheet?: boolean;
  allowBulkImport?: boolean;
  allowPackages?: boolean;
  allowAddOns?: boolean;
  allowTheme?: boolean;
  allowGallery?: boolean;
  allowStaffShare?: boolean;
  allowMultiFunctionMenus?: boolean;
  allowMultiPackageSelect?: boolean;
  allowTrustProof?: boolean;
  allowPackageCompare?: boolean;
  allowEventDays?: boolean;
  allowThemeSwatches?: boolean;
  allowBookingTerms?: boolean;
  allowAdvanceUpi?: boolean;
}

export interface TrustStat {
  label: string;
  value: string;
}

export interface ClientReview {
  id: string;
  author: string;
  eventTag?: string;
  rating: number;
  quote: string;
}

export interface ThemeSwatchOption {
  id: string;
  label: string;
  primaryHex: string;
  secondaryHex?: string;
  photoUrl?: string;
}

export interface BookingTermsConfig {
  included?: string;
  excluded?: string;
}

export type PdfSocialPlatform = 'instagram' | 'facebook' | 'youtube' | 'website';

export interface PdfSocialHandle {
  platform: PdfSocialPlatform;
  handle: string;
}

export interface PdfLetterheadConfig {
  topBlessing?: string;
  brandPrimaryColor?: string;
  brandSecondaryColor?: string;
  fontStyle?: 'modern' | 'classic';
  officeAddress?: string;
  contactLines?: string[];
  showQrCode?: boolean;
  qrTargetUrl?: string;
  qrCaption?: string;
  socialHandles?: PdfSocialHandle[];
  showVegBadge?: boolean;
  watermarkOpacity?: number;
  watermarkScale?: 'md' | 'lg' | 'xl';
}

export interface FunctionPlanTab {
  id: string;
  label: string;
  date: string;
  mealSlot?: MealSlot;
  guestCount: number;
  diet: DietPreference;
  packageId: string;
  selectedPackageIds?: string[];
  orderMode?: OrderMode;
  selectedDishIds: string[];
  bulkQuantities?: Record<string, number>;
  selectedAddOnIds: string[];
  customCategoryDishes?: Record<string, string[]>;
}

export interface LinearDayMealPlan {
  packageId: string;
  guestCount: number;
  selectedDishIds: string[];
  customCategoryDishes?: Record<string, string[]>;
}

export interface LinearDayPlan {
  id: string;
  label: string;
  date: string;
  meals: Record<string, LinearDayMealPlan>;
}

export interface CatererConfig {
  businessType?: BusinessType;
  brandName: string;
  city: string;
  brandLogoUrl?: string;
  headerBannerUrl?: string;
  headerBrandDisplay?: HeaderBrandDisplay;
  headerLogoSize?: HeaderLogoSize;
  headerTagline?: string;
  headerLinksStyle?: HeaderLinksStyle;
  headerCustomButtons?: HeaderCustomButton[];
  headerCredentials?: HeaderCredential[];
  serviceWindowNote: string;
  whatsappNumber: string;
  displayPhone: string;
  sheetWebhookUrl?: string;
  operatingMode: OperatingMode;
  rangeVariance: number;
  taxInclusive: boolean;
  taxRate: number;
  dishBoundaryMode: DishBoundaryMode;
  disclaimer: string;
  themePreset?: ThemePresetId;
  customAccent?: string;
  catalogType?: CatalogType;
  allowSplitDietGuests?: boolean;
  allowMultiSession?: boolean;
  enablePdfSlip?: boolean;
  enableDishImages?: boolean;
  sectionImages?: Record<string, string>;
  customInfoFields?: CustomerInfoField[];
  customerFormConfig?: CustomerFormConfig;
  managePermissions?: ManagePermissions;
  enableMultiFunctionMenus?: boolean;
  enableLinearWeddingFlow?: boolean;
  presetFunctionLabels?: string[];
  allowMultiPackageSelect?: boolean;
  allowPerCategoryCustomDishes?: boolean;
  customDishPackageIds?: string[];
  enableTrustProof?: boolean;
  googleMapsUrl?: string;
  videoReelUrl?: string;
  videoReelLabel?: string;
  trustStats?: TrustStat[];
  clientReviews?: ClientReview[];
  showPackageInclusionsInline?: boolean;
  enablePackageCompare?: boolean;
  enableHindiPdf?: boolean;
  pdfLetterhead?: PdfLetterheadConfig;
  enableEventDaysMultiplier?: boolean;
  enableThemeSwatches?: boolean;
  themeSwatches?: ThemeSwatchOption[];
  showBookingTerms?: boolean;
  bookingTerms?: BookingTermsConfig;
  enableBookingConfirmation?: boolean;
  confirmationNote?: string;
  responseSlaLabel?: string;
  enableAdvanceUpi?: boolean;
  upiId?: string;
  upiPayeeName?: string;
  upiTokenLabel?: string;
  upiQrUrl?: string;
  isPureVeg?: boolean;
  dietOptionLabel?: string;
  defaultGuestCount?: number;
  lockMinGuests?: boolean;
  strictPackageMinGuests?: boolean;
  packageGuestLockNote?: string;
  slipLanguage?: SlipLanguage;
  slipSections?: SlipSections;
  bulkItems?: BulkCatalogItem[];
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
  createdAtMs?: number;
  updatedAtMs?: number;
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

export interface MealSlotBreakdownItem {
  name: string;
  diet: DishDiet;
  imageUrl?: string;
}

export interface MenuSlipSubmission {
  code: string;
  slug: string;
  brandName: string;
  city: string;
  headerTagline?: string;
  headerCredentials?: HeaderCredential[];
  headerCustomButtons?: HeaderCustomButton[];
  isPureVeg?: boolean;
  displayPhone: string;
  whatsappNumber?: string;
  brandLogoUrl?: string;
  eventType: string;
  eventDate: string;
  mealSlot?: MealSlot;
  locality: string;
  guestsText: string;
  dietLabel: string;
  packageName: string;
  estimateText: string;
  extraFunctions: string[];
  categories: Array<{
    label: string;
    dishes: MealSlotBreakdownItem[];
  }>;
  bulkItems: Array<{ label: string; quantityText: string; imageUrl?: string }>;
  addOns: string[];
  customFields?: Array<{ label: string; value: string }>;
  customDishRequest?: string;
  notes?: string;
  disclaimer?: string;
  enableHindiPdf?: boolean;
  pdfLetterhead?: PdfLetterheadConfig;
  businessType?: BusinessType;
  eventDays?: number;
  selectedThemeSwatch?: string;
  functionPlans?: Array<{
    label: string;
    date?: string;
    mealSlot?: MealSlot;
    guests: number;
    packageName?: string;
    estimateText: string;
    categories: Array<{ label: string; dishes: MealSlotBreakdownItem[] }>;
    bulkItems: Array<{ label: string; quantityText: string; imageUrl?: string }>;
  }>;
  bookingTerms?: BookingTermsConfig;
  createdAtMs: number;
}

export interface EventSession {
  id: string;
  label: string;
  date: string;
  mealSlot?: MealSlot;
  guests: number;
}

export interface EventContext {
  eventType: string;
  eventDate: string;
  mealSlot?: MealSlot;
  locality: string;
  notes?: string;
  customFields?: Array<{ label: string; value: string }>;
  customDishRequest?: string;
  customCategoryDishes?: Record<string, string[]>;
  guestCount: number;
  diet: DietPreference;
  vegGuests?: number;
  nonVegGuests?: number;
  eventDays?: number;
  selectedThemeSwatch?: string;
  customFieldValues?: Record<string, string>;
  extraSessions?: EventSession[];
}

export interface SelectionState {
  context: EventContext;
  packageId: string;
  selectedPackageIds?: string[];
  orderMode?: OrderMode;
  selectedDishIds: string[];
  bulkQuantities?: Record<string, number>;
  selectedAddOnIds: string[];
  unitAddOnQuantities: Record<string, number>;
  functions?: FunctionPlanTab[];
  activeFunctionId?: string;
  linearDays?: LinearDayPlan[];
}

export interface SlotBreakdown {
  categoryId: string;
  label: string;
  shortLabel?: string;
  limit: number | null;
  selectedDishes: DishItem[];
  extraCount: number;
  extraDishRate: number;
  extraSurchargePerGuest: number;
  premiumSurchargePerGuest: number;
}

export interface SelectedBulkLine {
  key: string;
  item: BulkCatalogItem;
  variantId?: string;
  variantLabel?: string;
  unitRate: number;
  priceLabel?: string;
  quantity: number;
  subtotal: number;
}

export interface EstimateBreakdown {
  enteredGuests: number;
  minGuests: number;
  effectiveGuests: number;
  isBelowMinGuests: boolean;
  isSplitDiet?: boolean;
  vegGuests?: number;
  nonVegGuests?: number;
  nonVegPlateRate?: number;
  bulkOrderMode?: boolean;
  bulkSubtotal?: number;
  selectedBulkItems?: SelectedBulkLine[];
  totalBulkCount?: number;
  baseRatePerGuest: number;
  hasUnpricedPackage?: boolean;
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
  hasUnlimitedSlots?: boolean;
  extraDishesCount: number;
}
