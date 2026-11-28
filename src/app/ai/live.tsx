import { Ionicons } from "@expo/vector-icons";
import { useKeepAwake } from "expo-keep-awake";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  analyzePosture,
  averagePosture,
  classify,
  type Grade,
  GRADE_COLOR,
  grade,
  type LiveFeedback,
  METRIC_JOINTS,
  METRIC_KEYS,
  METRIC_LABEL,
  modeById,
  plankTracker,
  postureInsights,
  postureRecommendations,
  type PostureResult,
  repInsights,
  repRecommendations,
  repTracker,
  type RepScore,
} from "@/ai/analyze";
import { demoStream } from "@/ai/demo";
import { bodyInFrame, packPose, type Pose, smoother, toView } from "@/ai/pose";
import {
  PoseCamera,
  poseCameraAvailable,
  POSE_ASPECT,
  poseEngine,
} from "@/components/ai/PoseCamera";
import { Skeleton } from "@/components/ai/Skeleton";
import { PressableScale } from "@/components/ui";
import { goBack } from "@/lib/nav";
import { playCountdown, playCue, say } from "@/services/audio";
import { haptic } from "@/services/haptics";
import { useAnalysis } from "@/store/analysis";
import { fonts } from "@/theme/typography";

const SCAN_MS = 6000;
const REP_TARGETS = [5, 10, 15, 20];
const HOLD_TARGETS = [20, 30, 45, 60];
const NEON = "#3DFF8A";

type Stage = "setup" | "countdown" | "running";

