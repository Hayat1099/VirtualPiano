import type { GestureEvent, NoteOffEvent, NoteOnEvent } from "./events";
import type { VirtualKey } from "./KeyboardLayout";
import { createFingerVoiceId, type FingerId, type HandId } from "../tracking/fingers";

export type FingerState =
  | "NO_TRACKING"
  | "RELAXED"
  | "CURLING"
  | "ABOVE_KEYBOARD"
  | "HOVERING"
  | "MOVING_DOWN"
  | "PRESSED"
  | "RELEASING"
  | "COOLDOWN";

export interface GestureSettings {
  interactionMode?: "tap" | "hover" | "curl";
  activationLineY: number;
  releaseLineY: number;
  minimumTapVelocity: number;
  maximumTapVelocity: number;
  minimumReleaseVelocity: number;
  cooldownMs: number;
  trackingConfidenceThreshold: number;
  minimumMusicalVelocity: number;
  maximumMusicalVelocity: number;
  curlPressThreshold?: number;
  curlReleaseThreshold?: number;
  thumbCurlPressThreshold?: number;
  thumbCurlReleaseThreshold?: number;
  curlStableFrames?: number;
}

export interface FingerInteractionFrame {
  detected: boolean;
  confidence: number;
  y: number;
  velocityY: number;
  downwardVelocity: number;
  hoveredKeyIndex: number | null;
  assignedKeyIndex?: number | null;
  curlScore?: number;
  timestamp: number;
}

const NO_EVENTS: readonly GestureEvent[] = Object.freeze([]);

export class FingerStateMachine {
  private currentState: FingerState = "NO_TRACKING";
  private currentActiveKeyIndex: number | null = null;
  private previousY: number | null = null;
  private cooldownUntil = 0;
  private currentNoteVelocity = 0;
  private curlPressFrames = 0;
  private curlReleaseFrames = 0;

  public constructor(
    public readonly handId: HandId,
    public readonly fingerId: FingerId,
    private readonly settings: Readonly<GestureSettings>,
    private readonly keys: readonly VirtualKey[],
  ) {
    this.validateSettings(settings);
  }

  public get state(): FingerState {
    return this.currentState;
  }

  public get activeKeyIndex(): number | null {
    return this.currentActiveKeyIndex;
  }

  public get noteVelocity(): number {
    return this.currentNoteVelocity;
  }

  public update(frame: Readonly<FingerInteractionFrame>): readonly GestureEvent[] {
    if (!frame.detected || frame.confidence < this.settings.trackingConfidenceThreshold) {
      return this.loseTracking(frame.timestamp);
    }

    if (this.settings.interactionMode === "hover") return this.updateHover(frame);
    if (this.settings.interactionMode === "curl") return this.updateCurl(frame);

    if (this.previousY === null) {
      this.previousY = frame.y;
      this.currentState = frame.hoveredKeyIndex === null ? "ABOVE_KEYBOARD" : "HOVERING";
      return NO_EVENTS;
    }

    const crossedActivation = this.previousY < this.settings.activationLineY
      && frame.y >= this.settings.activationLineY;
    const crossedRelease = this.previousY > this.settings.releaseLineY
      && frame.y <= this.settings.releaseLineY;
    let events: readonly GestureEvent[] = NO_EVENTS;

    switch (this.currentState) {
      case "NO_TRACKING":
        this.currentState = frame.hoveredKeyIndex === null ? "ABOVE_KEYBOARD" : "HOVERING";
        break;
      case "ABOVE_KEYBOARD":
        if (frame.hoveredKeyIndex !== null) this.currentState = "HOVERING";
        break;
      case "HOVERING":
        if (frame.hoveredKeyIndex === null) {
          this.currentState = "ABOVE_KEYBOARD";
        } else if (frame.timestamp < this.cooldownUntil) {
          this.currentState = "COOLDOWN";
        } else if (
          frame.downwardVelocity >= this.settings.minimumTapVelocity
          && this.previousY < this.settings.activationLineY
        ) {
          this.currentState = "MOVING_DOWN";
          if (crossedActivation) events = this.press(frame.hoveredKeyIndex, frame.downwardVelocity, frame.timestamp);
        }
        break;
      case "MOVING_DOWN":
        if (frame.hoveredKeyIndex === null) {
          this.currentState = "ABOVE_KEYBOARD";
        } else if (crossedActivation && frame.downwardVelocity >= this.settings.minimumTapVelocity) {
          events = this.press(frame.hoveredKeyIndex, frame.downwardVelocity, frame.timestamp);
        } else if (frame.velocityY <= 0) {
          this.currentState = "HOVERING";
        }
        break;
      case "PRESSED":
        if (crossedRelease || frame.velocityY <= -this.settings.minimumReleaseVelocity) {
          events = this.release(frame.timestamp);
        }
        break;
      case "RELEASING":
        this.currentState = "COOLDOWN";
        break;
      case "COOLDOWN":
        if (frame.timestamp >= this.cooldownUntil) {
          this.currentState = frame.hoveredKeyIndex === null ? "ABOVE_KEYBOARD" : "HOVERING";
        }
        break;
    }

    this.previousY = frame.y;
    return events;
  }

