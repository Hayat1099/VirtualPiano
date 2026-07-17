export interface VoiceCurveSettings {
  minimumVoiceGain: number;
  maximumVoiceGain: number;
  minimumFilterFrequency: number;
  maximumFilterFrequency: number;
}

export interface VoiceProfile {
  velocity: number;
  peakGain: number;
  filterFrequency: number;
}

export function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

export function createVoiceProfile(
  velocity: number,
  settings: Readonly<VoiceCurveSettings>,
): VoiceProfile {
  const normalizedVelocity = clampUnit(velocity);
  return {
    velocity: normalizedVelocity,
    peakGain: settings.minimumVoiceGain
      + (settings.maximumVoiceGain - settings.minimumVoiceGain) * normalizedVelocity,
    filterFrequency: settings.minimumFilterFrequency
      + (settings.maximumFilterFrequency - settings.minimumFilterFrequency) * normalizedVelocity,
  };
}
