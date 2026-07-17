import type { ProcessedFinger, TrackedFinger } from "./types";

export interface LandmarkSmootherSettings {
  positionSmoothing: number;
  velocitySmoothing: number;
  maximumPositionJump: number;
}

export interface NormalizedPoint {
  x: number;
  y: number;
}

export class LandmarkSmoother {
  private previous: ProcessedFinger | null = null;
  private acceptedRawX = 0;
  private acceptedRawY = 0;
  private pendingJumpX: number | null = null;
  private pendingJumpY: number | null = null;

  public constructor(private readonly settings: Readonly<LandmarkSmootherSettings>) {
    this.validateSettings(settings);
  }

  public update(finger: TrackedFinger, point: Readonly<NormalizedPoint>): ProcessedFinger {
    const rawX = point.x;
    const rawY = point.y;
    if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) {
      throw new RangeError("Fingertip coordinates must be finite.");
    }

    if (!this.previous) return this.initialize(finger, rawX, rawY);

    const jumpDistance = Math.hypot(rawX - this.acceptedRawX, rawY - this.acceptedRawY);
    if (jumpDistance > this.settings.maximumPositionJump) {
      const pendingIsConfirmed = this.pendingJumpX !== null
        && this.pendingJumpY !== null
        && Math.hypot(rawX - this.pendingJumpX, rawY - this.pendingJumpY) <= this.settings.maximumPositionJump * 0.5;

      if (pendingIsConfirmed) {
        this.pendingJumpX = null;
        this.pendingJumpY = null;
        return this.reinitializeAt(finger, rawX, rawY);
      }

      this.pendingJumpX = rawX;
      this.pendingJumpY = rawY;
      const rejected: ProcessedFinger = {
        detected: true,
        handId: finger.handId,
        fingerId: finger.fingerId,
        voiceId: finger.voiceId,
        rawX,
        rawY,
        smoothX: this.previous.smoothX,
        smoothY: this.previous.smoothY,
        velocityX: 0,
        velocityY: 0,
        downwardVelocity: 0,
        confidence: finger.confidence,
        timestamp: finger.timestamp,
      };
      this.previous = rejected;
      return rejected;
    }

    this.pendingJumpX = null;
    this.pendingJumpY = null;
    const deltaSeconds = (finger.timestamp - this.previous.timestamp) / 1000;
    if (deltaSeconds <= 0 || deltaSeconds > 0.3) {
      return this.reinitializeAt(finger, rawX, rawY);
    }

    const positionAlpha = this.settings.positionSmoothing;
    const velocityAlpha = this.settings.velocitySmoothing;
    const smoothX = this.previous.smoothX + (rawX - this.previous.smoothX) * positionAlpha;
    const smoothY = this.previous.smoothY + (rawY - this.previous.smoothY) * positionAlpha;
    const instantaneousVelocityX = (smoothX - this.previous.smoothX) / deltaSeconds;
    const instantaneousVelocityY = (smoothY - this.previous.smoothY) / deltaSeconds;
    const velocityX = this.previous.velocityX + (instantaneousVelocityX - this.previous.velocityX) * velocityAlpha;
    const velocityY = this.previous.velocityY + (instantaneousVelocityY - this.previous.velocityY) * velocityAlpha;

    const processed: ProcessedFinger = {
      detected: true,
      handId: finger.handId,
      fingerId: finger.fingerId,
      voiceId: finger.voiceId,
      rawX,
      rawY,
      smoothX,
      smoothY,
      velocityX,
      velocityY,
      downwardVelocity: Math.max(0, velocityY),
      confidence: finger.confidence,
      timestamp: finger.timestamp,
    };
    this.acceptedRawX = rawX;
    this.acceptedRawY = rawY;
    this.previous = processed;
    return processed;
  }

  public reset(): void {
    this.previous = null;
    this.pendingJumpX = null;
    this.pendingJumpY = null;
  }

  private initialize(finger: TrackedFinger, rawX: number, rawY: number): ProcessedFinger {
    this.acceptedRawX = rawX;
    this.acceptedRawY = rawY;
    return this.reinitializeAt(finger, rawX, rawY);
  }

  private reinitializeAt(finger: TrackedFinger, rawX: number, rawY: number): ProcessedFinger {
    const processed: ProcessedFinger = {
      detected: true,
      handId: finger.handId,
      fingerId: finger.fingerId,
      voiceId: finger.voiceId,
      rawX,
      rawY,
      smoothX: rawX,
      smoothY: rawY,
      velocityX: 0,
      velocityY: 0,
      downwardVelocity: 0,
      confidence: finger.confidence,
      timestamp: finger.timestamp,
    };
    this.acceptedRawX = rawX;
    this.acceptedRawY = rawY;
    this.previous = processed;
    return processed;
  }

  private validateSettings(settings: Readonly<LandmarkSmootherSettings>): void {
    for (const [name, value] of [
      ["positionSmoothing", settings.positionSmoothing],
      ["velocitySmoothing", settings.velocitySmoothing],
    ] as const) {
      if (!Number.isFinite(value) || value <= 0 || value > 1) {
        throw new RangeError(`${name} must be greater than 0 and no more than 1.`);
      }
    }
    if (!Number.isFinite(settings.maximumPositionJump) || settings.maximumPositionJump <= 0) {
      throw new RangeError("maximumPositionJump must be greater than 0.");
    }
  }
}
