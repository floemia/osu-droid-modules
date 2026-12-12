import { Score, ScoreCreationParameters } from '@floemia/osu-droid-base';
import { BeatmapData, DroidRXAPI, ScoreData } from '@floemia/osu-droid-rx-api';
import { Accuracy, MapInfo, ScoreRank, SerializedMod } from '@rian8337/osu-base';
import { ScoreSearchParameters } from '@structures/parameters';
import { DroidRXUser } from '~DroidRXUser';

function parseMods(mods: string): SerializedMod[] {
  try {
    const parsed = JSON.parse(mods);
    if (Array.isArray(parsed)) return parsed as SerializedMod[];
  } catch {}

  return [];
}

/**
 * A class representing an osu!droid score from the relax server.
 */
export class DroidRXScore extends Score {
  /**
   * The username of the user who submitted the score.
   */
  username: string;

  /**
   * The ID of the user who submitted the score.
   */
  uid: number;

  /**
   * The score's ID.
   */
  id: number;

  /**
   * The `Date` the score was set at.
   */
  declare played_at?: Date;

  /**
   * The beatmap the score was set on, as returned by the API.
   */
  beatmap_data: BeatmapData;

  private constructor(input: ScoreCreationParameters, beatmap_data: BeatmapData) {
    super(input);
    this.id = input.id!;
    this.uid = input.uid!;
    this.username = input.username!;
    this.beatmap_data = beatmap_data;
  }

  /**
   * Creates a new `DroidRXScore` instance from an API response.
   * @param response The score data, found in any score endpoint.
   * @param user The user who submitted the score, if available.
   */
  static fromAPIResponse(response: ScoreData, user?: DroidRXUser): DroidRXScore {
    return new DroidRXScore(
      {
        uid: user?.id ?? response.player?.id,
        username: user?.username ?? response.player?.username,
        id: response.id,
        total_score: response.score,
        pp: response.pp,
        rank: response.grade as ScoreRank,
        accuracy: new Accuracy({
          n300: response.h300,
          n100: response.h100,
          n50: response.h50,
          nmiss: response.hmiss,
        }),
        max_combo: response.max_combo,
        played_at: new Date(response.date),
        beatmapOrHash: response.md5 || response.bmap.md5,
        mods: parseMods(response.mods),
        slider_end_hits: response.sliderendhits,
        slider_tick_hits: response.slidertickhits,
      },
      response.bmap,
    );
  }

  /**
   * Gets the score of another user in this beatmap.
   * @param user The other user's ID or username.
   * @param highest Whether to return the score with the highest performance or total score. Defaults to `'pp'`.
   */
  async compare(
    user: DroidRXUser | number | string,
    highest: 'pp' | 'score' = 'pp',
  ): Promise<DroidRXScore | undefined> {
    const scores = await DroidRXScore.search({ user, beatmapOrHash: this.hash, order: highest });
    return scores[0];
  }

  /**
   * Gets a list of scores that match the search criteria.
   * @param params Configuration for the search request. See {@link ScoreSearchParameters}.
   */
  static async search(params: ScoreSearchParameters): Promise<DroidRXScore[]> {
    const { order = 'pp', page = 0, user, beatmapOrHash } = params;
    const hasBeatmap = beatmapOrHash instanceof MapInfo;
    const hash = hasBeatmap ? beatmapOrHash.hash : beatmapOrHash;
    const u = user instanceof DroidRXUser ? user.id : user;

    let data: ScoreData[] | undefined;

    if (hash) {
      data = u !== undefined ? await DroidRXAPI.userScoresInMap(u, hash) : await DroidRXAPI.getMapLeaderboard(hash);
    } else if (u !== undefined) {
      const id = typeof u == 'number' ? u : (await DroidRXAPI.getUser(u))?.id;
      if (id === undefined) return [];

      data = order == 'date' ? await DroidRXAPI.getRecentScores(id) : await DroidRXAPI.getTopScores(id);
    } else {
      throw new Error('No user or beatmap provided.');
    }

    const scores = (data ?? []).map((score) => DroidRXScore.fromAPIResponse(score));
    scores.sort((a, b) => {
      switch (order) {
        case 'sid':
          return a.id - b.id;
        case 'date':
          return (a.played_at?.getTime() ?? 0) - (b.played_at?.getTime() ?? 0);
        case 'score':
          return b.total_score - a.total_score;
        default:
          return (b.pp ?? 0) - (a.pp ?? 0);
      }
    });

    const page_size = 100;
    return scores.slice(page * page_size, (page + 1) * page_size);
  }
}
