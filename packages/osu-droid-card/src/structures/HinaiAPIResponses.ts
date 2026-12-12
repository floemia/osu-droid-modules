/**
 * The response of the mirrored osu! API v3 when requesting a beatmap by its MD5 hash.
 */
export interface HinaiBeatmap {
  id: number;
  beatmapset_id: number;
  checksum: string;
  mode: string;
  version: string;
  accuracy: number;
  ar: number;
  cs: number;
  drain: number;
  bpm: number;
  count_circles: number;
  count_sliders: number;
  count_spinners: number;
  difficulty_rating: number;
  hit_length: number;
  total_length: number;
  max_combo: number | null;
  passcount: number;
  playcount: number;
  status: string;
  last_updated?: string;
  beatmapset?: HinaiBeatmapSet;
}

/**
 * The beatmapset of a mirrored osu! API v3 beatmap.
 */
export interface HinaiBeatmapSet {
  artist: string;
  creator: string;
  favourite_count: number;
  genre_id: number;
  language_id: number;
  rating: number;
  source: string;
  storyboard: boolean;
  submitted_date: string;
  ranked_date: string | null;
  tags: string;
  title: string;
  user_id: number;
  video: boolean;
  last_updated: string;
  availability?: {
    download_disabled?: boolean;
  };
}
