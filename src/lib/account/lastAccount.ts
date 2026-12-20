import type { Subscription, UserUsage } from '@/lib/api/usage';
import type { UserProfile } from '@/lib/api/accounts';
import type { SpacePublic } from '@/lib/api/spaces';

/** What choosing a space needs to know about it. */
export type KnownSpace = Pick<SpacePublic, 'id' | 'name' | 'enabled_media' | 'enabled_target_names'>;

/**
 * The account as the API last described it. The popup starts from nothing on every opening and shows
 * this at once, while it asks again.
 *
 * @property session - Whose account it is (see `sessionKey`). It says nothing about anybody else's
 * @property profileFetchedAt - When the API sent the profile. Until it is stale, the next opening doesn't ask again
 * @property subscriptionFetchedAt - The same for the subscription
 */
export interface LastAccount {
  session: string;
  profile?: UserProfile;
  profileFetchedAt?: number;
  usage?: UserUsage;
  subscription?: Subscription | null;
  subscriptionFetchedAt?: number;
  spaces?: KnownSpace[];
}

/** Kept on the device only, until the session ends (`clearSession`). */
export const lastAccount = storage.defineItem<LastAccount | null>('local:lastAccount', {
  fallback: null,
});
