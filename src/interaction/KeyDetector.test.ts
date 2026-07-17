import { describe, expect, it } from "vitest";
import { KeyboardLayout } from "./KeyboardLayout";
import { KeyDetector } from "./KeyDetector";

const keyboard = new KeyboardLayout({ width: 0.9, height: 0.34, bottomMargin: 0.035 });
const detector = new KeyDetector(0.1);

describe("KeyDetector", () => {
  it.each([
    [0.05, 0],
    [0.1, 0],
    [0.1625, 1],
    [0.5, 5],
    [0.9499, 9],
    [0.95, 9],
  ])("maps normalized X %f to key %i", (x, keyIndex) => {
    expect(detector.detect(x, 0.7, keyboard.keys)).toEqual({ valid: true, keyIndex });
  });

  it.each([
    [-0.01, 0.7],
    [0.0499, 0.7],
    [0.9501, 0.7],
    [1.01, 0.7],
    [0.5, 0.5249],
    [0.5, 0.9651],
    [Number.NaN, 0.7],
  ])("rejects out-of-bounds position (%f, %f)", (x, y) => {
    expect(detector.detect(x, y, keyboard.keys)).toEqual({ valid: false, keyIndex: null });
  });

  it("accepts positions in the approach region above the visible keys", () => {
    expect(detector.detect(0.5, 0.55, keyboard.keys)).toEqual({ valid: true, keyIndex: 5 });
  });
});