  public reset(): void {
    this.currentState = "NO_TRACKING";
    this.currentActiveKeyIndex = null;
    this.previousY = null;
    this.cooldownUntil = 0;
    this.currentNoteVelocity = 0;
    this.curlPressFrames = 0;
    this.curlReleaseFrames = 0;
  }

  private updateCurl(frame: Readonly<FingerInteractionFrame>): readonly GestureEvent[] {
    const assignedKeyIndex = frame.assignedKeyIndex ?? null;
    const curlScore = Math.max(0, Math.min(1, frame.curlScore ?? 0));
    const pressThreshold = this.fingerId === "thumb"
      ? this.settings.thumbCurlPressThreshold ?? 0.45
      : this.settings.curlPressThreshold ?? 0.55;
    const releaseThreshold = this.fingerId === "thumb"
      ? this.settings.thumbCurlReleaseThreshold ?? 0.24
      : this.settings.curlReleaseThreshold ?? 0.32;
    const stableFrames = this.settings.curlStableFrames ?? 2;

    if (assignedKeyIndex === null) {
      this.curlPressFrames = 0;
      this.curlReleaseFrames = 0;
      if (this.currentActiveKeyIndex !== null) return this.release(frame.timestamp);
      this.currentState = "RELAXED";
      return NO_EVENTS;
    }

    if (this.currentActiveKeyIndex === null) {
      this.curlReleaseFrames = 0;
      if (curlScore < pressThreshold || frame.timestamp < this.cooldownUntil) {
        this.curlPressFrames = 0;
        this.currentState = "RELAXED";
        return NO_EVENTS;
      }
      this.curlPressFrames += 1;
      this.currentState = "CURLING";
      if (this.curlPressFrames < stableFrames) return NO_EVENTS;
      this.curlPressFrames = 0;
      const speed = this.settings.minimumTapVelocity
        + curlScore * (this.settings.maximumTapVelocity - this.settings.minimumTapVelocity);
      return this.press(assignedKeyIndex, speed, frame.timestamp);
    }

    if (this.currentActiveKeyIndex !== assignedKeyIndex) {
      this.curlPressFrames = 0;
      this.curlReleaseFrames = 0;
      return this.release(frame.timestamp);
    }

    if (curlScore > releaseThreshold) {
      this.curlReleaseFrames = 0;
      this.currentState = "PRESSED";
      return NO_EVENTS;
    }

    this.curlReleaseFrames += 1;
    this.currentState = "RELEASING";
    if (this.curlReleaseFrames < stableFrames) return NO_EVENTS;
    this.curlReleaseFrames = 0;
    return this.release(frame.timestamp);
  }

  private updateHover(frame: Readonly<FingerInteractionFrame>): readonly GestureEvent[] {
    this.previousY = frame.y;
    const hoveredKeyIndex = frame.hoveredKeyIndex;
    const activeKeyIndex = this.currentActiveKeyIndex;

    if (activeKeyIndex === null) {
      if (hoveredKeyIndex === null) {
        this.currentState = "ABOVE_KEYBOARD";
        this.currentNoteVelocity = 0;
        return NO_EVENTS;
      }
      return this.press(
        hoveredKeyIndex,
        Math.max(this.settings.minimumTapVelocity, frame.downwardVelocity),
        frame.timestamp,
      );
    }

    if (hoveredKeyIndex === activeKeyIndex) {
      this.currentState = "PRESSED";
      return NO_EVENTS;
    }

    const events: GestureEvent[] = [...this.release(frame.timestamp)];
    if (hoveredKeyIndex === null) {
      this.currentState = "ABOVE_KEYBOARD";
      this.currentNoteVelocity = 0;
      return events;
    }

    events.push(...this.press(
      hoveredKeyIndex,
      Math.max(this.settings.minimumTapVelocity, frame.downwardVelocity),
      frame.timestamp,
    ));
    return events;
  }

