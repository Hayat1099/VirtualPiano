import { describe, expect, it } from "vitest";
import { KeyboardLayout } from "../interaction/KeyboardLayout";
import {
  chordDefinition,
  chordNoteNames,
  COMMON_CHORDS,
  DEFAULT_CHORD_ID,
  isChordId,
} from "./chords";

const geometry = { width: 0.9, height: 0.34, bottomMargin: 0.035 } as const;

describe("common chord guide", () => {
  it("offers seven unique, playable diatonic chords", () => {
    expect(COMMON_CHORDS).toHaveLength(7);
    expect(new Set(COMMON_CHORDS.map((chord) => chord.id))).toHaveProperty("size", 7);
    for (const chord of COMMON_CHORDS) {
      expect(chord.keyIndices).toHaveLength(3);
      expect(chord.keyIndices.every((index) => index >= 0 && index < 10)).toBe(true);
      expect(new Set(chord.keyIndices)).toHaveProperty("size", 3);
    }
  });

  it("uses C major as the default guide", () => {
    const keyboard = new KeyboardLayout(geometry);
    const chord = chordDefinition(DEFAULT_CHORD_ID);
    expect(chord.label).toBe("C major");
    expect(chordNoteNames(chord, keyboard.keys)).toEqual(["C4", "E4", "G4"]);
  });

  it("updates displayed chord notes with octave transposition", () => {
    const keyboard = new KeyboardLayout(geometry);
    keyboard.setOctaveShift(1);
    expect(chordNoteNames(chordDefinition("f-major"), keyboard.keys)).toEqual(["F5", "A5", "C6"]);
  });

  it("uses root-position G major and A minor across the ten-finger range", () => {
    const keyboard = new KeyboardLayout(geometry);
    expect(chordNoteNames(chordDefinition("g-major"), keyboard.keys)).toEqual(["G4", "B4", "D5"]);
    expect(chordNoteNames(chordDefinition("a-minor"), keyboard.keys)).toEqual(["A4", "C5", "E5"]);
  });

  it("validates chord ids", () => {
    expect(isChordId("d-minor")).toBe(true);
    expect(isChordId("c-sharp-major")).toBe(false);
  });
});
