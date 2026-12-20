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
 */
export interface LastAccount {
  session: string;
  profile?: UserProfile;
  usage?: UserUsage;
  subscription?: Subscription | null;
  spaces?: KnownSpace[];
}

/** Kept on the device only, until the session ends (`clearSession`). */
export const lastAccount = storage.defineItem<LastAccount | null>('local:lastAccount', {
  fallback: null,
});
