import { beforeEach, describe, expect, it } from "vitest";
import { FingerStateMachine, type FingerInteractionFrame } from "./FingerStateMachine";
import { KeyboardLayout } from "./KeyboardLayout";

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

let machine: FingerStateMachine;

function frame(overrides: Partial<FingerInteractionFrame> = {}): FingerInteractionFrame {
  return {
    detected: true,
    confidence: 0.95,
    y: 0.6,
    velocityY: 0,
    downwardVelocity: 0,
    hoveredKeyIndex: 0,
    timestamp: 0,
    ...overrides,
  };
}

function press(keyIndex = 0, speed = 0.8): void {
  machine.update(frame({ y: 0.62, hoveredKeyIndex: keyIndex, timestamp: 0 }));
  machine.update(frame({ y: 0.69, velocityY: speed, downwardVelocity: speed, hoveredKeyIndex: keyIndex, timestamp: 20 }));
  machine.update(frame({ y: 0.73, velocityY: speed, downwardVelocity: speed, hoveredKeyIndex: keyIndex, timestamp: 40 }));
}

beforeEach(() => {
  const keyboard = new KeyboardLayout({ width: 0.9, height: 0.34, bottomMargin: 0.035 });
  machine = new FingerStateMachine("right", "index", settings, keyboard.keys);
});

describe("FingerStateMachine", () => {
  it("allows hover without emitting a note", () => {
    expect(machine.update(frame({ y: 0.62, timestamp: 0 }))).toEqual([]);
    expect(machine.state).toBe("HOVERING");
    expect(machine.activeKeyIndex).toBeNull();
  });

  it("requires a downward activation-line crossing", () => {
    machine.update(frame({ y: 0.62, timestamp: 0 }));
    machine.update(frame({ y: 0.7, velocityY: 0.7, downwardVelocity: 0.7, timestamp: 20 }));
    expect(machine.state).toBe("MOVING_DOWN");
    const events = machine.update(frame({ y: 0.72, velocityY: 0.7, downwardVelocity: 0.7, timestamp: 40 }));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: "note-on", keyIndex: 0, midiNote: 60 });
    expect(machine.state).toBe("PRESSED");
  });

  it("does not trigger when crossing too slowly", () => {
    machine.update(frame({ y: 0.62, timestamp: 0 }));
    machine.update(frame({ y: 0.7, velocityY: 0.2, downwardVelocity: 0.2, timestamp: 20 }));
    const events = machine.update(frame({ y: 0.73, velocityY: 0.2, downwardVelocity: 0.2, timestamp: 40 }));
    expect(events).toEqual([]);
    expect(machine.activeKeyIndex).toBeNull();
  });

  it("locks the original key and never retriggers while held", () => {
    press(0);
    const events = machine.update(frame({
      y: 0.76,
      velocityY: 0.1,
      downwardVelocity: 0.1,
      hoveredKeyIndex: 6,
      timestamp: 60,
    }));
    expect(events).toEqual([]);
    expect(machine.activeKeyIndex).toBe(0);
    expect(machine.state).toBe("PRESSED");
  });

  it("emits note-off when crossing the release line upward", () => {
    press(2);
    const events = machine.update(frame({
      y: 0.66,
      velocityY: -0.1,
      downwardVelocity: 0,
      hoveredKeyIndex: 2,
      timestamp: 60,
    }));
    expect(events).toEqual([{
      type: "note-off",
      handId: "right",
      fingerId: "index",
      voiceId: "right:index",
      keyIndex: 2,
      midiNote: 64,
      timestamp: 60,
    }]);
    expect(machine.state).toBe("RELEASING");
    expect(machine.activeKeyIndex).toBeNull();
  });

  it("releases on strong upward movement before the release line", () => {
    press(3);
    const events = machine.update(frame({
      y: 0.7,
      velocityY: -0.3,
      downwardVelocity: 0,
      hoveredKeyIndex: 3,
      timestamp: 60,
    }));
    expect(events[0]).toMatchObject({ type: "note-off", keyIndex: 3 });
    expect(machine.state).toBe("RELEASING");
  });

  it("blocks retriggering until cooldown has elapsed", () => {
    press(0);
    machine.update(frame({ y: 0.65, velocityY: -0.4, downwardVelocity: 0, timestamp: 60 }));
    machine.update(frame({ y: 0.65, timestamp: 70 }));
    expect(machine.state).toBe("COOLDOWN");
    expect(machine.update(frame({ y: 0.73, velocityY: 1, downwardVelocity: 1, timestamp: 100 }))).toEqual([]);
    expect(machine.state).toBe("COOLDOWN");
    machine.update(frame({ y: 0.62, timestamp: 181 }));
    expect(machine.state).toBe("HOVERING");
    machine.update(frame({ y: 0.69, velocityY: 0.8, downwardVelocity: 0.8, timestamp: 200 }));
    const events = machine.update(frame({ y: 0.73, velocityY: 0.8, downwardVelocity: 0.8, timestamp: 220 }));
    expect(events[0]).toMatchObject({ type: "note-on", keyIndex: 0 });
  });

  it("maps slow and fast taps into the configured musical velocity range", () => {
    machine.update(frame({ y: 0.62, timestamp: 0 }));
    machine.update(frame({ y: 0.69, velocityY: 0.45, downwardVelocity: 0.45, timestamp: 20 }));
    const slow = machine.update(frame({ y: 0.73, velocityY: 0.45, downwardVelocity: 0.45, timestamp: 40 }));
    expect(slow[0]).toMatchObject({ type: "note-on", velocity: 0.2 });

    machine.reset();
    machine.update(frame({ y: 0.62, timestamp: 100 }));
    machine.update(frame({ y: 0.69, velocityY: 1.8, downwardVelocity: 1.8, timestamp: 120 }));
    const fast = machine.update(frame({ y: 0.73, velocityY: 1.8, downwardVelocity: 1.8, timestamp: 140 }));
    expect(fast[0]).toMatchObject({ type: "note-on", velocity: 1 });
  });

  it("releases the active note exactly once when tracking is lost", () => {
    press(4);
    const lost = machine.update(frame({ detected: false, confidence: 0, timestamp: 60 }));
    expect(lost).toEqual([{
      type: "note-off",
      handId: "right",
      fingerId: "index",
      voiceId: "right:index",
      keyIndex: 4,
      midiNote: 67,
      timestamp: 60,
    }]);
    expect(machine.state).toBe("NO_TRACKING");
    expect(machine.update(frame({ detected: false, confidence: 0, timestamp: 80 }))).toEqual([]);
  });

  it("treats low confidence as tracking loss", () => {
    press(5);
    const events = machine.update(frame({ confidence: 0.2, timestamp: 60 }));
    expect(events[0]).toMatchObject({ type: "note-off", keyIndex: 5 });
    expect(machine.state).toBe("NO_TRACKING");
  });
});

