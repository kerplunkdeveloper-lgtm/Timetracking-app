// Real AI tracking without custom native code: the phone camera + Google
// MediaPipe Pose (33 points) run inside a WebView, and landmarks stream back
// to React Native. Works in Expo Go and in any build that has react-native-webview.
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, TurboModuleRegistry, View } from 'react-native';

import type { Pose } from '@/ai/pose';
import { getImagePicker } from '@/lib/optionalNative';

type WebViewType = typeof import('react-native-webview').WebView;

const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

function page(facing: 'front' | 'back', flipVideo: boolean) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}video{width:100%;height:100%;object-fit:cover;${flipVideo ? 'transform:scaleX(-1);' : ''}}</style></head>
<body><video id="v" playsinline muted autoplay></video>
<script type="module">
const post = (o) => window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(o));
try {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: '${facing === 'front' ? 'user' : 'environment'}', width: { ideal: 720 }, height: { ideal: 960 } }, audio: false });
  const v = document.getElementById('v');
  v.srcObject = stream;
  await v.play();
  post({ t: 'camera', a: v.videoWidth / Math.max(1, v.videoHeight) });
  const { FilesetResolver, PoseLandmarker } = await import('${CDN}/vision_bundle.mjs');
  const files = await FilesetResolver.forVisionTasks('${CDN}/wasm');
  const make = (delegate) => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: '${MODEL}', delegate }, runningMode: 'VIDEO', numPoses: 1 });
  let lm;
  try { lm = await make('GPU'); } catch (e) { lm = await make('CPU'); }
  post({ t: 'ready', a: v.videoWidth / Math.max(1, v.videoHeight) });
  let last = 0;
  const loop = () => {
    requestAnimationFrame(loop);
    const now = performance.now();
    if (now - last < 60 || v.readyState < 2) return;
    last = now;
    const r = lm.detectForVideo(v, now);
    const p = r.landmarks && r.landmarks[0];
    if (!p) return post({ t: 'none' });
    post({ t: 'pose', a: v.videoWidth / Math.max(1, v.videoHeight), p: p.map((q) => [Math.round(q.x * 1e4) / 1e4, Math.round(q.y * 1e4) / 1e4, Math.round((q.visibility ?? 0.9) * 100) / 100]) });
  };
  loop();
} catch (e) {
  post({ t: 'error', n: (e && e.name) || '', m: String((e && e.message) || e) });
}
</script></body></html>`;
}

/** Resolved once at load — only when this build actually contains the WebView native module. */
const WebViewComp: WebViewType | null = (() => {
  try {
    if (!TurboModuleRegistry.get('RNCWebViewModule')) return null;
    return (require('react-native-webview') as typeof import('react-native-webview')).WebView;
  } catch {
    return null;
  }
})();

interface Props {
  facing: 'front' | 'back';
  active: boolean;
  mirror: boolean;
  onPose: (pose: Pose | null) => void;
  onError?: (message: string) => void;
  onAspect?: (aspect: number) => void;
  onStatus?: (status: 'starting' | 'loading-ai' | 'ready') => void;
}

export function WebPoseCamera({ facing, active, mirror, onPose, onError, onAspect, onStatus }: Props) {
  const [granted, setGranted] = useState<boolean | null>(null);
  const cb = useRef({ onPose, onError, onAspect, onStatus, mirror, facing });
  useEffect(() => {
    cb.current = { onPose, onError, onAspect, onStatus, mirror, facing };
  });

  // Make sure the app itself holds camera permission before the WebView asks.
  useEffect(() => {
    let alive = true;
    (async () => {
      const picker = getImagePicker();
      if (!picker) return alive && setGranted(true);
      try {
        const cur = await picker.getCameraPermissionsAsync();
        const res = cur.granted ? cur : await picker.requestCameraPermissionsAsync();
        if (!alive) return;
        setGranted(res.granted);
        if (!res.granted) cb.current.onError?.('Camera permission is needed for AI analysis — allow it in your phone settings.');
      } catch {
        if (alive) setGranted(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // The front camera preview is shown mirrored (like a selfie); the user's mirror toggle flips it back.
  const flip = (facing === 'front') !== mirror;
  const html = useMemo(() => page(facing, flip), [facing, flip]);

  if (!WebViewComp || !granted || !active) return <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }]} />;

  return (
    <WebViewComp
      key={`${facing}-${flip}`}
      source={{ html, baseUrl: 'https://localhost/' }}
      style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }]}
      originWhitelist={['*']}
      javaScriptEnabled
      domStorageEnabled
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      mediaCapturePermissionGrantType="grant"
      scrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      setSupportMultipleWindows={false}
      onLoadStart={() => cb.current.onStatus?.('starting')}
      onMessage={(e) => {
        let msg: { t: string; a?: number; p?: number[][]; n?: string; m?: string };
        try {
          msg = JSON.parse(e.nativeEvent.data);
        } catch {
          return;
        }
        const c = cb.current;
        if (msg.t === 'camera') {
          if (msg.a) c.onAspect?.(msg.a);
          c.onStatus?.('loading-ai');
        } else if (msg.t === 'ready') {
          if (msg.a) c.onAspect?.(msg.a);
          c.onStatus?.('ready');
        } else if (msg.t === 'none') {
          c.onPose(null);
        } else if (msg.t === 'pose' && msg.p) {
          const f = (c.facing === 'front') !== c.mirror;
          c.onPose({ aspect: msg.a ?? 0.75, pts: msg.p.map(([x, y, v]) => ({ x: f ? 1 - x : x, y, v })) });
        } else if (msg.t === 'error') {
          c.onError?.(
            msg.n === 'NotAllowedError'
              ? 'Camera permission was blocked — allow camera access for this app in phone settings.'
              : msg.n === 'NotFoundError' || msg.n === 'OverconstrainedError'
                ? 'This camera is not available — try flipping to the other camera.'
                : 'Could not load the AI model — check your internet connection and try again.',
          );
        }
      }}
      onError={() => cb.current.onError?.('Could not start the AI camera view.')}
    />
  );
}
