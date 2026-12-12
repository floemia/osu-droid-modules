import { User } from '@floemia/osu-droid-base';
import { DroidRXUser } from '@floemia/osu-droid-rx-tools';
import { DroidUser } from '@floemia/osu-droid-tools';
import { render } from './functions/render';
import type { DroidCardOptions } from './structures/DroidCardOptions';

/**
 * Main class that helps with creating osu!droid profile cards.
 */
export abstract class DroidCard {
  /**
   * Creates a card of a osu!droid profile.
   * @param user The `DroidUser`, their UID or their username.
   * @param options Additional card options. See {@link DroidCardOptions}.
   * @returns the PNG bytes of the card. On Node.js this is a `Buffer`.
   */
  static async create(user: User | string | number, options?: DroidCardOptions): Promise<Uint8Array> {
    let droid_user: User | undefined;
    if (typeof user == 'string' || typeof user == 'number') {
      if (options?.server === 'rx') {
        const rx_user = await DroidRXUser.get(user, false);
        await rx_user?.getTopScores();
        droid_user = rx_user;
      } else {
        droid_user = await DroidUser.get(user);
      }
    } else droid_user = user;
    if (!droid_user) throw new Error('User not found.');
    return render(droid_user, options);
  }
}
