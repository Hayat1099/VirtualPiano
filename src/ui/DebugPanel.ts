import type { FingerState } from "../interaction/FingerStateMachine";
import type { AppState } from "../state/AppState";
import { fingerDefinition, handShortLabel } from "../tracking/fingers";

function requiredElement<T extends HTMLElement>(id: string): T {
  const element = document.querySelector<T>(`#${id}`);
  if (!element) throw new Error(`Missing required UI element #${id}`);
  return element;
}

const STATE_ABBREVIATIONS: Record<FingerState, string> = {
  NO_TRACKING: "N",
  RELAXED: "O",
  CURLING: "K",
  ABOVE_KEYBOARD: "A",
  HOVERING: "H",
  MOVING_DOWN: "D",
  PRESSED: "P",
  RELEASING: "R",
  COOLDOWN: "C",
};

export class DebugPanel {
  private readonly fields = {
    detected: requiredElement<HTMLElement>("debug-detected"),
    handedness: requiredElement<HTMLElement>("debug-handedness"),
    rawX: requiredElement<HTMLElement>("debug-raw-x"),
    rawY: requiredElement<HTMLElement>("debug-raw-y"),
    smoothX: requiredElement<HTMLElement>("debug-smooth-x"),
    smoothY: requiredElement<HTMLElement>("debug-smooth-y"),
    velocityX: requiredElement<HTMLElement>("debug-velocity-x"),
    velocityY: requiredElement<HTMLElement>("debug-velocity-y"),
    downwardVelocity: requiredElement<HTMLElement>("debug-downward-velocity"),
    confidence: requiredElement<HTMLElement>("debug-confidence"),
    state: requiredElement<HTMLElement>("debug-state"),
    hoveredKey: requiredElement<HTMLElement>("debug-hovered-key"),
    activeKey: requiredElement<HTMLElement>("debug-active-key"),
    noteVelocity: requiredElement<HTMLElement>("debug-note-velocity"),
    lastGesture: requiredElement<HTMLElement>("debug-last-gesture"),
    audioState: requiredElement<HTMLElement>("debug-audio-state"),
    activeVoices: requiredElement<HTMLElement>("debug-active-voices"),
    instrument: requiredElement<HTMLElement>("debug-instrument"),
    octave: requiredElement<HTMLElement>("debug-octave"),
    video: requiredElement<HTMLElement>("debug-video"),
    fps: requiredElement<HTMLElement>("debug-fps"),
    inference: requiredElement<HTMLElement>("debug-inference"),
    error: requiredElement<HTMLElement>("debug-error"),
  };

  public update(state: Readonly<AppState>, dimensions: { width: number; height: number }): void {
    const tracked = state.trackedFingers[0];
    const handCount = new Set(state.trackedFingers.map((finger) => finger.handId)).size;
    const indexFinger = state.processedFingers.find((finger) => finger.fingerId === "index")
      ?? state.processedFingers[0];
    this.fields.detected.textContent = handCount > 0 ? `${handCount} hands · ${state.trackedFingers.length} tips` : "No";
    this.fields.detected.dataset.active = String(state.trackedFingers.length > 0);
    this.fields.handedness.textContent = state.trackedFingers.length > 0
      ? [...new Set(state.trackedFingers.map((finger) => finger.handedness))].join(" + ")
      : "—";
    this.fields.rawX.textContent = indexFinger ? indexFinger.rawX.toFixed(3) : "—";
    this.fields.rawY.textContent = indexFinger ? indexFinger.rawY.toFixed(3) : "—";
    this.fields.smoothX.textContent = indexFinger ? indexFinger.smoothX.toFixed(3) : "—";
    this.fields.smoothY.textContent = indexFinger ? indexFinger.smoothY.toFixed(3) : "—";
    this.fields.velocityX.textContent = indexFinger ? indexFinger.velocityX.toFixed(3) : "—";
    this.fields.velocityY.textContent = indexFinger ? indexFinger.velocityY.toFixed(3) : "—";
    this.fields.downwardVelocity.textContent = indexFinger ? indexFinger.downwardVelocity.toFixed(3) : "—";
    this.fields.confidence.textContent = tracked ? `${Math.round(tracked.confidence * 100)}%` : "—";
    const stateLabels = state.processedFingers
      .map((finger) => `${handShortLabel(finger.handId)}-${fingerDefinition(finger.fingerId).shortLabel}:${STATE_ABBREVIATIONS[state.fingerStates[finger.voiceId] ?? "NO_TRACKING"]}`)
      .join(" ");
    this.fields.state.textContent = stateLabels || "No hands";
    this.fields.state.dataset.active = String(state.activeKeyIndices.length > 0);
    const curlScores = state.processedFingers
      .map((finger) => `${handShortLabel(finger.handId)}-${fingerDefinition(finger.fingerId).shortLabel}:${(finger.curlScore ?? 0).toFixed(2)}`);
    this.fields.hoveredKey.textContent = curlScores.length > 0 ? curlScores.join(" ") : "—";
    this.fields.activeKey.textContent = state.activeKeyIndices.length > 0 ? state.activeKeyIndices.join(", ") : "—";
    const velocities = state.processedFingers
      .filter((finger) => (state.noteVelocities[finger.voiceId] ?? 0) > 0)
      .map((finger) => `${handShortLabel(finger.handId)}-${fingerDefinition(finger.fingerId).shortLabel}:${(state.noteVelocities[finger.voiceId] ?? 0).toFixed(2)}`);
    this.fields.noteVelocity.textContent = velocities.length > 0 ? velocities.join(" ") : "—";
    this.fields.lastGesture.textContent = state.lastGesture;
    this.fields.audioState.textContent = state.audioState;
    this.fields.audioState.dataset.active = String(state.audioState === "running");
    this.fields.activeVoices.textContent = String(state.activeVoiceCount);
    this.fields.activeVoices.dataset.active = String(state.activeVoiceCount > 0);
    this.fields.instrument.textContent = state.instrumentId;
    this.fields.octave.textContent = state.octaveShift > 0 ? `+${state.octaveShift}` : String(state.octaveShift);
    this.fields.video.textContent = dimensions.width ? `${dimensions.width}×${dimensions.height}` : "—";
    this.fields.fps.textContent = state.fps ? state.fps.toFixed(0) : "—";
    this.fields.inference.textContent = state.inferenceTimeMs ? `${state.inferenceTimeMs.toFixed(1)} ms` : "—";
    this.fields.error.textContent = state.error ?? "None";
    this.fields.error.dataset.error = String(Boolean(state.error));
  }
}
