import { sessionKey } from '@/lib/auth/session';
import { settings } from '@/lib/settings/store';
import { lastAccount, type LastAccount } from './lastAccount';

let queue: Promise<void> = Promise.resolve();

async function write(session: string, part: Partial<LastAccount>): Promise<void> {
  const isCurrent = async () => sessionKey(await settings.getValue()) === session;
  if (!(await isCurrent())) return;

  const before = await lastAccount.getValue();
  await lastAccount.setValue({ ...(before?.session === session ? before : {}), ...part, session });

  // Logged out while this was being written: nothing may stay behind
  if (!(await isCurrent())) await lastAccount.removeValue();
}

/**
 * Keeps what the API just said about the account, for the next opening of the popup.
 *
 * Parts arrive one by one, so they are added to what is there, one after the other.
 *
 * @param session - Whose account it is (see `sessionKey`)
 * @param part - What is new
 */
export function rememberAccount(session: string, part: Partial<LastAccount>): Promise<void> {
  // This key stands for anybody whose token names no user, so two accounts could not be told apart
  if (session === 'signed-in') return Promise.resolve();
  queue = queue.then(() => write(session, part)).catch(() => {});
  return queue;
}
