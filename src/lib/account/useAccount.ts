import { useEffect } from 'react';
import { queryOptions, useQuery } from '@tanstack/react-query';

import { fetchSubscription, fetchUserProfile, fetchUserSpaces, fetchUserUsage, isSessionRejected } from '@/lib/api';
import type { KnownSpace, LastAccount } from './lastAccount';
import { rememberAccount } from './rememberAccount';

const STALE_AFTER_MS = 1000 * 60 * 5;

/**
 * What a query starts from: the last answer, which stays fresh until `STALE_AFTER_MS` after it came, also
 * over openings of the popup. Without its time it is only shown, and asked for again at once.
 */
function startFrom<T>(data: T | undefined, fetchedAt: number | undefined) {
  return data === undefined || fetchedAt === undefined ? {} : { initialData: data, initialDataUpdatedAt: fetchedAt };
}

/**
 * The request for the signed-in user's profile, shared by every page that needs it.
 *
 * @param session - Who is signed in (see `sessionKey`): `null` for nobody, `undefined` until known
 */
export function profileQuery(session: string | null | undefined) {
  return queryOptions({
    queryKey: ['userProfile', session],
    queryFn: () => fetchUserProfile(),
    enabled: !!session,
    staleTime: STALE_AFTER_MS,
  });
}

/**
 * The signed-in user's profile, plan and token usage, for the settings and the popup.
 *
 * The profile and the plan rarely change, so a recent answer is used again. The tokens are asked for on
 * every opening, because spending them happens elsewhere.
 *
 * @param session - Who is signed in (see `sessionKey`): `null` for nobody, `undefined` until known
 * @param last - What was known before. It stands in until the API answers, and stays if it can't
 */
export function useAccount(session: string | null | undefined, last?: LastAccount | null) {
  // An access token that ran out is renewed by the request itself; only the API refusing the
  // renewal ends the session
  const enabled = !!session;
  const known = last && last.session === session ? last : undefined;

  const user = useQuery({ ...profileQuery(session), ...startFrom(known?.profile, known?.profileFetchedAt) });
  const usage = useQuery({
    queryKey: ['userUsage', session],
    queryFn: () => fetchUserUsage(),
    enabled,
    staleTime: STALE_AFTER_MS,
  });
  const subscription = useQuery({
    queryKey: ['subscription', session],
    queryFn: () => fetchSubscription(),
    enabled,
    staleTime: STALE_AFTER_MS,
    ...startFrom(known?.subscription, known?.subscriptionFetchedAt),
  });

  const knownProfileAt = known?.profileFetchedAt;
  useEffect(() => {
    if (!session || !user.data || user.dataUpdatedAt === knownProfileAt) return;
    // Only what is shown: the API's answer holds more, such as the email address
    const { id, name, full_name, avatar_url, active_plan_name, is_restricted } = user.data;
    void rememberAccount(session, {
      profile: { id, name, full_name, avatar_url, active_plan_name, is_restricted },
      profileFetchedAt: user.dataUpdatedAt,
    });
  }, [session, user.data, user.dataUpdatedAt, knownProfileAt]);

  useEffect(() => {
    if (!session || !usage.data) return;
    const { base_tokens, purchased_tokens, rewarded_tokens, consumed_tokens } = usage.data;
    void rememberAccount(session, {
      usage: { base_tokens, purchased_tokens, rewarded_tokens, consumed_tokens },
    });
  }, [session, usage.data]);

  const knownSubscriptionAt = known?.subscriptionFetchedAt;
  useEffect(() => {
    if (!session || subscription.data === undefined || subscription.dataUpdatedAt === knownSubscriptionAt) return;
    const plan = subscription.data;
    void rememberAccount(session, {
      subscription: plan && { plan_name: plan.plan_name, allow_bundle_purchases: plan.allow_bundle_purchases },
      subscriptionFetchedAt: subscription.dataUpdatedAt,
    });
  }, [session, subscription.data, subscription.dataUpdatedAt, knownSubscriptionAt]);

  const profile = user.data ?? known?.profile;
  const currentUsage = usage.data ?? known?.usage;
  // `null` is an answer too: no subscription
  const currentSubscription = subscription.data === undefined ? known?.subscription : subscription.data;
  const isSessionOver = user.isError && isSessionRejected(user.error);

  return {
    profile,
    usage: currentUsage,
    allowBundlePurchase: currentSubscription?.allow_bundle_purchases ?? false,
    isAuthenticated: enabled && !isSessionOver,
    // Only the first attempt: trying again keeps what offered it, such as the open user menu
    isLoading: enabled && user.isLoading && user.errorUpdateCount === 0 && !profile,
    isUnavailable: user.isError && !isSessionOver && !profile,
    isUsageLoading: usage.isLoading && !currentUsage,
    isUsageUnavailable: usage.isError && !currentUsage,
    refetch: () => {
      void user.refetch();
      void usage.refetch();
      void subscription.refetch();
    },
  };
}

/**
 * The spaces the signed-in user can choose from.
 *
 * @param session - Who is signed in, as for {@link useAccount}
 * @param userId - The user's id, absent until the profile is known
 * @param last - What was known before, as for {@link useAccount}
 */
export function useSpaces(session: string | null | undefined, userId: string | undefined, last?: LastAccount | null) {
  const { data, isError, refetch } = useQuery({
    queryKey: ['userSpaces', session, userId],
    queryFn: () => fetchUserSpaces(userId!),
    enabled: !!session && !!userId,
    staleTime: STALE_AFTER_MS,
  });

  useEffect(() => {
    if (!session || !data) return;
    void rememberAccount(session, {
      spaces: data.map(({ id, name, enabled_media, enabled_target_names }) => ({
        id,
        name,
        enabled_media,
        enabled_target_names,
      })),
    });
  }, [session, data]);

  const spaces: KnownSpace[] | undefined = data ?? (last && last.session === session ? last.spaces : undefined);
  return { spaces, isUnavailable: isError && !spaces, refetch: () => userId && void refetch() };
}
