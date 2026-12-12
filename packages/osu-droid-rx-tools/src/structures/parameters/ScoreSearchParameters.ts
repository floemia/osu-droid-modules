import { MapInfo } from '@rian8337/osu-base';
import { DroidRXUser } from '~DroidRXUser';

/**
 * Parameters for searching scores.
 */
export interface ScoreSearchParameters {
  /**
   * An instance of `DroidRXUser`, their `id` or `username`.
   */
  user?: DroidRXUser | number | string;

  /**
   * The beatmap, if searching by beatmap.
   */
  beatmapOrHash?: MapInfo<true> | string;

  /**
   * Order scores by:
   * - `sid`: Score ID (ascending)
   * - `date`: Played at date (ascending)
   * - `score`: Score (highest first)
   * - `pp`: Performance (highest first)
   *
   * Defaults to `pp`.
   */
  order?: 'sid' | 'date' | 'score' | 'pp';

  /**
   * The current page. Defaults to 0.
   */
  page?: number;
}

/**
 * Parameters for searching scores of a user.
 */
export interface UserScoreSearchParameters extends Omit<ScoreSearchParameters, 'user'> {}

/**
 * Parameters for requesting a beatmap's leaderboard.
 */
export interface MapLeaderboardParameters extends Omit<ScoreSearchParameters, 'beatmapOrHash' | 'order' | 'user'> {
  /**
   * The beatmap or its MD5 hash.
   */
  beatmapOrHash: MapInfo<true> | string;

  /**
   * Order scores by: `score`, `pp`. Defaults to `score`.
   */
  order?: 'score' | 'pp';

  /**
   * If present, it will include this user's personal best score.
   */
  user: DroidRXUser | number;
}
