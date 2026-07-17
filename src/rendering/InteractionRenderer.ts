import type { VirtualKey } from "../interaction/KeyboardLayout";

export interface InteractionGuides {
  interactionMode?: "tap" | "hover" | "curl";
  activationLineY: number;
  releaseLineY: number;
}

export class InteractionRenderer {
  public constructor(private readonly context: CanvasRenderingContext2D) {}

  public draw(
    keys: readonly VirtualKey[],
    guides: Readonly<InteractionGuides>,
    activeKeyCount: number,
    width: number,
    height: number,
  ): void {
    const firstKey = keys[0];
    const lastKey = keys[keys.length - 1];
    if (!firstKey || !lastKey) return;
    const xMin = firstKey.xMin * width;
    const xMax = lastKey.xMax * width;

    const hoverMode = guides.interactionMode === "hover";
    const curlMode = guides.interactionMode === "curl";
    if (!hoverMode && !curlMode) {
      this.drawGuide(xMin, xMax, guides.releaseLineY * height, "RELEASE", "rgba(118, 185, 255, 0.72)", [5, 7]);
      this.drawGuide(xMin, xMax, guides.activationLineY * height, "ACTIVATE", "rgba(91, 255, 208, 0.88)", [10, 6]);
    }

    const ctx = this.context;
    ctx.save();
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.font = "700 9px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.letterSpacing = "1.1px";
    ctx.fillStyle = activeKeyCount > 0 ? "#dfff8d" : "rgba(226, 240, 235, 0.62)";
    ctx.fillText(
      activeKeyCount > 0
        ? `FINGER PRESS · ${activeKeyCount} ACTIVE`
        : curlMode ? "RELAX TO RELEASE · CURL A FINGER TO PLAY" : hoverMode ? "MOVE OVER A KEY TO PLAY" : "TWO-HAND TAP READY",
      xMax - 4,
      (hoverMode || curlMode ? firstKey.yMin : guides.releaseLineY) * height - 8,
    );
    ctx.restore();
  }

  private drawGuide(
    xMin: number,
    xMax: number,
    y: number,
    label: string,
    color: string,
    dash: number[],
  ): void {
    const ctx = this.context;
    ctx.save();
    ctx.setLineDash(dash);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(xMin, y);
    ctx.lineTo(xMax, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.font = "700 8px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textBaseline = "bottom";
    ctx.fillText(label, xMin + 5, y - 5);
    ctx.restore();
  }
}
