import { MapInfo } from '@rian8337/osu-base';
import { DroidRXUser } from '~DroidRXUser';

/**
 * Parameters for searching scores.
 */
export interface ScoreSearchParameters {
  /**
   * An instance of `DroidRXUser`, their `id` or `username`.
   */
  user: DroidRXUser | number | string;

  /**
   * The `MapInfo`, its MD5 hash or its ID.
   */
  beatmap?: MapInfo | string | number;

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
}

/**
 * Parameters for searching scores of a user.
 */
export interface UserScoreSearchParameters extends Omit<ScoreSearchParameters, 'user'> {}

/**
 * Parameters for requesting a beatmap's leaderboard.
 */
