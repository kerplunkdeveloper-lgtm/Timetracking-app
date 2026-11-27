// Static legal documents shown in Settings → About.
// Written for how Timera actually works today: everything is stored on the
// device, there are no accounts, ads, analytics or servers.

export type LegalDocId = 'privacy' | 'terms';

export interface LegalSection {
  title: string;
  body?: string;
  bullets?: string[];
}

export interface LegalDoc {
  id: LegalDocId;
  title: string;
  icon: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}

export const COMPANY = 'Kerplunk Media';
export const WEBSITE = 'https://www.kerplunkmedia.com/';

export const LEGAL: Record<LegalDocId, LegalDoc> = {
  privacy: {
    id: 'privacy',
    title: 'Privacy Policy',
    icon: 'shield-checkmark',
    updated: '27 November 2026',
    intro:
      'Timera is built to respect your privacy. This policy explains what information the app handles, where it is stored and the choices you have. In short: your workouts stay on your phone.',
    sections: [
      {
        title: 'Who we are',
        body: `Timera is developed and published by ${COMPANY} ("we", "us"). This policy applies to the Timera mobile app.`,
      },
      {
        title: 'Information we collect',
        body: 'We do not collect, receive or store any personal information on our servers. Timera has no sign-up, no account and no cloud backend.',
      },
      {
        title: 'Information stored on your device',
        body: 'To work, the app saves the following only in its private storage on your phone:',
        bullets: [
          'Your profile: the username you choose and an optional profile photo (copied into the app’s private folder).',
          'Timers you create (names, intervals, colours, icons).',
          'Workout history (dates, durations, rounds, estimated calories, ratings and notes).',
          'Settings such as theme, sounds, voice language, weekly goal and body weight (used only to estimate calories).',
          'Reminders and unlocked achievements.',
        ],
      },
      {
        title: 'Permissions we ask for',
        bullets: [
          'Notifications — workout reminders, interval cues while the app is in the background, and the lock-screen workout timer. You can turn these off at any time.',
          'Vibration — haptic feedback during workouts and in the app.',
          'Camera and photos (optional) — only when you choose to take or pick a profile photo. The photo is stored on your device and never uploaded.',
          'Audio playback — to play interval sounds and the voice coach. Timera does not use your microphone and never records audio.',
          'Keep screen awake — optional, so the timer stays visible during a workout.',
        ],
      },
      {
        title: 'Voice coach',
        body: "Voice announcements use your phone's built-in text-to-speech engine (for example Google or Apple). The text is spoken on your device; that engine is provided by your phone's operating system and is governed by its provider's privacy terms.",
      },
      {
        title: 'Sharing and export',
        body: 'Information leaves the app only when you choose to share it — for example sharing a stopwatch lap list, a progress summary or exporting your data. You decide where it goes through your phone’s share sheet.',
      },
      {
        title: 'Analytics, ads and tracking',
        body: 'Timera contains no advertising, no analytics SDKs and no third-party tracking. We do not sell, rent or trade any information.',
      },
      {
        title: 'Children',
        body: 'Timera is a general fitness tool and is not directed at children under 13. Because we do not collect personal information, we do not knowingly collect data from children.',
      },
      {
        title: 'Keeping or deleting your data',
        bullets: [
          'Your data stays until you delete it.',
          'Settings → Data → Clear workout history removes all logged sessions.',
          'Uninstalling Timera permanently deletes everything the app stored on your device.',
        ],
      },
      {
        title: 'Security',
        body: "Your data is kept in the app's private storage, which other apps cannot read. Anyone with access to your unlocked phone may be able to open the app, so protect your device with a screen lock.",
      },
      {
        title: 'Changes to this policy',
        body: 'If we change how Timera handles information — for example by adding optional cloud backup — we will update this policy and the date above before the change takes effect.',
      },
      {
        title: 'Contact',
        body: `Questions about privacy? Reach ${COMPANY} through ${WEBSITE}`,
      },
    ],
  },
  terms: {
    id: 'terms',
    title: 'Terms of Use',
    icon: 'document-text',
    updated: '27 November 2026',
    intro: `These terms govern your use of Timera. By downloading or using the app you agree to them. If you do not agree, please do not use Timera.`,
    sections: [
      {
        title: 'The app',
        body: `Timera is an interval, workout and stopwatch timer provided free of charge by ${COMPANY}. Features may change, be added or be removed over time.`,
      },
      {
        title: 'Health and safety',
        body: 'Timera is a timing tool, not medical advice. Exercise carries a risk of injury.',
        bullets: [
          'Consult a doctor before starting any new exercise programme, especially if you have a medical condition, are pregnant or have been inactive.',
          'Stop immediately if you feel pain, dizziness, shortness of breath or discomfort.',
          'Calorie figures, streaks and statistics are estimates for motivation only and may not be accurate.',
          'Train in a safe space and stay aware of your surroundings — do not rely on the app while driving or in hazardous situations.',
        ],
      },
      {
        title: 'Acceptable use',
        bullets: [
          'Use Timera only for lawful, personal purposes.',
          'Do not copy, modify, reverse-engineer, resell or redistribute the app or its contents except as allowed by law.',
          'Do not attempt to interfere with the app or misuse it in a way that harms others.',
        ],
      },
      {
        title: 'Your content',
        body: 'Timers, notes and history you create belong to you and stay on your device. You are responsible for anything you choose to share or export.',
      },
      {
        title: 'Intellectual property',
        body: `The Timera name, logo, design, sounds, animations and software are owned by ${COMPANY} and protected by intellectual-property laws. These terms give you a personal, non-exclusive, non-transferable licence to use the app on devices you own or control.`,
      },
      {
        title: 'Third-party services',
        body: 'The app relies on your phone’s operating system (for notifications, text-to-speech and sharing) and is distributed through app stores. Those services are governed by their own terms.',
      },
      {
        title: 'Notifications and timing',
        body: 'We work hard to keep timers precise, but background notifications and alarms depend on your device, battery-saving settings and operating system, and may be delayed or blocked. Do not use Timera where a missed or late alert could cause harm.',
      },
      {
        title: 'No warranty',
        body: 'Timera is provided "as is" and "as available" without warranties of any kind, to the fullest extent permitted by law. We do not guarantee the app will be uninterrupted, error-free or meet every need.',
      },
      {
        title: 'Limitation of liability',
        body: `To the fullest extent permitted by law, ${COMPANY} is not liable for any injury, loss of data or indirect, incidental or consequential damages arising from your use of Timera. Nothing in these terms limits liability that cannot be limited by law.`,
      },
      {
        title: 'Changes and termination',
        body: 'We may update these terms; the date above shows the latest version, and continued use means you accept the changes. You can stop using Timera at any time by uninstalling it.',
      },
      {
        title: 'Contact',
        body: `Questions about these terms? Reach ${COMPANY} through ${WEBSITE}`,
      },
    ],
  },
};
