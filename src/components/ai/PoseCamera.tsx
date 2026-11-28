// Phone camera + on-device pose tracking (VisionCamera v5 + ML Kit / Apple Vision).
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, TurboModuleRegistry, View } from 'react-native';

import type { Pose } from '@/ai/pose';

import { WebPoseCamera } from './WebPoseCamera';

export interface PoseCameraProps {
  facing: 'front' | 'back';
  active: boolean;
  mirror: boolean;
  onPose: (pose: Pose | null) => void;
  onError?: (message: string) => void;
  /** Reports the real camera frame aspect (WebView engine). */
  onAspect?: (aspect: number) => void;
  onStatus?: (status: 'starting' | 'loading-ai' | 'ready') => void;
}

type VC = typeof import('react-native-vision-camera');
type NP = typeof import('react-native-nitro-pose-exercises');

let mods: { vc: VC; np: NP } | null | undefined;

/** Loads the native camera + pose modules if this app build contains them. */
function loadModules() {
  if (mods !== undefined) return mods;
  if (!TurboModuleRegistry.get('NitroModules')) return (mods = null);
  try {
    const { NitroModules } = require('react-native-nitro-modules') as typeof import('react-native-nitro-modules');
    if (!NitroModules.hasHybridObject('NitroPoseExercises')) return (mods = null);
    const vc = require('react-native-vision-camera') as VC;
    const np = require('react-native-nitro-pose-exercises') as NP;
    mods = { vc, np };
  } catch {
    mods = null;
  }
  return mods;
}

function webViewAvailable() {
  try {
    return !!TurboModuleRegistry.get('RNCWebViewModule');
  } catch {
    return false;
  }
}

/**
 * Which tracking engine this build can run:
 * - `native`: VisionCamera + ML Kit / Apple Vision (fastest; needs the new APK)
 * - `webview`: camera + MediaPipe inside a WebView (works in Expo Go)
 */
export function poseEngine(): 'native' | 'webview' | null {
  if (loadModules()) return 'native';
  if (webViewAvailable()) return 'webview';
  return null;
}

/** True when real camera tracking is available in this build. */
export function poseCameraAvailable() {
  return poseEngine() !== null;
}

/** Frame aspect (width / height) of the portrait analysis stream. */
const ASPECT = 3 / 4;

export function PoseCamera(props: PoseCameraProps) {
  const m = loadModules();
  if (m) return <Live {...props} vc={m.vc} np={m.np} />;
  if (webViewAvailable()) return <WebPoseCamera {...props} />;
  return null;
}

function Live({ facing, active, mirror, onPose, onError, onStatus, vc, np }: PoseCameraProps & { vc: VC; np: NP }) {
  const { hasPermission, requestPermission } = vc.useCameraPermission();
  const device = vc.useCameraDevice(facing);
  const runner = vc.useAsyncRunner();
  const pose = np.nitroPoseExercises;
  const [ready, setReady] = useState(false);
  const cb = useRef({ onPose, mirror, facing });
  useEffect(() => {
    cb.current = { onPose, mirror, facing };
  });
  const ios = Platform.OS === 'ios';

  useEffect(() => {
    if (!hasPermission) requestPermission().then((ok) => !ok && onError?.('Camera permission is needed for AI analysis'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPermission]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await pose.initialize('');
        // A gate-free config: we only need the landmarks; scoring happens in JS.
        pose.loadExercise({ ...np.MOUNTAIN_POSE_CONFIG, postureFamily: 'none', formRules: [] });
        if (alive) {
          setReady(true);
          onStatus?.('ready');
        }
      } catch {
        onError?.('Could not start pose tracking on this device');
      }
    })();
    return () => {
      alive = false;
      try {
        pose.release();
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Read the latest landmarks ~15×/s and hand them to the screen.
  useEffect(() => {
    if (!ready || !active) return;
    let lastSig = '';
    let sameSince = Date.now();
    const id = setInterval(() => {
      let raw: { x: number; y: number; visibility: number }[] = [];
      try {
        raw = pose.landmarks ?? [];
      } catch {}
      const { onPose: emit, mirror: mir, facing: f } = cb.current;
      if (raw.length < 33) return emit(null);
      // Stale data (no fresh detection for 1 s) = nobody in frame.
      const sig = `${raw[11]?.x}:${raw[23]?.y}`;
      if (sig !== lastSig) {
        lastSig = sig;
        sameSince = Date.now();
      } else if (Date.now() - sameSince > 1000) return emit(null);
      const flip = (f === 'front') !== mir;
      emit({
        aspect: ASPECT,
        pts: raw.slice(0, 33).map((p) => ({ x: flip ? 1 - p.x : p.x, y: p.y, v: p.visibility ?? 0 })),
      });
    }, 66);
    return () => clearInterval(id);
  }, [ready, active, pose]);

  const output = vc.useFrameOutput({
    pixelFormat: 'yuv',
    dropFramesWhileBusy: true,
    onFrame(frame) {
      'worklet';
      const accepted = runner.runAsync(() => {
        'worklet';
        try {
          if (ios) pose.processFrameIOS(frame);
          else pose.processFrameAndroid(frame);
        } finally {
          frame.dispose();
        }
      });
      if (!accepted) frame.dispose();
    },
  });

  if (!hasPermission || !device) return <View style={StyleSheet.absoluteFill} />;
  return <vc.Camera style={StyleSheet.absoluteFill} device={device} isActive={active} outputs={[output]} resizeMode="cover" />;
}

export const POSE_ASPECT = ASPECT;
