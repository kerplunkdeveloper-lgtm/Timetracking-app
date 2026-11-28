import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { AnalysisMode, MetricKey, Note, PostureType, RepScore } from '@/ai/analyze';
import { uid } from '@/lib/id';

/** One saved AI analysis. Everything stays on the phone unless the user exports it. */
export interface AnalysisReport {
  id: string;
  mode: AnalysisMode;
  createdAt: number;
  durationSec: number;
  camera: 'front' | 'back' | 'demo';
  /** Overall 0-100. */
  score: number;
  view?: 'front' | 'side';
  metrics?: Partial<Record<MetricKey, number>>;
  postureType?: PostureType;
  reps?: RepScore[];
  /** Plank: seconds held in good form. */
  holdSec?: number;
  insights: Note[];
  recommendations: Note[];
  /** Best captured pose (packed) for the comparison figures. */
  pose?: { a: number; p: number[][] };
  note?: string;
}

interface AnalysisState {
  reports: AnalysisReport[];
  /** Preferred camera for live analysis. */
  facing: 'front' | 'back';
  /** Flip the skeleton horizontally if a device reports un-mirrored points. */
  mirror: boolean;
  add: (r: Omit<AnalysisReport, 'id' | 'createdAt'> & Partial<Pick<AnalysisReport, 'id' | 'createdAt'>>) => string;
  remove: (id: string) => void;
  restore: (r: AnalysisReport) => void;
  /** Merges imported reports (skips ids already present). Returns how many were added. */
  importMany: (list: AnalysisReport[]) => number;
  setNote: (id: string, note: string) => void;
  setFacing: (f: 'front' | 'back') => void;
  setMirror: (m: boolean) => void;
}

const MODES = ['posture', 'squat', 'pushup', 'deadlift', 'plank'];

/** Accepts only well-formed reports (import is untrusted input). */
export function isReport(x: unknown): x is AnalysisReport {
  const r = x as AnalysisReport;
  return (
    !!r &&
    typeof r === 'object' &&
    typeof r.id === 'string' &&
    MODES.includes(r.mode) &&
    typeof r.createdAt === 'number' &&
    typeof r.score === 'number' &&
    Array.isArray(r.insights) &&
    Array.isArray(r.recommendations)
  );
}

export const useAnalysis = create<AnalysisState>()(
  persist(
    (set, get) => ({
      reports: [],
      facing: 'front',
      mirror: false,
      add: (r) => {
        const id = r.id ?? uid();
        const report: AnalysisReport = { ...r, id, createdAt: r.createdAt ?? Date.now() };
        set((s) => ({ reports: [report, ...s.reports].slice(0, 300) }));
        return id;
      },
      remove: (id) => set((s) => ({ reports: s.reports.filter((r) => r.id !== id) })),
      restore: (r) => set((s) => ({ reports: [...s.reports.filter((x) => x.id !== r.id), r].sort((a, b) => b.createdAt - a.createdAt) })),
      importMany: (list) => {
        const have = new Set(get().reports.map((r) => r.id));
        const fresh = list.filter((r) => isReport(r) && !have.has(r.id));
        if (fresh.length) set((s) => ({ reports: [...s.reports, ...fresh].sort((a, b) => b.createdAt - a.createdAt).slice(0, 300) }));
        return fresh.length;
      },
      setNote: (id, note) => set((s) => ({ reports: s.reports.map((r) => (r.id === id ? { ...r, note: note.slice(0, 400) } : r)) })),
      setFacing: (facing) => set({ facing }),
      setMirror: (mirror) => set({ mirror }),
    }),
    { name: 'timera.analysis.v1', storage: createJSONStorage(() => AsyncStorage), version: 1 },
  ),
);
