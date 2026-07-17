import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import { describe, expect, it } from "vitest";
import { LandmarkSmoother } from "./LandmarkSmoother";
import type { TrackedFinger } from "./types";

const landmarks = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 })) as NormalizedLandmark[];

function tracked(timestamp: number): TrackedFinger {
  return {
    detected: true,
    handId: "right",
    fingerId: "index",
    voiceId: "right:index",
    landmarkIndex: 8,
    rawX: 0,
    rawY: 0,
    rawZ: 0,
    sourceX: 0,
    handedness: "Right",
    confidence: 0.95,
    timestamp,
    landmarks,
    inferenceTimeMs: 1,
  };
}

describe("LandmarkSmoother", () => {
  it("smooths position and produces positive downward velocity", () => {
    const smoother = new LandmarkSmoother({
      positionSmoothing: 0.35,
      velocitySmoothing: 0.2,
      maximumPositionJump: 0.2,
    });
    const first = smoother.update(tracked(1000), { x: 0.5, y: 0.5 });
    const second = smoother.update(tracked(1100), { x: 0.5, y: 0.6 });
    expect(first.downwardVelocity).toBe(0);
    expect(second.smoothY).toBeCloseTo(0.535);
    expect(second.velocityY).toBeCloseTo(0.07);
    expect(second.downwardVelocity).toBeCloseTo(0.07);
  });

  it("sets downward velocity to zero for upward movement", () => {
    const smoother = new LandmarkSmoother({
      positionSmoothing: 1,
      velocitySmoothing: 1,
      maximumPositionJump: 0.5,
    });
    smoother.update(tracked(1000), { x: 0.5, y: 0.6 });
    const result = smoother.update(tracked(1100), { x: 0.5, y: 0.5 });
    expect(result.velocityY).toBeCloseTo(-1);
    expect(result.downwardVelocity).toBe(0);
  });

  it("calculates velocity from elapsed time", () => {
    const settings = { positionSmoothing: 1, velocitySmoothing: 1, maximumPositionJump: 0.5 };
    const fastInterval = new LandmarkSmoother(settings);
    const slowInterval = new LandmarkSmoother(settings);
    fastInterval.update(tracked(1000), { x: 0.5, y: 0.5 });
    slowInterval.update(tracked(1000), { x: 0.5, y: 0.5 });
    const fast = fastInterval.update(tracked(1050), { x: 0.5, y: 0.6 });
    const slow = slowInterval.update(tracked(1100), { x: 0.5, y: 0.6 });
    expect(fast.downwardVelocity).toBeCloseTo(2);
    expect(slow.downwardVelocity).toBeCloseTo(1);
  });

  it("rejects a single position jump and accepts a confirmed relocation without velocity", () => {
    const smoother = new LandmarkSmoother({
      positionSmoothing: 0.35,
      velocitySmoothing: 0.2,
      maximumPositionJump: 0.2,
    });
    smoother.update(tracked(1000), { x: 0.2, y: 0.2 });
    const rejected = smoother.update(tracked(1033), { x: 0.8, y: 0.8 });
    const confirmed = smoother.update(tracked(1066), { x: 0.81, y: 0.79 });
    expect(rejected.smoothX).toBeCloseTo(0.2);
    expect(rejected.smoothY).toBeCloseTo(0.2);
    expect(rejected.downwardVelocity).toBe(0);
    expect(confirmed.smoothX).toBeCloseTo(0.81);
    expect(confirmed.smoothY).toBeCloseTo(0.79);
    expect(confirmed.downwardVelocity).toBe(0);
  });

  it("accepts a new position immediately after reset", () => {
    const smoother = new LandmarkSmoother({
      positionSmoothing: 0.35,
      velocitySmoothing: 0.2,
      maximumPositionJump: 0.2,
    });
    smoother.update(tracked(1000), { x: 0.1, y: 0.1 });
    smoother.reset();
    const result = smoother.update(tracked(1100), { x: 0.9, y: 0.9 });
    expect(result.smoothX).toBeCloseTo(0.9);
    expect(result.smoothY).toBeCloseTo(0.9);
    expect(result.velocityY).toBe(0);
  });
});
