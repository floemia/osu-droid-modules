import {
  DroidAPI,
  LeaderboardParameters,
  OverallPPLeaderboardUser,
  OverallScoreLeaderboardUser,
} from '@floemia/osu-droid-api';
import { MapInfo } from '@rian8337/osu-base';
import { MapLeaderboardParameters } from '@structures/parameters';
import { DroidScore } from '~DroidScore';
import { DroidUser, PPLBDroidUser, ScoreLBDroidUser } from '~DroidUser';

export type LBDroidUserType<T extends LeaderboardParameters['type']> = T extends 'pp'
  ? PPLBDroidUser
  : ScoreLBDroidUser;

/**
 * A beatmap's leaderboard.
 */
export interface MapLeaderboardData {
  /**
   * The top 50 scores in the leaderboard.
   */
  leaderboard: DroidScore[];

  /**
   * The user's personal best score.
   *
   * `null` if the user has no score on the beatmap.
   */
  personal_best: DroidScore | null;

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
 * A class with some methods that interact with the main osu!droid server.
 */
export abstract class DroidServer {
  /**
   * Get a beatmap's leaderboard from the server.
   * @param params Configuration for the request. See {@link MapLeaderboardParameters}.
   */
  static async getMapLeaderboard(params: MapLeaderboardParameters): Promise<MapLeaderboardData> {
    const { beatmapOrHash, order = 'score', user } = params;
    const hash = beatmapOrHash instanceof MapInfo ? beatmapOrHash.hash : beatmapOrHash;
    const uid = user instanceof DroidUser ? user.id : user;
    const response = await DroidAPI.getMapLeaderboard({ hash, type: order, uid });

    const leaderboard = response.Top50Plays.map((score) =>
      DroidScore.fromAPIMapLeaderboardResponse(score, response.MapHash),
    );

    return {
      leaderboard,
      personal_best: response.PersonalBest
        ? DroidScore.fromAPIMapLeaderboardResponse(response.PersonalBest, response.MapHash)
        : (leaderboard.find((score) => score.uid == uid) ?? null),
      type: response.Type,
      hash: response.MapHash,
    };
  }

  /**
   * Get a PP leaderboard from the server.
   * @param params Configuration for the request. See {@link LeaderboardParameters}.
   */
  static async getUserLeaderboard(
    params?: Omit<LeaderboardParameters, 'type'> & { type?: 'pp' },
  ): Promise<PPLBDroidUser[]>;

  /**
   * Get a score leaderboard from the server.
   * @param params Configuration for the request. See {@link LeaderboardParameters}.
   */
  static async getUserLeaderboard(
    params: Omit<LeaderboardParameters, 'type'> & { type: 'score' },
  ): Promise<ScoreLBDroidUser[]>;

  /**
   * Get a PP or score leaderboard from the server.
   * @param params Configuration for the request. See {@link LeaderboardParameters}.
   */
  static async getUserLeaderboard(
    params?: LeaderboardParameters,
  ): Promise<LBDroidUserType<LeaderboardParameters['type']>[]>;

  static async getUserLeaderboard<T extends LeaderboardParameters['type'] = 'pp'>(
    params?: Omit<LeaderboardParameters, 'type'> & { type: T },
  ): Promise<LBDroidUserType<T>[]> {
    if (!params) params = { limit: 50, page: 1, type: 'pp' as T, region: 'all' };
    const { limit = 50, page = 1, type = 'pp', region = 'all' } = params;
    const leaderboard = await DroidAPI.getLeaderboard({ limit, page, type, region });
    return leaderboard.Results.map((user) =>
      type == 'pp'
        ? new PPLBDroidUser(user as OverallPPLeaderboardUser)
        : new ScoreLBDroidUser(user as OverallScoreLeaderboardUser),
    ) as LBDroidUserType<T>[];
  }
}
