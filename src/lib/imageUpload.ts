export interface CompressedImageResult {
  src: string;
  caption: string;
}

const MAX_DIMENSION = 720;
const JPEG_QUALITY = 0.72;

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

async function compressSingleImage(file: File): Promise<CompressedImageResult> {
  const img = await readFileAsImage(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height, 1));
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

  const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  return {
    src: dataUrl,
    caption: cleanCaptionFromFileName(file.name),
  };
}

export async function compressGalleryImages(
  files: FileList | File[],
  maxCount: number
): Promise<CompressedImageResult[]> {
  const list = Array.from(files)
    .filter((f) => f.type.startsWith('image/'))
    .slice(0, Math.max(0, maxCount));

  const results: CompressedImageResult[] = [];
  for (const file of list) {
    try {
      const compressed = await compressSingleImage(file);
      results.push(compressed);
    } catch {
      // Skip unreadable files without breaking the batch
    }
  }
  return results;
}
