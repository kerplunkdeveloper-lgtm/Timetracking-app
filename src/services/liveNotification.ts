import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const supported = Platform.OS !== 'web';

/** Fixed id so every update replaces the same lock-screen notification. */
export const LIVE_ID = 'bxc-live-workout';
export const LIVE_CHANNEL = 'bxc-live';

// Category ids may not contain ':' or '-'.
const CAT_RUNNING = 'bxcliverunning';
const CAT_PAUSED = 'bxclivepaused';

export type LiveAction = 'pause' | 'resume' | 'skip' | 'end';

let ready = false;

/** Creates the silent channel and the two button sets (running / paused). */
export async function initLiveNotification() {
  if (!supported || ready) return;
  ready = true;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(LIVE_CHANNEL, {
        name: 'Live workout',
        description: 'Ongoing lock-screen timer while a workout runs',
        importance: Notifications.AndroidImportance.LOW, // silent, no heads-up
        sound: null,
        vibrationPattern: null,
        enableVibrate: false,
        showBadge: false,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }
    await Notifications.setNotificationCategoryAsync(CAT_RUNNING, [
      { identifier: 'pause', buttonTitle: 'Pause', options: { opensAppToForeground: false } },
      { identifier: 'skip', buttonTitle: 'Skip', options: { opensAppToForeground: false } },
      { identifier: 'end', buttonTitle: 'End', options: { opensAppToForeground: true, isDestructive: true } },
    ]);
    await Notifications.setNotificationCategoryAsync(CAT_PAUSED, [
      { identifier: 'resume', buttonTitle: 'Resume', options: { opensAppToForeground: false } },
      { identifier: 'end', buttonTitle: 'End', options: { opensAppToForeground: true, isDestructive: true } },
    ]);
  } catch {
    ready = false;
  }
}

export interface LiveState {
  title: string;
  body: string;
  paused: boolean;
  color?: string;
}

/** Posts or replaces the ongoing workout notification. */
export async function showLive(state: LiveState) {
  if (!supported) return;
  await initLiveNotification();
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: LIVE_ID,
      content: {
        title: state.title,
        body: state.body,
        data: { type: 'live' },
        categoryIdentifier: state.paused ? CAT_PAUSED : CAT_RUNNING,
        sticky: true, // Android: can't be swiped away while the workout runs
        autoDismiss: false,
        sound: false,
        interruptionLevel: 'passive', // iOS: update quietly without lighting the screen
        ...(state.color ? { color: state.color } : {}),
      },
      trigger: Platform.OS === 'android' ? { channelId: LIVE_CHANNEL } : null,
    });
  } catch {
    // Notification permission may be off — the in-app timer still works.
  }
}

export async function hideLive() {
  if (!supported) return;
  await Notifications.dismissNotificationAsync(LIVE_ID).catch(() => {});
  await Notifications.cancelScheduledNotificationAsync(LIVE_ID).catch(() => {});
}

/** Subscribes to button presses on the live notification. */
export function onLiveAction(handler: (action: LiveAction | 'open') => void) {
  if (!supported) return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener((res) => {
    if (res.notification.request.content.data?.type !== 'live') return;
    const id = res.actionIdentifier;
    if (id === 'pause' || id === 'resume' || id === 'skip' || id === 'end') handler(id);
    else handler('open');
  });
  return () => sub.remove();
}
