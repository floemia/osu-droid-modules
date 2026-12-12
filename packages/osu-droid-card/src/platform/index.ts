import type { Canvas, Image, SKRSContext2D } from '@napi-rs/canvas';

export type { Canvas, Image, SKRSContext2D };

/**
 * A source that can be turned into an image.
 */
export type ImageSource = string | ArrayBuffer | ArrayBufferView | Blob | Image;

/**
 * The platform-specific implementations used by the card renderer.
 *
 * The card is rendered with different canvas implementations on Node.js and in
 * the browser, so every environment-specific operation goes through this
 * interface.
 */
export interface CardPlatform {
  /**
   * Creates a canvas with the given dimensions.
   */
  createCanvas(width: number, height: number): Canvas;

  /**
   * Loads an image from a URL, a binary source or an already loaded image.
   */
  loadImage(source: ImageSource): Promise<Image>;

  /**
   * Prepares an image for drawing at a small destination size.
   *
   * Implementations may rely on their native image scaler, in which case the
   * image is returned unchanged.
   */
  resizeImage(image: Image, width: number, height: number): Image;

  /**
   * Resolves a path relative to the package's assets directory.
   */
  assetPath(...parts: string[]): string;

  /**
   * Returns the URL of a beatmap's cover image.
   */
  beatmapCoverUrl(beatmapSetId: number): string;

  /**
   * Rewrites an external image URL so it can be loaded from the current platform.
   *
   * Some hosts do not send CORS headers, so the browser platform proxies them.
   * The Node.js platform returns the URL unchanged.
   */
  proxyImageUrl(url: string): string;

  /**
   * Whether the official osu! API can be used from this platform.
   */
  canUseOsuApi: boolean;

  /**
   * Registers the fonts used by the card. Safe to call more than once.
   */
  registerFonts(): Promise<void>;

  /**
   * Encodes a canvas as a PNG.
   */
  encodeCanvas(canvas: Canvas): Promise<Uint8Array>;
}

let current: CardPlatform | undefined;

/**
 * Sets the platform implementation used by the card renderer.
 */
export function setPlatform(platform: CardPlatform): void {
  current = platform;
}

/**
 * Returns the platform implementation used by the card renderer.
 */
export function getPlatform(): CardPlatform {
  if (!current) {
    throw new Error('No platform has been configured for @floemia/osu-droid-card.');
  }

  return current;
}

export function createCanvas(width: number, height: number): Canvas {
  return getPlatform().createCanvas(width, height);
}

export function loadImage(source: ImageSource): Promise<Image> {
  return getPlatform().loadImage(source);
}

export function resizeImage(image: Image, width: number, height: number): Image {
  return getPlatform().resizeImage(image, width, height);
}

export function assetPath(...parts: string[]): string {
  return getPlatform().assetPath(...parts);
}

export function beatmapCoverUrl(beatmapSetId: number): string {
  return getPlatform().beatmapCoverUrl(beatmapSetId);
}

export function proxyImageUrl(url: string): string {
  return getPlatform().proxyImageUrl(url);
}

export function registerFonts(): Promise<void> {
  return getPlatform().registerFonts();
}

export function canUseOsuApi(): boolean {
  return getPlatform().canUseOsuApi;
}

export function encodeCanvas(canvas: Canvas): Promise<Uint8Array> {
  return getPlatform().encodeCanvas(canvas);
}

/**
 * Returns an already loaded image as-is, or loads it if it is a URL or binary
 * source.
 */
export function toImage(source: ImageSource): Promise<Image> {
  if (
    typeof source === 'string' ||
    source instanceof ArrayBuffer ||
    ArrayBuffer.isView(source) ||
    source instanceof Blob
  ) {
    return loadImage(source);
  }

  return Promise.resolve(source as Image);
}