describe("FingerStateMachine hover mode", () => {
  beforeEach(() => {
    const keyboard = new KeyboardLayout({ width: 0.9, height: 0.34, bottomMargin: 0.035 });
    machine = new FingerStateMachine("right", "index", { ...settings, interactionMode: "hover" }, keyboard.keys);
  });

  it("presses immediately on the first frame over a key", () => {
    const events = machine.update(frame({ hoveredKeyIndex: 2, timestamp: 10 }));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: "note-on", keyIndex: 2, velocity: 0.2 });
    expect(machine.state).toBe("PRESSED");
  });

  it("does not retrigger while staying over the same key", () => {
    machine.update(frame({ hoveredKeyIndex: 2, timestamp: 10 }));
    expect(machine.update(frame({ hoveredKeyIndex: 2, timestamp: 30 }))).toEqual([]);
    expect(machine.activeKeyIndex).toBe(2);
  });

  it("releases the old note and presses the new note when sliding between keys", () => {
    machine.update(frame({ hoveredKeyIndex: 1, timestamp: 10 }));
    const events = machine.update(frame({ hoveredKeyIndex: 4, timestamp: 30 }));
    expect(events.map((event) => [event.type, event.keyIndex])).toEqual([
      ["note-off", 1],
      ["note-on", 4],
    ]);
    expect(machine.activeKeyIndex).toBe(4);
  });

  it("releases immediately when leaving the keyboard", () => {
    machine.update(frame({ hoveredKeyIndex: 6, timestamp: 10 }));
    const events = machine.update(frame({ hoveredKeyIndex: null, timestamp: 30 }));
    expect(events[0]).toMatchObject({ type: "note-off", keyIndex: 6 });
    expect(machine.state).toBe("ABOVE_KEYBOARD");
    expect(machine.activeKeyIndex).toBeNull();
  });
});

