import { describe, expect, it } from "vitest";
import { DEFAULT_INSTRUMENT_ID, INSTRUMENT_PRESETS, instrumentPreset, isInstrumentId } from "./instruments";

describe("instrument presets", () => {
  it("provides five unique common instrument choices", () => {
    expect(INSTRUMENT_PRESETS).toHaveLength(5);
    expect(new Set(INSTRUMENT_PRESETS.map((preset) => preset.id)).size).toBe(5);
    expect(INSTRUMENT_PRESETS.map((preset) => preset.id)).toEqual([
      "piano", "organ", "synth", "bell", "bass",
    ]);
  });

  it("uses piano as the safe default", () => {
    expect(DEFAULT_INSTRUMENT_ID).toBe("piano");
    expect(instrumentPreset(DEFAULT_INSTRUMENT_ID).label).toBe("Electric Piano");
  });

  it("validates selector values", () => {
    expect(isInstrumentId("organ")).toBe(true);
    expect(isInstrumentId("drums")).toBe(false);
  });

  it("keeps every envelope and oscillator mix within safe bounds", () => {
    for (const preset of INSTRUMENT_PRESETS) {
      expect(preset.attack).toBeGreaterThan(0);
      expect(preset.release).toBeGreaterThan(0);
      expect(preset.sustain).toBeGreaterThanOrEqual(0);
      expect(preset.sustain).toBeLessThanOrEqual(1);
      expect(preset.primaryLevel + preset.secondaryLevel).toBeCloseTo(1);
      expect(preset.voiceGain).toBeGreaterThan(0);
      expect(preset.voiceGain).toBeLessThanOrEqual(1);
    }
  });
});
