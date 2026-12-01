"use client";
import { create } from "zustand";

export type ViewMode = "3d" | "fullscreen";

interface SceneState {
  /** Прогресс scroll-jacking 0..1 */
  progress: number;
  mode: ViewMode;
  soundOn: boolean;
  demoRunning: boolean;
  /** Экран киоска интерактивен (после «включения» и наезда камеры) */
  screenLive: boolean;
  /** Страница прокручена ниже 3D-сцены (к блоку для бизнеса) */
  pastStage: boolean;
  setProgress: (p: number) => void;
  setMode: (m: ViewMode) => void;
  toggleSound: () => void;
  setDemoRunning: (v: boolean) => void;
  setPastStage: (v: boolean) => void;
}

export const useSceneStore = create<SceneState>((set) => ({
  progress: 0,
  mode: "3d",
  soundOn: true,
  demoRunning: false,
  screenLive: false,
  pastStage: false,
  setProgress: (progress) => set({ progress, screenLive: progress > 0.92 }),
  setMode: (mode) => set({ mode }),
  toggleSound: () => set((s) => ({ soundOn: !s.soundOn })),
  setDemoRunning: (demoRunning) => set({ demoRunning }),
  setPastStage: (pastStage) => set({ pastStage }),
}));
