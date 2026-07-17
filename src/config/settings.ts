export interface TrackingSettings {
  maxHands: number;
  minHandDetectionConfidence: number;
  minHandPresenceConfidence: number;
  minTrackingConfidence: number;
}

export const TRACKING_SETTINGS: Readonly<TrackingSettings> = Object.freeze({
  maxHands: 2,
  minHandDetectionConfidence: 0.55,
  minHandPresenceConfidence: 0.55,
  minTrackingConfidence: 0.55,
});

export const CAMERA_CONSTRAINTS: Readonly<MediaTrackConstraints> = Object.freeze({
  width: { ideal: 1280 },
  height: { ideal: 720 },
  frameRate: { ideal: 30, max: 60 },
  facingMode: { ideal: "user" },
});

// BASE_URL is "/" locally and "/airkeys/" in the GitHub Pages build (see
// vite.config.ts), so these stay correct in both environments.
export const HAND_LANDMARKER_MODEL_PATH = `${import.meta.env.BASE_URL}models/hand_landmarker.task`;
export const MEDIAPIPE_WASM_PATH = `${import.meta.env.BASE_URL}wasm`;

export const KEYBOARD_SETTINGS = Object.freeze({
  width: 0.92,
  height: 0.16,
  bottomMargin: 0.025,
  hoverApproachDistance: 0.1,
});

export const SMOOTHING_SETTINGS = Object.freeze({
  positionSmoothing: 0.35,
  velocitySmoothing: 0.2,
  maximumPositionJump: 0.2,
});

export const GESTURE_SETTINGS = Object.freeze({
  interactionMode: "curl" as const,
  activationLineY: 0.72,
  releaseLineY: 0.66,
  minimumTapVelocity: 0.45,
  maximumTapVelocity: 1.8,
  minimumReleaseVelocity: 0.25,
  cooldownMs: 120,
  trackingConfidenceThreshold: 0.55,
  minimumMusicalVelocity: 0.2,
  maximumMusicalVelocity: 1,
  trackingLossTimeoutMs: 300,
  curlPressThreshold: 0.55,
  curlReleaseThreshold: 0.32,
  thumbCurlPressThreshold: 0.45,
  thumbCurlReleaseThreshold: 0.24,
  curlStableFrames: 2,
});

export interface AudioSettings {
  masterVolume: number;
  panicRelease: number;
  minimumVoiceGain: number;
  maximumVoiceGain: number;
  minimumFilterFrequency: number;
  maximumFilterFrequency: number;
}

export const AUDIO_SETTINGS: Readonly<AudioSettings> = Object.freeze({
  masterVolume: 0.42,
  panicRelease: 0.025,
  minimumVoiceGain: 0.04,
  maximumVoiceGain: 0.16,
  minimumFilterFrequency: 900,
  maximumFilterFrequency: 5200,
});
