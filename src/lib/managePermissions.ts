import type { ManagePermissions } from '../types/menuslip';

export function resolveManagePermissions(
  raw?: ManagePermissions
): Required<ManagePermissions> {
  return {
    allowDishImages: Boolean(raw?.allowDishImages),
    allowPdfMode: raw?.allowPdfMode !== false,
    allowCustomerForm: raw?.allowCustomerForm !== false,
    allowGoogleSheet: raw?.allowGoogleSheet !== false,
    allowBulkImport: raw?.allowBulkImport !== false,
    allowPackages: raw?.allowPackages !== false,
    allowAddOns: raw?.allowAddOns !== false,
    allowTheme: raw?.allowTheme !== false,
    allowGallery: raw?.allowGallery !== false,
    allowStaffShare: raw?.allowStaffShare !== false,
    allowMultiFunctionMenus: Boolean(raw?.allowMultiFunctionMenus),
    allowMultiPackageSelect: Boolean(raw?.allowMultiPackageSelect),
    allowTrustProof: Boolean(raw?.allowTrustProof),
    allowPackageCompare: Boolean(raw?.allowPackageCompare),
    allowEventDays: Boolean(raw?.allowEventDays),
    allowThemeSwatches: Boolean(raw?.allowThemeSwatches),
    allowBookingTerms: Boolean(raw?.allowBookingTerms),
    allowAdvanceUpi: Boolean(raw?.allowAdvanceUpi),
  };
}
