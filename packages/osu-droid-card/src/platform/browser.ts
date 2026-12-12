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

/**
 * Proxies images from hosts that do not send CORS headers, so they can be drawn
 * into a canvas without tainting it.
 */
function proxyImageUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.hostname == 'v4rx.me' && /^\/user\/(?:avatar|banner)\//.test(parsed.pathname)) {
      return `https://images.weserv.nl/?url=${encodeURIComponent(parsed.host + parsed.pathname)}`;
    }
  } catch {
    // Not an absolute URL; leave it alone.
  }

  return url;
}

/**
 * Gives an SVG explicit dimensions based on its viewBox.
 *
 * Firefox rasterizes SVGs that only declare a viewBox at the wrong aspect
 * ratio, which makes flags look squashed. Declaring the size avoids that.
 */
function sizeSvg(svg: string): string {
  const tag = /<svg\b[^>]*>/i.exec(svg)?.[0];
  if (!tag || (/\bwidth\s*=/.test(tag) && /\bheight\s*=/.test(tag))) return svg;

  const viewBox = /viewBox\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
  if (!viewBox) return svg;

  const sizes = viewBox
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const width = sizes[2];
  const height = sizes[3];
  if (!width || !height || width < 0 || height < 0) return svg;

  return svg.replace(tag, `<svg width="${width}" height="${height}"${tag.slice(4)}`);
}

async function loadImage(source: ImageSource): Promise<Image> {
  const image = new window.Image();
  image.crossOrigin = 'anonymous';

  let objectUrl: string | undefined;
  let url: string;

  if (typeof source == 'string') {
    url = proxyImageUrl(source);

    if (/^https?:/i.test(url) && /\.svg(?:[?#]|$)/i.test(url)) {
      const svg = await fetch(url)
        .then((response) => (response.ok ? response.text() : undefined))
        .catch(() => undefined);

      if (svg) {
        objectUrl = URL.createObjectURL(new Blob([sizeSvg(svg)], { type: 'image/svg+xml' }));
        url = objectUrl;
      }
    }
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

export const browserPlatform: CardPlatform = {
  createCanvas,

  loadImage,

  resizeImage,

  assetPath(...parts) {
    return assetUrl(...parts);
  },

  beatmapCoverUrl(beatmapSetId) {
    return `https://images.weserv.nl/?url=${encodeURIComponent(
      `assets.ppy.sh/beatmaps/${beatmapSetId}/covers/cover.jpg`,
    )}`;
  },

  proxyImageUrl,

  canUseOsuApi: false,

  registerFonts,

  encodeCanvas,
};
