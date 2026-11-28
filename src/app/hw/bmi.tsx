import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Path, Text as SvgText } from "react-native-svg";

import { Slider } from "@/components/Slider";
import { Stepper } from "@/components/Stepper";
import { toast } from "@/components/Toast";
import { Card, PressableScale, Segmented, T, Toggle } from "@/components/ui";
import { goBack } from "@/lib/nav";
import { haptic } from "@/services/haptics";
import { useWorkout } from "@/store/workout";
import { alpha } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/typography";
import {
  bandFor,
  bands,
  bmiValue,
  healthyRange,
  planFor,
  sampleDay,
  targets,
} from "@/workout/bmi";

const MIN_BMI = 12;
const MAX_BMI = 42;
const H_RANGE = [120, 220] as const;
const W_RANGE = [30, 200] as const;

export default function BmiCalculator() {
  const { c, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const profile = useWorkout((s) => s.profile);
  const savedH = useWorkout((s) => s.heightCm);
  const savedAge = useWorkout((s) => s.age);
  const asian = useWorkout((s) => s.bmiAsian);
  const weights = useWorkout((s) => s.weights);
  const savedW = weights.length ? weights[weights.length - 1].kg : 70;

  const [gender, setGender] = useState<"male" | "female">(
    profile.gender === "female" ? "female" : "male",
  );
  const [unit, setUnit] = useState<"metric" | "imperial">("metric");
  const [h, setH] = useState(savedH || 170);
  const [w, setW] = useState(Math.round(savedW * 10) / 10);
  const [age, setAge] = useState(savedAge || 28);
  const [tab, setTab] = useState<"food" | "exercise">("food");

  const bmi = Math.round(bmiValue(h, w) * 10) / 10;
  const band = bandFor(bmi, asian);
  const list = bands(asian);
  const [lo, hi] = healthyRange(h, asian);
  const t = targets(h, w, age, gender === "female", asian);
  const plan = planFor(band.id);
  const meals = sampleDay(band.id, profile.diet);

  const ft = Math.floor(h / 30.48);
  const inch = Math.round((h / 2.54) % 12);
  const lb = Math.round(w * 2.2046);
  const gaugeW = Math.min(width - 72, 340);

  const save = () => {
    useWorkout
      .getState()
      .set({ heightCm: Math.round(h), age, bmiAsian: asian });
    useWorkout.getState().logWeight(Math.round(w * 10) / 10);
    haptic.success();
    toast({ message: "Saved to your report", icon: "checkmark-circle" });
  };

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <PressableScale
          onPress={goBack}
          style={[styles.hBtn, { backgroundColor: c.surfaceAlt }]}
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={20} color={c.text} />
        </PressableScale>
        <View style={{ flex: 1 }}>
          <Text style={[styles.hTitle, { color: c.text }]}>BMI Calculator</Text>
          <Text style={[styles.hSub, { color: c.textMuted }]}>
            Body Mass Index · personal plan
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 40,
          gap: 14,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* result hero */}
        <Animated.View entering={FadeInDown.springify()}>
          <LinearGradient
            colors={[alpha(band.color, 0.22), alpha(band.color, 0.04)]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.hero, { borderColor: alpha(band.color, 0.35) }]}
          >
            <Gauge bmi={bmi} width={gaugeW} asian={asian} />
            <View style={{ alignItems: "center", marginTop: -gaugeW * 0.2 }}>
              <Text style={[styles.bmi, { color: c.text }]}>
                {bmi.toFixed(1)}
              </Text>
              <Animated.View
                key={band.id}
                entering={FadeIn}
                style={[styles.band, { backgroundColor: band.color }]}
              >
                <Text style={styles.bandText}>{band.label}</Text>
              </Animated.View>
              <Text style={[styles.range, { color: c.textMuted }]}>
                Healthy weight for{" "}
                {unit === "metric" ? `${Math.round(h)} cm` : `${ft}′${inch}″`}:{" "}
                <Text style={{ color: c.text, fontFamily: fonts.semibold }}>
                  {unit === "metric"
                    ? `${lo}–${hi} kg`
                    : `${Math.round(lo * 2.2046)}–${Math.round(hi * 2.2046)} lb`}
                </Text>
              </Text>
              {t.toGoal !== 0 && (
                <View style={[styles.goalPill, { backgroundColor: c.surface }]}>
                  <Ionicons
                    name={t.toGoal > 0 ? "trending-up" : "trending-down"}
                    size={15}
                    color={band.color}
                  />
                  <Text style={[styles.goalText, { color: c.text }]}>
                    {t.toGoal > 0 ? "Gain" : "Lose"}{" "}
                    {unit === "metric"
                      ? `${Math.abs(t.toGoal)} kg`
                      : `${Math.round(Math.abs(t.toGoal) * 2.2046)} lb`}{" "}
                    · about {t.weeks} weeks at a safe pace
                  </Text>
                </View>
              )}
            </View>
          </LinearGradient>
        </Animated.View>

        {/* inputs */}
        <Animated.View entering={FadeInDown.delay(60).springify()}>
          <Card>
            <Segmented
              options={[
                { value: "male", label: "Male", icon: "male" },
                { value: "female", label: "Female", icon: "female" },
              ]}
              value={gender}
              onChange={(g) => {
                haptic.select();
                setGender(g);
              }}
            />
            <View style={{ height: 12 }} />
            <Segmented
              options={[
                { value: "metric", label: "cm · kg" },
                { value: "imperial", label: "ft · lb" },
              ]}
              value={unit}
              onChange={(u) => {
                haptic.select();
                setUnit(u);
              }}
            />

            <Measure
              icon="resize"
              label="Height"
              value={unit === "metric" ? `${Math.round(h)}` : `${ft}′ ${inch}″`}
              suffix={unit === "metric" ? "cm" : ""}
              frac={(h - H_RANGE[0]) / (H_RANGE[1] - H_RANGE[0])}
              onFrac={(f) =>
                setH(Math.round(H_RANGE[0] + f * (H_RANGE[1] - H_RANGE[0])))
              }
              onStep={(d) =>
                setH((v) =>
                  Math.min(
                    H_RANGE[1],
                    Math.max(
                      H_RANGE[0],
                      v + d * (unit === "metric" ? 1 : 2.54),
                    ),
                  ),
                )
              }
            />
            <Measure
              icon="barbell"
              label="Weight"
              value={unit === "metric" ? w.toFixed(1) : `${lb}`}
              suffix={unit === "metric" ? "kg" : "lb"}
              frac={(w - W_RANGE[0]) / (W_RANGE[1] - W_RANGE[0])}
              onFrac={(f) =>
                setW(
                  Math.round((W_RANGE[0] + f * (W_RANGE[1] - W_RANGE[0])) * 2) /
                    2,
                )
              }
              onStep={(d) =>
                setW(
                  (v) =>
                    Math.round(
                      Math.min(
                        W_RANGE[1],
                        Math.max(
                          W_RANGE[0],
                          v + d * (unit === "metric" ? 0.5 : 0.4536),
                        ),
                      ) * 10,
                    ) / 10,
                )
              }
            />
            <View style={styles.ageRow}>
              <View
                style={[
                  styles.mIcon,
                  { backgroundColor: alpha(accent.base, 0.14) },
                ]}
              >
                <Ionicons name="calendar" size={17} color={accent.base} />
              </View>
              <Text style={[styles.mLabel, { color: c.text }]}>Age</Text>
              <Stepper
                value={age}
                onChange={setAge}
                min={13}
                max={90}
                suffix=" yrs"
              />
            </View>
            <View style={[styles.ageRow, { marginTop: 6 }]}>
              <View
                style={[
                  styles.mIcon,
                  { backgroundColor: alpha("#F5B83D", 0.14) },
                ]}
              >
                <Ionicons name="earth" size={17} color="#F5B83D" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.mLabel, { color: c.text }]}>
                  Asian (India) cut-offs
                </Text>
                <Text style={[styles.mHint, { color: c.textMuted }]}>
                  Healthy up to 22.9 · recommended for South Asians
                </Text>
              </View>
              <Toggle
                value={asian}
                onChange={(v) => useWorkout.getState().set({ bmiAsian: v })}
              />
            </View>
          </Card>
        </Animated.View>

        {/* daily targets */}
        <View style={styles.stats}>
          {[
            {
              icon: "flame",
              label: "Calories / day",
              value: `${t.calories}`,
              unit: "kcal",
              color: "#FF7A3D",
            },
            {
              icon: "egg",
              label: "Protein / day",
              value: `${t.proteinG[0]}–${t.proteinG[1]}`,
              unit: "g",
              color: "#A86BFF",
            },
            {
              icon: "water",
              label: "Water / day",
              value: `${t.waterL}`,
              unit: "L",
              color: "#3DA9FC",
            },
          ].map((s, i) => (
            <Animated.View
              key={s.label}
              entering={FadeInDown.delay(100 + i * 40).springify()}
              style={{ flex: 1 }}
            >
              <Card style={{ padding: 12, alignItems: "center" }}>
                <Ionicons name={s.icon as never} size={18} color={s.color} />
                <Text
                  style={[styles.statVal, { color: c.text }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {s.value}
                  <Text style={[styles.statUnit, { color: c.textMuted }]}>
                    {" "}
                    {s.unit}
                  </Text>
                </Text>
                <Text
                  style={[styles.statLabel, { color: c.textMuted }]}
                  numberOfLines={1}
                >
                  {s.label}
                </Text>
              </Card>
            </Animated.View>
          ))}
        </View>

        {/* scale legend */}
        <Card>
          <T variant="overline" muted>
            BMI scale {asian ? "· Asia-Pacific" : "· WHO"}
          </T>
          <View style={{ gap: 8, marginTop: 10 }}>
            {list.map((b, i) => {
              const from = i === 0 ? 0 : list[i - 1].max;
              const on = b.id === band.id;
              return (
                <View
                  key={b.id}
                  style={[
                    styles.legend,
                    on && { backgroundColor: alpha(b.color, 0.12) },
                  ]}
                >
                  <View
                    style={[styles.legendDot, { backgroundColor: b.color }]}
                  />
                  <Text
                    style={[
                      styles.legendLabel,
                      {
                        color: c.text,
                        fontFamily: on ? fonts.semibold : fonts.regular,
                      },
                    ]}
                  >
                    {b.label}
                  </Text>
                  <Text
                    style={[
                      styles.legendRange,
                      { color: on ? b.color : c.textMuted },
                    ]}
                  >
                    {i === 0
                      ? `< ${b.max}`
                      : b.max === Infinity
                        ? `≥ ${from}`
                        : `${from} – ${(b.max - 0.1).toFixed(1)}`}
                  </Text>
                </View>
              );
            })}
          </View>
        </Card>

        {/* plan */}
        <Animated.View entering={FadeInDown.delay(160).springify()}>
          <LinearGradient
            colors={["#14161F", "#0A0B10"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.planHero}
          >
            <View
              style={[
                styles.planBadge,
                { backgroundColor: alpha(band.color, 0.2) },
              ]}
            >
              <Ionicons name="sparkles" size={13} color={band.color} />
              <Text style={[styles.planBadgeText, { color: band.color }]}>
                YOUR PLAN · {band.short.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.planTitle}>{plan.headline}</Text>
            <Text style={styles.planGoal}>{plan.goal}</Text>
          </LinearGradient>
        </Animated.View>

        <Segmented
          options={[
            { value: "food", label: "What to eat", icon: "restaurant" },
            { value: "exercise", label: "Exercise", icon: "barbell" },
          ]}
          value={tab}
          onChange={(v) => {
            haptic.select();
            setTab(v);
          }}
        />

        {tab === "food" ? (
          <Animated.View key="food" entering={FadeIn} style={{ gap: 14 }}>
            <Card>
              <View style={styles.cardHead}>
                <Ionicons name="checkmark-circle" size={18} color="#22C55E" />
                <Text style={[styles.cardTitle, { color: c.text }]}>
                  Eat more
                </Text>
              </View>
              <View style={styles.chips}>
                {plan.eat.map((x) => (
                  <View
                    key={x}
                    style={[
                      styles.foodChip,
                      { backgroundColor: alpha("#22C55E", 0.12) },
                    ]}
                  >
                    <Text style={[styles.foodText, { color: c.text }]}>
                      {x}
                    </Text>
                  </View>
                ))}
              </View>
              <View style={[styles.cardHead, { marginTop: 16 }]}>
                <Ionicons name="close-circle" size={18} color="#EF4444" />
                <Text style={[styles.cardTitle, { color: c.text }]}>
                  Limit / avoid
                </Text>
              </View>
              <View style={styles.chips}>
                {plan.limit.map((x) => (
                  <View
                    key={x}
                    style={[
                      styles.foodChip,
                      { backgroundColor: alpha("#EF4444", 0.1) },
                    ]}
                  >
                    <Text style={[styles.foodText, { color: c.text }]}>
                      {x}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
            <Card>
              <View style={styles.cardHead}>
                <Ionicons name="restaurant" size={17} color={accent.base} />
                <Text style={[styles.cardTitle, { color: c.text }]}>
                  Sample day
                </Text>
                <Text style={[styles.overline, { color: c.textMuted }]}>
                  {profile.diet === "veg"
                    ? "VEG"
                    : profile.diet === "egg"
                      ? "EGG + VEG"
                      : "NON-VEG"}
                </Text>
              </View>
              <View style={{ marginTop: 10 }}>
                {meals.map(({ slot, meal }, i) => (
                  <View
                    key={slot.id}
                    style={[
                      styles.meal,
                      i > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: c.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.mealIcon,
                        { backgroundColor: c.surfaceAlt },
                      ]}
                    >
                      <Ionicons
                        name={slot.icon as never}
                        size={16}
                        color={c.textMuted}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.mealSlot, { color: c.textMuted }]}>
                        {slot.title} · {slot.time}
                      </Text>
                      <Text style={[styles.mealName, { color: c.text }]}>
                        {meal.name}
                      </Text>
                    </View>
                    <Text style={[styles.kcal, { color: c.textMuted }]}>
                      {meal.kcal} kcal
                    </Text>
                  </View>
                ))}
              </View>
              <PressableScale
                onPress={() => router.push("/hw/diet")}
                style={[styles.linkBtn, { backgroundColor: c.surfaceAlt }]}
              >
                <Text style={[styles.linkText, { color: c.text }]}>
                  Open full diet planner
                </Text>
                <Ionicons name="arrow-forward" size={16} color={c.text} />
              </PressableScale>
            </Card>
          </Animated.View>
        ) : (
          <Animated.View key="ex" entering={FadeIn} style={{ gap: 14 }}>
            <PressableScale
              onPress={() =>
                router.push({
                  pathname: "/hw/category/[key]",
                  params: { key: plan.program },
                })
              }
              scaleTo={0.97}
            >
              <LinearGradient
                colors={accent.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.program}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.programEyebrow, { color: accent.on }]}>
                    RECOMMENDED PROGRAM
                  </Text>
                  <Text style={[styles.programTitle, { color: accent.on }]}>
                    {plan.program === "fatloss"
                      ? "Fat Loss"
                      : plan.program === "muscle"
                        ? "Build Muscle"
                        : "Keep Fit"}
                  </Text>
                  <Text style={[styles.programWhy, { color: accent.on }]}>
                    {plan.programWhy}
                  </Text>
                </View>
                <View style={styles.playBtn}>
                  <Ionicons name="play" size={22} color="#0B0B10" />
                </View>
              </LinearGradient>
            </PressableScale>
            <Card>
              <View style={styles.cardHead}>
                <Ionicons name="calendar" size={17} color={accent.base} />
                <Text style={[styles.cardTitle, { color: c.text }]}>
                  Weekly schedule
                </Text>
              </View>
              <View style={{ marginTop: 8 }}>
                {plan.week.map((d, i) => (
                  <View
                    key={d.day}
                    style={[
                      styles.meal,
                      i > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: c.border,
                      },
                    ]}
                  >
                    <Text style={[styles.day, { color: accent.base }]}>
                      {d.day}
                    </Text>
                    <Ionicons
                      name={d.icon as never}
                      size={17}
                      color={c.textMuted}
                    />
                    <Text style={[styles.mealName, { color: c.text, flex: 1 }]}>
                      {d.what}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
            <Card>
              <View style={styles.cardHead}>
                <Ionicons name="bulb" size={17} color="#F5B83D" />
                <Text style={[styles.cardTitle, { color: c.text }]}>
                  Coach tips
                </Text>
              </View>
              <View style={{ gap: 10, marginTop: 10 }}>
                {plan.tips.map((x) => (
                  <View key={x} style={{ flexDirection: "row", gap: 10 }}>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={18}
                      color="#22C55E"
                    />
                    <Text style={[styles.tip, { color: c.text }]}>{x}</Text>
                  </View>
                ))}
              </View>
            </Card>
          </Animated.View>
        )}

        <PressableScale onPress={save}>
          <LinearGradient
            colors={accent.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.save}
          >
            <Ionicons name="save" size={18} color={accent.on} />
            <Text style={[styles.saveText, { color: accent.on }]}>
              Save height & weight
            </Text>
          </LinearGradient>
        </PressableScale>
        <T
          variant="caption"
          faint
          style={{ textAlign: "center", paddingHorizontal: 16 }}
        >
          BMI is a screening estimate — it doesn’t measure body fat directly.
          Check with a doctor for medical advice, during pregnancy, or for
          under-18s.
        </T>
      </ScrollView>
    </View>
  );
}

/* --------------------------------------------------------------- gauge */
function Gauge({
  bmi,
  width,
  asian,
}: {
  bmi: number;
  width: number;
  asian: boolean;
}) {
  const { c } = useTheme();
  const r = width / 2 - 18;
  const cx = width / 2;
  const cy = width / 2;
  const toAngle = (v: number) =>
    Math.PI *
    (1 -
      (Math.min(MAX_BMI, Math.max(MIN_BMI, v)) - MIN_BMI) /
        (MAX_BMI - MIN_BMI));
  const pt = (a: number, rr = r) => ({
    x: cx + rr * Math.cos(a),
    y: cy - rr * Math.sin(a),
  });
  const arc = (from: number, to: number) => {
    const a = pt(toAngle(from));
    const b = pt(toAngle(to));
    return `M${a.x} ${a.y} A${r} ${r} 0 0 1 ${b.x} ${b.y}`;
  };
  const list = bands(asian);
  const rot = useSharedValue(-90);
  const target = (toAngle(bmi) * 180) / Math.PI;
  useEffect(() => {
    rot.value = withSpring(90 - target, { damping: 14, stiffness: 90 });
  }, [target, rot]);
  // Rotate a plain view around the dial centre (string SVG transforms can't be animated on the UI thread).
  const needle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rot.value}deg` }],
  }));
  const L = r - 10;
  return (
    <View style={{ width, height: width / 2 + 16 }}>
      <Svg width={width} height={width / 2 + 16}>
        {list.map((b, i) => {
          const from = i === 0 ? MIN_BMI : list[i - 1].max;
          const to = Math.min(MAX_BMI, b.max);
          return (
            <Path
              key={b.id}
              d={arc(from + (i ? 0.25 : 0), to - 0.25)}
              stroke={b.color}
              strokeWidth={16}
              strokeLinecap="round"
              fill="none"
            />
          );
        })}
        {[18.5, list[1].max, list[2].max, list[3].max].map((v) => {
          const p = pt(toAngle(v), r - 22);
          return (
            <SvgText
              key={v}
              x={p.x}
              y={p.y + 4}
              fontSize={10}
              fill={c.textMuted}
              textAnchor="middle"
            >
              {v}
            </SvgText>
          );
        })}
      </Svg>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: cx - L,
            top: cy - L,
            width: 2 * L,
            height: 2 * L,
          },
          needle,
        ]}
      >
        <Svg
          width={2 * L}
          height={2 * L}
          viewBox={`${-L} ${-L} ${2 * L} ${2 * L}`}
        >
          <Line
            x1={0}
            y1={0}
            x2={0}
            y2={-(r - 16)}
            stroke={c.text}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <Circle cx={0} cy={0} r={10} fill={c.text} />
          <Circle cx={0} cy={0} r={4} fill={c.bg} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/* ------------------------------------------------------------- measure */
function Measure({
  icon,
  label,
  value,
  suffix,
  frac,
  onFrac,
  onStep,
}: {
  icon: string;
  label: string;
  value: string;
  suffix: string;
  frac: number;
  onFrac: (f: number) => void;
  onStep: (d: 1 | -1) => void;
}) {
  const { c, accent } = useTheme();
  return (
    <View style={{ marginTop: 18 }}>
      <View style={styles.ageRow}>
        <View
          style={[styles.mIcon, { backgroundColor: alpha(accent.base, 0.14) }]}
        >
          <Ionicons name={icon as never} size={17} color={accent.base} />
        </View>
        <Text style={[styles.mLabel, { color: c.text }]}>{label}</Text>
        <PressableScale
          onPress={() => {
            haptic.select();
            onStep(-1);
          }}
          style={[styles.stepBtn, { backgroundColor: c.surfaceAlt }]}
          accessibilityLabel={`Decrease ${label}`}
        >
          <Ionicons name="remove" size={18} color={c.text} />
        </PressableScale>
        <Text style={[styles.mValue, { color: c.text }]}>
          {value}
          <Text style={[styles.mSuffix, { color: c.textMuted }]}>
            {suffix ? ` ${suffix}` : ""}
          </Text>
        </Text>
        <PressableScale
          onPress={() => {
            haptic.select();
            onStep(1);
          }}
          style={[styles.stepBtn, { backgroundColor: c.surfaceAlt }]}
          accessibilityLabel={`Increase ${label}`}
        >
          <Ionicons name="add" size={18} color={c.text} />
        </PressableScale>
      </View>
      <View style={{ marginTop: 10 }}>
        <Slider value={Math.min(1, Math.max(0, frac))} onChange={onFrac} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  hBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  hTitle: { fontFamily: fonts.bold, fontSize: 20 },
  hSub: { fontFamily: fonts.regular, fontSize: 12.5 },
  hero: {
    borderRadius: 28,
    borderWidth: 1,
    paddingTop: 18,
    paddingBottom: 18,
    alignItems: "center",
    overflow: "hidden",
  },
  bmi: { fontFamily: fonts.bold, fontSize: 56, lineHeight: 66 },
  band: {
    paddingHorizontal: 14,
    height: 30,
    borderRadius: 15,
    justifyContent: "center",
  },
  bandText: { fontFamily: fonts.semibold, fontSize: 14, color: "#0B0B10" },
  range: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    marginTop: 10,
    textAlign: "center",
    paddingHorizontal: 20,
  },
  goalPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    marginHorizontal: 16,
  },
  goalText: { fontFamily: fonts.medium, fontSize: 12.5, flexShrink: 1 },
  ageRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  mIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  mLabel: { flex: 1, fontFamily: fonts.semibold, fontSize: 15 },
  mHint: { fontFamily: fonts.regular, fontSize: 11.5 },
  mValue: {
    fontFamily: fonts.bold,
    fontSize: 22,
    minWidth: 92,
    textAlign: "center",
  },
  mSuffix: { fontFamily: fonts.regular, fontSize: 13 },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  stats: { flexDirection: "row", gap: 8 },
  statVal: { fontFamily: fonts.bold, fontSize: 19, marginTop: 4 },
  statUnit: { fontFamily: fonts.regular, fontSize: 11 },
  statLabel: { fontFamily: fonts.regular, fontSize: 11 },
  legend: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
  },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { flex: 1, fontSize: 14 },
  legendRange: { fontFamily: fonts.semibold, fontSize: 13 },
  planHero: { borderRadius: 24, padding: 18 },
  planBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    height: 24,
    borderRadius: 12,
  },
  planBadgeText: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1 },
  planTitle: {
    fontFamily: fonts.bold,
    fontSize: 24,
    color: "#FFFFFF",
    marginTop: 10,
  },
  planGoal: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: "rgba(255,255,255,0.72)",
    marginTop: 4,
    lineHeight: 20,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 16 },
  overline: { fontFamily: fonts.semibold, fontSize: 10.5, letterSpacing: 1.2 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  foodChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14 },
  foodText: { fontFamily: fonts.medium, fontSize: 13 },
  meal: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
  },
  mealIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  mealSlot: { fontFamily: fonts.regular, fontSize: 11.5 },
  mealName: { fontFamily: fonts.medium, fontSize: 14.5 },
  kcal: { fontFamily: fonts.semibold, fontSize: 12 },
  linkBtn: {
    marginTop: 10,
    height: 44,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  linkText: { fontFamily: fonts.semibold, fontSize: 14 },
  program: {
    borderRadius: 24,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  programEyebrow: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 1.2,
    opacity: 0.85,
  },
  programTitle: { fontFamily: fonts.bold, fontSize: 26, marginTop: 2 },
  programWhy: {
    fontFamily: fonts.regular,
    fontSize: 13,
    opacity: 0.9,
    marginTop: 4,
    lineHeight: 18,
  },
  playBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  day: { width: 38, fontFamily: fonts.bold, fontSize: 14 },
  tip: { flex: 1, fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 20 },
  save: {
    height: 54,
    borderRadius: 27,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  saveText: { fontFamily: fonts.bold, fontSize: 16 },
});
