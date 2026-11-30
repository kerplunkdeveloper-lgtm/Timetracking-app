import { router } from 'expo-router';

import { useSettings } from '@/store/settings';

/**
 * Back that never dead-ends. When there is no screen behind this one (web
 * refresh, deep link, notification tap) it goes to the current mode's home
 * tab instead of firing an unhandled GO_BACK.
 */
export function goBack() {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  const mode = useSettings.getState().appMode;
  router.replace(mode === 'workout' ? '/workout' : mode === 'walking' ? '/walking' : '/');
}
