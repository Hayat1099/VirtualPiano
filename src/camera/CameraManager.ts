import { CAMERA_CONSTRAINTS } from "../config/settings";

export type CameraLifecycleEvent = "started" | "stopped" | "disconnected";

export class CameraError extends Error {
  public constructor(
    message: string,
    public readonly code: "unsupported" | "permission-denied" | "not-found" | "unavailable" | "playback",
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "CameraError";
  }
}

export class CameraManager {
  private stream: MediaStream | null = null;
  private startPromise: Promise<MediaStream> | null = null;
  private readonly lifecycleListeners = new Set<(event: CameraLifecycleEvent) => void>();

  public constructor(private readonly video: HTMLVideoElement) {}

  public onLifecycle(listener: (event: CameraLifecycleEvent) => void): () => void {
    this.lifecycleListeners.add(listener);
    return () => this.lifecycleListeners.delete(listener);
  }

  public async start(): Promise<MediaStream> {
    if (this.stream?.active) return this.stream;
    if (this.startPromise) return this.startPromise;

    this.startPromise = this.requestCamera();
    try {
      return await this.startPromise;
    } finally {
      this.startPromise = null;
    }
  }

  public stop(): void {
    if (!this.stream) return;
    for (const track of this.stream.getTracks()) track.stop();
    this.video.pause();
    this.video.srcObject = null;
    this.stream = null;
    this.emit("stopped");
  }

  public get isReady(): boolean {
    return Boolean(this.stream?.active && this.video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA);
  }

  public get dimensions(): { width: number; height: number } {
    return { width: this.video.videoWidth, height: this.video.videoHeight };
  }

  private async requestCamera(): Promise<MediaStream> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new CameraError("This browser does not support webcam access.", "unsupported");
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: CAMERA_CONSTRAINTS,
      });
    } catch (error) {
      throw this.normalizeError(error);
    }

    this.stream = stream;
    const videoTrack = stream.getVideoTracks()[0];
    if (!videoTrack) {
      this.stop();
      throw new CameraError("No video track was returned by the camera.", "not-found");
    }

    videoTrack.addEventListener("ended", () => {
      this.stream = null;
      this.video.srcObject = null;
      this.emit("disconnected");
    }, { once: true });

    this.video.srcObject = stream;
    try {
      await this.waitForMetadata();
      await this.video.play();
    } catch (error) {
      this.stop();
      throw new CameraError("The camera opened but video playback could not start.", "playback", { cause: error });
    }

    this.emit("started");
    return stream;
  }

  private waitForMetadata(): Promise<void> {
    if (this.video.readyState >= HTMLMediaElement.HAVE_METADATA) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const cleanup = (): void => {
        this.video.removeEventListener("loadedmetadata", onLoaded);
        this.video.removeEventListener("error", onError);
      };
      const onLoaded = (): void => { cleanup(); resolve(); };
      const onError = (): void => { cleanup(); reject(this.video.error ?? new Error("Video metadata failed.")); };
      this.video.addEventListener("loadedmetadata", onLoaded, { once: true });
      this.video.addEventListener("error", onError, { once: true });
    });
  }

  private normalizeError(error: unknown): CameraError {
    if (error instanceof DOMException) {
      if (error.name === "NotAllowedError" || error.name === "SecurityError") {
        return new CameraError("Camera permission was denied. Allow camera access and try again.", "permission-denied", { cause: error });
      }
      if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
        return new CameraError("No camera was found. Connect a webcam and try again.", "not-found", { cause: error });
      }
      if (error.name === "NotReadableError" || error.name === "TrackStartError") {
        return new CameraError("The camera is busy or unavailable to the browser.", "unavailable", { cause: error });
      }
    }
    return new CameraError("The camera could not be started.", "unavailable", { cause: error });
  }

  private emit(event: CameraLifecycleEvent): void {
    for (const listener of this.lifecycleListeners) listener(event);
  }
}
