import type { AccountView } from '../api/types';

/** Where a signed-in user lands: Home, or the next onboarding step. */
export type SignedInRoute = 'Home' | 'Location' | 'PickGoal' | 'Diet';

export function routeFor(me: Pick<AccountView, 'onboarding'>): SignedInRoute {
  if (me.onboarding.completed) {
    return 'Home';
  }
  switch (me.onboarding.nextStep) {
    case 'goal':
      return 'PickGoal';
    case 'diet':
      return 'Diet';
    default:
      return 'Location';
  }
}
