/**
 * Browser stub for `@rian8337/osu-droid-replay-analyzer`.
 *
 * The real analyzer depends on Node.js-only modules (such as `assert`), and
 * the web card never analyzes replays. Importing it would crash during module
 * evaluation and prevent the rest of the app, including its stylesheet, from
 * running.
 */
export class ReplayAnalyzer {
  constructor() {
    throw new Error('Replay analysis is not available in the browser.');
  }
}
