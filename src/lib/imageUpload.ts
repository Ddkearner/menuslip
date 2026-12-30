export const MAX_SINGLE_PHOTO_CHARS = 72_000;
export const MAX_TOTAL_GALLERY_CHARS = 720_000;

const COMPRESSION_PASSES: Array<{ maxDim: number; quality: number }> = [
  { maxDim: 640, quality: 0.68 },
  { maxDim: 540, quality: 0.56 },
  { maxDim: 460, quality: 0.48 },
  { maxDim: 380, quality: 0.42 },
];

function readFileAsImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Could not read ${file.name}`));
    };
    img.src = objectUrl;
  });
}

function renderToJpegDataUrl(
  img: HTMLImageElement,
  maxDim: number,
  quality: number
): string {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unavailable');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  return canvas.toDataURL('image/jpeg', quality);
}

async function compressSingleImage(file: File): Promise<string> {
  const img = await readFileAsImage(file);
  let dataUrl = '';

  for (const pass of COMPRESSION_PASSES) {
    dataUrl = renderToJpegDataUrl(img, pass.maxDim, pass.quality);
    if (dataUrl.length <= MAX_SINGLE_PHOTO_CHARS) {
      break;
    }
  }

  return dataUrl;
}

export interface CompressBatchOutput {
  images: string[];
  skippedForBudget: number;
}

export const MAX_LOGO_CHARS = 96_000;

export async function compressLogoImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (PNG, JPG, or WebP).');
  }

  const img = await readFileAsImage(file);
  const attempts: Array<{ maxW: number; maxH: number; type: 'image/webp' | 'image/png' | 'image/jpeg'; quality?: number }> = [
    { maxW: 360, maxH: 180, type: 'image/webp', quality: 0.86 },
    { maxW: 320, maxH: 160, type: 'image/png' },
    { maxW: 280, maxH: 140, type: 'image/webp', quality: 0.72 },
    { maxW: 220, maxH: 110, type: 'image/webp', quality: 0.6 },
    { maxW: 240, maxH: 120, type: 'image/jpeg', quality: 0.78 },
  ];

  let last = '';
  for (const pass of attempts) {
    const scale = Math.min(1, pass.maxW / Math.max(img.width, 1), pass.maxH / Math.max(img.height, 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    if (pass.type === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.clearRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl =
      pass.type === 'image/png'
        ? canvas.toDataURL('image/png')
        : canvas.toDataURL(pass.type, pass.quality ?? 0.8);
    // Only accept WebP output when the browser actually encodes image/webp (Safari fallback returns image/png)
    last = dataUrl;
    if (dataUrl.length <= MAX_LOGO_CHARS && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(dataUrl)) {
      return dataUrl;
    }
  }

  if (last.length > MAX_LOGO_CHARS) {
    throw new Error('Logo image is too large. Please use a smaller PNG/JPG/WebP or paste an https:// logo link.');
  }
  return last;
}

export const MAX_DISH_THUMB_CHARS = 28_000;

export async function compressDishThumbnail(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPG, PNG, or WebP).');
  }

  const img = await readFileAsImage(file);
  const attempts: Array<{ maxDim: number; type: 'image/webp' | 'image/jpeg'; quality: number }> = [
    { maxDim: 280, type: 'image/webp', quality: 0.74 },
    { maxDim: 240, type: 'image/webp', quality: 0.62 },
    { maxDim: 240, type: 'image/jpeg', quality: 0.72 },
    { maxDim: 190, type: 'image/jpeg', quality: 0.6 },
  ];

  let last = '';
  for (const pass of attempts) {
    const scale = Math.min(1, pass.maxDim / Math.max(img.width, img.height, 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL(pass.type, pass.quality);
    last = dataUrl;
    if (
      dataUrl.length <= MAX_DISH_THUMB_CHARS &&
      /^data:image\/(webp|jpeg|jpg);base64,/i.test(dataUrl)
    ) {
      return dataUrl;
    }
  }

  return last.slice(0, MAX_DISH_THUMB_CHARS);
}

export async function compressGalleryImages(
  files: FileList | File[],
  maxCount: number,
  existingGalleryChars = 0
): Promise<CompressBatchOutput> {
  const list = Array.from(files)
    .filter((f) => f.type.startsWith('image/'))
    .slice(0, Math.max(0, maxCount));

  const images: string[] = [];
  let runningChars = existingGalleryChars;
  let skippedForBudget = 0;

  for (const file of list) {
    try {
      const src = await compressSingleImage(file);
      if (runningChars + src.length > MAX_TOTAL_GALLERY_CHARS) {
        skippedForBudget += 1;
        continue;
      }
      runningChars += src.length;
      images.push(src);
    } catch {
      // Skip unreadable files without breaking the batch
    }
  }

  return { images, skippedForBudget };
}

/**
 * Normalizes pasted or dropped photo links into clean, safe image URLs.
 * Supports direct https/http links, local /assets paths, and common Google Drive / Dropbox share links.
 */
export function normalizeImageLink(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }

  let candidate = trimmed;
  if (/^www\./i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  // Convert Google Drive share URLs into direct image URLs
  const host = parsed.hostname.toLowerCase();
  if (host === 'drive.google.com') {
    const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    const idParam = parsed.searchParams.get('id');
    const driveId = fileMatch?.[1] ?? idParam;
    if (driveId) {
      return `https://lh3.googleusercontent.com/d/${driveId}`;
    }
  }

  // Convert Dropbox share URLs to direct raw image URLs
  if (host === 'www.dropbox.com' || host === 'dropbox.com') {
    parsed.searchParams.delete('dl');
    parsed.searchParams.set('raw', '1');
    return parsed.toString();
  }

  return parsed.toString();
}