export default function LiveAnalysis() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const params = useLocalSearchParams<{ mode?: string; demo?: string }>();
  const mode = modeById(params.mode ?? "posture");
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const facing = useAnalysis((s) => s.facing);
  const mirror = useAnalysis((s) => s.mirror);
  const cameraOk = poseCameraAvailable();
  const [demo, setDemo] = useState(params.demo === "1" || !cameraOk);
  const [stage, setStage] = useState<Stage>("setup");
  const [count, setCount] = useState(3);
  const [aspect, setAspect] = useState(POSE_ASPECT);
  const [pose, setPose] = useState<Pose | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState(mode.kind === "hold" ? 30 : 10);
  const [full, setFull] = useState(false);
  const [engineStatus, setEngineStatus] = useState<
    "starting" | "loading-ai" | "ready"
  >("starting");
  const engine = poseEngine();

  // live readouts
  const [live, setLive] = useState<PostureResult | null>(null);
  const [feedback, setFeedback] = useState<LiveFeedback | null>(null);
  const [reps, setReps] = useState<RepScore[]>([]);
  const [progress, setProgress] = useState(0);
  const [holdMs, setHoldMs] = useState(0);

  const smooth = useRef(smoother());
  const holdMsRef = useRef(0);
  const run = useRef({
    started: 0,
    scanMs: 0,
    lastT: 0,
    frames: [] as PostureResult[],
    best: null as Pose | null,
    bestScore: -1,
    reps:
      mode.kind === "reps"
        ? repTracker(mode.id as "squat" | "pushup" | "deadlift")
        : null,
    plank: mode.kind === "hold" ? plankTracker() : null,
    plankQ: 0,
    lastCue: "",
    lastCueAt: 0,
    finished: false,
  });

  /* ---------------------------------------------------------- finishing */
  const finish = () => {
    const r = run.current;
    if (r.finished) return;
    r.finished = true;
    const durationSec = Math.max(
      1,
      Math.round((Date.now() - (r.started || Date.now())) / 1000),
    );
    const camera = demo ? "demo" : facing;
    const add = useAnalysis.getState().add;
    let id: string;
    if (mode.kind === "posture") {
      const avg = averagePosture(r.frames);
      if (!avg) {
        r.finished = false;
        setError(
          "No full body detected yet — step back so your whole body is in the frame.",
        );
        return;
      }
      id = add({
        mode: mode.id,
        durationSec,
        camera,
        score: avg.score,
        view: avg.view,
        metrics: avg.metrics,
        postureType: classify(avg),
        insights: postureInsights(avg),
        recommendations: postureRecommendations(avg),
        pose: r.best ? packPose(r.best) : undefined,
      });
    } else if (mode.kind === "reps") {
      const list = r.reps!.reps();
      const avg = list.length
        ? Math.round(list.reduce((t, x) => t + x.score, 0) / list.length)
        : 0;
      id = add({
        mode: mode.id,
        durationSec,
        camera,
        score: avg,
        reps: list,
        insights: repInsights(mode.id, list),
        recommendations: repRecommendations(mode.id, avg),
        pose: r.best ? packPose(r.best) : undefined,
      });
    } else {
      const held = Math.round(holdMsRef.current / 1000);
      const q = Math.round(r.plankQ);
      const score = Math.round(
        q * 0.6 + Math.min(100, (held / target) * 100) * 0.4,
      );
      id = add({
        mode: mode.id,
        durationSec,
        camera,
        score,
        holdSec: held,
        insights: [
          { tone: grade(q), text: `Body line quality ${q}/100` },
          {
            tone: held >= target ? "good" : "warn",
            text:
              held >= target
                ? `Target reached: ${held}s strong hold`
                : `Held ${held}s of your ${target}s target`,
          },
        ],
        recommendations: repRecommendations("plank", score),
        pose: r.best ? packPose(r.best) : undefined,
      });
    }
    playCue("finish");
    haptic.success();
    say("Analysis complete");
    router.replace({ pathname: "/ai/report/[id]", params: { id } });
  };

  /* ------------------------------------------------------ per-frame work */
  const onPose = (raw: Pose | null) => {
    const p = smooth.current(raw);
    setPose(p);
    const r = run.current;
    if (stage !== "running" || r.finished) return;
    const now = Date.now();
    const dt = r.lastT ? Math.min(200, now - r.lastT) : 0;
    r.lastT = now;
    if (!p || !bodyInFrame(p)) {
      setFeedback({
        angle: 0,
        phase: "idle",
        cue: "Step back — get your whole body in frame",
        tone: "warn",
        marks: {},
      });
      return;
    }
    if (mode.kind === "posture") {
      const res = analyzePosture(p);
      setLive(res);
      if (!res) return;
      r.frames.push(res);
      r.scanMs += dt;
      if (res.score > r.bestScore) {
        r.bestScore = res.score;
        r.best = p;
      }
      setProgress(Math.min(1, r.scanMs / SCAN_MS));
      const marks: Record<number, Grade> = {};
      for (const k of METRIC_KEYS)
        for (const j of METRIC_JOINTS[k])
          if (grade(res.metrics[k]) !== "good")
            marks[j] = grade(res.metrics[k]);
      setFeedback({
        angle: 0,
        phase: "hold",
        cue: "Hold still — scanning your alignment",
        tone: grade(res.score),
        marks,
      });
      if (r.scanMs >= SCAN_MS) finish();
    } else if (mode.kind === "reps") {
      const { feedback: fb, rep } = r.reps!.update(p, now);
      setFeedback(fb);
      if (fb.phase === "up") r.best = p;
      if (rep) {
        setReps(r.reps!.reps());
        haptic.medium();
        say(
          rep.score >= 85 ? `${rep.n}` : `${rep.n}. ${rep.issue ?? ""}`,
          "general",
          { interrupt: true },
        );
        if (rep.n >= target) setTimeout(finish, 600);
      }
    } else {
      const out = r.plank!.update(p, now);
      setFeedback(out.feedback);
      holdMsRef.current = out.goodMs;
      r.plankQ = out.quality;
      setHoldMs(out.goodMs);
      if (out.feedback.phase === "hold") r.best = p;
      if (out.goodMs >= target * 1000) finish();
      if (
        out.feedback.cue &&
        out.feedback.tone !== "good" &&
        out.feedback.cue !== r.lastCue &&
        now - r.lastCueAt > 4000
      ) {
        r.lastCue = out.feedback.cue;
        r.lastCueAt = now;
        say(out.feedback.cue);
      }
    }
  };

  // One stable callback for the camera / demo streams; it always runs the latest handler.
  const handler = useRef(onPose);
  useEffect(() => {
    handler.current = onPose;
  });
  const [emitPose] = useState(() => (p: Pose | null) => handler.current(p));

  // Demo simulation stream.
  useEffect(() => {
    if (!demo) return;
    const sample = demoStream(mode.id);
    const t0 = Date.now();
    const id = setInterval(() => emitPose(sample(Date.now() - t0)), 66);
    return () => clearInterval(id);
  }, [demo, mode.id, emitPose]);

  // 3-2-1 countdown.
  useEffect(() => {
    if (stage !== "countdown") return;
    if (!playCountdown(count)) haptic.light();
    const t = setTimeout(() => {
      if (count <= 1) {
        run.current.started = Date.now();
        run.current.lastT = 0;
        playCue("go");
        say(mode.kind === "posture" ? "Hold still" : "Go");
        setStage("running");
      } else {
        setCount((c) => c - 1);
      }
    }, 900);
    return () => clearTimeout(t);
  }, [stage, count, mode.kind]);

  const start = () => {
    haptic.medium();
    setError(null);
    setCount(3);
    setStage("countdown");
  };

  /* ---------------------------------------------------------------- UI */
  const camW = Math.min(width - 24, 560);
  const camH = Math.min(camW / aspect, height * 0.52);
  const camWfit = Math.min(camW, camH * aspect);
  // Full view fills the screen; the skeleton is re-mapped for the cover crop.
  const viewW = full ? width : camWfit;
  const viewH = full ? height : camH;
  const shown = pose ? toView(pose, viewW, viewH) : null;
  const topPad = full ? insets.top : 0;
  const loadingAi = !demo && engineStatus !== "ready" && !error;
  const inFrame = bodyInFrame(pose);
  const status =
    stage === "running"
      ? inFrame
        ? "Tracking"
        : "No body"
      : inFrame
        ? "Body detected"
        : "Ready";
  const statusColor = inFrame
    ? NEON
    : stage === "running"
      ? "#F59E0B"
      : "#9CA3AF";
  const cueColor = feedback ? GRADE_COLOR[feedback.tone] : NEON;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 6 }]}>
      <LinearGradient
        colors={["#05070C", "#0B1220", "#05070C"]}
        style={StyleSheet.absoluteFill}
      />
      {/* top bar */}
      <View style={styles.top}>
        <Round icon="close" onPress={goBack} label="Close" />
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={styles.title}>{mode.name.toUpperCase()}</Text>
          <Text style={styles.sub}>
            {demo
              ? "Live demo simulation"
              : `${facing === "front" ? "Front" : "Back"} camera · 33-point AI${engine === "webview" ? " · MediaPipe" : ""}`}
          </Text>
        </View>
        <View style={{ width: 42 }} />
      </View>

      {/* camera — stays mounted when switching to full view */}
      <View style={full ? styles.fullWrap : styles.camWrap}>
        <View
          style={[
            styles.cam,
            full
              ? { width, height, borderRadius: 0, borderWidth: 0 }
              : { width: camWfit, height: camH },
          ]}
        >
          {!demo && (
            <PoseCamera
              facing={facing}
              active
              mirror={mirror}
              onPose={emitPose}
              onError={setError}
              onAspect={setAspect}
              onStatus={setEngineStatus}
            />
          )}
          {demo && <DemoBackdrop />}
          <Skeleton
            pose={shown}
            width={viewW}
            height={viewH}
            marks={feedback?.marks}
          />
          <ScanLine
            active={stage === "running" && mode.kind === "posture"}
            height={viewH}
          />
          {!full && <Corners />}
          <View
            style={[
              styles.status,
              { borderColor: statusColor, top: topPad + 16 },
              full && { left: 16 },
            ]}
          >
            <View style={[styles.dot, { backgroundColor: statusColor }]} />
            <Text style={[styles.statusText, { color: statusColor }]}>
              {loadingAi
                ? engineStatus === "loading-ai"
                  ? "Loading AI…"
                  : "Starting camera…"
                : status}
            </Text>
          </View>
          <View style={[styles.side, { top: topPad + (full ? 12 : 52) }]}>
            <Round
              small
              icon={full ? "contract" : "expand"}
              label={full ? "Exit full view" : "Full view"}
              active={full}
              onPress={() => {
                haptic.select();
                setFull(!full);
              }}
            />
            {!demo && (
              <Round
                small
                icon="camera-reverse"
                label="Flip camera"
                onPress={() => {
                  haptic.select();
                  useAnalysis
                    .getState()
                    .setFacing(facing === "front" ? "back" : "front");
                }}
              />
            )}
            {!demo && (
              <Round
                small
                icon="swap-horizontal"
                label="Mirror"
                active={mirror}
                onPress={() => {
                  haptic.select();
                  useAnalysis.getState().setMirror(!mirror);
                }}
              />
            )}
            {full && (
              <Round
                small
                icon="close"
                label="Close analysis"
                onPress={goBack}
              />
            )}
          </View>
          {stage === "countdown" && (
            <Animated.View
              key={count}
              entering={ZoomIn.springify()}
              exiting={FadeOut}
              style={styles.countWrap}
            >
              <Text style={styles.count}>{count || "GO"}</Text>
            </Animated.View>
          )}
          {stage === "running" && feedback?.cue && (
            <Animated.View
              entering={FadeInDown}
              style={[
                styles.cue,
                { borderColor: cueColor },
                full && { bottom: insets.bottom + 190 },
              ]}
            >
              <Ionicons
                name={
                  feedback.tone === "good" ? "checkmark-circle" : "alert-circle"
                }
                size={16}
                color={cueColor}
              />
              <Text style={styles.cueText} numberOfLines={2}>
                {feedback.cue}
              </Text>
            </Animated.View>
          )}
          {stage === "setup" && !inFrame && !error && (
            <View style={styles.hint}>
              <Ionicons name="body-outline" size={34} color={NEON} />
              <Text style={styles.hintTitle}>
                {mode.short.toUpperCase()} ANALYSIS
              </Text>
              <Text style={styles.hintText}>{mode.view}</Text>
            </View>
          )}
          {error && (
            <View style={styles.hint}>
              <Ionicons name="warning" size={30} color="#F59E0B" />
              <Text style={styles.hintText}>{error}</Text>
              {!demo && (
                <PressableScale
                  onPress={() => {
                    setError(null);
                    setDemo(true);
                  }}
                  style={styles.demoBtn}
                >
                  <Text style={styles.demoText}>Try live demo simulation</Text>
                </PressableScale>
              )}
            </View>
          )}
          {loadingAi && stage === "setup" && !inFrame && (
            <View style={styles.loading} pointerEvents="none">
              <Text style={styles.loadingText}>
                {engineStatus === "loading-ai"
                  ? "Loading the 33-point AI model…"
                  : "Starting camera…"}
              </Text>
            </View>
          )}

          {/* full-view HUD */}
          {full && (
            <View style={[styles.hud, { bottom: insets.bottom + 16 }]}>
              <View style={styles.hudRow}>
                {mode.kind === "posture" && (
                  <>
                    <Text
                      style={[
                        styles.hudBig,
                        {
                          color: live
                            ? GRADE_COLOR[grade(live.score)]
                            : "#FFFFFF",
                        },
                      ]}
                    >
                      {live ? live.score : "--"}
                    </Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.hudLabel}>
                        {stage === "running"
                          ? `SCANNING · ${Math.round(progress * 100)}%`
                          : "LIVE POSTURE SCORE"}
                      </Text>
                      <View style={styles.progTrack}>
                        <View
                          style={[
                            styles.progFill,
                            { width: `${progress * 100}%` },
                          ]}
                        />
                      </View>
                    </View>
                  </>
                )}
                {mode.kind === "reps" && (
                  <>
                    <Text style={styles.hudBig}>
                      {reps.length}
                      <Text style={styles.hudOf}> / {target}</Text>
                    </Text>
                    <View style={{ flex: 1, alignItems: "flex-end" }}>
                      <Text style={styles.hudLabel}>LAST REP</Text>
                      <Text
                        style={[
                          styles.hudMid,
                          {
                            color: reps.length
                              ? GRADE_COLOR[grade(reps[reps.length - 1].score)]
                              : "#FFFFFF",
                          },
                        ]}
                      >
                        {reps.length ? reps[reps.length - 1].score : "--"}
                      </Text>
                    </View>
                  </>
                )}
                {mode.kind === "hold" && (
                  <>
                    <Text style={styles.hudBig}>
                      {Math.floor(holdMs / 1000)}
                      <Text style={styles.hudOf}>s / {target}s</Text>
                    </Text>
                    <View style={{ flex: 1 }}>
                      <View style={styles.progTrack}>
                        <View
                          style={[
                            styles.progFill,
                            {
                              width: `${Math.min(100, holdMs / 10 / target)}%`,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  </>
                )}
              </View>
              {stage === "setup" ? (
                <PressableScale onPress={start}>
                  <LinearGradient
                    colors={["#5BFF9E", "#16C964"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.go}
                  >
                    <Ionicons name="play" size={18} color="#05070C" />
                    <Text style={styles.goText}>START ANALYSIS</Text>
                  </LinearGradient>
                </PressableScale>
              ) : (
                <PressableScale
                  onPress={finish}
                  disabled={stage !== "running"}
                  style={{ opacity: stage === "running" ? 1 : 0.5 }}
                >
                  <View style={[styles.go, { backgroundColor: "#FFFFFF" }]}>
                    <Ionicons name="stop" size={18} color="#05070C" />
                    <Text style={styles.goText}>FINISH & SAVE REPORT</Text>
                  </View>
                </PressableScale>
              )}
            </View>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{
          alignItems: "center",
          paddingBottom: insets.bottom + 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        {!cameraOk && (
          <Text style={styles.note}>
            {Platform.OS === "web"
              ? "This browser has no camera access — running the demo simulation."
              : "Real camera tracking arrives with the new Timera app update (APK). Showing the demo simulation for now."}
          </Text>
        )}

        {/* live panel */}
        <View style={[styles.panel, { width: camWfit }]}>
          {mode.kind === "posture" && (
            <PosturePanel
              live={live}
              progress={progress}
              running={stage === "running"}
            />
          )}
          {mode.kind === "reps" && (
            <RepPanel
              reps={reps}
              target={target}
              angle={feedback?.angle ?? 0}
            />
          )}
          {mode.kind === "hold" && <HoldPanel ms={holdMs} target={target} />}
        </View>

        {stage === "setup" && mode.kind !== "posture" && (
          <View style={[styles.targets, { width: camWfit }]}>
            <Text style={styles.tLabel}>
              {mode.kind === "hold" ? "TARGET HOLD" : "TARGET REPS"}
            </Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(mode.kind === "hold" ? HOLD_TARGETS : REP_TARGETS).map((n) => (
                <PressableScale
                  key={n}
                  onPress={() => {
                    haptic.select();
                    setTarget(n);
                  }}
                  style={[styles.tChip, target === n && styles.tChipOn]}
                >
                  <Text
                    style={[styles.tText, target === n && { color: "#05070C" }]}
                  >
                    {mode.kind === "hold" ? `${n}s` : n}
                  </Text>
                </PressableScale>
              ))}
            </View>
          </View>
        )}

        {/* controls */}
        <View style={[styles.controls, { width: camWfit }]}>
          {stage === "setup" ? (
            <PressableScale onPress={start} style={{ flex: 1 }}>
              <LinearGradient
                colors={["#5BFF9E", "#16C964"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.go}
              >
                <Ionicons name="play" size={18} color="#05070C" />
                <Text style={styles.goText}>START ANALYSIS</Text>
              </LinearGradient>
            </PressableScale>
          ) : (
            <PressableScale
              onPress={finish}
              disabled={stage !== "running"}
              style={{ flex: 1, opacity: stage === "running" ? 1 : 0.5 }}
            >
              <View style={[styles.go, { backgroundColor: "#FFFFFF" }]}>
                <Ionicons name="stop" size={18} color="#05070C" />
                <Text style={styles.goText}>FINISH & SAVE REPORT</Text>
              </View>
            </PressableScale>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/* ------------------------------------------------------------ sub views */
function Round({
  icon,
  onPress,
  label,
  small,
  active,
}: {
  icon: string;
  onPress: () => void;
  label: string;
  small?: boolean;
  active?: boolean;
}) {
  const s = small ? 38 : 42;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label}
      style={[
        styles.round,
        { width: s, height: s, borderRadius: s / 2 },
        active && { backgroundColor: NEON },
      ]}
    >
      <Ionicons
        name={icon as never}
        size={small ? 17 : 20}
        color={active ? "#05070C" : "#FFFFFF"}
      />
    </PressableScale>
  );
}

function Corners() {
  const c = {
    position: "absolute" as const,
    width: 26,
    height: 26,
    borderColor: NEON,
  };
  return (
    <>
      <View
        style={[
          c,
          {
            top: 12,
            left: 12,
            borderTopWidth: 3,
            borderLeftWidth: 3,
            borderTopLeftRadius: 10,
          },
        ]}
      />
      <View
        style={[
          c,
          {
            top: 12,
            right: 12,
            borderTopWidth: 3,
            borderRightWidth: 3,
            borderTopRightRadius: 10,
          },
        ]}
      />
      <View
        style={[
          c,
          {
            bottom: 12,
            left: 12,
            borderBottomWidth: 3,
            borderLeftWidth: 3,
            borderBottomLeftRadius: 10,
          },
        ]}
      />
      <View
        style={[
          c,
          {
            bottom: 12,
            right: 12,
            borderBottomWidth: 3,
            borderRightWidth: 3,
            borderBottomRightRadius: 10,
          },
        ]}
      />
    </>
  );
}

function ScanLine({ active, height }: { active: boolean; height: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = active
      ? withRepeat(withTiming(1, { duration: 1800 }), -1, true)
      : 0;
  }, [active, y]);
  const st = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value * (height - 4) }],
    opacity: active ? 1 : 0,
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.scan, st]}>
      <LinearGradient
        colors={[
          "rgba(61,255,138,0)",
          "rgba(61,255,138,0.85)",
          "rgba(61,255,138,0)",
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ flex: 1 }}
      />
    </Animated.View>
  );
}

