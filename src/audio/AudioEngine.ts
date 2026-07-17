import type { AudioSettings } from "../config/settings";
import type { GestureEvent, NoteOffEvent, NoteOnEvent } from "../interaction/events";
import { SynthVoice } from "./SynthVoice";
import {
  DEFAULT_INSTRUMENT_ID,
  instrumentPreset,
  type InstrumentId,
} from "./instruments";

export type InstrumentAudioState = AudioContextState | "uninitialized" | "closed";

export class AudioEngine {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private readonly voices = new Map<string, SynthVoice>();
  private currentInstrumentId: InstrumentId = DEFAULT_INSTRUMENT_ID;

  public constructor(private readonly settings: Readonly<AudioSettings>) {}

  public get state(): InstrumentAudioState {
    if (!this.context) return "uninitialized";
    return this.context.state === "closed" ? "closed" : this.context.state;
  }

  public get activeVoiceCount(): number {
    return this.voices.size;
  }

  public get instrumentId(): InstrumentId {
    return this.currentInstrumentId;
  }

  public setInstrument(instrumentId: InstrumentId): void {
    if (instrumentId === this.currentInstrumentId) return;
    this.panic();
    this.currentInstrumentId = instrumentId;
  }

  public async initialize(): Promise<void> {
    if (!window.AudioContext) throw new Error("Web Audio is not supported in this browser.");
    if (!this.context || this.context.state === "closed") this.createGraph();
    if (this.context?.state === "suspended") await this.context.resume();
  }

  public handleGestureEvent(event: Readonly<GestureEvent>): void {
    if (event.type === "note-on") this.noteOn(event);
    else this.noteOff(event);
  }

  public panic(): void {
    const voices = [...this.voices.values()];
    this.voices.clear();
    for (const voice of voices) voice.release(this.settings.panicRelease);
  }

  public async dispose(): Promise<void> {
    this.panic();
    const context = this.context;
    this.context = null;
    this.masterGain = null;
    if (context && context.state !== "closed") await context.close();
  }

  private createGraph(): void {
    const context = new AudioContext({ latencyHint: "interactive" });
    const masterGain = context.createGain();
    const compressor = context.createDynamicsCompressor();
    masterGain.gain.setValueAtTime(this.settings.masterVolume, context.currentTime);
    compressor.threshold.setValueAtTime(-18, context.currentTime);
    compressor.knee.setValueAtTime(18, context.currentTime);
    compressor.ratio.setValueAtTime(6, context.currentTime);
    compressor.attack.setValueAtTime(0.003, context.currentTime);
    compressor.release.setValueAtTime(0.18, context.currentTime);
    masterGain.connect(compressor).connect(context.destination);
    this.context = context;
    this.masterGain = masterGain;
  }

  private noteOn(event: Readonly<NoteOnEvent>): void {
    const context = this.context;
    const destination = this.masterGain;
    if (!context || !destination || context.state === "closed") return;
    const previous = this.voices.get(event.voiceId);
    if (previous) previous.release(this.settings.panicRelease);

    let voice: SynthVoice;
    voice = new SynthVoice(
      context,
      destination,
      event.frequency,
      event.velocity,
      this.settings,
      instrumentPreset(this.currentInstrumentId),
      () => {
        if (this.voices.get(event.voiceId) === voice) this.voices.delete(event.voiceId);
      },
    );
    this.voices.set(event.voiceId, voice);
  }

  private noteOff(event: Readonly<NoteOffEvent>): void {
    this.voices.get(event.voiceId)?.release();
  }
}
