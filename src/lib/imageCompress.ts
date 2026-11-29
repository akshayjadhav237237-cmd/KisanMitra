export interface CompressedCropImage {
  base64: string;
  mimeType: string;
  originalBytes: number;
  compressedBytes: number;
  thumbnailDataUrl: string;
}

const MAX_RAW_FILE_BYTES = 20 * 1024 * 1024; // 20 MB raw file safety cap
const TARGET_COMPRESSED_BYTES = 1_500_000; // ~1.5 MB target for rural 2G/3G upload
const MAX_LONGEST_EDGE = 1024;
const JPEG_QUALITIES = [0.75, 0.65, 0.55];
const THUMB_MAX_EDGE = 160;
const THUMB_QUALITY = 0.65;

const IMAGE_EXTENSION_RE = /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i;

function computeScaledDimensions(
  width: number,
  height: number,
  maxEdge: number
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= 0) {
    return { width: 1, height: 1 };
  }
  if (longest <= maxEdge) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function decodedByteLength(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function renderCanvasDataUrl(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  maxEdge: number,
  quality: number
): string {
  const { width, height } = computeScaledDimensions(srcWidth, srcHeight, maxEdge);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available in this browser.');
  }

  // Fill white behind transparent PNG/WebP images before JPEG encoding.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  canvas.width = 0;
  canvas.height = 0;
  return dataUrl;
}

function loadHtmlImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode the selected image file.'));
    };
    img.src = objectUrl;
  });
}

function splitDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    return { mimeType: 'image/jpeg', base64: dataUrl };
  }
  return {
    mimeType: match[1] || 'image/jpeg',
    base64: match[2],
  };
}

/**
 * Resizes a farmer-selected crop photo to max 1024px on its longest edge,
 * encodes it as JPEG (stepped down from 0.75 -> 0.55 if needed for low-bandwidth
 * upload), and generates a 160px thumbnail data URL for local IndexedDB history.
 */
export async function compressCropImage(file: File): Promise<CompressedCropImage> {
  if (!file) {
    throw new Error('No image file provided.');
  }
  if (file.size <= 0) {
    throw new Error('Selected image file is empty.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Selected image file exceeds 20 MB. Please choose a smaller photo.');
  }

  const looksLikeImage =
    (file.type && file.type.startsWith('image/')) ||
    (!file.type && IMAGE_EXTENSION_RE.test(file.name));

  if (!looksLikeImage) {
    throw new Error('Selected file is not a supported image.');
  }

  let bitmap: ImageBitmap | null = null;
  try {
    let source: CanvasImageSource;
    let srcWidth = 0;
    let srcHeight = 0;

    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file);
        source = bitmap;
        srcWidth = bitmap.width;
        srcHeight = bitmap.height;
      } catch {
        const img = await loadHtmlImage(file);
        source = img;
        srcWidth = img.naturalWidth || img.width;
        srcHeight = img.naturalHeight || img.height;
      }
    } else {
      const img = await loadHtmlImage(file);
      source = img;
      srcWidth = img.naturalWidth || img.width;
      srcHeight = img.naturalHeight || img.height;
    }

    if (srcWidth <= 0 || srcHeight <= 0) {
      throw new Error('Image dimensions could not be determined.');
    }

    let chosenMime = 'image/jpeg';
    let chosenBase64 = '';
    let compressedBytes = 0;

    for (const quality of JPEG_QUALITIES) {
      const candidateDataUrl = renderCanvasDataUrl(
        source,
        srcWidth,
        srcHeight,
        MAX_LONGEST_EDGE,
        quality
      );
      const split = splitDataUrl(candidateDataUrl);
      const byteLen = decodedByteLength(split.base64);
      chosenMime = split.mimeType;
      chosenBase64 = split.base64;
      compressedBytes = byteLen;
      if (byteLen <= TARGET_COMPRESSED_BYTES) {
        break;
      }
    }

    const thumbnailDataUrl = renderCanvasDataUrl(
      source,
      srcWidth,
      srcHeight,
      THUMB_MAX_EDGE,
      THUMB_QUALITY
    );

    if (!chosenBase64 || compressedBytes <= 0) {
      throw new Error('Compressed image payload was empty.');
    }

    return {
      base64: chosenBase64,
      mimeType: chosenMime,
      originalBytes: file.size,
      compressedBytes,
      thumbnailDataUrl,
    };
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      bitmap.close();
    }
  }
}
