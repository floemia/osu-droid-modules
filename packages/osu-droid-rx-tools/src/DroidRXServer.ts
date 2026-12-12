import { DroidRXAPI, PlayerData } from '@floemia/osu-droid-rx-api';
import { MapInfo } from '@rian8337/osu-base';
import { LeaderboardParameters, MapLeaderboardParameters } from '@structures/parameters';
import { DroidRXScore } from '~DroidRXScore';
import { DroidRXUser, PPLBDroidRXUser, ScoreLBDroidRXUser } from '~DroidRXUser';

export type LBDroidRXUserType<T extends LeaderboardParameters['type']> = T extends 'pp'
  ? PPLBDroidRXUser
  : ScoreLBDroidRXUser;

/**
 * A beatmap's leaderboard.
 */
export interface MapLeaderboardData {
  /**
   * The scores in the leaderboard.
   */
  leaderboard: DroidRXScore[];

  /**
   * The user's personal best score.
   *
   * `null` if the user has no score on the beatmap.
   */
  personal_best: DroidRXScore | null;

  /**
   * The type of leaderboard.
   */
  type: 'score' | 'pp';

  /**
   * The MD5 hash of the beatmap.
   */
  hash: string;
}

/**
 * A class with some methods that interact with the osu!droid relax server.
 */
export abstract class DroidRXServer {
  /**
   * Get a beatmap's leaderboard from the server.
   * @param params Configuration for the request. See {@link MapLeaderboardParameters}.
   */
  static async getMapLeaderboard(params: MapLeaderboardParameters): Promise<MapLeaderboardData> {
    const { beatmapOrHash, order = 'score', user } = params;
    const hash = beatmapOrHash instanceof MapInfo ? beatmapOrHash.hash : beatmapOrHash;
    const response = (await DroidRXAPI.getMapLeaderboard(hash)) ?? [];

    const leaderboard = response
      .map((score) => DroidRXScore.fromAPIResponse(score))
      .sort((a, b) => (order == 'score' ? b.total_score - a.total_score : (b.pp ?? 0) - (a.pp ?? 0)));

    let personal_best: DroidRXScore | null = null;
    if (user !== undefined) {
      const uid = user instanceof DroidRXUser ? user.id : user;
      const user_scores = await DroidRXAPI.userScoresInMap(uid, hash);
      personal_best =
        (user_scores ?? [])
          .map((score) => DroidRXScore.fromAPIResponse(score))
          .sort((a, b) => (order == 'score' ? b.total_score - a.total_score : (b.pp ?? 0) - (a.pp ?? 0)))[0] ?? null;
    }

    return {
      leaderboard,
      personal_best,
      type: order,
      hash: response[0]?.md5 ?? hash,
    };
  }

  /**
   * Get a PP leaderboard from the server.
   * @param params Configuration for the request. See {@link LeaderboardParameters}.
   */
  static async getUserLeaderboard(
    params?: Omit<LeaderboardParameters, 'type'> & { type?: 'pp' },
  ): Promise<PPLBDroidRXUser[]>;

  /**
   * Get a score leaderboard from the server.
   * @param params Configuration for the request. See {@link LeaderboardParameters}.
   */
  static async getUserLeaderboard(
    params: Omit<LeaderboardParameters, 'type'> & { type: 'score' },
  ): Promise<ScoreLBDroidRXUser[]>;

  /**
   * Get a PP or score leaderboard from the server.
   * @param params Configuration for the request. See {@link LeaderboardParameters}.
   */
  static async getUserLeaderboard(
    params?: LeaderboardParameters,
  ): Promise<LBDroidRXUserType<LeaderboardParameters['type']>[]>;

  static async getUserLeaderboard<T extends LeaderboardParameters['type'] = 'pp'>(
    params?: Omit<LeaderboardParameters, 'type'> & { type: T },
  ): Promise<LBDroidRXUserType<T>[]> {
    if (!params) params = { limit: 50, page: 1, type: 'pp' as T, region: 'all' };
    const { limit = 50, page = 1, type = 'pp', region = 'all' } = params;
    const country = region == 'all' ? undefined : region;
    const leaderboard = (await DroidRXAPI.getLeaderboard(type, country)) ?? [];

    return leaderboard
      .slice((page - 1) * limit, page * limit)
      .map((user: PlayerData) =>
        type == 'pp' ? new PPLBDroidRXUser(user) : new ScoreLBDroidRXUser(user),
      ) as LBDroidRXUserType<T>[];
  }
}
