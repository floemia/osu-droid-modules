import { MapInfo, OsuAPIResponse, RankedStatus } from '@rian8337/osu-base';
import { HinaiBeatmap, HinaiBeatmapSet } from '../structures/HinaiAPIResponses';

/**
 * A class that interacts with the mirrored osu! API.
 */
export abstract class HinaiAPI {
  /**
   * The base URL of the mirrored osu! API for requesting a beatmap by its MD5 hash.
   */
  static readonly BASE_URL = 'https://mirror.hinamizawa.ai/v3/osu/beatmaps/md5/';

  private static readonly ranked_statuses: Record<string, RankedStatus> = {
    graveyard: RankedStatus.Graveyard,
    wip: RankedStatus.Wip,
    pending: RankedStatus.Pending,
    ranked: RankedStatus.Ranked,
    approved: RankedStatus.Approved,
    qualified: RankedStatus.Qualified,
    loved: RankedStatus.Loved,
  };

  /**
   * Fetches a beatmap's information from the mirrored osu! API.
   * @param hash The MD5 hash of the beatmap.
   */
  static async getBeatmap(hash: string): Promise<MapInfo | null> {
    try {
      const response = await fetch(`${this.BASE_URL}${hash}`);
      if (!response.ok) return null;

      const data = (await response.json()) as HinaiBeatmap | HinaiBeatmap[] | { data?: HinaiBeatmap };
      const beatmap = Array.isArray(data)
        ? data[0]
        : ((data as { data?: HinaiBeatmap }).data ?? (data as HinaiBeatmap));
      if (!beatmap?.beatmapset || beatmap.mode !== 'osu') return null;

      return MapInfo.from(this.toAPIResponse(beatmap as HinaiBeatmap & { beatmapset: HinaiBeatmapSet }));
    } catch {
      return null;
    }
  }

  /**
   * Converts an ISO date to the format expected by the osu! API v1.
   */
  private static toOsuDate(value: string | null | undefined): string {
    const date = value ? new Date(value) : new Date(0);
    if (Number.isNaN(date.getTime())) return '1970-01-01 00:00:00';

    const pad = (num: number) => num.toString().padStart(2, '0');
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
  }

  /**
   * Converts an osu! API v3 beatmap to the osu! API v1 response expected by `MapInfo`.
   */
  private static toAPIResponse(beatmap: HinaiBeatmap & { beatmapset: HinaiBeatmapSet }): OsuAPIResponse {
    const set = beatmap.beatmapset;

    return {
      approved: (this.ranked_statuses[beatmap.status] ?? RankedStatus.Ranked).toString(),
      submit_date: this.toOsuDate(set.submitted_date),
      approved_date: set.ranked_date ? this.toOsuDate(set.ranked_date) : null,
      last_update: this.toOsuDate(beatmap.last_updated ?? set.last_updated),
      artist: set.artist,
      beatmap_id: beatmap.id.toString(),
      beatmapset_id: beatmap.beatmapset_id.toString(),
      bpm: beatmap.bpm.toString(),
      creator: set.creator,
      creator_id: set.user_id.toString(),
      difficultyrating: beatmap.difficulty_rating.toString(),
      diff_aim: null,
      diff_speed: null,
      diff_size: beatmap.cs.toString(),
      diff_overall: beatmap.accuracy.toString(),
      diff_approach: beatmap.ar.toString(),
      diff_drain: beatmap.drain.toString(),
      hit_length: beatmap.hit_length.toString(),
      source: set.source,
      genre_id: set.genre_id.toString(),
      language_id: set.language_id.toString(),
      title: set.title,
      total_length: beatmap.total_length.toString(),
      version: beatmap.version,
      file_md5: beatmap.checksum,
      mode: '0',
      tags: set.tags ?? '',
      favourite_count: set.favourite_count.toString(),
      rating: set.rating.toString(),
      playcount: beatmap.playcount.toString(),
      passcount: beatmap.passcount.toString(),
      count_normal: beatmap.count_circles.toString(),
      count_slider: beatmap.count_sliders.toString(),
      count_spinner: beatmap.count_spinners.toString(),
      max_combo: beatmap.max_combo?.toString() ?? null,
      storyboard: set.storyboard ? '1' : '0',
      video: set.video ? '1' : '0',
      download_unavailable: set.availability?.download_disabled ? '1' : '0',
      audio_unavailable: '0',
      packs: null,
    };
  }
}
