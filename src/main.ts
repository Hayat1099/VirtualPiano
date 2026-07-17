import "./styles.css";
import { AudioEngine } from "./audio/AudioEngine";
import { INSTRUMENT_PRESETS, isInstrumentId } from "./audio/instruments";
import { CameraManager } from "./camera/CameraManager";
import {
  AUDIO_SETTINGS,
  GESTURE_SETTINGS,
  KEYBOARD_SETTINGS,
  SMOOTHING_SETTINGS,
  TRACKING_SETTINGS,
} from "./config/settings";
import type { GestureEvent } from "./interaction/events";
import {
  KeyboardLayout,
  MAXIMUM_OCTAVE_SHIFT,
  MINIMUM_OCTAVE_SHIFT,
} from "./interaction/KeyboardLayout";
import { PolyphonicGestureEngine, type FingerGestureInput } from "./interaction/PolyphonicGestureEngine";
import {
  chordDefinition,
  chordNoteNames,
  COMMON_CHORDS,
  DEFAULT_CHORD_ID,
  isChordId,
  type ChordId,
} from "./music/chords";
import { keyIndexForFinger } from "./music/FingerNoteMap";
import { Renderer, type RenderScene } from "./rendering/Renderer";
import { createInitialState, type AppState } from "./state/AppState";
import type { FingerVoiceId } from "./tracking/fingers";
import { HandTracker } from "./tracking/HandTracker";
import { calculateFingerCurl } from "./tracking/FingerCurlDetector";
import { LandmarkSmoother } from "./tracking/LandmarkSmoother";
import type { ProcessedFinger } from "./tracking/types";
import { DebugPanel } from "./ui/DebugPanel";

function requiredElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing required UI element ${selector}`);
  return element;
}

class App {
  private readonly canvas = requiredElement<HTMLCanvasElement>("#stage");
  private readonly video = requiredElement<HTMLVideoElement>("#camera");
  private readonly startButton = requiredElement<HTMLButtonElement>("#start-button");
  private readonly retryButton = requiredElement<HTMLButtonElement>("#retry-button");
  private readonly fullscreenButton = requiredElement<HTMLButtonElement>("#fullscreen-button");
  private readonly panicButton = requiredElement<HTMLButtonElement>("#panic-button");
  private readonly instrumentSelect = requiredElement<HTMLSelectElement>("#instrument-select");
  private readonly octaveDownButton = requiredElement<HTMLButtonElement>("#octave-down");
  private readonly octaveUpButton = requiredElement<HTMLButtonElement>("#octave-up");
  private readonly octaveValue = requiredElement<HTMLOutputElement>("#octave-value");
  private readonly chordSelect = requiredElement<HTMLSelectElement>("#chord-select");
  private readonly chordNoteList = requiredElement<HTMLOutputElement>("#chord-note-list");
  private readonly chordVoicing = requiredElement<HTMLElement>("#chord-voicing");
  private readonly hero = requiredElement<HTMLElement>("#hero");
  private readonly loadingPanel = requiredElement<HTMLElement>("#loading-panel");
  private readonly loadingTitle = requiredElement<HTMLElement>("#loading-title");
  private readonly loadingDetail = requiredElement<HTMLElement>("#loading-detail");
  private readonly cameraStatus = requiredElement<HTMLElement>("#camera-status");
  private readonly trackingStatus = requiredElement<HTMLElement>("#tracking-status");
  private readonly audioStatus = requiredElement<HTMLElement>("#audio-status");
  private readonly trackingHint = requiredElement<HTMLElement>("#tracking-hint");

  private readonly camera = new CameraManager(this.video);
  private readonly audio = new AudioEngine(AUDIO_SETTINGS);
  private readonly tracker = new HandTracker(TRACKING_SETTINGS);
  private readonly smoothers = new Map<FingerVoiceId, LandmarkSmoother>();
  private readonly keyboard = new KeyboardLayout(KEYBOARD_SETTINGS);
  private readonly gestureEngine = new PolyphonicGestureEngine(GESTURE_SETTINGS, this.keyboard.keys);
  private readonly renderer = new Renderer(this.canvas);
  private readonly debugPanel = new DebugPanel();
  private readonly state: AppState = createInitialState();
  private readonly renderScene: RenderScene = {
    video: this.video,
    trackedFingers: [],
    processedFingers: [],
    keys: this.keyboard.keys,
    fingerStates: this.state.fingerStates,
    guides: null,
  };

  private animationFrameId: number | null = null;
  private previousFrameTime = 0;
  private lastTrackingFrameAt = 0;
  private smoothedFps = 0;
  private startInFlight = false;
  private selectedChordId: ChordId = DEFAULT_CHORD_ID;

  public constructor() {
    this.initializePerformanceControls();
    this.startButton.addEventListener("click", () => void this.start());
    this.retryButton.addEventListener("click", () => void this.start());
    this.fullscreenButton.addEventListener("click", () => void this.toggleFullscreen());
    this.panicButton.addEventListener("click", () => this.panic());
    this.instrumentSelect.addEventListener("change", () => this.changeInstrument(this.instrumentSelect.value));
    this.octaveDownButton.addEventListener("click", () => this.changeOctave(-1));
    this.octaveUpButton.addEventListener("click", () => this.changeOctave(1));
    this.chordSelect.addEventListener("change", () => this.changeChord(this.chordSelect.value));
    this.camera.onLifecycle((event) => {
      if (event === "disconnected" && this.state.phase === "running") {
        this.fail(new Error("The camera disconnected. Reconnect it and try again."));
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key.toLowerCase() === "d" && !event.repeat) {
        const details = document.querySelector<HTMLDetailsElement>(".debug-panel details");
        if (details) details.open = !details.open;
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.state.trackedFingers = [];
        this.state.processedFingers = [];
        this.resetSmoothers();
        this.updateInteraction(performance.now());
        this.audio.panic();
        this.syncAudioState();
        this.tracker.reset();
        this.renderer.clearTrail();
      }
    });
    window.addEventListener("beforeunload", () => this.dispose());
    this.renderFrame();
    this.debugPanel.update(this.state, this.camera.dimensions);
  }

  private async start(): Promise<void> {
    if (this.startInFlight || this.state.phase === "running") return;
    this.startInFlight = true;
    this.clearError();
    this.setLoading("Requesting camera", "Choose Allow when your browser asks for permission.");

    try {
      this.setLoading("Starting audio", "Preparing a low-latency polyphonic synthesizer…");
      this.setStatus(this.audioStatus, "loading", "Starting audio");
      await this.audio.initialize();
      this.syncAudioState();

      this.state.phase = "starting-camera";
      this.setStatus(this.cameraStatus, "loading", "Opening camera");
      await this.camera.start();
      this.setStatus(this.cameraStatus, "ready", "Camera ready");

      this.state.phase = "loading-tracker";
      this.setLoading("Loading hand tracker", "Preparing the on-device MediaPipe model…");
      this.setStatus(this.trackingStatus, "loading", "Loading model");
      this.state.trackerDelegate = await this.tracker.initialize();

      this.state.phase = "running";
      this.setStatus(this.trackingStatus, "ready", `Tracker ready · ${this.state.trackerDelegate}`);
      this.hero.hidden = true;
      this.loadingPanel.hidden = true;
      this.trackingHint.hidden = false;
      this.previousFrameTime = performance.now();
      this.lastTrackingFrameAt = this.previousFrameTime;
      this.loop(this.previousFrameTime);
    } catch (error) {
      this.fail(error);
    } finally {
      this.startInFlight = false;
    }
  }

  private loop = (timestamp: number): void => {
    if (this.state.phase !== "running") return;
    const delta = timestamp - this.previousFrameTime;
    this.previousFrameTime = timestamp;
    if (delta > 0 && delta < 1000) {
      const instantaneousFps = 1000 / delta;
      this.smoothedFps = this.smoothedFps === 0 ? instantaneousFps : this.smoothedFps * 0.9 + instantaneousFps * 0.1;
      this.state.fps = this.smoothedFps;
    }

    try {
      const frame = this.tracker.track(this.video, timestamp);
      if (frame) {
        this.lastTrackingFrameAt = timestamp;
        this.state.trackedFingers = frame.fingers;
        this.state.inferenceTimeMs = frame.inferenceTimeMs;
        this.state.processedFingers = this.processFingers(frame.fingers);
        if (frame.fingers.length === 0) this.resetSmoothers();
        this.updateInteraction(timestamp);
        this.trackingHint.hidden = frame.fingers.length > 0;
        this.setStatus(
          this.trackingStatus,
          frame.fingers.length > 0 ? "ready" : "searching",
          frame.fingers.length > 0
            ? `${new Set(frame.fingers.map((finger) => finger.handId)).size} hands · ${frame.fingers.length} fingertips`
            : "Searching for hand",
        );
      } else if (
        this.state.trackedFingers.length > 0
        && timestamp - this.lastTrackingFrameAt > GESTURE_SETTINGS.trackingLossTimeoutMs
      ) {
        this.state.trackedFingers = [];
        this.state.processedFingers = [];
        this.resetSmoothers();
        this.updateInteraction(timestamp);
        this.trackingHint.hidden = false;
        this.setStatus(this.trackingStatus, "searching", "Tracking frame timed out");
      }

      this.renderFrame();
      this.syncAudioState();
      this.debugPanel.update(this.state, this.camera.dimensions);
      this.animationFrameId = requestAnimationFrame(this.loop);
    } catch (error) {
      this.fail(error);
    }
  };

  private processFingers(trackedFingers: AppState["trackedFingers"]): readonly ProcessedFinger[] {
    const processed: ProcessedFinger[] = [];
    const visibleVoices = new Set(trackedFingers.map((finger) => finger.voiceId));
    for (const voiceId of this.smoothers.keys()) {
      if (!visibleVoices.has(voiceId)) this.smoothers.delete(voiceId);
    }
    for (const trackedFinger of trackedFingers) {
      let smoother = this.smoothers.get(trackedFinger.voiceId);
      if (!smoother) {
        smoother = new LandmarkSmoother(SMOOTHING_SETTINGS);
        this.smoothers.set(trackedFinger.voiceId, smoother);
      }
      const point = this.renderer.projectFingerToViewport(this.video, trackedFinger);
      const smoothed = smoother.update(trackedFinger, point);
      processed.push({
        ...smoothed,
        curlScore: calculateFingerCurl(trackedFinger.landmarks, trackedFinger.fingerId),
        assignedKeyIndex: keyIndexForFinger(trackedFinger.handId, trackedFinger.fingerId),
      });
    }
    return processed;
  }

  private updateInteraction(timestamp: number): void {
    const inputs: FingerGestureInput[] = [];
    for (const finger of this.state.processedFingers) {
      inputs.push({
        handId: finger.handId,
        fingerId: finger.fingerId,
        voiceId: finger.voiceId,
        detected: true,
        confidence: finger.confidence,
        y: finger.smoothY,
        velocityY: finger.velocityY,
        downwardVelocity: finger.downwardVelocity,
        hoveredKeyIndex: null,
        assignedKeyIndex: finger.assignedKeyIndex ?? null,
        curlScore: finger.curlScore ?? 0,
        timestamp,
      });
    }

    const events = this.gestureEngine.update(inputs, timestamp);
    const activeKeys = new Set(this.gestureEngine.activeKeyIndices);
    this.state.hoveredKeyIndices = [];
    this.state.activeKeyIndices = [...activeKeys];
    this.keyboard.setHoveredKeys(new Set());
    this.keyboard.setPressedKeys(activeKeys);

    for (const voiceId of Object.keys(this.state.fingerStates) as FingerVoiceId[]) {
      delete this.state.fingerStates[voiceId];
      delete this.state.noteVelocities[voiceId];
    }
    for (const voiceId of this.gestureEngine.voiceIds) {
      this.state.fingerStates[voiceId] = this.gestureEngine.stateFor(voiceId);
      this.state.noteVelocities[voiceId] = this.gestureEngine.noteVelocityFor(voiceId);
    }
    this.handleGestureEvents(events);
  }

  private handleGestureEvents(events: readonly GestureEvent[]): void {
    for (const event of events) {
      this.audio.handleGestureEvent(event);
      this.renderer.notifyGesture(event);
      const key = this.keyboard.keys[event.keyIndex];
      this.state.lastGesture = `${event.handId} ${event.fingerId} ${event.type} ${key?.noteName ?? event.keyIndex}`;
    }
    this.syncAudioState();
  }

  private panic(): void {
    this.audio.panic();
    this.gestureEngine.reset();
    this.keyboard.clearInteraction();
    this.state.hoveredKeyIndices = [];
    this.state.activeKeyIndices = [];
    this.updateInteraction(performance.now());
    this.state.lastGesture = "Panic · all voices stopped";
    this.syncAudioState();
    this.renderFrame();
    this.debugPanel.update(this.state, this.camera.dimensions);
  }

  private initializePerformanceControls(): void {
    for (const preset of INSTRUMENT_PRESETS) {
      const option = document.createElement("option");
      option.value = preset.id;
      option.textContent = preset.label;
      this.instrumentSelect.append(option);
    }
    this.state.instrumentId = this.audio.instrumentId;
    this.instrumentSelect.value = this.state.instrumentId;
    this.updateOctaveControls();
    for (const chord of COMMON_CHORDS) {
      const option = document.createElement("option");
      option.value = chord.id;
      option.textContent = `${chord.symbol} · ${chord.label}`;
      this.chordSelect.append(option);
    }
    this.chordSelect.value = this.selectedChordId;
    this.updateChordGuide();
  }

  private changeInstrument(value: string): void {
    if (!isInstrumentId(value) || value === this.state.instrumentId) return;
    this.audio.setInstrument(value);
    this.state.instrumentId = value;
    const label = INSTRUMENT_PRESETS.find((preset) => preset.id === value)?.label ?? value;
    this.restartHoveredVoices(`Instrument · ${label}`);
  }

  private changeOctave(delta: number): void {
    const nextOctave = Math.max(
      MINIMUM_OCTAVE_SHIFT,
      Math.min(MAXIMUM_OCTAVE_SHIFT, this.state.octaveShift + delta),
    );
    if (nextOctave === this.state.octaveShift) return;
    this.audio.panic();
    this.keyboard.setOctaveShift(nextOctave);
    this.state.octaveShift = nextOctave;
    this.updateOctaveControls();
    this.updateChordGuide();
    this.restartHoveredVoices(`Octave · ${nextOctave > 0 ? "+" : ""}${nextOctave}`);
  }

  private changeChord(value: string): void {
    if (!isChordId(value) || value === this.selectedChordId) return;
    this.selectedChordId = value;
    this.updateChordGuide();
    const chord = chordDefinition(value);
    this.state.lastGesture = `Chord guide · ${chord.label}`;
    this.renderFrame();
    this.debugPanel.update(this.state, this.camera.dimensions);
  }

  private updateChordGuide(): void {
    const chord = chordDefinition(this.selectedChordId);
    const noteNames = chordNoteNames(chord, this.keyboard.keys);
    this.chordNoteList.textContent = noteNames.join(" · ");
    this.chordNoteList.setAttribute("aria-label", `${chord.label}: press ${noteNames.join(", ")}`);
    this.chordVoicing.textContent = chord.voicing;
    this.renderer.setGuidedKeys(new Set(chord.keyIndices));
  }

  private updateOctaveControls(): void {
    const firstKey = this.keyboard.keys[0];
    const lastKey = this.keyboard.keys[this.keyboard.keys.length - 1];
    const shift = this.state.octaveShift;
    this.octaveValue.textContent = `${shift > 0 ? "+" : ""}${shift} · ${firstKey?.noteName ?? "—"}–${lastKey?.noteName ?? "—"}`;
    this.octaveDownButton.disabled = shift <= MINIMUM_OCTAVE_SHIFT;
    this.octaveUpButton.disabled = shift >= MAXIMUM_OCTAVE_SHIFT;
  }

  private restartHoveredVoices(message: string): void {
    this.audio.panic();
    this.gestureEngine.reset();
    this.keyboard.clearInteraction();
    this.updateInteraction(performance.now());
    this.state.lastGesture = message;
    this.syncAudioState();
    this.renderFrame();
    this.debugPanel.update(this.state, this.camera.dimensions);
  }

  private syncAudioState(): void {
    const nextState = this.audio.state;
    const voiceCount = this.audio.activeVoiceCount;
    const changed = nextState !== this.state.audioState || voiceCount !== this.state.activeVoiceCount;
    this.state.audioState = nextState;
    this.state.activeVoiceCount = voiceCount;
    if (!changed) return;
    if (nextState === "running") {
      this.setStatus(this.audioStatus, "ready", voiceCount > 0 ? `Audio · ${voiceCount} voices` : "Audio ready");
    } else if (nextState === "suspended") {
      this.setStatus(this.audioStatus, "loading", "Audio suspended");
    } else if (nextState === "closed") {
      this.setStatus(this.audioStatus, "error", "Audio closed");
    } else {
      this.setStatus(this.audioStatus, "idle", "Audio idle");
    }
  }

  private renderFrame(): void {
    this.renderScene.trackedFingers = this.state.trackedFingers;
    this.renderScene.processedFingers = this.state.processedFingers;
    this.renderScene.guides = this.state.phase === "running" ? GESTURE_SETTINGS : null;
    this.renderer.render(this.renderScene);
  }

  private resetSmoothers(): void {
    for (const smoother of this.smoothers.values()) smoother.reset();
    this.smoothers.clear();
  }

  private fail(error: unknown): void {
    const message = error instanceof Error ? error.message : "An unexpected error occurred.";
    this.state.phase = "error";
    this.state.error = message;
    this.state.trackedFingers = [];
    this.state.processedFingers = [];
    this.resetSmoothers();
    this.updateInteraction(performance.now());
    this.audio.panic();
    this.syncAudioState();
    if (this.animationFrameId !== null) cancelAnimationFrame(this.animationFrameId);
    this.animationFrameId = null;
    this.camera.stop();
    this.tracker.reset();
    this.hero.hidden = false;
    this.loadingPanel.hidden = true;
    this.startButton.hidden = true;
    this.retryButton.hidden = false;
    this.trackingHint.hidden = true;
    this.setStatus(this.cameraStatus, "error", "Camera unavailable");
    this.setStatus(this.trackingStatus, "error", "Tracker stopped");
    this.setStatus(this.audioStatus, "error", "Audio stopped");
    this.renderFrame();
    this.debugPanel.update(this.state, this.camera.dimensions);
    const copy = this.hero.querySelector<HTMLElement>(".hero-copy");
    if (copy) copy.textContent = message;
  }

  private clearError(): void {
    this.state.error = null;
    this.retryButton.hidden = true;
    this.startButton.hidden = false;
  }

  private setLoading(title: string, detail: string): void {
    this.hero.hidden = true;
    this.loadingPanel.hidden = false;
    this.loadingTitle.textContent = title;
    this.loadingDetail.textContent = detail;
  }

  private setStatus(element: HTMLElement, state: "idle" | "loading" | "ready" | "searching" | "error", label: string): void {
    element.dataset.state = state;
    const dot = element.querySelector("i");
    element.replaceChildren(...(dot ? [dot] : []), document.createTextNode(` ${label}`));
  }

  private async toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (error) {
      this.state.error = error instanceof Error ? error.message : "Fullscreen could not be opened.";
      this.debugPanel.update(this.state, this.camera.dimensions);
    }
  }

  private dispose(): void {
    if (this.animationFrameId !== null) cancelAnimationFrame(this.animationFrameId);
    this.gestureEngine.reset();
    void this.audio.dispose();
    this.camera.stop();
    this.tracker.dispose();
    this.resetSmoothers();
    this.keyboard.clearInteraction();
    this.renderer.dispose();
    this.state.phase = "stopped";
  }
}

new App();
