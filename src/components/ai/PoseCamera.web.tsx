// Browser camera + MediaPipe Pose Landmarker (33 points) for the Chrome preview.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Pose } from '@/ai/pose';

export interface PoseCameraProps {
  facing: 'front' | 'back';
  active: boolean;
  mirror: boolean;
  onPose: (pose: Pose | null) => void;
  onError?: (message: string) => void;
  onAspect?: (aspect: number) => void;
  onStatus?: (status: 'starting' | 'loading-ai' | 'ready') => void;
}

const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3';
const WASM = `${CDN}/wasm`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export function poseEngine(): 'native' | 'webview' | null {
  return poseCameraAvailable() ? 'webview' : null;
}

export function poseCameraAvailable() {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

export const POSE_ASPECT = 3 / 4;

type MediaPipe = {
  FilesetResolver: { forVisionTasks: (path: string) => Promise<unknown> };
  PoseLandmarker: { createFromOptions: (files: unknown, opts: unknown) => Promise<unknown> };
};

/** Native browser ESM import, hidden from the bundler. */
const loadEsm = new Function('url', 'return import(url)') as (url: string) => Promise<unknown>;

type Landmarker = { detectForVideo: (v: HTMLVideoElement, t: number) => { landmarks: { x: number; y: number; visibility?: number }[][] }; close: () => void };

export function PoseCamera({ facing, active, mirror, onPose, onError, onAspect, onStatus }: PoseCameraProps) {
  const video = useRef<HTMLVideoElement | null>(null);
  const cb = useRef({ onPose, mirror, facing, onAspect, onStatus });
  useEffect(() => {
    cb.current = { onPose, mirror, facing, onAspect, onStatus };
  });

  useEffect(() => {
    if (!active) return;
    let stream: MediaStream | null = null;
    let landmarker: Landmarker | null = null;
    let raf = 0;
    let alive = true;
    let last = 0;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing === 'front' ? 'user' : 'environment', width: { ideal: 960 }, height: { ideal: 720 } },
          audio: false,
        });
        const v = video.current;
        if (!alive || !v) return;
        v.srcObject = stream;
        await v.play();
        // Loaded from the CDN at runtime (not bundled) — Metro can't bundle MediaPipe's own dynamic imports.
        const lib = (await loadEsm(`${CDN}/vision_bundle.mjs`)) as MediaPipe;
        const { FilesetResolver, PoseLandmarker } = lib;
        const files = await FilesetResolver.forVisionTasks(WASM);
        landmarker = (await PoseLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
        })) as unknown as Landmarker;
        if (!alive) return landmarker.close();
        cb.current.onAspect?.(v.videoWidth / Math.max(1, v.videoHeight));
        cb.current.onStatus?.('ready');
        const loop = () => {
          if (!alive) return;
          raf = requestAnimationFrame(loop);
          const now = performance.now();
          if (now - last < 50 || v.readyState < 2) return;
          last = now;
          const res = landmarker!.detectForVideo(v, now);
          const lm = res.landmarks?.[0];
          const { onPose: emit, mirror: mir, facing: f } = cb.current;
          if (!lm) return emit(null);
          const flip = (f === 'front') !== mir;
          emit({ aspect: v.videoWidth / Math.max(1, v.videoHeight), pts: lm.map((p) => ({ x: flip ? 1 - p.x : p.x, y: p.y, v: p.visibility ?? 0.9 })) });
        };
        loop();
      } catch (e) {
        const name = (e as { name?: string })?.name;
        onError?.(name === 'NotAllowedError' ? 'Camera permission was blocked — allow it in the browser bar' : name === 'NotFoundError' ? 'No camera found on this device' : 'Could not start the camera / AI model');
      }
    })();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      try {
        landmarker?.close();
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, facing]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <video
        ref={video}
        playsInline
        muted
        autoPlay
        style={{ width: '100%', height: '100%', objectFit: 'cover', transform: (facing === 'front') !== mirror ? 'scaleX(-1)' : undefined, background: '#000' }}
      />
    </View>
  );
}
