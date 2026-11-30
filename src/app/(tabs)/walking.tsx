import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Platform, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { Avatar } from '@/components/Avatar';
import { ProgressRing } from '@/components/ProgressRing';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toast';
import { Button, Card, Chip, IconButton, PressableScale, Row, Section, Segmented, T, Toggle } from '@/components/ui';
import { TeamLiveMap } from '@/components/walking/TeamLiveMap';
import { clock, greeting } from '@/lib/format';
import { playCue } from '@/services/audio';
import { haptic } from '@/services/haptics';
import {
  generateSecretCode,
  normalizeCode,
  type SyncStatus,
  TeamLiveClient,
  type TeamMember,
} from '@/services/teamLiveSync';
import {
  fetchTodayHardwareSteps,
  getHealthIntegrationInfo,
  gpsSupported,
  isPedometerAvailable,
  subscribeLiveSteps,
  subscribeMotionSteps,
  watchGpsRoute,
} from '@/services/walkingSensors';
import { useProfile } from '@/store/profile';
import {
  dateKeyFor,
  getMonthlySeries,
  getWalkAchievements,
  getWalkingSummary,
  getWeeklySeries,
  type GpsPoint,
  routeDistanceKm,
  TIER_COLORS_WALK,
  useWalking,
  WALK_PACE_SPM,
  type WalkPace,
} from '@/store/walking';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

const GOAL_PRESETS = [5000, 8000, 10000, 12000];
const PACE_KEYS: WalkPace[] = ['slow', 'normal', 'brisk', 'jog'];

function confirmAction(title: string, message: string, onConfirm: () => void) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Reset', style: 'destructive', onPress: onConfirm },
  ]);
}

