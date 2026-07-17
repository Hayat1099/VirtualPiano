import {
  FilesetResolver,
  HandLandmarker,
  type HandLandmarkerResult,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import {
  HAND_LANDMARKER_MODEL_PATH,
  MEDIAPIPE_WASM_PATH,
  type TrackingSettings,
} from "../config/settings";
import type { Handedness, TrackedFinger, TrackingFrame } from "./types";
import { createFingerVoiceId, FINGER_DEFINITIONS, type HandId } from "./fingers";

export class HandTracker {
  private landmarker: HandLandmarker | null = null;
  private delegate: "GPU" | "CPU" | null = null;
  private lastVideoTime = -1;

  public constructor(private readonly settings: Readonly<TrackingSettings>) {}

  public async initialize(): Promise<"GPU" | "CPU"> {
    if (this.landmarker && this.delegate) return this.delegate;

    const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_PATH);
    try {
      this.landmarker = await this.createLandmarker(vision, "GPU");
      this.delegate = "GPU";
    } catch {
      this.landmarker = await this.createLandmarker(vision, "CPU");
      this.delegate = "CPU";
    }
    return this.delegate;
  }

  public track(video: HTMLVideoElement, timestamp: number): TrackingFrame | null {
    if (!this.landmarker) throw new Error("HandTracker must be initialized before tracking.");
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.currentTime === this.lastVideoTime) {
      return null;
    }

    this.lastVideoTime = video.currentTime;
    const startedAt = performance.now();
    const result = this.landmarker.detectForVideo(video, timestamp);
    const inferenceTimeMs = performance.now() - startedAt;

    return {
      fingers: this.extractFingers(result, timestamp, inferenceTimeMs),
      inferenceTimeMs,
      videoTime: video.currentTime,
    };
  }

  public reset(): void {
    this.lastVideoTime = -1;
  }

  public dispose(): void {
    this.landmarker?.close();
    this.landmarker = null;
    this.delegate = null;
    this.reset();
  }

  private async createLandmarker(
    vision: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
    delegate: "GPU" | "CPU",
  ): Promise<HandLandmarker> {
    return HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: HAND_LANDMARKER_MODEL_PATH,
        delegate,
      },
      runningMode: "VIDEO",
      numHands: this.settings.maxHands,
      minHandDetectionConfidence: this.settings.minHandDetectionConfidence,
      minHandPresenceConfidence: this.settings.minHandPresenceConfidence,
      minTrackingConfidence: this.settings.minTrackingConfidence,
    });
  }

  private extractFingers(
    result: HandLandmarkerResult,
    timestamp: number,
    inferenceTimeMs: number,
  ): readonly TrackedFinger[] {
    const fingers: TrackedFinger[] = [];
    const usedHandIds = new Set<string>();
    for (let handIndex = 0; handIndex < result.landmarks.length; handIndex += 1) {
      const landmarks: NormalizedLandmark[] | undefined = result.landmarks[handIndex];
      if (!landmarks) continue;
      const category = result.handedness[handIndex]?.[0];
      const handedness = this.normalizeHandedness(category?.categoryName);
      const handId = this.createHandId(handedness, handIndex, usedHandIds);
      usedHandIds.add(handId);

      for (const definition of FINGER_DEFINITIONS) {
        const fingertip = landmarks[definition.landmarkIndex];
        if (!fingertip) continue;
        fingers.push({
          detected: true,
          handId,
          fingerId: definition.id,
          voiceId: createFingerVoiceId(handId, definition.id),
          landmarkIndex: definition.landmarkIndex,
          rawX: 1 - fingertip.x,
          rawY: fingertip.y,
          rawZ: fingertip.z,
          sourceX: fingertip.x,
          handedness,
          confidence: category?.score ?? 0,
          timestamp,
          landmarks,
          inferenceTimeMs,
        });
      }
    }
    return fingers;
  }

  private createHandId(handedness: Handedness, handIndex: number, used: ReadonlySet<string>): HandId {
    const base = handedness === "Unknown" ? `unknown-${handIndex + 1}` : handedness.toLowerCase();
    return (used.has(base) ? `${base}-${handIndex + 1}` : base) as HandId;
  }

  private normalizeHandedness(value: string | undefined): Handedness {
    if (value === "Left" || value === "Right") return value;
    return "Unknown";
  }
}
