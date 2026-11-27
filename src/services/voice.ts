import * as Speech from 'expo-speech';

export type VoiceLang = 'en' | 'ta' | 'hi';

export const VOICE_LANGS: { id: VoiceLang; name: string; native: string; locale: string; sample: string }[] = [
  { id: 'en', name: 'English', native: 'English', locale: 'en-US', sample: 'Round three. Go!' },
  { id: 'ta', name: 'Tamil', native: 'தமிழ்', locale: 'ta-IN', sample: 'சுற்று மூன்று. தொடங்குங்கள்!' },
  { id: 'hi', name: 'Hindi', native: 'हिन्दी', locale: 'hi-IN', sample: 'राउंड तीन. शुरू करें!' },
];

export const langInfo = (id: VoiceLang) => VOICE_LANGS.find((l) => l.id === id) ?? VOICE_LANGS[0];

interface Phrases {
  getReady: string;
  go: string;
  work: string;
  rest: string;
  hold: string;
  warmUp: (dur: string) => string;
  coolDown: string;
  named: (name: string, dur: string) => string;
  amrap: (dur: string) => string;
  round: (n: number) => string;
  minute: (n: number) => string;
  finalRound: string;
  finalMinute: string;
  setDone: (n: number) => string;
  halfway: string;
  tenSeconds: string;
  paused: string;
  resume: string;
  complete: string;
  timeUp: string;
  count: (n: number) => string;
  seconds: (n: number) => string;
  minutes: (m: number, s: number) => string;
}

const EN: Phrases = {
  getReady: 'Get ready',
  go: 'Go!',
  work: 'Work',
  rest: 'Rest',
  hold: 'Hold',
  warmUp: (d) => `Warm up, ${d}`,
  coolDown: 'Cool down',
  named: (n, d) => `${n}, ${d}`,
  amrap: (d) => `Go! ${d}, as many rounds as possible`,
  round: (n) => `Round ${n}. Go!`,
  minute: (n) => `Minute ${n}. Go!`,
  finalRound: 'Final round. Go!',
  finalMinute: 'Final minute. Go!',
  setDone: (n) => `Set ${n} complete. Take a break`,
  halfway: 'Halfway',
  tenSeconds: 'Ten seconds',
  paused: 'Paused',
  resume: 'Resume',
  complete: 'Workout complete. Great job!',
  timeUp: 'Time is up',
  count: (n) => ['', 'One', 'Two', 'Three'][n] ?? String(n),
  seconds: (n) => `${n} seconds`,
  minutes: (m, s) => `${m} minute${m > 1 ? 's' : ''}${s ? ` ${s} seconds` : ''}`,
};

const TA: Phrases = {
  getReady: 'தயாராகுங்கள்',
  go: 'தொடங்குங்கள்!',
  work: 'பயிற்சி',
  rest: 'ஓய்வு',
  hold: 'நிலைநிறுத்துங்கள்',
  warmUp: (d) => `வார்ம் அப், ${d}`,
  coolDown: 'கூல் டவுன்',
  named: (n, d) => `${n}, ${d}`,
  amrap: (d) => `தொடங்குங்கள்! ${d}, முடிந்த அளவு சுற்றுகள்`,
  round: (n) => `சுற்று ${n}. தொடங்குங்கள்!`,
  minute: (n) => `நிமிடம் ${n}. தொடங்குங்கள்!`,
  finalRound: 'கடைசி சுற்று. தொடங்குங்கள்!',
  finalMinute: 'கடைசி நிமிடம். தொடங்குங்கள்!',
  setDone: (n) => `செட் ${n} முடிந்தது. ஓய்வு எடுங்கள்`,
  halfway: 'பாதி முடிந்தது',
  tenSeconds: 'பத்து வினாடிகள்',
  paused: 'இடைநிறுத்தப்பட்டது',
  resume: 'தொடருங்கள்',
  complete: 'பயிற்சி முடிந்தது. அருமை!',
  timeUp: 'நேரம் முடிந்தது',
  count: (n) => ['', 'ஒன்று', 'இரண்டு', 'மூன்று'][n] ?? String(n),
  seconds: (n) => `${n} வினாடிகள்`,
  minutes: (m, s) => `${m} நிமிடம்${s ? ` ${s} வினாடிகள்` : ''}`,
};

const HI: Phrases = {
  getReady: 'तैयार हो जाइए',
  go: 'शुरू करें!',
  work: 'वर्कआउट',
  rest: 'आराम',
  hold: 'रुकिए',
  warmUp: (d) => `वार्म अप, ${d}`,
  coolDown: 'कूल डाउन',
  named: (n, d) => `${n}, ${d}`,
  amrap: (d) => `शुरू करें! ${d}, जितने हो सके उतने राउंड`,
  round: (n) => `राउंड ${n}. शुरू करें!`,
  minute: (n) => `मिनट ${n}. शुरू करें!`,
  finalRound: 'आख़िरी राउंड. शुरू करें!',
  finalMinute: 'आख़िरी मिनट. शुरू करें!',
  setDone: (n) => `सेट ${n} पूरा हुआ. आराम कीजिए`,
  halfway: 'आधा हो गया',
  tenSeconds: 'दस सेकंड',
  paused: 'रुका हुआ',
  resume: 'फिर से शुरू',
  complete: 'वर्कआउट पूरा हुआ. बहुत बढ़िया!',
  timeUp: 'समय समाप्त',
  count: (n) => ['', 'एक', 'दो', 'तीन'][n] ?? String(n),
  seconds: (n) => `${n} सेकंड`,
  minutes: (m, s) => `${m} मिनट${s ? ` ${s} सेकंड` : ''}`,
};

const TABLE: Record<VoiceLang, Phrases> = { en: EN, ta: TA, hi: HI };

export const phrases = (lang: VoiceLang): Phrases => TABLE[lang] ?? EN;

export function spokenDuration(lang: VoiceLang, s: number) {
  const p = phrases(lang);
  return s < 60 ? p.seconds(s) : p.minutes(Math.floor(s / 60), s % 60);
}

// ---- device voice selection ----
const voiceCache = new Map<VoiceLang, string | null>();

/** Picks the best installed voice for a language (enhanced quality preferred). Null = none installed. */
export async function resolveVoice(lang: VoiceLang): Promise<string | null> {
  if (voiceCache.has(lang)) return voiceCache.get(lang) ?? null;
  try {
    const all = await Speech.getAvailableVoicesAsync();
    const prefix = langInfo(lang).locale.split('-')[0].toLowerCase();
    const matches = all.filter((v) => v.language?.toLowerCase().replace('_', '-').startsWith(prefix));
    matches.sort((a, b) => Number(b.quality === Speech.VoiceQuality.Enhanced) - Number(a.quality === Speech.VoiceQuality.Enhanced));
    const id = matches[0]?.identifier ?? null;
    voiceCache.set(lang, id);
    return id;
  } catch {
    voiceCache.set(lang, null);
    return null;
  }
}

/** True when the device can speak this language (English is always assumed available). */
export async function isLanguageAvailable(lang: VoiceLang) {
  if (lang === 'en') return true;
  return (await resolveVoice(lang)) !== null;
}
