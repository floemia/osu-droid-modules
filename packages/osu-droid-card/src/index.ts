import { setPlatform } from './platform';
import { nodePlatform } from './platform/node';

setPlatform(nodePlatform);

export * from './DroidCard';
export type { DroidCardOptions } from './structures/DroidCardOptions';