export default function WalkingScreen() {
  const { c, accent, dark } = useTheme();
  const profileName = useProfile((p) => p.name);

  const dailyGoal = useWalking((s) => s.dailyGoal);
  const pace = useWalking((s) => s.pace);
  const history = useWalking((s) => s.history);
  const activeWalk = useWalking((s) => s.activeWalk);
  const backgroundTracking = useWalking((s) => s.backgroundTracking);
  const pocketTracking = useWalking((s) => s.pocketTracking);
  const gpsTracking = useWalking((s) => s.gpsTracking);
  const appleHealthConnected = useWalking((s) => s.appleHealthConnected);
  const healthConnectConnected = useWalking((s) => s.healthConnectConnected);
  const lastHealthSyncAt = useWalking((s) => s.lastHealthSyncAt);

  const [chartRange, setChartRange] = useState<'week' | 'month'>('week');
  const [pedometerOk, setPedometerOk] = useState(false);
  const [motionActive, setMotionActive] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const gpsStopRef = useRef<(() => void) | null>(null);
  const stepFracRef = useRef(0);
  const milestoneRef = useRef<number>(0);

  // Team live map (zero-backend secret code room)
  const [selfId] = useState(() => `u_${Math.random().toString(36).slice(2, 9)}`);
  const [codeInput, setCodeInput] = useState('');
  const [joinedCode, setJoinedCode] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('disconnected');
  const [teamMap, setTeamMap] = useState<Record<string, TeamMember>>({});
  const [selfLoc, setSelfLoc] = useState<GpsPoint | null>(null);
  const selfLocRef = useRef<GpsPoint | null>(null);
  const teamClientRef = useRef<TeamLiveClient | null>(null);

  const todayKey = dateKeyFor(now);
  const today = history[todayKey] ?? {
    date: todayKey,
    steps: 0,
    distanceKm: 0,
    calories: 0,
    durationSec: 0,
    goal: dailyGoal,
    routes: [],
  };

  const pct = Math.min(999, Math.round((today.steps / Math.max(1, dailyGoal)) * 100));
  const ringProgress = useSharedValue(0);
  useEffect(() => {
    ringProgress.value = withTiming(Math.min(1, today.steps / Math.max(1, dailyGoal)), { duration: 450 });
  }, [today.steps, dailyGoal, ringProgress]);

  // Goal milestone celebration (50% and 100%)
  useEffect(() => {
    if (today.steps === 0) {
      milestoneRef.current = 0;
      return;
    }
    if (pct >= 100 && milestoneRef.current < 100) {
      milestoneRef.current = 100;
      haptic.success();
      playCue('finish');
      toast({ message: `Daily goal of ${dailyGoal.toLocaleString()} steps reached!`, icon: 'trophy' });
    } else if (pct >= 50 && pct < 100 && milestoneRef.current < 50) {
      milestoneRef.current = 50;
      haptic.light();
      toast({ message: 'Halfway to your daily step goal!', icon: 'flame' });
    }
  }, [pct, today.steps, dailyGoal]);

  // Ensure today's bucket exists and sync hardware pedometer + motion steps
  useEffect(() => {
    useWalking.getState().ensureToday();
    let mounted = true;

    const syncFromHardware = async () => {
      const ok = await isPedometerAvailable();
      if (mounted) setPedometerOk(ok);
      if (!ok || !useWalking.getState().backgroundTracking) return;
      const hwSteps = await fetchTodayHardwareSteps();
      if (hwSteps !== null && hwSteps > (useWalking.getState().history[dateKeyFor()]?.steps ?? 0)) {
        useWalking.getState().setTodaySteps(hwSteps);
      }
    };

    syncFromHardware();
    const unsubSteps = subscribeLiveSteps((delta) => {
      if (useWalking.getState().pocketTracking || useWalking.getState().activeWalk) {
        useWalking.getState().addSteps(delta);
      }
    });
    const unsubMotion = subscribeMotionSteps(() => {
      setMotionActive(true);
      if (useWalking.getState().pocketTracking || useWalking.getState().activeWalk) {
        useWalking.getState().addSteps(1);
      }
    });
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setNow(Date.now());
        syncFromHardware();
      }
    });

    return () => {
      mounted = false;
      unsubSteps();
      unsubMotion();
      appSub.remove();
    };
  }, []);

  // Real-time walk engine: ticks duration every 1s + adds real-time cadence steps when hardware pedometer isn't driving
  const isWalking = !!activeWalk;
  useEffect(() => {
    if (!isWalking) {
      stepFracRef.current = 0;
      gpsStopRef.current?.();
      gpsStopRef.current = null;
      return;
    }

    const timer = setInterval(() => {
      const st = useWalking.getState();
      if (!st.activeWalk) return;
      if (!pedometerOk && !motionActive) {
        const spm = WALK_PACE_SPM[st.pace].spm;
        stepFracRef.current += spm / 60;
        const whole = Math.floor(stepFracRef.current);
        stepFracRef.current -= whole;
        st.addSteps(whole, 1);
      } else {
        st.tickWalk(1);
      }
    }, 1000);

    let cancelled = false;
    if (gpsTracking) {
      watchGpsRoute(
        (pt) => {
          if (!cancelled) {
            setGpsStatus(null);
            useWalking.getState().addGpsPoint(pt);
          }
        },
        (msg) => {
          if (!cancelled) setGpsStatus(msg);
        },
      ).then((stop) => {
        if (cancelled) stop();
        else gpsStopRef.current = stop;
      });
    }

    return () => {
      cancelled = true;
      clearInterval(timer);
      gpsStopRef.current?.();
      gpsStopRef.current = null;
    };
  }, [isWalking, gpsTracking, pedometerOk, motionActive]);

  // Team live tracking connection + GPS broadcast when joined with a secret code
  useEffect(() => {
    if (!joinedCode) {
      teamClientRef.current?.disconnect();
      teamClientRef.current = null;
      return;
    }

    const client = new TeamLiveClient(
      joinedCode,
      `timera_${selfId}`,
      (st) => setSyncStatus(st),
      (member) => {
        setTeamMap((prev) => ({ ...prev, [member.id]: member }));
      },
    );
    teamClientRef.current = client;
    client.connect();

    let cancelled = false;
    let stopTeamGps: (() => void) | null = null;
    watchGpsRoute((pt) => {
      if (!cancelled) {
        selfLocRef.current = pt;
        setSelfLoc(pt);
      }
    }).then((stop) => {
      if (cancelled) stop();
      else stopTeamGps = stop;
    });

    const broadcast = () => {
      const latestPt = useWalking.getState().activeWalk?.points.slice(-1)[0] ?? selfLocRef.current;
      if (!latestPt) return;
      const curDay = useWalking.getState().history[dateKeyFor()];
      client.publish({
        id: selfId,
        name: useProfile.getState().name || 'Walker',
        lat: latestPt.lat,
        lng: latestPt.lng,
        steps: curDay?.steps ?? 0,
        distanceKm: curDay?.distanceKm ?? 0,
        walking: !!useWalking.getState().activeWalk,
        updatedAt: Date.now(),
      });
    };

    broadcast();
    const pubTimer = setInterval(broadcast, 4000);

    return () => {
      cancelled = true;
      clearInterval(pubTimer);
      stopTeamGps?.();
      client.disconnect();
      teamClientRef.current = null;
    };
  }, [joinedCode, selfId]);

  const joinTeamRoom = (rawCode: string) => {
    const clean = normalizeCode(rawCode);
    if (clean.length < 4) {
      toast({ message: 'Enter at least 4 characters for the secret code', icon: 'alert-circle' });
      return;
    }
    haptic.medium();
    setTeamMap({});
    setCodeInput(clean);
    setJoinedCode(clean);
    toast({ message: `Joined team map · ${clean}`, icon: 'people' });
  };

  const leaveTeamRoom = () => {
    haptic.select();
    setJoinedCode(null);
    setTeamMap({});
    setSyncStatus('disconnected');
  };

  const createTeamRoom = () => {
    const code = generateSecretCode();
    joinTeamRoom(code);
  };

  const shareTeamCode = () => {
    const code = joinedCode || normalizeCode(codeInput);
    if (!code) return;
    Share.share({
      title: 'Join my Live Walking Map',
      message: `Join my live walking map on Timera!\nSecret Code: ${code}`,
    }).catch(() => {});
  };

  const teamMembers = useMemo(() => Object.values(teamMap), [teamMap]);
  const latestSelfPoint = activeWalk?.points[activeWalk.points.length - 1] ?? selfLoc;

  const weekly = useMemo(() => getWeeklySeries(history, dailyGoal, now), [history, dailyGoal, now]);
  const monthly = useMemo(() => getMonthlySeries(history, dailyGoal, now), [history, dailyGoal, now]);
  const chartData = chartRange === 'week' ? weekly : monthly;
  const chartMax = useMemo(() => Math.max(dailyGoal, ...chartData.map((d) => d.steps), 1000), [chartData, dailyGoal]);

  const historyList = useMemo(
    () =>
      Object.values(history)
        .filter((d) => d.steps > 0 || d.date === todayKey)
        .sort((a, b) => (a.date < b.date ? 1 : -1))
        .slice(0, 14),
    [history, todayKey],
  );

  const summary = useMemo(() => getWalkingSummary(history, now), [history, now]);
  const achievements = useMemo(() => getWalkAchievements(history), [history]);
  const unlockedCount = useMemo(() => achievements.filter((a) => a.unlocked).length, [achievements]);

  const activeRoutePoints = activeWalk?.points ?? today.routes[0]?.points ?? [];
  const activeRouteKm = activeWalk ? routeDistanceKm(activeWalk.points) : (today.routes[0]?.distanceKm ?? 0);
  const healthInfo = useMemo(() => getHealthIntegrationInfo(), []);

  const avgSpeedKmh = today.durationSec >= 10 ? ((today.distanceKm / today.durationSec) * 3600).toFixed(1) : '0.0';
  const liveSpm = activeWalk && activeWalk.durationSec >= 3 ? Math.round((activeWalk.steps / activeWalk.durationSec) * 60) : WALK_PACE_SPM[pace].spm;

  const toggleWalk = () => {
    haptic.medium();
    if (activeWalk) {
      useWalking.getState().stopWalk();
      toast({ message: 'Walk saved offline', icon: 'checkmark-circle' });
    } else {
      useWalking.getState().startWalk();
      toast({ message: gpsTracking ? 'Live walk & GPS started' : 'Live walk started', icon: 'footsteps' });
    }
  };

  const handleResetToday = () => {
    haptic.warning();
    confirmAction('Reset today’s steps?', 'This will clear today’s steps, distance, calories, and duration back to 0.', () => {
      useWalking.getState().resetToday();
      milestoneRef.current = 0;
      toast({ message: 'Today’s steps reset to 0', icon: 'refresh' });
    });
  };

  const handleResetHistory = () => {
    haptic.warning();
    confirmAction('Clear all walking history?', 'This will remove all saved days, routes, and totals from this device.', () => {
      useWalking.getState().resetAllHistory();
      milestoneRef.current = 0;
      toast({ message: 'All walking history cleared', icon: 'trash' });
    });
  };

  const handleShare = () => {
    haptic.select();
    Share.share({
      title: 'Daily Walking Summary',
      message: `Timera Daily Activity (${todayKey})\nSteps: ${today.steps.toLocaleString()} / ${dailyGoal.toLocaleString()} (${pct}%)\nDistance: ${today.distanceKm.toFixed(2)} km\nCalories: ${today.calories} kcal\nDuration: ${clock(today.durationSec)}`,
    }).catch(() => {});
  };

  const handleHealthSync = () => {
    haptic.select();
    useWalking.getState().markHealthSynced();
    if (Platform.OS === 'ios') {
      useWalking.getState().setFlag('appleHealthConnected', true);
    } else if (Platform.OS === 'android') {
      useWalking.getState().setFlag('healthConnectConnected', true);
    }
    toast({
      message: healthInfo.available
        ? `Synced ${today.steps.toLocaleString()} steps with ${healthInfo.label}`
        : `${healthInfo.label} queued (saved offline locally)`,
      icon: 'heart',
    });
  };

  return (
    <Screen
      eyebrow={profileName ? `${greeting()}, ${profileName.split(' ')[0]} · Daily Activity` : 'Daily Activity'}
      title="Steps Tracker"
      right={
        <>
          <IconButton name="share-outline" accessibilityLabel="Share summary" onPress={handleShare} size={36} iconSize={18} />
          <IconButton name="refresh" accessibilityLabel="Reset today's steps" onPress={handleResetToday} size={36} iconSize={18} />
          <PressableScale onPress={() => router.push('/profile')} scaleTo={0.9} accessibilityLabel="Your profile">
            <Avatar size={36} />
          </PressableScale>
        </>
      }
    >
      {/* Hero Live Step Counter */}
      <Animated.View entering={FadeInDown.springify()}>
        <LinearGradient
          colors={dark ? ['#191E2A', '#11131A'] : ['#FFFFFF', '#F2F4F8']}
          style={[styles.hero, { borderColor: c.border }]}
        >
          <LinearGradient
            colors={[alpha(accent.gradient[0], 0.24), alpha(accent.gradient[1], 0)]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0.2, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroRow}>
            <ProgressRing size={136} stroke={12} progress={ringProgress} colors={accent.gradient} track={alpha(c.text, 0.08)}>
              <Ionicons name="footsteps" size={16} color={accent.base} />
              <Text style={[styles.heroSteps, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit>
                {today.steps.toLocaleString()}
              </Text>
              <T variant="caption" muted style={{ fontSize: 11 }}>
                / {dailyGoal.toLocaleString()}
              </T>
            </ProgressRing>

            <View style={{ flex: 1, gap: 8 }}>
              <View style={styles.goalHeader}>
                <View style={[styles.livePill, { backgroundColor: alpha(isWalking ? '#2BD9A0' : c.text, isWalking ? 0.16 : 0.08) }]}>
                  <View style={[styles.liveDot, { backgroundColor: isWalking ? '#2BD9A0' : c.textMuted }]} />
                  <Text style={[styles.liveText, { color: isWalking ? '#2BD9A0' : c.textMuted }]}>
                    {isWalking ? 'LIVE' : 'OFFLINE'}
                  </Text>
                </View>
                <View style={[styles.pctBadge, { backgroundColor: alpha(pct >= 100 ? '#2BD9A0' : accent.base, 0.16) }]}>
                  <Text style={[styles.pctText, { color: pct >= 100 ? '#2BD9A0' : accent.base }]}>{pct}%</Text>
                </View>
              </View>
              <T variant="heading" style={{ fontSize: 20 }}>
                {pct >= 100 ? 'Daily goal hit!' : `${Math.max(0, dailyGoal - today.steps).toLocaleString()} steps left`}
              </T>
              <T variant="caption" muted>
                {pedometerOk
                  ? 'Hardware pedometer active'
                  : motionActive
                    ? 'Motion sensor tracking live'
                    : isWalking
                      ? `Live ${WALK_PACE_SPM[pace].label.toLowerCase()} walk (${liveSpm} spm)`
                      : 'Tap Start Live Walk for real-time tracking'}
              </T>
            </View>
          </View>

          {/* Pace selector when hardware pedometer isn't driving */}
          {!pedometerOk && (
            <View style={styles.paceRow}>
              <T variant="caption" muted style={{ marginRight: 4 }}>Pace:</T>
              {PACE_KEYS.map((k) => (
                <Chip
                  key={k}
                  label={WALK_PACE_SPM[k].label}
                  active={pace === k}
                  onPress={() => useWalking.getState().setPace(k)}
                />
              ))}
            </View>
          )}

          <View style={styles.heroActions}>
            <Button
              title={activeWalk ? `Stop Walk (${clock(activeWalk.durationSec)})` : 'Start Live Walk'}
              icon={activeWalk ? 'stop' : 'footsteps'}
              variant={activeWalk ? 'danger' : 'primary'}
              onPress={toggleWalk}
              style={{ flex: 1 }}
              size="md"
            />
            <PressableScale
              onPress={() => {
                haptic.select();
                useWalking.getState().addSteps(250, 150);
              }}
              style={[styles.quickAddBtn, { backgroundColor: alpha(c.text, dark ? 0.08 : 0.06) }]}
              accessibilityLabel="Add 250 steps"
            >
              <Ionicons name="add" size={16} color={c.text} />
              <Text style={[styles.quickAddText, { color: c.text }]}>250</Text>
            </PressableScale>
            <PressableScale
              onPress={handleResetToday}
              style={[styles.quickAddBtn, { backgroundColor: alpha(c.danger, 0.12) }]}
              accessibilityLabel="Reset today's steps"
            >
              <Ionicons name="refresh" size={16} color={c.danger} />
            </PressableScale>
          </View>
        </LinearGradient>
      </Animated.View>

      {/* 4-Metric Grid */}
      <View style={styles.metricsGrid}>
        {[
          { icon: 'navigate', label: 'Distance', value: `${today.distanceKm.toFixed(2)} km`, color: '#3DA9FC' },
          { icon: 'flame', label: 'Calories', value: `${today.calories} kcal`, color: '#FF7A3D' },
          { icon: 'time', label: 'Duration', value: clock(today.durationSec), color: '#2BD9A0' },
          { icon: 'speedometer', label: 'Avg speed', value: `${avgSpeedKmh} km/h`, color: accent.base },
        ].map((m, i) => (
          <Animated.View key={m.label} entering={FadeInDown.delay(50 + i * 35).springify()} style={styles.metricCell}>
            <Card style={styles.metricCard}>
              <View style={[styles.metricIcon, { backgroundColor: alpha(m.color, 0.14) }]}>
                <Ionicons name={m.icon as never} size={16} color={m.color} />
              </View>
              <Text style={[styles.metricVal, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit>
                {m.value}
              </Text>
              <T variant="caption" muted style={{ fontSize: 11 }}>{m.label}</T>
            </Card>
          </Animated.View>
        ))}
      </View>

      {/* Streak & Lifetime Strip */}
      <Card style={styles.summaryStrip}>
        <View style={styles.summaryItem}>
          <T variant="heading" color="#FF7A3D">{summary.streak}d</T>
          <T variant="caption" muted>Goal streak</T>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: c.border }]} />
        <View style={styles.summaryItem}>
          <T variant="heading">{summary.totalSteps.toLocaleString()}</T>
          <T variant="caption" muted>Lifetime steps</T>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: c.border }]} />
        <View style={styles.summaryItem}>
          <T variant="heading" color="#3DA9FC">{summary.totalKm} km</T>
          <T variant="caption" muted>Total distance</T>
        </View>
      </Card>

      {/* Daily Step Goal */}
      <Section title="Daily step goal">
        <Card>
          <View style={styles.goalControlRow}>
            <PressableScale
              onPress={() => {
                haptic.select();
                useWalking.getState().setDailyGoal(dailyGoal - 500);
              }}
              style={[styles.stepBtn, { backgroundColor: c.surfaceAlt }]}
              accessibilityLabel="Decrease step goal"
            >
              <Ionicons name="remove" size={20} color={c.text} />
            </PressableScale>
            <View style={{ alignItems: 'center' }}>
              <T variant="title">{dailyGoal.toLocaleString()}</T>
              <T variant="caption" muted>steps per day</T>
            </View>
            <PressableScale
              onPress={() => {
                haptic.select();
                useWalking.getState().setDailyGoal(dailyGoal + 500);
              }}
              style={[styles.stepBtn, { backgroundColor: c.surfaceAlt }]}
              accessibilityLabel="Increase step goal"
            >
              <Ionicons name="add" size={20} color={c.text} />
            </PressableScale>
          </View>
          <View style={styles.goalPresets}>
            {GOAL_PRESETS.map((g) => (
              <Chip
                key={g}
                label={`${g / 1000}k`}
                active={dailyGoal === g}
                onPress={() => useWalking.getState().setDailyGoal(g)}
              />
            ))}
          </View>
        </Card>
      </Section>

      {/* GPS Route Tracking */}
      <Section title="GPS route tracking">
        <Card>
          <View style={styles.gpsHead}>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Route map & distance</T>
              <T variant="caption" muted>
                {gpsStatus ?? (gpsSupported() ? `${activeRoutePoints.length} GPS points · ${activeRouteKm.toFixed(2)} km` : 'Works with GPS when Location is enabled')}
              </T>
            </View>
            <Toggle value={gpsTracking} onChange={(v) => useWalking.getState().setFlag('gpsTracking', v)} />
          </View>
          <RoutePreview points={activeRoutePoints} color={accent.base} surface={c.surfaceAlt} muted={c.textFaint} />
          {today.routes.length > 0 && (
            <View style={{ marginTop: 12, gap: 6 }}>
              {today.routes.slice(0, 3).map((r, idx) => (
                <View key={r.id} style={[styles.routeSession, { backgroundColor: c.surfaceAlt }]}>
                  <Ionicons name="trail-sign-outline" size={14} color={accent.base} />
                  <T variant="caption" style={{ flex: 1 }}>
                    Walk #{today.routes.length - idx} · {new Date(r.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </T>
                  <T variant="caption" muted>
                    {r.steps.toLocaleString()} steps · {r.distanceKm.toFixed(2)} km · {clock(r.durationSec)}
                  </T>
                </View>
              ))}
            </View>
          )}
        </Card>
      </Section>

      {/* Team Live Map (Secret Code · Zero Backend) */}
      <Section
        title="Team Live Map (Secret Code)"
        right={
          joinedCode ? (
            <View style={[styles.livePill, { backgroundColor: alpha(syncStatus === 'connected' ? '#2BD9A0' : '#F5B83D', 0.16) }]}>
              <View style={[styles.liveDot, { backgroundColor: syncStatus === 'connected' ? '#2BD9A0' : '#F5B83D' }]} />
              <Text style={[styles.liveText, { color: syncStatus === 'connected' ? '#2BD9A0' : '#F5B83D' }]}>
                {syncStatus === 'connected' ? `${Math.max(1, teamMembers.length)} ONLINE` : syncStatus.toUpperCase()}
              </Text>
            </View>
          ) : null
        }
      >
        <Card>
          <View style={styles.teamInputRow}>
            <TextInput
              value={codeInput}
              onChangeText={(t) => setCodeInput(t.toUpperCase())}
              placeholder="Secret code (e.g. K9M-4PQ)"
              placeholderTextColor={c.textFaint}
              autoCapitalize="characters"
              editable={!joinedCode}
              style={[styles.teamInput, { backgroundColor: c.surfaceAlt, color: c.text, borderColor: c.border }]}
            />
            {joinedCode ? (
              <>
                <IconButton name="share-outline" onPress={shareTeamCode} size={44} iconSize={18} accessibilityLabel="Share secret code" />
                <PressableScale onPress={leaveTeamRoom} style={[styles.teamBtn, { backgroundColor: alpha(c.danger, 0.14) }]}>
                  <Text style={[styles.teamBtnText, { color: c.danger }]}>Leave</Text>
                </PressableScale>
              </>
            ) : (
              <>
                <PressableScale onPress={() => joinTeamRoom(codeInput)} style={[styles.teamBtn, { backgroundColor: accent.base }]}>
                  <Text style={[styles.teamBtnText, { color: accent.on }]}>Join</Text>
                </PressableScale>
                <PressableScale onPress={createTeamRoom} style={[styles.teamBtn, { backgroundColor: c.surfaceAlt }]}>
                  <Text style={[styles.teamBtnText, { color: c.text }]}>New</Text>
                </PressableScale>
              </>
            )}
          </View>

          {joinedCode ? (
            <View style={{ marginTop: 12, gap: 10 }}>
              <TeamLiveMap
                selfId={selfId}
                selfPoint={latestSelfPoint}
                route={activeRoutePoints}
                members={teamMembers}
                accentColor={accent.base}
              />
              {teamMembers.length > 0 && (
                <View style={{ gap: 6 }}>
                  {teamMembers.map((m) => (
                    <View key={m.id} style={[styles.routeSession, { backgroundColor: c.surfaceAlt }]}>
                      <Ionicons name={m.walking ? 'footsteps' : 'person'} size={14} color={m.id === selfId ? accent.base : '#2BD9A0'} />
                      <T variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                        {m.id === selfId ? `${m.name} (You)` : m.name}
                      </T>
                      <T variant="caption" muted>
                        {m.steps.toLocaleString()} steps · {m.distanceKm.toFixed(2)} km
                      </T>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ) : (
            <T variant="caption" muted style={{ marginTop: 10 }}>
              Tap New to create a secret code and share it with teammates, or enter their code and tap Join to see everyone live on the map.
            </T>
          )}
        </Card>
      </Section>

      {/* Weekly & Monthly Charts */}
      <Section title="Weekly & monthly charts">
        <Card>
          <Segmented
            value={chartRange}
            onChange={setChartRange}
            options={[
              { value: 'week', label: 'Weekly (7d)', icon: 'calendar-outline' },
              { value: 'month', label: 'Monthly (30d)', icon: 'bar-chart-outline' },
            ]}
          />
          <View style={styles.chartWrap}>
            {chartData.map((d) => {
              const h = Math.max(4, Math.round((d.steps / chartMax) * 110));
              const hit = d.steps >= d.goal;
              return (
                <View key={d.date} style={styles.barCol}>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: h,
                          backgroundColor: hit ? '#2BD9A0' : d.steps > 0 ? accent.base : alpha(c.text, 0.1),
                        },
                      ]}
                    />
                  </View>
                  {chartRange === 'week' ? (
                    <T variant="caption" muted style={{ fontSize: 10 }}>{d.label}</T>
                  ) : null}
                </View>
              );
            })}
          </View>
          <T variant="caption" muted style={{ marginTop: 8, textAlign: 'center' }}>
            {chartRange === 'week' ? 'Last 7 days' : 'Last 30 days'} · Green bars = goal reached ({dailyGoal.toLocaleString()} steps)
          </T>
        </Card>
      </Section>

      {/* Background, Pocket, Screen-Off, App-Closed & Health Sync */}
      <Section title="Tracking & Health Sync">
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          <Row
            icon="phone-portrait"
            title="Pocket & screen-off tracking"
            subtitle={pedometerOk ? 'Hardware step counter ready' : 'Auto-syncs when pedometer is available'}
            right={<Toggle value={pocketTracking} onChange={(v) => useWalking.getState().setFlag('pocketTracking', v)} />}
          />
          <Row
            icon="sync"
            title="Background & app-closed sync"
            subtitle="Backfills midnight hardware steps on reopen"
            right={<Toggle value={backgroundTracking} onChange={(v) => useWalking.getState().setFlag('backgroundTracking', v)} />}
          />
          <Row
            icon="cloud-offline"
            title="Offline tracking"
            subtitle="All steps, routes & history saved locally"
            right={<T variant="caption" color="#2BD9A0">Active</T>}
          />
          <Row
            icon="heart"
            title={Platform.OS === 'ios' ? 'Apple Health' : Platform.OS === 'android' ? 'Android Health Connect' : 'Apple Health / Health Connect'}
            subtitle={
              lastHealthSyncAt
                ? `Last synced ${new Date(lastHealthSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                : healthInfo.detail
            }
            onPress={handleHealthSync}
            last
            right={
              <View style={[styles.syncBadge, { backgroundColor: alpha(appleHealthConnected || healthConnectConnected ? '#2BD9A0' : accent.base, 0.14) }]}>
                <Text style={[styles.syncText, { color: appleHealthConnected || healthConnectConnected ? '#2BD9A0' : accent.base }]}>
                  {appleHealthConnected || healthConnectConnected ? 'Synced' : 'Sync'}
                </Text>
              </View>
            }
          />
        </Card>
      </Section>

      {/* Daily Walking History */}
      <Section
        title="Daily walking history"
        right={
          <PressableScale onPress={handleResetHistory} accessibilityLabel="Clear all walking history">
            <T variant="caption" color={c.danger}>Clear all</T>
          </PressableScale>
        }
      >
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          {historyList.map((d, i) => {
            const dayPct = Math.round((d.steps / Math.max(1, d.goal)) * 100);
            return (
              <Row
                key={d.date}
                icon="footsteps"
                title={d.date === todayKey ? 'Today' : d.date}
                subtitle={`${d.distanceKm.toFixed(2)} km · ${d.calories} kcal · ${clock(d.durationSec)}`}
                last={i === historyList.length - 1}
                right={
                  <View style={{ alignItems: 'flex-end' }}>
                    <T variant="bodyStrong">{d.steps.toLocaleString()}</T>
                    <T variant="caption" color={dayPct >= 100 ? '#2BD9A0' : c.textMuted}>{dayPct}%</T>
                  </View>
                }
              />
            );
          })}
        </Card>
      </Section>

      {/* Local Achievements */}
      <Section title={`Local achievements · ${unlockedCount}/${achievements.length}`}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 18 }} style={{ marginHorizontal: -18 }}>
          {achievements.map((a) => {
            const [g0, g1] = TIER_COLORS_WALK[a.tier];
            return (
              <Card key={a.id} style={[styles.badgeCard, !a.unlocked && { opacity: 0.6 }]}>
                <LinearGradient
                  colors={a.unlocked ? [g0, g1] : [c.surfaceAlt, c.surfaceAlt]}
                  style={styles.badgeIcon}
                >
                  <Ionicons name={a.icon as never} size={20} color={a.unlocked ? '#0B0B10' : c.textMuted} />
                </LinearGradient>
                <T variant="bodyStrong" numberOfLines={1} style={{ marginTop: 8 }}>{a.title}</T>
                <T variant="caption" muted numberOfLines={2} style={{ fontSize: 11, textAlign: 'center' }}>
                  {a.description}
                </T>
                <T variant="caption" color={a.unlocked ? '#2BD9A0' : accent.base} style={{ marginTop: 6, fontSize: 11 }}>
                  {a.unlocked ? 'Unlocked' : `${a.current.toLocaleString()} / ${a.target.toLocaleString()}`}
                </T>
              </Card>
            );
          })}
        </ScrollView>
      </Section>
    </Screen>
  );
}

function RoutePreview({ points, color, surface, muted }: { points: GpsPoint[]; color: string; surface: string; muted: string }) {
  if (points.length < 2) {
    return (
      <View style={[styles.routeEmpty, { backgroundColor: surface }]}>
        <Ionicons name="map-outline" size={24} color={muted} />
        <T variant="caption" muted style={{ marginTop: 4 }}>
          Start a live walk with GPS enabled to draw your route
        </T>
      </View>
    );
  }
  const minLat = Math.min(...points.map((p) => p.lat));
  const maxLat = Math.max(...points.map((p) => p.lat));
  const minLng = Math.min(...points.map((p) => p.lng));
  const maxLng = Math.max(...points.map((p) => p.lng));
  const spanLat = Math.max(0.0002, maxLat - minLat);
  const spanLng = Math.max(0.0002, maxLng - minLng);
  const W = 280;
  const H = 110;
  const pad = 14;
  const coords = points.map((p) => {
    const x = pad + ((p.lng - minLng) / spanLng) * (W - pad * 2);
    const y = H - pad - ((p.lat - minLat) / spanLat) * (H - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const [sx, sy] = coords[0].split(',').map(Number);
  const [ex, ey] = coords[coords.length - 1].split(',').map(Number);

  return (
    <View style={[styles.routeBox, { backgroundColor: surface }]}>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Polyline points={coords.join(' ')} fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={sx} cy={sy} r={5} fill="#2BD9A0" />
        <Circle cx={ex} cy={ey} r={5} fill={color} stroke="#FFFFFF" strokeWidth={2} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 28, borderWidth: StyleSheet.hairlineWidth, padding: 18, overflow: 'hidden', gap: 14 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroSteps: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 32, marginTop: 2 },
  goalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 9 },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  liveText: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 0.6 },
  pctBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 },
  pctText: { fontFamily: fonts.bold, fontSize: 12 },
  paceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  heroActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  quickAddBtn: { height: 46, paddingHorizontal: 13, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 4 },
  quickAddText: { fontFamily: fonts.semibold, fontSize: 14 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  metricCell: { width: '48%', flexGrow: 1 },
  metricCard: { padding: 14, gap: 4 },
  metricIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  metricVal: { fontFamily: fonts.bold, fontSize: 20 },
  summaryStrip: { flexDirection: 'row', alignItems: 'center', marginTop: 12, paddingVertical: 14, paddingHorizontal: 10 },
  summaryItem: { flex: 1, alignItems: 'center', gap: 2 },
  summaryDivider: { width: StyleSheet.hairlineWidth, height: 28 },
  goalControlRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  stepBtn: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  goalPresets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  gpsHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  routeEmpty: { height: 96, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  routeBox: { height: 110, borderRadius: 16, overflow: 'hidden', justifyContent: 'center' },
  routeSession: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  chartWrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 132, marginTop: 16 },
  barCol: { flex: 1, alignItems: 'center', gap: 6 },
  barTrack: { flex: 1, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  barFill: { width: '75%', minWidth: 4, borderRadius: 4 },
  syncBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10 },
  syncText: { fontFamily: fonts.semibold, fontSize: 12 },
  badgeCard: { width: 148, padding: 14, alignItems: 'center' },
  badgeIcon: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  teamInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  teamInput: { flex: 1, height: 44, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, fontFamily: fonts.semibold, fontSize: 14 },
  teamBtn: { height: 44, paddingHorizontal: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  teamBtnText: { fontFamily: fonts.bold, fontSize: 13 },
});
