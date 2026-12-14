export interface CompressedImageResult {
  src: string;
  caption: string;
}

export const MAX_SINGLE_PHOTO_CHARS = 72_000;
export const MAX_TOTAL_GALLERY_CHARS = 720_000;

const COMPRESSION_PASSES: Array<{ maxDim: number; quality: number }> = [
  { maxDim: 640, quality: 0.68 },
  { maxDim: 540, quality: 0.56 },
  { maxDim: 460, quality: 0.48 },
  { maxDim: 380, quality: 0.42 },
];

function cleanCaptionFromFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, '');
  const spaced = withoutExt.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!spaced) return 'Event setup';
  return spaced.charAt(0).toUpperCase() + spaced.slice(1, 80);
}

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

async function compressSingleImage(file: File): Promise<CompressedImageResult> {
  const img = await readFileAsImage(file);
  let dataUrl = '';

  for (const pass of COMPRESSION_PASSES) {
    dataUrl = renderToJpegDataUrl(img, pass.maxDim, pass.quality);
    if (dataUrl.length <= MAX_SINGLE_PHOTO_CHARS) {
      break;
    }
  }

  return {
    src: dataUrl,
    caption: cleanCaptionFromFileName(file.name),
  };
}

export interface CompressBatchOutput {
  images: CompressedImageResult[];
  skippedForBudget: number;
}

export async function compressGalleryImages(
  files: FileList | File[],
  maxCount: number,
  existingGalleryChars = 0
): Promise<CompressBatchOutput> {
  const list = Array.from(files)
    .filter((f) => f.type.startsWith('image/'))
    .slice(0, Math.max(0, maxCount));

  const images: CompressedImageResult[] = [];
  let runningChars = existingGalleryChars;
  let skippedForBudget = 0;

  for (const file of list) {
    try {
      const compressed = await compressSingleImage(file);
      if (runningChars + compressed.src.length > MAX_TOTAL_GALLERY_CHARS) {
        skippedForBudget += 1;
        continue;
      }
      runningChars += compressed.src.length;
      images.push(compressed);
    } catch {
      // Skip unreadable files without breaking the batch
    }
  }

  return { images, skippedForBudget };
}
