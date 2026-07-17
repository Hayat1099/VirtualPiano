import { beforeEach, describe, expect, it } from "vitest";
import { createFingerVoiceId, type FingerId, type HandId } from "../tracking/fingers";
import { KeyboardLayout } from "./KeyboardLayout";
import { PolyphonicGestureEngine, type FingerGestureInput } from "./PolyphonicGestureEngine";

const settings = {
  activationLineY: 0.72,
  releaseLineY: 0.66,
  minimumTapVelocity: 0.45,
  maximumTapVelocity: 1.8,
  minimumReleaseVelocity: 0.25,
  cooldownMs: 120,
  trackingConfidenceThreshold: 0.55,
  minimumMusicalVelocity: 0.2,
  maximumMusicalVelocity: 1,
} as const;

let engine: PolyphonicGestureEngine;

function input(
  fingerId: FingerId,
  keyIndex: number,
  timestamp: number,
  y: number,
  velocityY = 0,
  handId: HandId = "right",
): FingerGestureInput {
  return {
    handId,
    fingerId,
    voiceId: createFingerVoiceId(handId, fingerId),
    detected: true,
    confidence: 0.95,
    y,
    velocityY,
    downwardVelocity: Math.max(0, velocityY),
    hoveredKeyIndex: keyIndex,
    timestamp,
  };
}

function chordFrame(timestamp: number, y: number, velocityY = 0): readonly FingerGestureInput[] {
  return [
    input("index", 0, timestamp, y, velocityY),
    input("middle", 2, timestamp, y, velocityY),
    input("ring", 4, timestamp, y, velocityY),
  ];
}

beforeEach(() => {
  const keyboard = new KeyboardLayout({ width: 0.9, height: 0.34, bottomMargin: 0.035 });
  engine = new PolyphonicGestureEngine(settings, keyboard.keys);
});

describe("PolyphonicGestureEngine", () => {
  it("presses multiple fingers on different keys in the same frame", () => {
    engine.update(chordFrame(0, 0.62), 0);
    engine.update(chordFrame(20, 0.69, 0.8), 20);
    const events = engine.update(chordFrame(40, 0.73, 0.8), 40);

    expect(events).toHaveLength(3);
    expect(events.map((event) => [event.type, event.fingerId, event.keyIndex])).toEqual([
      ["note-on", "index", 0],
      ["note-on", "middle", 2],
      ["note-on", "ring", 4],
    ]);
    expect(engine.activeKeyIndices).toEqual([0, 2, 4]);
  });

  it("releases one finger without releasing the other active voices", () => {
    engine.update(chordFrame(0, 0.62), 0);
    engine.update(chordFrame(20, 0.69, 0.8), 20);
    engine.update(chordFrame(40, 0.73, 0.8), 40);

    const events = engine.update([
      input("index", 0, 60, 0.65, -0.4),
      input("middle", 2, 60, 0.74),
      input("ring", 4, 60, 0.74),
    ], 60);

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: "note-off", handId: "right", fingerId: "index", voiceId: "right:index" });
    expect(engine.activeKeyIndices).toEqual([2, 4]);
  });

  it("keeps same-key fingers as independent voices", () => {
    const pair = (timestamp: number, y: number, velocityY = 0): readonly FingerGestureInput[] => [
      input("index", 3, timestamp, y, velocityY),
      input("middle", 3, timestamp, y, velocityY),
    ];
    engine.update(pair(0, 0.62), 0);
    engine.update(pair(20, 0.69, 0.8), 20);
    const events = engine.update(pair(40, 0.73, 0.8), 40);

    expect(events.map((event) => event.voiceId)).toEqual(["right:index", "right:middle"]);
    expect(engine.activeKeyIndices).toEqual([3, 3]);

    engine.update([
      input("index", 3, 60, 0.65, -0.4),
      input("middle", 3, 60, 0.74),
    ], 60);
    expect(engine.activeKeyIndices).toEqual([3]);
  });

  it("plays and releases fingers from both hands independently", () => {
    const bothHands = (timestamp: number, y: number, velocityY = 0): readonly FingerGestureInput[] => [
      input("index", 1, timestamp, y, velocityY, "left"),
      input("index", 6, timestamp, y, velocityY, "right"),
    ];
    engine.update(bothHands(0, 0.62), 0);
    engine.update(bothHands(20, 0.69, 0.8), 20);
    const onEvents = engine.update(bothHands(40, 0.73, 0.8), 40);

    expect(onEvents.map((event) => event.voiceId)).toEqual(["left:index", "right:index"]);
    expect(engine.activeKeyIndices).toEqual([1, 6]);

    const offEvents = engine.update([
      input("index", 1, 60, 0.65, -0.4, "left"),
      input("index", 6, 60, 0.74, 0, "right"),
    ], 60);
    expect(offEvents).toHaveLength(1);
    expect(offEvents[0]).toMatchObject({ type: "note-off", voiceId: "left:index" });
    expect(engine.activeKeyIndices).toEqual([6]);
  });

  it("releases every voice belonging to a hand when that hand disappears", () => {
    engine.update([
      input("index", 0, 0, 0.62, 0, "left"),
      input("middle", 2, 0, 0.62, 0, "left"),
      input("index", 5, 0, 0.62, 0, "right"),
    ], 0);
    engine.update([
      input("index", 0, 20, 0.69, 0.8, "left"),
      input("middle", 2, 20, 0.69, 0.8, "left"),
      input("index", 5, 20, 0.69, 0.8, "right"),
    ], 20);
    engine.update([
      input("index", 0, 40, 0.73, 0.8, "left"),
      input("middle", 2, 40, 0.73, 0.8, "left"),
      input("index", 5, 40, 0.73, 0.8, "right"),
    ], 40);

    const events = engine.update([input("index", 5, 60, 0.74, 0, "right")], 60);
    expect(events.map((event) => event.voiceId)).toEqual(["left:index", "left:middle"]);
    expect(engine.activeKeyIndices).toEqual([5]);
  });
});

