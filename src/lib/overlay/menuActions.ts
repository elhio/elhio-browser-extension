import type { VerifyStateInfo } from './store';

/** What the menu's buttons can do. */
export type MenuActionKind = 'reveal' | 'hide' | 'verify' | 'login' | 'chooseSpace' | 'buyTokens';

interface MenuState {
  signedIn: boolean;
  hasSpace: boolean;
  verify: Pick<VerifyStateInfo, 'state' | 'remedy'>;
  /** Whether the blur or hide action covers the image, or did until the user uncovered it; `null` for neither. */
  cover: 'covered' | 'uncovered' | null;
}

/** The step towards a closer check: the check itself, or what it still needs. None once it is done. */
function nextStep({ signedIn, hasSpace, verify }: MenuState): MenuActionKind | null {
  if (verify.state === 'done') return null;
  if (verify.state === 'pending') return 'verify';
  // Trying again would lead to the same error until this is solved
  if (verify.remedy) return verify.remedy === 'tokens' ? 'buyTokens' : 'chooseSpace';
  if (!signedIn) return 'login';
  return hasSpace ? 'verify' : 'chooseSpace';
}

/**
 * The menu's buttons from left to right. The last one is in the right corner, where the next step always is.
 */
export function menuActions(state: MenuState): MenuActionKind[] {
  const actions: (MenuActionKind | null)[] = [
    state.cover === 'covered' ? 'reveal' : state.cover === 'uncovered' ? 'hide' : null,
    nextStep(state),
  ];
  return actions.filter((kind) => kind !== null);
}
