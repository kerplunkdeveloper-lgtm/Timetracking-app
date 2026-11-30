import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import type { GpsPoint } from '@/store/walking';

interface PedometerModule {
  isAvailableAsync: () => Promise<boolean>;
  getStepCountAsync: (start: Date, end: Date) => Promise<{ steps: number }>;
  watchStepCount: (cb: (result: { steps: number }) => void) => { remove: () => void };
}

interface LocationModule {
  requestForegroundPermissionsAsync: () => Promise<{ status: string }>;
  requestBackgroundPermissionsAsync?: () => Promise<{ status: string }>;
  watchPositionAsync: (
    opts: { accuracy: number; timeInterval: number; distanceInterval: number },
    cb: (loc: { coords: { latitude: number; longitude: number } }) => void,
  ) => Promise<{ remove: () => void }>;
}

function getPedometer(): PedometerModule | null {
  try {
    if (!requireOptionalNativeModule('ExponentPedometer')) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-sensors') as { Pedometer?: PedometerModule };
    return mod.Pedometer ?? null;
  } catch {
    return null;
  }
}

function getExpoLocation(): LocationModule | null {
  try {
    if (!requireOptionalNativeModule('ExpoLocation')) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-location') as LocationModule;
  } catch {
    return null;
  }
}

export async function isPedometerAvailable(): Promise<boolean> {
  const ped = getPedometer();
  if (!ped) return false;
  try {
    return await ped.isAvailableAsync();
  } catch {
    return false;
  }
}

/**
 * Reads hardware-persisted steps since local midnight (works across screen-off,
 * pocket carry, and app close on iOS CoreMotion & Android Step Counter).
 */
export async function fetchTodayHardwareSteps(): Promise<number | null> {
  const ped = getPedometer();
  if (!ped) return null;
  try {
    const ok = await ped.isAvailableAsync();
    if (!ok) return null;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const res = await ped.getStepCountAsync(start, new Date());
    return typeof res?.steps === 'number' ? res.steps : null;
  } catch {
    return null;
  }
}

export function subscribeLiveSteps(onDelta: (delta: number) => void): () => void {
  const ped = getPedometer();
  if (!ped) return () => {};
  let prev = 0;
  try {
    const sub = ped.watchStepCount((res) => {
      const next = res.steps ?? 0;
      const delta = next - prev;
      prev = next;
      if (delta > 0) onDelta(delta);
    });
    return () => sub.remove();
  } catch {
    return () => {};
  }
}

/**
 * Browser / mobile-web real-time accelerometer step peak detector.
 * Supplements hardware pedometer when running in a mobile browser.
 */
export function subscribeMotionSteps(onStep: () => void): () => void {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
    return () => {};
  }
  let lastPeakAt = 0;
  let prevMag = 9.8;
  const handler = (e: DeviceMotionEvent) => {
    const acc = e.accelerationIncludingGravity ?? e.acceleration;
    if (!acc) return;
    const x = acc.x ?? 0;
    const y = acc.y ?? 0;
    const z = acc.z ?? 0;
    const mag = Math.sqrt(x * x + y * y + z * z);
    const delta = mag - prevMag;
    prevMag = mag;
    const now = Date.now();
    // Typical walking step impulse threshold (> 2.1 m/s^2 delta, >= 300ms apart)
    if (delta > 2.1 && now - lastPeakAt > 300) {
      lastPeakAt = now;
      onStep();
    }
  };
  window.addEventListener('devicemotion', handler);
  return () => window.removeEventListener('devicemotion', handler);
}

export function gpsSupported(): boolean {
  if (Platform.OS === 'web') return typeof navigator !== 'undefined' && 'geolocation' in navigator;
  return !!getExpoLocation();
}

export async function watchGpsRoute(onPoint: (pt: GpsPoint) => void, onStatus?: (msg: string) => void): Promise<() => void> {
  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onStatus?.('Browser geolocation unavailable');
      return () => {};
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => onPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude, t: Date.now() }),
      (err) => onStatus?.(err.message || 'Location permission denied'),
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }

  const loc = getExpoLocation();
  if (!loc) {
    onStatus?.('GPS native module requires expo-location in a dev build');
    return () => {};
  }
  try {
    const fg = await loc.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') {
      onStatus?.('Location permission not granted');
      return () => {};
    }
    if (loc.requestBackgroundPermissionsAsync) {
      await loc.requestBackgroundPermissionsAsync().catch(() => {});
    }
    const sub = await loc.watchPositionAsync({ accuracy: 4, timeInterval: 3000, distanceInterval: 5 }, (pos) => {
      onPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude, t: Date.now() });
    });
    return () => sub.remove();
  } catch {
    onStatus?.('Unable to start GPS tracking');
    return () => {};
  }
}

export interface HealthIntegrationInfo {
  platform: 'ios' | 'android' | 'web';
  available: boolean;
  label: string;
  detail: string;
}

export function getHealthIntegrationInfo(): HealthIntegrationInfo {
  if (Platform.OS === 'ios') {
    const hasHealthKit = !!requireOptionalNativeModule('RCTAppleHealthKit');
    return {
      platform: 'ios',
      available: hasHealthKit,
      label: 'Apple Health',
      detail: hasHealthKit ? 'HealthKit ready for step & distance sync' : 'Requires HealthKit native build (saved offline until connected)',
    };
  }
  if (Platform.OS === 'android') {
    const hasHC = !!requireOptionalNativeModule('HealthConnect');
    return {
      platform: 'android',
      available: hasHC,
      label: 'Android Health Connect',
      detail: hasHC ? 'Health Connect ready for step & distance sync' : 'Requires Health Connect dev build (saved offline until connected)',
    };
  }
  return {
    platform: 'web',
    available: false,
    label: 'Apple Health / Health Connect',
    detail: 'Mobile-only health sync — offline tracking active on web',
  };
}
