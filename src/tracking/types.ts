import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { FingerId, FingerVoiceId, HandId } from "./fingers";

export type Handedness = "Left" | "Right" | "Unknown";

export interface TrackedFinger {
  detected: true;
  handId: HandId;
  fingerId: FingerId;
  voiceId: FingerVoiceId;
  landmarkIndex: 4 | 8 | 12 | 16 | 20;
  /** X normalized to the mirrored, visible image: 0 is visible left. */
  rawX: number;
  rawY: number;
  rawZ: number;
  /** Original, unmirrored MediaPipe X coordinate. */
  sourceX: number;
  handedness: Handedness;
  confidence: number;
  timestamp: number;
  landmarks: readonly NormalizedLandmark[];
  inferenceTimeMs: number;
}

export interface TrackingFrame {
  fingers: readonly TrackedFinger[];
  inferenceTimeMs: number;
  videoTime: number;
}

export interface ProcessedFinger {
  detected: true;
  handId: HandId;
  fingerId: FingerId;
  voiceId: FingerVoiceId;
  rawX: number;
  rawY: number;
  smoothX: number;
  smoothY: number;
  velocityX: number;
  velocityY: number;
  downwardVelocity: number;
  confidence: number;
  timestamp: number;
  curlScore?: number;
  assignedKeyIndex?: number | null;
}
