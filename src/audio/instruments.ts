export type InstrumentId = "piano" | "organ" | "synth" | "bell" | "bass";

export interface InstrumentPreset {
  id: InstrumentId;
  label: string;
  primaryWave: OscillatorType;
  secondaryWave: OscillatorType;
  secondaryRatio: number;
  primaryLevel: number;
  secondaryLevel: number;
  voiceGain: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  filterMultiplier: number;
  filterQ: number;
}

export const DEFAULT_INSTRUMENT_ID: InstrumentId = "piano";

export const INSTRUMENT_PRESETS: readonly Readonly<InstrumentPreset>[] = Object.freeze([
  {
    id: "piano",
    label: "Electric Piano",
    primaryWave: "triangle",
    secondaryWave: "sine",
    secondaryRatio: 2,
    primaryLevel: 0.8,
    secondaryLevel: 0.2,
    voiceGain: 0.9,
    attack: 0.008,
    decay: 0.42,
    sustain: 0.24,
    release: 0.48,
    filterMultiplier: 1.05,
    filterQ: 0.8,
  },
  {
    id: "organ",
    label: "Classic Organ",
    primaryWave: "sine",
    secondaryWave: "square",
    secondaryRatio: 2,
    primaryLevel: 0.76,
    secondaryLevel: 0.24,
    voiceGain: 0.72,
    attack: 0.025,
    decay: 0.06,
    sustain: 0.92,
    release: 0.18,
    filterMultiplier: 1.35,
    filterQ: 0.45,
  },
  {
    id: "synth",
    label: "Analog Synth",
    primaryWave: "sawtooth",
    secondaryWave: "square",
    secondaryRatio: 1.006,
    primaryLevel: 0.62,
    secondaryLevel: 0.38,
    voiceGain: 0.62,
    attack: 0.035,
    decay: 0.16,
    sustain: 0.68,
    release: 0.36,
    filterMultiplier: 0.82,
    filterQ: 2.2,
  },
  {
    id: "bell",
    label: "Soft Bell",
    primaryWave: "sine",
    secondaryWave: "sine",
    secondaryRatio: 2.72,
    primaryLevel: 0.7,
    secondaryLevel: 0.3,
    voiceGain: 0.8,
    attack: 0.004,
    decay: 0.85,
    sustain: 0.08,
    release: 1.1,
    filterMultiplier: 1.65,
    filterQ: 1.1,
  },
  {
    id: "bass",
    label: "Synth Bass",
    primaryWave: "triangle",
    secondaryWave: "square",
    secondaryRatio: 0.5,
    primaryLevel: 0.78,
    secondaryLevel: 0.22,
    voiceGain: 0.82,
    attack: 0.012,
    decay: 0.15,
    sustain: 0.62,
    release: 0.24,
    filterMultiplier: 0.42,
    filterQ: 1.8,
  },
]);

export function isInstrumentId(value: string): value is InstrumentId {
  return INSTRUMENT_PRESETS.some((preset) => preset.id === value);
}

export function instrumentPreset(instrumentId: InstrumentId): Readonly<InstrumentPreset> {
  const preset = INSTRUMENT_PRESETS.find((candidate) => candidate.id === instrumentId);
  if (!preset) throw new Error(`Unknown instrument preset ${instrumentId}.`);
  return preset;
}