  private press(keyIndex: number, speed: number, timestamp: number): readonly NoteOnEvent[] {
    const key = this.keys[keyIndex];
    if (!key) {
      this.currentState = "HOVERING";
      return [];
    }
    this.currentActiveKeyIndex = keyIndex;
    this.currentNoteVelocity = this.normalizeVelocity(speed);
    this.currentState = "PRESSED";
    return [{
      type: "note-on",
      handId: this.handId,
      fingerId: this.fingerId,
      voiceId: createFingerVoiceId(this.handId, this.fingerId),
      keyIndex,
      midiNote: key.midiNote,
      frequency: key.frequency,
      velocity: this.currentNoteVelocity,
      timestamp,
    }];
  }

  private release(timestamp: number): readonly NoteOffEvent[] {
    const keyIndex = this.currentActiveKeyIndex;
    if (keyIndex === null) return [];
    const key = this.keys[keyIndex];
    this.currentActiveKeyIndex = null;
    this.currentState = "RELEASING";
    this.cooldownUntil = timestamp + this.settings.cooldownMs;
    if (!key) return [];
    return [{
      type: "note-off",
      handId: this.handId,
      fingerId: this.fingerId,
      voiceId: createFingerVoiceId(this.handId, this.fingerId),
      keyIndex,
      midiNote: key.midiNote,
      timestamp,
    }];
  }

  private loseTracking(timestamp: number): readonly GestureEvent[] {
    const events = this.currentActiveKeyIndex === null ? NO_EVENTS : this.release(timestamp);
    this.currentState = "NO_TRACKING";
    this.currentActiveKeyIndex = null;
    this.previousY = null;
    this.currentNoteVelocity = 0;
    this.curlPressFrames = 0;
    this.curlReleaseFrames = 0;
    return events;
  }

  private normalizeVelocity(speed: number): number {
    const range = this.settings.maximumTapVelocity - this.settings.minimumTapVelocity;
    const normalized = Math.max(0, Math.min(1, (speed - this.settings.minimumTapVelocity) / range));
    return this.settings.minimumMusicalVelocity
      + normalized * (this.settings.maximumMusicalVelocity - this.settings.minimumMusicalVelocity);
  }

  private validateSettings(settings: Readonly<GestureSettings>): void {
    if (settings.releaseLineY >= settings.activationLineY) {
      throw new RangeError("The release line must be above the activation line.");
    }
    if (settings.minimumTapVelocity <= 0 || settings.maximumTapVelocity <= settings.minimumTapVelocity) {
      throw new RangeError("Tap velocity thresholds are invalid.");
    }
    if (settings.minimumReleaseVelocity <= 0 || settings.cooldownMs < 0) {
      throw new RangeError("Release velocity and cooldown must be non-negative.");
    }
    if (settings.trackingConfidenceThreshold < 0 || settings.trackingConfidenceThreshold > 1) {
      throw new RangeError("Tracking confidence threshold must be between 0 and 1.");
    }
    if (
      settings.minimumMusicalVelocity < 0
      || settings.maximumMusicalVelocity > 1
      || settings.minimumMusicalVelocity >= settings.maximumMusicalVelocity
    ) {
      throw new RangeError("Musical velocity bounds must be ordered within 0–1.");
    }
    if (settings.interactionMode === "curl") {
      const pressThreshold = settings.curlPressThreshold ?? 0.55;
      const releaseThreshold = settings.curlReleaseThreshold ?? 0.32;
      const thumbPressThreshold = settings.thumbCurlPressThreshold ?? 0.45;
      const thumbReleaseThreshold = settings.thumbCurlReleaseThreshold ?? 0.24;
      const stableFrames = settings.curlStableFrames ?? 2;
      if (releaseThreshold < 0 || pressThreshold > 1 || releaseThreshold >= pressThreshold) {
        throw new RangeError("Curl release threshold must be below the press threshold within 0–1.");
      }
      if (thumbReleaseThreshold < 0 || thumbPressThreshold > 1 || thumbReleaseThreshold >= thumbPressThreshold) {
        throw new RangeError("Thumb curl release threshold must be below the press threshold within 0–1.");
      }
      if (!Number.isInteger(stableFrames) || stableFrames < 1) {
        throw new RangeError("Curl stabilization must be at least one frame.");
      }
    }
  }
}
