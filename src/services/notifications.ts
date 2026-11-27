import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { clock } from '@/lib/format';
import type { Phase, Reminder } from '@/types';

const supported = Platform.OS !== 'web';

export const CHANNELS = {
  cues: 'bxc-workout-cues',
  finish: 'bxc-workout-finish',
  reminders: 'bxc-reminders',
} as const;

let phaseAlertIds: string[] = [];

export async function initNotifications() {
  if (!supported) return;
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      // While the app is open the run screen already plays cues, so stay quiet for
      // workout cues and only surface reminders.
      const type = n.request.content.data?.type;
      const isCue = type === 'phase';
      // The live workout notification stays in the shade / lock screen but never pops up or plays.
      const isLive = type === 'live';
      return {
        shouldPlaySound: !isCue && !isLive,
        shouldSetBadge: false,
        shouldShowBanner: !isCue && !isLive,
        shouldShowList: !isCue,
      };
    },
  });

  if (Platform.OS === 'android') {
    await Promise.all([
      Notifications.setNotificationChannelAsync(CHANNELS.cues, {
        name: 'Workout cues',
        description: 'Phase changes while Timera runs in the background',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'bxc_cue.wav',
        vibrationPattern: [0, 180, 90, 180],
        lightColor: '#FF5A36',
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      }),
      Notifications.setNotificationChannelAsync(CHANNELS.finish, {
        name: 'Workout complete',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'bxc_finish.wav',
        vibrationPattern: [0, 250, 120, 250, 120, 400],
        lightColor: '#2BD9A0',
      }),
      Notifications.setNotificationChannelAsync(CHANNELS.reminders, {
        name: 'Workout reminders',
        description: 'Your scheduled training reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
        sound: 'bxc_reminder.wav',
        lightColor: '#FF5A36',
      }),
    ]).catch(() => {});
  }
}

export async function ensurePermission(): Promise<boolean> {
  if (!supported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return req.granted;
}

const PHASE_TITLES: Record<Phase['kind'], string> = {
  prepare: 'Get ready',
  warmup: 'Warm-up',
  work: 'Go! Work time',
  rest: 'Rest — breathe',
  setRest: 'Set break',
  cooldown: 'Cool-down',
};

/**
 * Schedule a local notification for every upcoming phase change so cues keep
 * firing while the app is in the background or the screen is locked.
 */
export async function schedulePhaseAlerts(phases: Phase[], elapsed: number, timerName: string, total: number) {
  if (!supported) return;
  await cancelPhaseAlerts();
  const upcoming = phases.filter((p) => p.start > elapsed + 0.5).slice(0, 55); // iOS caps pending at 64
  const ids: string[] = [];
  for (const p of upcoming) {
    const next = phases[p.index + 1];
    const parts = [
      p.kind === 'work' && p.totalRounds > 1 ? `Round ${p.round}/${p.totalRounds}` : null,
      p.totalSets > 1 && (p.kind === 'work' || p.kind === 'setRest') ? `Set ${p.set}/${p.totalSets}` : null,
      `${p.label} · ${clock(p.seconds)}`,
    ].filter(Boolean);
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: `${PHASE_TITLES[p.kind]} — ${timerName}`,
          body: `${parts.join('  •  ')}${next ? `\nUp next: ${next.label}` : ''}`,
          sound: 'bxc_cue.wav',
          data: { type: 'phase' },
          ...(Platform.OS === 'android' ? { color: '#FF5A36' } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: Math.max(1, Math.round(p.start - elapsed)),
          channelId: CHANNELS.cues,
        },
      });
      ids.push(id);
    } catch {
      break;
    }
  }
  if (total > elapsed + 0.5) {
    try {
      ids.push(
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Workout complete',
            body: `${timerName} is done. Open Timera to log it.`,
            sound: 'bxc_finish.wav',
            data: { type: 'finish' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: Math.max(1, Math.round(total - elapsed)),
            channelId: CHANNELS.finish,
          },
        }),
      );
    } catch {
      // ignore
    }
  }
  phaseAlertIds = ids;
}

export async function cancelPhaseAlerts() {
  if (!supported || phaseAlertIds.length === 0) return;
  const ids = phaseAlertIds;
  phaseAlertIds = [];
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
}

const REMINDER_LINES = [
  'Your future self is already thanking you.',
  'Ten focused minutes beat zero perfect ones.',
  'Timer is set. You just press start.',
  'Keep the streak alive — one session today.',
  'Show up. The rest takes care of itself.',
];

export async function scheduleReminder(r: Reminder): Promise<string[]> {
  if (!supported) return [];
  await cancelReminder(r);
  if (!r.enabled || r.weekdays.length === 0) return [];
  const ids: string[] = [];
  for (const weekday of r.weekdays) {
    ids.push(
      await Notifications.scheduleNotificationAsync({
        content: {
          title: r.label || 'Time to train',
          body: REMINDER_LINES[(weekday + r.hour) % REMINDER_LINES.length],
          sound: 'bxc_reminder.wav',
          data: { type: 'reminder', id: r.id },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday,
          hour: r.hour,
          minute: r.minute,
          channelId: CHANNELS.reminders,
        },
      }),
    );
  }
  return ids;
}

export async function cancelReminder(r: Reminder) {
  if (!supported) return;
  await Promise.all(r.notificationIds.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
}

export async function sendTestNotification() {
  if (!supported) return;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Timera', body: 'Notifications are working. Let’s go!', sound: 'bxc_reminder.wav' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 2, channelId: CHANNELS.reminders },
  });
}
