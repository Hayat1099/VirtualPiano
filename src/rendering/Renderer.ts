import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { GestureEvent } from "../interaction/events";
import type { FingerState } from "../interaction/FingerStateMachine";
import type { VirtualKey } from "../interaction/KeyboardLayout";
import { fingerDefinition, handShortLabel, type FingerVoiceId } from "../tracking/fingers";
import type { ProcessedFinger, TrackedFinger } from "../tracking/types";
import { calculateCoverRect, projectMirroredLandmark, type Rect } from "./coordinates";
import { InteractionRenderer, type InteractionGuides } from "./InteractionRenderer";
import { KeyboardRenderer } from "./KeyboardRenderer";

const CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

interface TrailPoint {
  x: number;
  y: number;
}

export interface RenderScene {
  video: HTMLVideoElement;
  trackedFingers: readonly TrackedFinger[];
  processedFingers: readonly ProcessedFinger[];
  keys: readonly VirtualKey[];
  fingerStates: Readonly<Partial<Record<FingerVoiceId, FingerState>>>;
  guides: Readonly<InteractionGuides> | null;
}

export class Renderer {
  private readonly context: CanvasRenderingContext2D;
  private readonly keyboardRenderer: KeyboardRenderer;
  private readonly interactionRenderer: InteractionRenderer;
  private cssWidth = 0;
  private cssHeight = 0;
  private frameRect: Rect = { x: 0, y: 0, width: 0, height: 0 };
  private resizeObserver: ResizeObserver;
  private lastScene: Readonly<RenderScene> | null = null;
  private readonly trails = new Map<FingerVoiceId, TrailPoint[]>();
  private readonly lastTrailTimestamps = new Map<FingerVoiceId, number>();

