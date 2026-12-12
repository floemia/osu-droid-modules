import type { Canvas, CardPlatform, Image, ImageSource } from './index';

function getBaseUrl(): string {
  return typeof document == 'undefined' ? 'http://localhost/' : document.baseURI;
}

function assetUrl(...parts: string[]): string {
  const relative = parts.join('/').replace(/\\/g, '/').replace(/^\.\//, '');

  return new URL(relative, getBaseUrl()).href;
}

function createCanvas(width: number, height: number): Canvas {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  return canvas as unknown as Canvas;
}

async function loadImage(source: ImageSource): Promise<Image> {
  const image = new window.Image();
  image.crossOrigin = 'anonymous';

  let objectUrl: string | undefined;
  let url: string;

  if (typeof source == 'string') {
    url = source;
  } else if (typeof Blob !== 'undefined' && source instanceof Blob) {
    objectUrl = URL.createObjectURL(source);
    url = objectUrl;
  } else {
    objectUrl = URL.createObjectURL(new Blob([source as BlobPart]));
    url = objectUrl;
  }

  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error(`failed to load image: ${url}`));
      image.src = url;
    });
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }

  return image as unknown as Image;
}

let fontsRegistered: Promise<void> | undefined;

function registerFonts(): Promise<void> {
  fontsRegistered ??= (async () => {
    if (typeof document == 'undefined' || typeof FontFace == 'undefined') return;

    const fonts = [
      new FontFace('Title', `url(${assetUrl('fonts/SF-Pro-Rounded-Heavy.otf')})`),
      new FontFace('Subtitle', `url(${assetUrl('fonts/SF-Pro-Rounded-Bold.otf')})`),
    ];

    await Promise.all(
      fonts.map(async (font) => {
        await font.load();
        document.fonts.add(font);
      }),
    );

    await document.fonts.ready;
  })();

  return fontsRegistered;
}

function resizeImage(image: Image, width: number, height: number): Image {
  const element = image as unknown as HTMLImageElement;
  const sourceWidth = element.naturalWidth || element.width;
  const sourceHeight = element.naturalHeight || element.height;

  if (!sourceWidth || !sourceHeight) return image;

  // Copy at full resolution first. Some browsers otherwise decode the image
  // directly at the destination size, which makes small icons look aliased.
  let result = document.createElement('canvas');
  result.width = sourceWidth;
  result.height = sourceHeight;
  result.getContext('2d')!.drawImage(image as unknown as CanvasImageSource, 0, 0);

  // Halve in steps until close to the target, then do one final resize. A
  // single large downscale (such as 512px to 44px) produces jagged edges in
  // browsers whose drawImage filtering is optimized for speed.
  while (result.width >= width * 2 && result.height >= height * 2) {
    const next = document.createElement('canvas');
    next.width = Math.max(width, Math.round(result.width / 2));
    next.height = Math.max(height, Math.round(result.height / 2));

    const context = next.getContext('2d')!;
    context.imageSmoothingEnabled = true;
    context.drawImage(result, 0, 0, next.width, next.height);
    result = next;
  }

  if (result.width !== width || result.height !== height) {
    const final = document.createElement('canvas');
    final.width = width;
    final.height = height;

    const context = final.getContext('2d')!;
    context.imageSmoothingEnabled = true;
    context.drawImage(result, 0, 0, width, height);
    result = final;
  }

  return result as unknown as Image;
}

async function encodeCanvas(canvas: Canvas): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    (canvas as unknown as HTMLCanvasElement).toBlob(
      (value) => (value ? resolve(value) : reject(new Error('failed to encode the card.'))),
      'image/png',
    );
  });

  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * The browser implementation of the card platform, backed by the HTML canvas.
 */
export const browserPlatform: CardPlatform = {
  createCanvas,

  loadImage,

  resizeImage,

  assetPath(...parts) {
    return assetUrl(...parts);
  },

  beatmapCoverUrl(beatmapSetId) {
    // assets.ppy.sh does not send CORS headers, so route the image through a
    // proxy that does. Without this, drawing the cover taints the canvas and
    // the resulting card cannot be exported.
    return `https://images.weserv.nl/?url=${encodeURIComponent(
      `assets.ppy.sh/beatmaps/${beatmapSetId}/covers/cover.jpg`,
    )}`;
  },

  // The official osu! API does not send CORS headers, so it cannot be reached
  // from the browser. Beatmaps are fetched from the public mirror instead.
  canUseOsuApi: false,

  registerFonts,

  encodeCanvas,
};
