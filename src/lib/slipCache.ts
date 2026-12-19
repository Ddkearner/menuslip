import type { CatererBusiness, GalleryPhoto } from '../types/menuslip';

const BIZ_CACHE_PREFIX = 'menuslip_biz_cache_v1:';
const GALLERY_MEMORY_CACHE = new Map<string, GalleryPhoto[]>();
const LOGO_MEMORY_CACHE = new Map<string, string>();

interface CachedBusinessEntry {
  cachedAt: number;
  business: CatererBusiness;
}

export function readCachedBusiness(slug: string): CatererBusiness | null {
  if (!slug || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${BIZ_CACHE_PREFIX}${slug}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedBusinessEntry;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.business ||
      parsed.business.slug !== slug ||
      !Array.isArray(parsed.business.packages) ||
      !Array.isArray(parsed.business.dishes)
    ) {
      return null;
    }
    return parsed.business;
  } catch {
    return null;
  }
}

export function writeCachedBusiness(slug: string, business: CatererBusiness): void {
  if (!slug || typeof window === 'undefined') return;
  try {
    // Never store heavy base64 images inside localStorage menu cache
    const lightweightGallery = (business.gallery ?? []).filter(
      (p) => p && typeof p.src === 'string' && !p.src.startsWith('data:')
    );
    const photoCount = Math.max(
      business.gallery?.length ?? 0,
      business.galleryCount ?? 0
    );
    const rawLogo = typeof business.brandLogoUrl === 'string' ? business.brandLogoUrl : '';
    const lightweightLogo = rawLogo.startsWith('data:') ? 'media:logo' : rawLogo;
    if (rawLogo.startsWith('data:')) {
      LOGO_MEMORY_CACHE.set(slug, rawLogo);
    }
    const slimBusiness: CatererBusiness = {
      ...business,
      brandLogoUrl: lightweightLogo,
      gallery: lightweightGallery,
      galleryCount: photoCount,
    };
    const payload: CachedBusinessEntry = {
      cachedAt: Date.now(),
      business: slimBusiness,
    };
    window.localStorage.setItem(
      `${BIZ_CACHE_PREFIX}${slug}`,
      JSON.stringify(payload)
    );
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function clearCachedBusiness(slug: string): void {
  if (!slug || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${BIZ_CACHE_PREFIX}${slug}`);
  } catch {
    // Ignore
  }
  GALLERY_MEMORY_CACHE.delete(slug);
  LOGO_MEMORY_CACHE.delete(slug);
}

export function readCachedGallery(slug: string): GalleryPhoto[] | null {
  if (!slug) return null;
  return GALLERY_MEMORY_CACHE.get(slug) ?? null;
}

export function writeCachedGallery(slug: string, photos: GalleryPhoto[]): void {
  if (!slug) return;
  GALLERY_MEMORY_CACHE.set(slug, photos);
}

export function readCachedLogo(slug: string): string | null {
  if (!slug) return null;
  return LOGO_MEMORY_CACHE.has(slug) ? LOGO_MEMORY_CACHE.get(slug) ?? '' : null;
}

export function writeCachedLogo(slug: string, src: string): void {
  if (!slug) return;
  LOGO_MEMORY_CACHE.set(slug, src);
}

export function clearCachedLogo(slug: string): void {
  if (!slug) return;
  LOGO_MEMORY_CACHE.delete(slug);
}