describe("PolyphonicGestureEngine hover mode", () => {
  it("presses both hands immediately and releases only the missing hand", () => {
    const keyboard = new KeyboardLayout({ width: 0.9, height: 0.34, bottomMargin: 0.035 });
    const hoverEngine = new PolyphonicGestureEngine({ ...settings, interactionMode: "hover" }, keyboard.keys);
    const onEvents = hoverEngine.update([
      input("index", 1, 10, 0.7, 0, "left"),
      input("index", 6, 10, 0.7, 0, "right"),
    ], 10);
    expect(onEvents.map((event) => event.voiceId)).toEqual(["left:index", "right:index"]);
    expect(hoverEngine.activeKeyIndices).toEqual([1, 6]);

    const offEvents = hoverEngine.update([input("index", 6, 30, 0.7, 0, "right")], 30);
    expect(offEvents).toHaveLength(1);
    expect(offEvents[0]).toMatchObject({ type: "note-off", voiceId: "left:index" });
    expect(hoverEngine.activeKeyIndices).toEqual([6]);
  });
});

describe("PolyphonicGestureEngine curl mode", () => {
  it("plays curled fingers from both hands as independent assigned notes", () => {
    const keyboard = new KeyboardLayout({ width: 0.92, height: 0.16, bottomMargin: 0.025 });
    const curlEngine = new PolyphonicGestureEngine({
      ...settings,
      interactionMode: "curl",
      curlPressThreshold: 0.55,
      curlReleaseThreshold: 0.32,
      curlStableFrames: 2,
    }, keyboard.keys);
    const curlInput = (handId: HandId, fingerId: FingerId, keyIndex: number, timestamp: number, curlScore: number): FingerGestureInput => ({
      ...input(fingerId, keyIndex, timestamp, 0.5, 0, handId),
      hoveredKeyIndex: null,
      assignedKeyIndex: keyIndex,
      curlScore,
    });
    curlEngine.update([
      curlInput("left", "pinky", 0, 10, 0.7),
      curlInput("right", "index", 6, 10, 0.7),
    ], 10);
    const events = curlEngine.update([
      curlInput("left", "pinky", 0, 30, 0.72),
      curlInput("right", "index", 6, 30, 0.75),
    ], 30);
    expect(events.map((event) => [event.voiceId, event.keyIndex])).toEqual([
      ["left:pinky", 0],
      ["right:index", 6],
    ]);
  });
});
