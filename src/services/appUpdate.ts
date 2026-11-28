import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { getApplication, getUpdates } from '@/lib/optionalNative';

/**
 * Two update paths:
 *  1. Over-the-air (EAS Update) — JS/design/sound changes, applied with a restart.
 *  2. New APK on GitHub Releases — native changes (icon, permissions, libraries).
 *
 * Publishing a new APK: bump "version" in app.json, build, then create a GitHub
 * release tagged v<version> (e.g. v1.1.0) with the .apk attached. The release
 * description becomes the "What's new" list. Put [force] anywhere in it to make
 * the update mandatory.
 */
export const GITHUB_REPO = 'kerplunkdeveloper-lgtm/Timetracking-app';
const RELEASES_URL = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
const SNOOZE_KEY = 'timera.update.snooze';
const SNOOZE_MS = 24 * 60 * 60 * 1000;

export interface ApkUpdate {
  kind: 'apk';
  current: string;
  latest: string;
  notes: string[];
  url: string;
  sizeMb?: number;
  force: boolean;
}

export interface OtaUpdate {
  kind: 'ota';
  current: string;
}

export type AvailableUpdate = ApkUpdate | OtaUpdate;

export function currentVersion(): string {
  return getApplication()?.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0';
}

/** Semantic compare: returns >0 when a is newer than b. */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split(/[.-]/).map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split(/[.-]/).map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/** Turns a markdown release body into short bullet lines. */
function parseNotes(body: string | null | undefined): string[] {
  return (body ?? '')
    .replace(/\[force\]/gi, '')
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*+]|\d+\.|#{1,6})\s*/, '').replace(/\*\*|__|`/g, '').trim())
    .filter((l) => l.length > 1)
    .slice(0, 8);
}

interface GithubRelease {
  tag_name: string;
  body?: string | null;
  draft?: boolean;
  prerelease?: boolean;
  html_url: string;
  assets: { name: string; browser_download_url: string; size: number }[];
}

/** Checks GitHub Releases for a newer APK (Android only — iOS cannot sideload). */
export async function checkApkUpdate(): Promise<ApkUpdate | null> {
  if (Platform.OS !== 'android') return null;
  const res = await fetch(RELEASES_URL, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) return null; // 404 = no releases yet
  const rel = (await res.json()) as GithubRelease;
  if (rel.draft || rel.prerelease) return null;
  const current = currentVersion();
  if (compareVersions(rel.tag_name, current) <= 0) return null;
  const apk = rel.assets.find((a) => a.name.toLowerCase().endsWith('.apk'));
  return {
    kind: 'apk',
    current,
    latest: rel.tag_name.replace(/^v/i, ''),
    notes: parseNotes(rel.body),
    url: apk?.browser_download_url ?? rel.html_url,
    sizeMb: apk ? Math.round((apk.size / 1048576) * 10) / 10 : undefined,
    force: /\[force\]/i.test(rel.body ?? ''),
  };
}

/** Checks EAS Update and downloads a new bundle if there is one. True when ready to apply. */
export async function fetchOtaUpdate(): Promise<boolean> {
  const Updates = getUpdates();
  if (!Updates || !Updates.isEnabled || __DEV__) return false;
  const check = await Updates.checkForUpdateAsync();
  if (!check.isAvailable) return false;
  const fetched = await Updates.fetchUpdateAsync();
  return fetched.isNew;
}

export async function applyOtaUpdate() {
  await getUpdates()?.reloadAsync();
}

// ---- "Later" snooze (per version) ----
export async function isSnoozed(version: string) {
  try {
    const raw = await AsyncStorage.getItem(SNOOZE_KEY);
    if (!raw) return false;
    const { v, until } = JSON.parse(raw) as { v: string; until: number };
    return v === version && Date.now() < until;
  } catch {
    return false;
  }
}

export async function snooze(version: string) {
  await AsyncStorage.setItem(SNOOZE_KEY, JSON.stringify({ v: version, until: Date.now() + SNOOZE_MS })).catch(() => {});
}

/**
 * Full check used on launch and from Settings.
 * A new APK wins over an OTA bundle (it already contains the latest JS).
 */
export async function checkForUpdates({ manual = false } = {}): Promise<AvailableUpdate | null> {
  try {
    const apk = await checkApkUpdate();
    if (apk && (manual || apk.force || !(await isSnoozed(apk.latest)))) return apk;
  } catch {
    // offline or GitHub rate-limited — fall through to OTA
  }
  try {
    if (await fetchOtaUpdate()) return { kind: 'ota', current: currentVersion() };
  } catch {
    // ignore
  }
  return null;
}
