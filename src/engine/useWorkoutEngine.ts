import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { cancelAnimation, Easing, useSharedValue, withTiming } from 'react-native-reanimated';

import { buildPhases, estimateCalories, phaseAt, totalDuration } from '@/lib/sequence';
import { uid } from '@/lib/id';
import { pauseMusic, playClockTick, playCountdown, playCue, resumeMusic, say, startMusic, stopMusic, stopVoice } from '@/services/audio';
import { haptic } from '@/services/haptics';
import { phrases, spokenDuration } from '@/services/voice';
import { cancelPhaseAlerts, schedulePhaseAlerts } from '@/services/notifications';
import { useSettings } from '@/store/settings';
import type { Phase, Session, WorkoutTimer } from '@/types';

export type EngineStatus = 'ready' | 'running' | 'paused' | 'finished';

const KEEP_AWAKE_TAG = 'bxc-workout';
const TICK_MS = 100;

function announce(p: Phase, phases: Phase[]) {
  const lang = useSettings.getState().voiceLang;
  const t = phrases(lang);
  const dur = (sec: number) => spokenDuration(lang, sec);
  const prev = phases[p.index - 1];
  switch (p.kind) {
    case 'prepare':
      return t.getReady;
    case 'warmup':
      return t.warmUp(dur(p.seconds));
    case 'work': {
      const isNamed = !['Work', 'AMRAP', 'Hold'].includes(p.label) && !/^(Minute|Round) \d+$/.test(p.label);
      if (isNamed) return t.named(p.label, dur(p.seconds));
      if (p.label === 'AMRAP') return t.amrap(dur(p.seconds));
      const last = p.round === p.totalRounds;
      if (p.label.startsWith('Minute')) return last ? t.finalMinute : t.minute(p.round);
      if (p.label.startsWith('Round')) return last ? t.finalRound : t.round(p.round);
      if (p.label === 'Hold') return t.hold;
      return prev?.kind === 'prepare' || !prev ? t.go : t.work;
    }
    case 'rest':
      return p.label === 'Rest' ? t.rest : p.label;
    case 'setRest':
      return t.setDone(p.set);
    case 'cooldown':
      return t.coolDown;
  }
}

const voice = () => phrases(useSettings.getState().voiceLang);

