import { setPlatform } from './platform';
import { browserPlatform } from './platform/browser';

setPlatform(browserPlatform);

export * from './DroidCard';
export type { DroidCardOptions } from './structures/DroidCardOptions';
