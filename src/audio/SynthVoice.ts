import type { AudioSettings } from "../config/settings";
import { createVoiceProfile } from "./audioMath";
import type { InstrumentPreset } from "./instruments";

export class SynthVoice {
  private readonly fundamental: OscillatorNode;
  private readonly overtone: OscillatorNode;
  private readonly fundamentalGain: GainNode;
  private readonly overtoneGain: GainNode;
  private readonly envelope: GainNode;
  private readonly filter: BiquadFilterNode;
  private released = false;
  private disposed = false;

  public constructor(
    private readonly context: AudioContext,
    destination: AudioNode,
    frequency: number,
    velocity: number,
    settings: Readonly<AudioSettings>,
    private readonly preset: Readonly<InstrumentPreset>,
    private readonly onEnded: () => void,
  ) {
    const now = context.currentTime;
    const profile = createVoiceProfile(velocity, settings);

    this.fundamental = context.createOscillator();
    this.fundamental.type = preset.primaryWave;
    this.fundamental.frequency.setValueAtTime(frequency, now);

    this.overtone = context.createOscillator();
    this.overtone.type = preset.secondaryWave;
    this.overtone.frequency.setValueAtTime(frequency * preset.secondaryRatio, now);

    this.fundamentalGain = context.createGain();
    this.fundamentalGain.gain.setValueAtTime(preset.primaryLevel, now);
    this.overtoneGain = context.createGain();
    this.overtoneGain.gain.setValueAtTime(preset.secondaryLevel, now);

    this.envelope = context.createGain();
    this.envelope.gain.setValueAtTime(0.0001, now);
    const peakGain = profile.peakGain * preset.voiceGain;
    this.envelope.gain.exponentialRampToValueAtTime(peakGain, now + preset.attack);
    this.envelope.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, peakGain * preset.sustain),
      now + preset.attack + preset.decay,
    );

    this.filter = context.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.setValueAtTime(
      Math.min(12000, profile.filterFrequency * preset.filterMultiplier),
      now,
    );
    this.filter.Q.setValueAtTime(preset.filterQ + profile.velocity * 0.8, now);

    this.fundamental.connect(this.fundamentalGain).connect(this.envelope);
    this.overtone.connect(this.overtoneGain).connect(this.envelope);
    this.envelope.connect(this.filter).connect(destination);
    this.fundamental.addEventListener("ended", () => this.disposeNodes(), { once: true });
    this.fundamental.start(now);
    this.overtone.start(now);
  }

  public release(duration = this.preset.release): void {
    if (this.released || this.disposed) return;
    this.released = true;
    const now = this.context.currentTime;
    const releaseDuration = Math.max(0.005, duration);
    this.envelope.gain.cancelAndHoldAtTime(now);
    this.envelope.gain.exponentialRampToValueAtTime(0.0001, now + releaseDuration);
    this.fundamental.stop(now + releaseDuration + 0.02);
    this.overtone.stop(now + releaseDuration + 0.02);
  }

  private disposeNodes(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.fundamental.disconnect();
    this.overtone.disconnect();
    this.fundamentalGain.disconnect();
    this.overtoneGain.disconnect();
    this.envelope.disconnect();
    this.filter.disconnect();
    this.onEnded();
  }
}