function DemoBackdrop() {
  return (
    <View style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={["#101826", "#0A0F18"]}
        style={StyleSheet.absoluteFill}
      />
      {Array.from({ length: 9 }, (_, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: `${(i + 1) * 10}%`,
            height: StyleSheet.hairlineWidth,
            backgroundColor: "rgba(61,255,138,0.08)",
          }}
        />
      ))}
      <Text style={styles.demoTag}>DEMO</Text>
    </View>
  );
}

function PosturePanel({
  live,
  progress,
  running,
}: {
  live: PostureResult | null;
  progress: number;
  running: boolean;
}) {
  const score = live?.score ?? 0;
  const col = live ? GRADE_COLOR[grade(score)] : "#4B5563";
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={[styles.liveScore, { borderColor: col }]}>
          <Text style={styles.liveNum}>{live ? score : "--"}</Text>
          <Text style={styles.liveOf}>LIVE</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.pTitle}>
            {running ? "Scanning alignment…" : "Live posture score"}
          </Text>
          <View style={styles.progTrack}>
            <View style={[styles.progFill, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={styles.pSub}>
            {running
              ? `${Math.round(progress * 100)}% · hold still for 6 seconds`
              : "Stand naturally, arms relaxed"}
          </Text>
        </View>
      </View>
      <View style={{ marginTop: 12, gap: 7 }}>
        {METRIC_KEYS.map((k) => {
          const v = live?.metrics[k] ?? 0;
          const c = live ? GRADE_COLOR[grade(v)] : "#374151";
          return (
            <View key={k} style={styles.mRow}>
              <Text style={styles.mLabel}>{METRIC_LABEL[k]}</Text>
              <View style={styles.mTrack}>
                <View
                  style={[styles.mFill, { width: `${v}%`, backgroundColor: c }]}
                />
              </View>
              <Text style={[styles.mVal, { color: c }]}>
                {live ? `${v}%` : "--"}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function RepPanel({
  reps,
  target,
  angle,
}: {
  reps: RepScore[];
  target: number;
  angle: number;
}) {
  const last = reps[reps.length - 1];
  const avg = reps.length
    ? Math.round(reps.reduce((t, r) => t + r.score, 0) / reps.length)
    : 0;
  return (
    <View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
        }}
      >
        <View>
          <Text style={styles.pSub}>REPS</Text>
          <Animated.Text
            key={reps.length}
            entering={ZoomIn.springify()}
            style={styles.reps}
          >
            {reps.length}
            <Text style={styles.repsOf}> / {target}</Text>
          </Animated.Text>
        </View>
        <Stat
          label="LAST REP"
          value={last ? `${last.score}` : "--"}
          color={last ? GRADE_COLOR[grade(last.score)] : "#9CA3AF"}
        />
        <Stat
          label="AVG FORM"
          value={reps.length ? `${avg}` : "--"}
          color={reps.length ? GRADE_COLOR[grade(avg)] : "#9CA3AF"}
        />
        <Stat
          label="ANGLE"
          value={angle ? `${angle}°` : "--"}
          color="#FFFFFF"
        />
      </View>
      <View style={styles.repBars}>
        {Array.from({ length: target }, (_, i) => {
          const r = reps[i];
          return (
            <View
              key={i}
              style={[
                styles.repBar,
                {
                  height: r ? 8 + (r.score / 100) * 30 : 8,
                  backgroundColor: r
                    ? GRADE_COLOR[grade(r.score)]
                    : "rgba(255,255,255,0.1)",
                },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

function HoldPanel({ ms, target }: { ms: number; target: number }) {
  const s = ms / 1000;
  return (
    <View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
        }}
      >
        <View>
          <Text style={styles.pSub}>STRONG HOLD</Text>
          <Text style={styles.reps}>
            {s.toFixed(0)}
            <Text style={styles.repsOf}>s / {target}s</Text>
          </Text>
        </View>
        <Ionicons name="timer-outline" size={34} color={NEON} />
      </View>
      <View style={[styles.progTrack, { marginTop: 10 }]}>
        <View
          style={[
            styles.progFill,
            { width: `${Math.min(100, (s / target) * 100)}%` },
          ]}
        />
      </View>
    </View>
  );
}

function Stat({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <View style={{ alignItems: "center" }}>
      <Text style={[styles.statVal, { color }]}>{value}</Text>
      <Text style={styles.pSub}>{label}</Text>
    </View>
  );
}

/* --------------------------------------------------------------- styles */
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#05070C" },
  top: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 10,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 17,
    color: "#FFFFFF",
    letterSpacing: 1.2,
  },
  sub: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: "rgba(255,255,255,0.55)",
  },
  round: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.2)",
  },
  camWrap: { alignItems: "center", paddingBottom: 4 },
  fullWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
    backgroundColor: "#000",
  },
  loading: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 70,
    alignItems: "center",
  },
  loadingText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: "rgba(255,255,255,0.75)",
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    overflow: "hidden",
  },
  hud: {
    position: "absolute",
    left: 14,
    right: 14,
    padding: 14,
    gap: 12,
    borderRadius: 24,
    backgroundColor: "rgba(5,7,12,0.72)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.18)",
  },
  hudRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  hudBig: {
    fontFamily: fonts.bold,
    fontSize: 40,
    lineHeight: 48,
    color: "#FFFFFF",
  },
  hudOf: { fontSize: 18, color: "rgba(255,255,255,0.5)" },
  hudMid: { fontFamily: fonts.bold, fontSize: 24 },
  hudLabel: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 1,
    color: "rgba(255,255,255,0.6)",
  },
  cam: {
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: "#000",
    borderWidth: 1,
    borderColor: "rgba(61,255,138,0.25)",
  },
  status: {
    position: "absolute",
    top: 16,
    left: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.5 },
  side: { position: "absolute", right: 14, top: 52, gap: 10 },
  countWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  count: {
    fontFamily: fonts.bold,
    fontSize: 110,
    color: NEON,
    textShadowColor: NEON,
    textShadowRadius: 30,
  },
  cue: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: "rgba(5,7,12,0.78)",
  },
  cueText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 14,
    color: "#FFFFFF",
  },
  hint: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    gap: 8,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  hintTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    color: "#FFFFFF",
    letterSpacing: 1,
  },
  hintText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: "rgba(255,255,255,0.75)",
    textAlign: "center",
    lineHeight: 20,
  },
  demoBtn: {
    marginTop: 8,
    paddingHorizontal: 16,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: NEON,
    justifyContent: "center",
  },
  demoText: { fontFamily: fonts.semibold, color: NEON, fontSize: 13 },
  demoTag: {
    position: "absolute",
    right: 16,
    bottom: 70,
    fontFamily: fonts.bold,
    fontSize: 11,
    letterSpacing: 2,
    color: "rgba(61,255,138,0.5)",
  },
  scan: { position: "absolute", left: 0, right: 0, top: 0, height: 3 },
  note: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: "rgba(255,255,255,0.55)",
    textAlign: "center",
    marginTop: 10,
    paddingHorizontal: 30,
  },
  panel: {
    marginTop: 14,
    padding: 16,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.14)",
  },
  liveScore: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  liveNum: {
    fontFamily: fonts.bold,
    fontSize: 26,
    color: "#FFFFFF",
    lineHeight: 32,
  },
  liveOf: {
    fontFamily: fonts.semibold,
    fontSize: 9,
    color: "rgba(255,255,255,0.5)",
    letterSpacing: 1.4,
  },
  pTitle: { fontFamily: fonts.semibold, fontSize: 15, color: "#FFFFFF" },
  pSub: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: "rgba(255,255,255,0.5)",
    letterSpacing: 0.8,
    marginTop: 4,
  },
  progTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.1)",
    overflow: "hidden",
    marginTop: 8,
  },
  progFill: { height: "100%", borderRadius: 4, backgroundColor: NEON },
  mRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  mLabel: {
    width: 128,
    fontFamily: fonts.regular,
    fontSize: 12.5,
    color: "rgba(255,255,255,0.8)",
  },
  mTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.08)",
    overflow: "hidden",
  },
  mFill: { height: "100%", borderRadius: 3 },
  mVal: {
    width: 40,
    textAlign: "right",
    fontFamily: fonts.semibold,
    fontSize: 12.5,
  },
  reps: {
    fontFamily: fonts.bold,
    fontSize: 52,
    color: "#FFFFFF",
    lineHeight: 62,
  },
  repsOf: { fontSize: 20, color: "rgba(255,255,255,0.45)" },
  statVal: { fontFamily: fonts.bold, fontSize: 22 },
  repBars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
    height: 40,
    marginTop: 12,
  },
  repBar: { flex: 1, borderRadius: 3 },
  targets: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  tLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: "rgba(255,255,255,0.6)",
    letterSpacing: 1,
  },
  tChip: {
    minWidth: 46,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  tChipOn: { backgroundColor: NEON },
  tText: { fontFamily: fonts.semibold, fontSize: 14, color: "#FFFFFF" },
  controls: { marginTop: 14, flexDirection: "row", gap: 10 },
  go: {
    height: 56,
    borderRadius: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  goText: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: "#05070C",
    letterSpacing: 1,
  },
});