  public constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Canvas 2D is not supported by this browser.");
    this.context = context;
    this.keyboardRenderer = new KeyboardRenderer(context);
    this.interactionRenderer = new InteractionRenderer(context);
    this.resizeObserver = new ResizeObserver(() => {
      this.resize();
      if (this.lastScene) this.drawScene(this.lastScene);
    });
    this.resizeObserver.observe(canvas);
    this.resize();
  }

  public render(scene: Readonly<RenderScene>): void {
    this.lastScene = scene;
    this.drawScene(scene);
  }

  public notifyGesture(event: GestureEvent): void {
    if (event.type === "note-on") this.keyboardRenderer.trigger(event.keyIndex, event.timestamp);
  }

  public setGuidedKeys(keyIndices: ReadonlySet<number>): void {
    this.keyboardRenderer.setGuidedKeys(keyIndices);
    if (this.lastScene) this.drawScene(this.lastScene);
  }

  public projectFingerToViewport(video: HTMLVideoElement, finger: TrackedFinger): { x: number; y: number } {
    if (video.videoWidth > 0 && video.videoHeight > 0) {
      this.frameRect = calculateCoverRect(video.videoWidth, video.videoHeight, this.cssWidth, this.cssHeight);
    }
    const point = projectMirroredLandmark(finger.sourceX, finger.rawY, this.frameRect);
    return { x: point.x / this.cssWidth, y: point.y / this.cssHeight };
  }

  public clearTrail(voiceId?: FingerVoiceId): void {
    if (voiceId) {
      this.trails.delete(voiceId);
      this.lastTrailTimestamps.delete(voiceId);
      return;
    }
    this.trails.clear();
    this.lastTrailTimestamps.clear();
  }

  public dispose(): void {
    this.resizeObserver.disconnect();
    this.clearTrail();
  }

  private drawScene(scene: Readonly<RenderScene>): void {
    const { video, trackedFingers, processedFingers, keys, fingerStates, guides } = scene;
    const ctx = this.context;
    this.drawBackground();

    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
      this.frameRect = calculateCoverRect(video.videoWidth, video.videoHeight, this.cssWidth, this.cssHeight);
      this.drawMirroredVideo(video);
      ctx.fillStyle = "rgba(4, 9, 18, 0.22)";
      ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);
    }

    this.keyboardRenderer.draw(keys, this.cssWidth, this.cssHeight);
    const activeKeyCount = keys.reduce((count, key) => count + Number(key.pressed), 0);
    if (guides) this.interactionRenderer.draw(keys, guides, activeKeyCount, this.cssWidth, this.cssHeight);
    const drawnHands = new Set<string>();
    for (const finger of trackedFingers) {
      if (drawnHands.has(finger.handId)) continue;
      drawnHands.add(finger.handId);
      this.drawHandSkeleton(finger);
    }

    const visibleVoices = new Set(processedFingers.map((finger) => finger.voiceId));
    for (const voiceId of this.trails.keys()) {
      if (!visibleVoices.has(voiceId)) this.clearTrail(voiceId);
    }
    for (const finger of processedFingers) {
      this.drawFinger(finger, fingerStates[finger.voiceId] ?? "NO_TRACKING", keys);
    }
  }

  private resize(): void {
    const { width, height } = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssWidth = Math.max(1, width);
    this.cssHeight = Math.max(1, height);
    const pixelWidth = Math.round(this.cssWidth * dpr);
    const pixelHeight = Math.round(this.cssHeight * dpr);
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    this.context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private drawBackground(): void {
    const gradient = this.context.createRadialGradient(
      this.cssWidth * 0.54,
      this.cssHeight * 0.4,
      10,
      this.cssWidth * 0.5,
      this.cssHeight * 0.5,
      Math.max(this.cssWidth, this.cssHeight),
    );
    gradient.addColorStop(0, "#192638");
    gradient.addColorStop(0.45, "#0b1320");
    gradient.addColorStop(1, "#050810");
    this.context.fillStyle = gradient;
    this.context.fillRect(0, 0, this.cssWidth, this.cssHeight);
  }

  private drawMirroredVideo(video: HTMLVideoElement): void {
    const ctx = this.context;
    ctx.save();
    ctx.translate(this.cssWidth, 0);
    ctx.scale(-1, 1);
    const mirroredX = this.cssWidth - this.frameRect.x - this.frameRect.width;
    ctx.drawImage(video, mirroredX, this.frameRect.y, this.frameRect.width, this.frameRect.height);
    ctx.restore();
  }

  private drawHandSkeleton(finger: TrackedFinger): void {
    const ctx = this.context;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(168, 255, 234, 0.27)";
    ctx.beginPath();
    for (const [fromIndex, toIndex] of CONNECTIONS) {
      const from = finger.landmarks[fromIndex];
      const to = finger.landmarks[toIndex];
      if (!from || !to) continue;
      const a = this.project(from);
      const b = this.project(to);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawFinger(finger: ProcessedFinger, state: FingerState, keys: readonly VirtualKey[]): void {
    this.updateTrail(finger);
    const ctx = this.context;
    const definition = fingerDefinition(finger.fingerId);
    const trail = this.trails.get(finger.voiceId) ?? [];
    const smoothX = finger.smoothX * this.cssWidth;
    const smoothY = finger.smoothY * this.cssHeight;
    const rawX = finger.rawX * this.cssWidth;
    const rawY = finger.rawY * this.cssHeight;
    const color = this.cursorColor(state, definition.color);

    ctx.save();
    if (trail.length > 1) {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 3;
      ctx.strokeStyle = definition.color;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      const first = trail[0];
      if (first) ctx.moveTo(first.x * this.cssWidth, first.y * this.cssHeight);
      for (let index = 1; index < trail.length; index += 1) {
        const point = trail[index];
        if (point) ctx.lineTo(point.x * this.cssWidth, point.y * this.cssHeight);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = definition.color;
    ctx.globalAlpha = 0.64;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(rawX, rawY, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const radius = state === "PRESSED" ? 15 : state === "CURLING" ? 13 : 11;
    ctx.shadowColor = color;
    ctx.shadowBlur = state === "PRESSED" ? 30 : 19;
    ctx.fillStyle = state === "PRESSED" ? color : `${color}2e`;
    ctx.beginPath();
    ctx.arc(smoothX, smoothY, radius + 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = state === "PRESSED" ? 3 : 2;
    ctx.beginPath();
    ctx.arc(smoothX, smoothY, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#f7fff9";
    ctx.beginPath();
    ctx.arc(smoothX, smoothY, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    const assignedKey = finger.assignedKeyIndex === null || finger.assignedKeyIndex === undefined
      ? undefined
      : keys[finger.assignedKeyIndex];
    const label = assignedKey
      ? `${handShortLabel(finger.handId)}-${definition.shortLabel} · ${assignedKey.noteName}`
      : `${handShortLabel(finger.handId)}-${definition.shortLabel}`;
    const labelWidth = assignedKey ? 72 : 40;
    const labelY = smoothY - radius - 29;
    ctx.fillStyle = state === "PRESSED" ? "rgba(223, 255, 141, 0.96)" : "rgba(4, 10, 18, 0.84)";
    ctx.strokeStyle = state === "PRESSED" ? "#dfff8d" : definition.color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(smoothX - labelWidth / 2, labelY - 15, labelWidth, 21, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = state === "PRESSED" ? "#0a160e" : definition.color;
    ctx.font = "800 9px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(label, smoothX, labelY);

    const curlScore = Math.max(0, Math.min(1, finger.curlScore ?? 0));
    ctx.fillStyle = "rgba(255,255,255,.14)";
    ctx.fillRect(smoothX - 18, smoothY + radius + 7, 36, 3);
    ctx.fillStyle = curlScore >= 0.55 ? "#dfff8d" : definition.color;
    ctx.fillRect(smoothX - 18, smoothY + radius + 7, 36 * curlScore, 3);
    ctx.restore();
  }

  private updateTrail(finger: ProcessedFinger): void {
    if (finger.timestamp === this.lastTrailTimestamps.get(finger.voiceId)) return;
    this.lastTrailTimestamps.set(finger.voiceId, finger.timestamp);
    const trail = this.trails.get(finger.voiceId) ?? [];
    trail.push({ x: finger.smoothX, y: finger.smoothY });
    if (trail.length > 14) trail.shift();
    this.trails.set(finger.voiceId, trail);
  }

  private cursorColor(state: FingerState, baseColor: string): string {
    switch (state) {
      case "CURLING": return "#ffc96b";
      case "MOVING_DOWN": return "#ffc96b";
      case "PRESSED": return "#dfff8d";
      case "RELEASING": return "#79bfff";
      case "COOLDOWN": return "#ac9dff";
      default: return baseColor;
    }
  }

  private project(landmark: NormalizedLandmark): { x: number; y: number } {
    return projectMirroredLandmark(landmark.x, landmark.y, this.frameRect);
  }
}
