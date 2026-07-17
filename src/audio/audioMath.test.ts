import { describe, expect, it } from "vitest";
import { clampUnit, createVoiceProfile } from "./audioMath";

const settings = {
  minimumVoiceGain: 0.04,
  maximumVoiceGain: 0.16,
  minimumFilterFrequency: 900,
  maximumFilterFrequency: 5200,
};

describe("audio velocity curves", () => {
  it("clamps invalid and out-of-range velocity values", () => {
    expect(clampUnit(-1)).toBe(0);
    expect(clampUnit(0.5)).toBe(0.5);
    expect(clampUnit(3)).toBe(1);
    expect(clampUnit(Number.NaN)).toBe(0);
  });

  it("maps faster taps to louder, brighter voices", () => {
    const slow = createVoiceProfile(0.2, settings);
    const fast = createVoiceProfile(0.9, settings);
    expect(fast.peakGain).toBeGreaterThan(slow.peakGain);
    expect(fast.filterFrequency).toBeGreaterThan(slow.filterFrequency);
  });

  it("honors curve endpoints", () => {
    expect(createVoiceProfile(0, settings)).toMatchObject({
      velocity: 0,
      peakGain: settings.minimumVoiceGain,
      filterFrequency: settings.minimumFilterFrequency,
    });
    expect(createVoiceProfile(1, settings)).toMatchObject({
      velocity: 1,
      peakGain: settings.maximumVoiceGain,
      filterFrequency: settings.maximumFilterFrequency,
    });
  });
});
