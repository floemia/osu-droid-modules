import { User } from '@floemia/osu-droid-base';
import { DroidRXAPI, PlayerData } from '@floemia/osu-droid-rx-api';
import { UserScoreSearchParameters } from '@structures/parameters';
import { DroidRXScore } from '~DroidRXScore';

/**
 * The scores of a user.
 */
export interface DroidRXUserScores {
  /**
   * The recent scores of the user.
   */
  recent: DroidRXScore[];
  /**
   * The best scores of the user.
   */
  best: DroidRXScore[];
}

/**
 * A class representing an osu!droid user from the relax server.
 */
export class DroidRXUser extends User {
  /**
   * The prefix of the user's name.
   */
  prefix: string | null;

  /**
   * Whether the user is online.
   *
   * `null` when the user's online status is unknown.
   */
  online: boolean | null;

  /**
   * The user's ranked score.
   */
  ranked_score: number;

  /**
   * The user's scores.
   */
  scores: DroidRXUserScores;

  private constructor(response: PlayerData, scores: DroidRXUserScores) {
    const { id, username, country, prefix, online, stats } = response;

    super({
      id,
      username,
      ...(country !== null ? { country } : {}),
      avatar_url: `https://v4rx.me/user/avatar/${id}.png/`,
      url: `https://v4rx.me/user/profile.php?id=${id}`,
      statistics: {
        rank: { global: stats.pp_rank, country: stats.country_pp_rank },
        total_score: stats.tscore,
        pp: stats.pp,
        playcount: stats.plays,
        accuracy: stats.acc / 100,
      },
    });
    this.prefix = prefix;
    this.online = online;
    this.ranked_score = stats.rscore;
    this.scores = scores;
  }

  static async fromLeaderboardUser(user: LBDroidRXUser): Promise<DroidRXUser> {
    return (await DroidRXUser.get(user.id)) as DroidRXUser;
  }

  /**
   * Get a `DroidRXUser` instance, containing their information and scores.
   * @param user The user's ID or username.
   */
  static async get(user: number | string, fetch: boolean = true): Promise<DroidRXUser | undefined> {
    const response = await DroidRXAPI.getUser(user);
    if (!response) return undefined;

    let recent: Awaited<ReturnType<typeof DroidRXAPI.getRecentScores>> = [];
    let best: Awaited<ReturnType<typeof DroidRXAPI.getTopScores>> = [];

    if (fetch) {
      [recent, best] = await Promise.all([
        DroidRXAPI.getRecentScores(response.id),
        DroidRXAPI.getTopScores(response.id),
      ]);
    }

    return new DroidRXUser(response, {
      recent: (recent ?? []).map((score) => DroidRXScore.fromAPIResponse(score)),
      best: (best ?? []).map((score) => DroidRXScore.fromAPIResponse(score)),
    });
  }

  /**
   * Get a list of scores of this user that match the search criteria.
   * @param params Configuration for the search request. See {@link UserScoreSearchParameters}.
   */
  async getScores(params: UserScoreSearchParameters): Promise<DroidRXScore[]> {
    return DroidRXScore.search({ ...params, user: this });
  }

  /**
   * Fetches this user's recent scores and updates `scores.recent`.
   * @param limit The maximum number of recent scores to fetch. Defaults to 50.
   */
  async getRecentScores(limit: number = 50): Promise<DroidRXScore[]> {
    const scores = (await DroidRXAPI.getRecentScores(this.id, limit)).map((score) =>
      DroidRXScore.fromAPIResponse(score),
    );
    this.scores.recent = scores;
    return scores;
  }

  /**
   * Fetches this user's top scores and updates `scores.best`.
   * @param limit The maximum number of top scores to fetch. Defaults to 100.
   */
  async getTopScores(limit: number = 100): Promise<DroidRXScore[]> {
    const scores = (await DroidRXAPI.getTopScores(this.id, limit)).map((score) => DroidRXScore.fromAPIResponse(score));
    this.scores.best = scores;
    return scores;
  }
}

/**
 * A class representing a user in the relax server's leaderboard.
 *
 * Contains partial information.
 */
export class LBDroidRXUser {
  /**
   * The user's ID.
   */
  id: number;

  /**
   * The user's username.
   */
  username: string;

  /**
   * The user's total playcount.
   */
  playcount: number;

  constructor(user: PlayerData) {
    this.id = user.id;
    this.username = user.username;
    this.playcount = user.stats.plays;
  }

  /**
   * Converts this instance to a full `DroidRXUser` instance.
   */
  async toDroidRXUser(): Promise<DroidRXUser> {
    return DroidRXUser.fromLeaderboardUser(this);
  }
}

/**
 * A class representing a user in the relax server's score leaderboard.
 */
export class ScoreLBDroidRXUser extends LBDroidRXUser {
  /**
   * The user's ranked score.
   */
  score: number;

  constructor(user: PlayerData) {
    super(user);
    this.score = user.stats.rscore;
  }
}

/**
 * A class representing a user in the relax server's performance points leaderboard.
 */
export class PPLBDroidRXUser extends LBDroidRXUser {
  /**
   * The user's total performance points.
   */
  pp: number;

  constructor(user: PlayerData) {
    super(user);
    this.pp = user.stats.pp;
  }
}
