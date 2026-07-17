import type { FingerState } from "../interaction/FingerStateMachine";
import type { InstrumentAudioState } from "../audio/AudioEngine";
import type { InstrumentId } from "../audio/instruments";
import type { FingerVoiceId } from "../tracking/fingers";
import type { ProcessedFinger, TrackedFinger } from "../tracking/types";

export type AppPhase = "idle" | "starting-camera" | "loading-tracker" | "running" | "error" | "stopped";

export interface AppState {
  phase: AppPhase;
  trackedFingers: readonly TrackedFinger[];
  processedFingers: readonly ProcessedFinger[];
  fps: number;
  inferenceTimeMs: number;
  error: string | null;
  trackerDelegate: "GPU" | "CPU" | null;
  hoveredKeyIndices: readonly number[];
  activeKeyIndices: readonly number[];
  fingerStates: Partial<Record<FingerVoiceId, FingerState>>;
  noteVelocities: Partial<Record<FingerVoiceId, number>>;
  lastGesture: string;
  audioState: InstrumentAudioState;
  activeVoiceCount: number;
  instrumentId: InstrumentId;
  octaveShift: number;
}

export function createInitialState(): AppState {
  return {
    phase: "idle",
    trackedFingers: [],
    processedFingers: [],
    fps: 0,
    inferenceTimeMs: 0,
    error: null,
    trackerDelegate: null,
    hoveredKeyIndices: [],
    activeKeyIndices: [],
    fingerStates: {},
    noteVelocities: {},
    lastGesture: "None",
    audioState: "uninitialized",
    activeVoiceCount: 0,
    instrumentId: "piano",
    octaveShift: 0,
  };
}
