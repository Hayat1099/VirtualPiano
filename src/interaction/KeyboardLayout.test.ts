import { describe, expect, it } from "vitest";
import { KeyboardLayout } from "./KeyboardLayout";

const geometry = { width: 0.9, height: 0.34, bottomMargin: 0.035 } as const;

describe("KeyboardLayout", () => {
  it("creates ten natural notes from C4 through E5", () => {
    const keyboard = new KeyboardLayout(geometry);
    expect(keyboard.keys).toHaveLength(10);
    expect(keyboard.keys.map((key) => key.noteName)).toEqual([
      "C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5",
    ]);
    expect(keyboard.keys.map((key) => key.midiNote)).toEqual([60, 62, 64, 65, 67, 69, 71, 72, 74, 76]);
  });

  it("centres normalized key geometry and tiles without gaps", () => {
    const keyboard = new KeyboardLayout(geometry);
    expect(keyboard.keys[0]?.xMin).toBeCloseTo(0.05);
    expect(keyboard.keys[9]?.xMax).toBeCloseTo(0.95);
    expect(keyboard.keys[0]?.yMin).toBeCloseTo(0.625);
    expect(keyboard.keys[0]?.yMax).toBeCloseTo(0.965);
    for (let index = 0; index < keyboard.keys.length - 1; index += 1) {
      expect(keyboard.keys[index]?.xMax).toBeCloseTo(keyboard.keys[index + 1]?.xMin ?? -1);
    }
  });

  it("marks exactly one hovered key and can clear the hover", () => {
    const keyboard = new KeyboardLayout(geometry);
    keyboard.setHoveredKey(3);
    expect(keyboard.keys.filter((key) => key.hovered).map((key) => key.index)).toEqual([3]);
    keyboard.setHoveredKey(null);
    expect(keyboard.keys.some((key) => key.hovered)).toBe(false);
  });

  it("locks exactly one pressed key independently of hover", () => {
    const keyboard = new KeyboardLayout(geometry);
    keyboard.setHoveredKey(6);
    keyboard.setPressedKey(1);
    expect(keyboard.keys.filter((key) => key.pressed).map((key) => key.index)).toEqual([1]);
    expect(keyboard.keys.filter((key) => key.hovered).map((key) => key.index)).toEqual([6]);
  });

  it("transposes every key by whole octaves and updates labels and frequencies", () => {
    const keyboard = new KeyboardLayout(geometry);
    keyboard.setOctaveShift(1);
    expect(keyboard.octaveShift).toBe(1);
    expect(keyboard.keys.map((key) => key.noteName)).toEqual([
      "C5", "D5", "E5", "F5", "G5", "A5", "B5", "C6", "D6", "E6",
    ]);
    expect(keyboard.keys.map((key) => key.midiNote)).toEqual([72, 74, 76, 77, 79, 81, 83, 84, 86, 88]);
    expect(keyboard.keys[0]?.frequency).toBeCloseTo(523.25, 1);
  });

  it("rejects octave shifts outside the supported range", () => {
    const keyboard = new KeyboardLayout(geometry);
    expect(() => keyboard.setOctaveShift(-3)).toThrow(RangeError);
    expect(() => keyboard.setOctaveShift(2.5)).toThrow(RangeError);
    expect(() => keyboard.setOctaveShift(3)).toThrow(RangeError);
  });
});
