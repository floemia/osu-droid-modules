import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import path from 'node:path';
import type { CardPlatform, ImageSource } from './index';

const assets = path.join(__dirname, '../assets');

let fontsRegistered: Promise<void> | undefined;

export const nodePlatform: CardPlatform = {
  createCanvas(width, height) {
    return createCanvas(width, height);
  },

  loadImage(source: ImageSource) {
    return loadImage(source as Parameters<typeof loadImage>[0]);
  },

  // Node's canvas implementation already downsamples with high quality.
  resizeImage(image) {
    return image;
  },

  assetPath(...parts) {
    return path.join(assets, ...parts);
  },

  canUseOsuApi: true,

  beatmapCoverUrl(beatmapSetId) {
    return `https://assets.ppy.sh/beatmaps/${beatmapSetId}/covers/cover.jpg`;
  },

  proxyImageUrl(url) {
    return url;
  },

  registerFonts() {
    fontsRegistered ??= Promise.resolve().then(() => {
      GlobalFonts.registerFromPath(path.join(assets, './fonts/SF-Pro-Rounded-Heavy.otf'), 'Title');
      GlobalFonts.registerFromPath(path.join(assets, './fonts/SF-Pro-Rounded-Bold.otf'), 'Subtitle');
    });

    return fontsRegistered;
  },

  async encodeCanvas(canvas) {
    return canvas.encode('png');
  },
};