describe("FingerStateMachine curl mode", () => {
  beforeEach(() => {
    const keyboard = new KeyboardLayout({ width: 0.92, height: 0.16, bottomMargin: 0.025 });
    machine = new FingerStateMachine("left", "pinky", {
      ...settings,
      interactionMode: "curl",
      curlPressThreshold: 0.55,
      curlReleaseThreshold: 0.32,
      curlStableFrames: 2,
    }, keyboard.keys);
  });

  it("plays the assigned note after two curled frames", () => {
    expect(machine.update(frame({ assignedKeyIndex: 0, curlScore: 0.7, timestamp: 10 }))).toEqual([]);
    expect(machine.state).toBe("CURLING");
    const events = machine.update(frame({ assignedKeyIndex: 0, curlScore: 0.72, timestamp: 30 }));
    expect(events[0]).toMatchObject({ type: "note-on", handId: "left", fingerId: "pinky", keyIndex: 0, midiNote: 60 });
    expect(machine.state).toBe("PRESSED");
  });

  it("does not retrigger while the finger remains curled", () => {
    machine.update(frame({ assignedKeyIndex: 0, curlScore: 0.7, timestamp: 10 }));
    machine.update(frame({ assignedKeyIndex: 0, curlScore: 0.72, timestamp: 30 }));
    expect(machine.update(frame({ assignedKeyIndex: 0, curlScore: 0.8, timestamp: 50 }))).toEqual([]);
    expect(machine.activeKeyIndex).toBe(0);
  });

  it("releases after two relaxed frames", () => {
    machine.update(frame({ assignedKeyIndex: 0, curlScore: 0.7, timestamp: 10 }));
    machine.update(frame({ assignedKeyIndex: 0, curlScore: 0.72, timestamp: 30 }));
    expect(machine.update(frame({ assignedKeyIndex: 0, curlScore: 0.2, timestamp: 50 }))).toEqual([]);
    const events = machine.update(frame({ assignedKeyIndex: 0, curlScore: 0.18, timestamp: 70 }));
    expect(events[0]).toMatchObject({ type: "note-off", keyIndex: 0 });
    expect(machine.activeKeyIndex).toBeNull();
  });

  it("uses hysteresis to ignore scores between press and release thresholds", () => {
    machine.update(frame({ assignedKeyIndex: 0, curlScore: 0.7, timestamp: 10 }));
    machine.update(frame({ assignedKeyIndex: 0, curlScore: 0.7, timestamp: 30 }));
    expect(machine.update(frame({ assignedKeyIndex: 0, curlScore: 0.43, timestamp: 50 }))).toEqual([]);
    expect(machine.state).toBe("PRESSED");
  });

  it("uses the lower thumb-specific threshold", () => {
    const keyboard = new KeyboardLayout({ width: 0.92, height: 0.16, bottomMargin: 0.025 });
    const thumbMachine = new FingerStateMachine("left", "thumb", {
      ...settings,
      interactionMode: "curl",
      curlPressThreshold: 0.55,
      curlReleaseThreshold: 0.32,
      thumbCurlPressThreshold: 0.45,
      thumbCurlReleaseThreshold: 0.24,
      curlStableFrames: 2,
    }, keyboard.keys);
    thumbMachine.update(frame({ assignedKeyIndex: 4, curlScore: 0.48, timestamp: 10 }));
    const events = thumbMachine.update(frame({ assignedKeyIndex: 4, curlScore: 0.5, timestamp: 30 }));
    expect(events[0]).toMatchObject({ type: "note-on", fingerId: "thumb", keyIndex: 4, midiNote: 67 });
  });
});
