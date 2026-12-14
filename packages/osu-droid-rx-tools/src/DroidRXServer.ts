import { DroidRXAPI } from '@floemia/osu-droid-rx-api';
import { MapInfo } from '@rian8337/osu-base';
import { LeaderboardParameters } from '@structures/parameters';
import { DroidRXScore } from '~DroidRXScore';
import { DroidRXUser } from '~DroidRXUser';

/**
 * A class with some methods that interact with the osu!droid relax server.
 */
export abstract class DroidRXServer {
  /**
   * Get a beatmap's leaderboard from the server.
   * @param beatmap The `MapInfo`, its MD5 hash or its ID.
   */
  static async getMapLeaderboard(beatmap: MapInfo | string | number): Promise<DroidRXScore[]> {
    const response = await DroidRXAPI.getMapLeaderboard(beatmap instanceof MapInfo ? beatmap.beatmapId : beatmap);
    if (!response) return [];
    return response.map((score) => DroidRXScore.fromAPIResponse(score));
  }

  /**
   * Get a PP or score user leaderboard from the server.
   * @param params Configuration for the request. See {@link LeaderboardParameters}.
   */
  static async getUserLeaderboard(params?: LeaderboardParameters): Promise<DroidRXUser[]> {
    const type = params?.type ?? 'pp';
    const country = params?.region;

    const leaderboard = (await DroidRXAPI.getLeaderboard(type, country)) ?? [];

    return leaderboard.map((entry) => new DroidRXUser(entry));
  }
}
