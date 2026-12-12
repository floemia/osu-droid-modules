/**
 * Options for creating an osu!droid profile card.
 */
export interface DroidCardOptions {
  /**
   * Whether to fetch and draw the user's banner on the card.
   *
   * Defaults to `true`.
   */
  includeBanner?: boolean;

  /**
   * The server to pull the user data from. Defaults to main.
   */
  server?: 'main' | 'rx';
}