export function useWorkoutEngine(timer: WorkoutTimer | undefined) {
  const phases = useMemo(() => (timer ? buildPhases(timer) : []), [timer]);
  const total = useMemo(() => totalDuration(phases), [phases]);

  const [status, setStatus] = useState<EngineStatus>('ready');
  const [position, setPosition] = useState(0); // seconds into the workout
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [amrapRounds, setAmrapRounds] = useState(0);

  /** Phase progress 0..1 animated on the UI thread for a buttery ring. */
  const phaseProgress = useSharedValue(0);
  const totalProgress = useSharedValue(0);

  const r = useRef({
    accum: 0, // seconds elapsed before the current run segment
    resumedAt: 0, // ms timestamp of the last resume
    lastIndex: -1,
    lastWhole: -1,
    lastTickAt: 0,
    halfwayDone: false,
    tenDone: false,
    workDone: 0,
    restDone: 0,
    activeDone: 0,
    startedAt: 0,
    status: 'ready' as EngineStatus,
  });

  const now = () => Date.now();
  const currentPosition = useCallback(() => {
    const s = r.current;
    return s.status === 'running' ? s.accum + (now() - s.resumedAt) / 1000 : s.accum;
  }, []);

  const animateRing = useCallback(
    (pos: number, running: boolean) => {
      const p = phases[phaseAt(phases, pos)];
      if (!p) return;
      const frac = Math.min(1, Math.max(0, (pos - p.start) / p.seconds));
      const remainingMs = Math.max(0, (p.start + p.seconds - pos) * 1000);
      cancelAnimation(phaseProgress);
      cancelAnimation(totalProgress);
      phaseProgress.value = frac;
      totalProgress.value = total ? pos / total : 0;
      if (running) {
        phaseProgress.value = withTiming(1, { duration: remainingMs, easing: Easing.linear });
        totalProgress.value = withTiming(total ? (p.start + p.seconds) / total : 1, {
          duration: remainingMs,
          easing: Easing.linear,
        });
      }
    },
    [phases, total, phaseProgress, totalProgress],
  );

  const setRunStatus = (st: EngineStatus) => {
    r.current.status = st;
    setStatus(st);
  };

  const onPhaseStart = useCallback(
    (p: Phase, silent: boolean) => {
      const s = r.current;
      s.halfwayDone = false;
      s.tenDone = false;
      s.lastWhole = -1;
      if (silent) return;
      if (p.kind === 'work') {
        playCue('go');
        haptic.heavy();
      } else if (p.kind !== 'prepare') {
        playCue('rest');
        haptic.medium();
      }
      const line = announce(p, phases);
      if (line) setTimeout(() => say(line, 'name', { interrupt: true }), p.kind === 'work' ? 250 : 350);
    },
    [phases],
  );

  const finish = useCallback(
    (completed: boolean) => {
      const s = r.current;
      const pos = Math.min(total, currentPosition());
      s.accum = pos;
      setPosition(pos);
      setRunStatus('finished');
      cancelAnimation(phaseProgress);
      cancelAnimation(totalProgress);
      if (completed) {
        phaseProgress.value = withTiming(1, { duration: 300 });
        totalProgress.value = withTiming(1, { duration: 600 });
        playCue('finish');
        haptic.success();
        setTimeout(() => say(voice().complete, 'general', { interrupt: true }), 600);
      } else {
        stopVoice();
      }
      cancelPhaseAlerts();
      stopMusic();
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    },
    [total, currentPosition, phaseProgress, totalProgress],
  );

  // ---- main loop ----
  useEffect(() => {
    if (status !== 'running') return;
    const id = setInterval(() => {
      const s = r.current;
      const t = now();
      const gap = t - s.lastTickAt;
      const caughtUp = s.lastTickAt > 0 && gap > 1500; // returning from background/lock
      const dt = s.lastTickAt ? Math.min(gap, 5 * 60 * 1000) / 1000 : 0;
      s.lastTickAt = t;

      const pos = currentPosition();
      if (pos >= total) {
        tally(Math.max(0, dt - (pos - total)));
        finish(true);
        return;
      }
      tally(dt);

      const idx = phaseAt(phases, pos);
      const p = phases[idx];
      if (idx !== s.lastIndex) {
        s.lastIndex = idx;
        setPhaseIndex(idx);
        onPhaseStart(p, caughtUp);
        if (caughtUp) animateRing(pos, true);
      }

      const remaining = p.start + p.seconds - pos;
      const whole = Math.ceil(remaining);
      if (whole !== s.lastWhole) {
        s.lastWhole = whole;
        const firstSecond = whole >= Math.ceil(p.seconds); // the phase-start cue already plays here
        // Final 3 seconds: premium countdown beeps (falls back to the tick-tock if off).
        const beeped = !caughtUp && whole <= 3 && p.seconds > 4 && playCountdown(whole);
        if (!caughtUp && !firstSecond && whole >= 1 && !beeped) {
          // Continuous tick-tock every second. It stops on pause automatically,
          // because this loop only runs while the workout is running.
          playClockTick(whole);
        }
        if (!caughtUp && whole <= 3 && whole >= 1 && p.seconds > 4) {
          // Spoken "3, 2, 1" (Voice assist → 3-2-1 countdown) + a light tap.
          say(voice().count(whole), 'countdown', { interrupt: true });
          haptic.light();
        }
        if (!caughtUp && !s.tenDone && whole === 10 && p.seconds >= 30) {
          s.tenDone = true;
          say(voice().tenSeconds, 'tenSec');
        }
        if (
          !caughtUp &&
          !s.halfwayDone &&
          p.kind === 'work' &&
          p.seconds >= 30 &&
          remaining <= p.seconds / 2
        ) {
          s.halfwayDone = true;
          if (Math.abs(remaining - 10) > 3) say(voice().halfway, 'halfway');
        }
      }
      setPosition(pos);
    }, TICK_MS);
    return () => clearInterval(id);

    function tally(dt: number) {
      const s = r.current;
      const p = phases[Math.max(0, s.lastIndex)];
      if (!p) return;
      s.activeDone += dt;
      if (p.kind === 'work') s.workDone += dt;
      else s.restDone += dt;
    }
  }, [status, phases, total, currentPosition, finish, onPhaseStart, animateRing]);

  // ---- background notifications ----
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const s = r.current;
      if (state === 'active') {
        cancelPhaseAlerts();
        if (s.status === 'running') animateRing(currentPosition(), true);
        return;
      }
      if (state === 'background' && s.status === 'running' && useSettings.getState().backgroundAlerts && timer) {
        schedulePhaseAlerts(phases, currentPosition(), timer.name, total);
      }
    });
    return () => sub.remove();
  }, [phases, total, timer, currentPosition, animateRing]);

  // ---- cleanup on unmount ----
  useEffect(
    () => () => {
      cancelPhaseAlerts();
      stopVoice();
      stopMusic();
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    },
    [],
  );

  // ---- controls ----
  const start = useCallback(() => {
    if (!phases.length) return;
    const s = r.current;
    s.accum = 0;
    s.resumedAt = now();
    s.lastTickAt = 0;
    s.lastIndex = -1;
    s.workDone = s.restDone = s.activeDone = 0;
    s.startedAt = now();
    setAmrapRounds(0);
    setPosition(0);
    setRunStatus('running');
    animateRing(0, true);
    startMusic();
    if (useSettings.getState().keepAwake) activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
  }, [phases, animateRing]);

  const pause = useCallback(() => {
    const s = r.current;
    if (s.status !== 'running') return;
    s.accum = currentPosition();
    s.lastTickAt = 0;
    setRunStatus('paused');
    animateRing(s.accum, false);
    haptic.medium();
    stopVoice();
    pauseMusic();
    say(voice().paused);
  }, [currentPosition, animateRing]);

  const resume = useCallback(() => {
    const s = r.current;
    if (s.status !== 'paused') return;
    s.resumedAt = now();
    s.lastTickAt = 0;
    setRunStatus('running');
    animateRing(s.accum, true);
    haptic.medium();
    resumeMusic();
    say(voice().resume, 'general', { interrupt: true });
  }, [animateRing]);

  const toggle = useCallback(() => {
    const st = r.current.status;
    if (st === 'ready') start();
    else if (st === 'running') pause();
    else if (st === 'paused') resume();
  }, [start, pause, resume]);

  const jumpTo = useCallback(
    (index: number) => {
      const s = r.current;
      if (s.status === 'ready' || s.status === 'finished') return;
      const target = Math.max(0, Math.min(phases.length - 1, index));
      s.accum = phases[target].start + 0.001;
      s.resumedAt = now();
      s.lastIndex = -1; // let the loop fire the phase cue
      s.lastTickAt = s.status === 'running' ? now() : 0;
      setPhaseIndex(target);
      setPosition(s.accum);
      animateRing(s.accum, s.status === 'running');
      haptic.rigid();
      if (s.status === 'paused') {
        s.lastIndex = target;
        onPhaseStart(phases[target], true);
      }
    },
    [phases, animateRing, onPhaseStart],
  );

  const next = useCallback(() => {
    const idx = phaseAt(phases, currentPosition());
    if (idx >= phases.length - 1) finish(true);
    else jumpTo(idx + 1);
  }, [phases, currentPosition, jumpTo, finish]);

  const prev = useCallback(() => {
    const pos = currentPosition();
    const idx = phaseAt(phases, pos);
    jumpTo(pos - phases[idx].start > 2 || idx === 0 ? idx : idx - 1);
  }, [phases, currentPosition, jumpTo]);

  const addAmrapRound = useCallback(() => {
    setAmrapRounds((n) => n + 1);
    haptic.success();
    playCue('tick');
  }, []);

  const buildSession = useCallback(
    (completed: boolean): Session | null => {
      if (!timer) return null;
      const s = r.current;
      const pos = Math.min(total, s.accum);
      const roundKeys = new Map<string, number>();
      for (const p of phases) {
        if (p.kind !== 'work' && p.kind !== 'rest') continue;
        const key = `${p.set}-${p.round}`;
        roundKeys.set(key, Math.max(roundKeys.get(key) ?? 0, p.start + p.seconds));
      }
      // A round counts once its last work/rest block has finished.
      let roundsCompleted = 0;
      roundKeys.forEach((end) => {
        if (pos >= end - 0.5) roundsCompleted++;
      });
      const weight = useSettings.getState().bodyWeightKg;
      return {
        id: uid(),
        timerId: timer.id,
        timerName: timer.name,
        kind: timer.kind,
        color: timer.color,
        startedAt: s.startedAt,
        endedAt: now(),
        activeSeconds: Math.round(s.activeDone),
        workSeconds: Math.round(s.workDone),
        restSeconds: Math.round(s.restDone),
        roundsCompleted,
        totalRounds: roundKeys.size,
        amrapRounds: timer.kind === 'amrap' ? amrapRounds : undefined,
        completed,
        calories: estimateCalories(timer.kind, s.workDone, s.restDone, weight),
      };
    },
    [timer, phases, total, amrapRounds],
  );

  const phase = phases[phaseIndex];
  const remaining = phase ? Math.max(0, phase.start + phase.seconds - position) : 0;

  return {
    phases,
    phase,
    nextPhase: phases[phaseIndex + 1],
    phaseIndex,
    status,
    position,
    total,
    remaining: status === 'ready' && phase ? phase.seconds : remaining,
    totalRemaining: Math.max(0, total - position),
    phaseProgress,
    totalProgress,
    amrapRounds,
    start,
    pause,
    resume,
    toggle,
    next,
    prev,
    jumpTo,
    finish,
    addAmrapRound,
    buildSession,
  };
}

export type WorkoutEngine = ReturnType<typeof useWorkoutEngine>;
