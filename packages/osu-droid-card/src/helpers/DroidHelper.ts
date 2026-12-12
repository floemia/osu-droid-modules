import { Score, User } from '@floemia/osu-droid-base';
import { DroidRXUser } from '@floemia/osu-droid-rx-tools';

export type OverallRating = 'XH' | 'X' | 'SH' | 'S' | 'A' | 'B' | 'C' | 'D';

/**
 * Helps with osu!droid related operations.
 */
export abstract class DroidHelper {
  /**
   * Returns the best scores of a user, or an empty array if unavailable.
   */
  static getBestScores(user: User): Score[] {
    const scores = (user as User & { scores?: { best?: Score[] } }).scores?.best;
    return Array.isArray(scores) ? scores : [];
  }

  /**
   * Whether the user comes from the osudroid!rx server.
   */
  static isRXUser(user: User): user is DroidRXUser {
    return user instanceof DroidRXUser || typeof (user as DroidRXUser).ranked_score == 'number';
  }

  /**
   * Calculates an overall rating for a player.
   *
   * The rating is a weighted score made of:
   * - Accuracy: 30%
   * - Total PP: 30%
   * - Rank: 20% (global and country rank are averaged)
   * - Highest PP play: 20%
   *
   * @param user The player to calculate the rating for.
   */
  static getOverallRating(user: User): OverallRating {
    const stats = user.statistics;
    const highest = DroidHelper.getBestScores(user)[0];

    const accuracy_score = clamp(stats.accuracy ?? 0, 0, 1) * 100;
    const pp_score = normalizeLog(stats.pp ?? 0, 10000) * 100;

    const global_rank_score = rankToScore(stats.rank.global);
    const country_rank = stats.rank.country;
    const rank_score =
      country_rank != null && country_rank > 0
        ? (global_rank_score + rankToScore(country_rank)) / 2
        : global_rank_score;

    const highpp_score = normalizeLog(highest?.pp ?? 0, 1200) * 100;

    const overall_score = accuracy_score * 0.3 + pp_score * 0.3 + rank_score * 0.2 + highpp_score * 0.2;

    if (overall_score >= 94) return 'XH';
    if (overall_score >= 88) return 'X';
    if (overall_score >= 82) return 'SH';
    if (overall_score >= 68) return 'S';
    if (overall_score >= 55) return 'A';
    if (overall_score >= 42) return 'B';
    if (overall_score >= 30) return 'C';

    return 'D';
  }

  /**
   * Returns the current level of the user.
   *
   * Main-server users level up with their total score, while osudroid!rx users
   * level up with their ranked score.
   *
   * @author Original by Rian8337
   * @see {@link https://github.com/Rian8337/Mahiru/blob/e116c36785cc180e4f576c30cb47de43137d0d61/src/utils/helpers/ScoreHelper.ts#L124}
   */
  static calculateProfileLevel(user: User) {
    const score = DroidHelper.isRXUser(user) ? user.ranked_score : user.statistics.total_score;

    if (DroidHelper.isRXUser(user)) {
      const rankedScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;

      const calculateScoreRequirement = (level: number): number => {
        try {
          if (level >= 100) {
            return 26931190827 + 99999999999 * (level - 100);
          }

          return Math.round((5000 / 3) * (4 * level ** 3 - 3 * level ** 2 - level) + 1.25 ** (level - 60));
        } catch {
          return 0;
        }
      };

      let level = 1;

      for (let i = 1; i < 10000; i++) {
        const cur = calculateScoreRequirement(i);
        const next = calculateScoreRequirement(i + 1);

        if (rankedScore >= cur && rankedScore <= next) {
          level = i;
          break;
        }

        if (rankedScore >= cur && rankedScore > next) continue;

        level = i;
        break;
      }

      const curLevelRequirement = calculateScoreRequirement(level);
      const nextLevelRequirement = calculateScoreRequirement(level + 1);
      const requirement = nextLevelRequirement - curLevelRequirement;

      if (requirement <= 0) return level;

      return level + (rankedScore - curLevelRequirement) / requirement;
    }

    const calculateScoreRequirement = (level: number): number => {
      return Math.round(
        level <= 100
          ? ((5000 / 3) * (4 * Math.pow(level, 3) - 3 * Math.pow(level, 2) - level) +
              1.25 * Math.pow(1.8, level - 60)) /
              1.128
          : 23875169174 + 15000000000 * (level - 100),
      );
    };

    let level = 1;

    while (calculateScoreRequirement(level + 1) <= score) {
      ++level;
    }

    const nextLevelReq = calculateScoreRequirement(level + 1) - calculateScoreRequirement(level);
    const curLevelReq = score - calculateScoreRequirement(level);
    level += curLevelReq / nextLevelReq;

    return level;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function rankToScore(rank: number | null | undefined): number {
  return Math.max(0, 100 - Math.log10(Math.max(rank ?? 0, 1)) * 16);
}

function normalizeLog(value: number, max: number): number {
  if (value <= 0) return 0;

  return clamp(Math.log10(value + 1) / Math.log10(max), 0, 1);
}
