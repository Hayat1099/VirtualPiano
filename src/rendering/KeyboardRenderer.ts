import type { VirtualKey } from "../interaction/KeyboardLayout";
import { assignmentForKeyIndex } from "../music/FingerNoteMap";

export class KeyboardRenderer {
  private readonly triggerTimes = new Map<number, number>();
  private guidedKeyIndices: ReadonlySet<number> = new Set();

  public constructor(private readonly context: CanvasRenderingContext2D) {}

  public trigger(keyIndex: number, timestamp: number): void {
    this.triggerTimes.set(keyIndex, timestamp);
  }

  public setGuidedKeys(keyIndices: ReadonlySet<number>): void {
    this.guidedKeyIndices = new Set(keyIndices);
  }

  public draw(keys: readonly VirtualKey[], width: number, height: number): void {
    const firstKey = keys[0];
    const lastKey = keys[keys.length - 1];
    if (!firstKey || !lastKey) return;

    const ctx = this.context;
    const keyboardX = firstKey.xMin * width;
    const keyboardY = firstKey.yMin * height;
    const keyboardWidth = (lastKey.xMax - firstKey.xMin) * width;
    const keyboardHeight = (firstKey.yMax - firstKey.yMin) * height;
    const gap = Math.max(2, Math.min(5, width * 0.003));
    const hoveredKeys = keys.filter((key) => key.hovered);
    const pressedKeys = keys.filter((key) => key.pressed);

    ctx.save();
    ctx.fillStyle = "rgba(4, 9, 17, 0.68)";
    this.roundedRect(keyboardX - 9, keyboardY - 38, keyboardWidth + 18, keyboardHeight + 47, 18);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.13)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = "700 9px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textBaseline = "middle";
    ctx.letterSpacing = "1.4px";
    ctx.fillStyle = "rgba(229, 241, 237, 0.5)";
    ctx.fillText(
      `10-FINGER NOTE MAP  /  ${firstKey.noteName}—${lastKey.noteName}`,
      keyboardX + 3,
      keyboardY - 19,
    );

    if (pressedKeys.length > 0) {
      ctx.textAlign = "right";
      ctx.fillStyle = "#dfff8d";
      ctx.fillText(`PRESS  ${pressedKeys.map((key) => key.noteName).join(" + ")}`, keyboardX + keyboardWidth - 3, keyboardY - 19);
      ctx.textAlign = "left";
    } else if (hoveredKeys.length > 0) {
      ctx.textAlign = "right";
      ctx.fillStyle = "#75ffd7";
      ctx.fillText(`HOVER  ${hoveredKeys.map((key) => key.noteName).join(" + ")}`, keyboardX + keyboardWidth - 3, keyboardY - 19);
      ctx.textAlign = "left";
    }

    for (const key of keys) this.drawKey(key, width, height, gap, this.guidedKeyIndices.has(key.index));
    ctx.restore();
  }

  private drawKey(key: VirtualKey, width: number, height: number, gap: number, guided: boolean): void {
    const ctx = this.context;
    const x = key.xMin * width + gap / 2;
    const y = key.yMin * height;
    const keyWidth = (key.xMax - key.xMin) * width - gap;
    const keyHeight = (key.yMax - key.yMin) * height;
    const assignment = assignmentForKeyIndex(key.index);

    ctx.save();
    if (key.pressed) {
      ctx.shadowColor = "rgba(214, 255, 112, 0.78)";
      ctx.shadowBlur = 38;
      const gradient = ctx.createLinearGradient(0, y, 0, y + keyHeight);
      gradient.addColorStop(0, "rgba(226, 255, 142, 1)");
      gradient.addColorStop(1, "rgba(104, 238, 173, 0.98)");
      ctx.fillStyle = gradient;
    } else if (key.hovered) {
      ctx.shadowColor = "rgba(77, 255, 202, 0.55)";
      ctx.shadowBlur = 28;
      const gradient = ctx.createLinearGradient(0, y, 0, y + keyHeight);
      gradient.addColorStop(0, "rgba(139, 255, 221, 0.98)");
      gradient.addColorStop(1, "rgba(68, 221, 178, 0.92)");
      ctx.fillStyle = gradient;
    } else if (guided) {
      ctx.shadowColor = "rgba(255, 203, 112, 0.34)";
      ctx.shadowBlur = 20;
      const gradient = ctx.createLinearGradient(0, y, 0, y + keyHeight);
      gradient.addColorStop(0, "rgba(255, 232, 180, 0.96)");
      gradient.addColorStop(1, "rgba(224, 180, 104, 0.9)");
      ctx.fillStyle = gradient;
    } else {
      const gradient = ctx.createLinearGradient(0, y, 0, y + keyHeight);
      gradient.addColorStop(0, "rgba(244, 249, 247, 0.9)");
      gradient.addColorStop(1, "rgba(187, 201, 198, 0.82)");
      ctx.fillStyle = gradient;
    }

    this.roundedRect(x, y, keyWidth, keyHeight, Math.min(11, keyWidth * 0.1));
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = key.pressed
      ? "rgba(244, 255, 211, 1)"
      : key.hovered
        ? "rgba(210, 255, 241, 0.95)"
        : guided ? "rgba(255, 224, 159, 0.98)" : "rgba(255, 255, 255, 0.62)";
    ctx.lineWidth = key.pressed ? 2 : key.hovered || guided ? 1.5 : 1;
    ctx.stroke();

    ctx.fillStyle = key.hovered || key.pressed || guided ? "#06140f" : "rgba(7, 14, 20, 0.86)";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = `800 ${Math.max(12, Math.min(17, keyWidth * 0.17))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(key.noteName, x + keyWidth / 2, y + keyHeight - 34);
    ctx.fillStyle = key.hovered || key.pressed || guided ? "rgba(6, 20, 15, 0.55)" : "rgba(7, 14, 20, 0.42)";
    ctx.font = "600 8px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(assignment?.shortLabel ?? "—", x + keyWidth / 2, y + keyHeight - 20);
    ctx.font = "600 7px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(String(key.midiNote), x + keyWidth / 2, y + keyHeight - 8);

    if (key.hovered || key.pressed || guided) {
      ctx.fillStyle = guided && !key.hovered && !key.pressed
        ? "rgba(107, 67, 12, 0.7)"
        : "rgba(5, 19, 14, 0.7)";
      this.roundedRect(x + keyWidth * 0.22, y + 10, keyWidth * 0.56, 4, 2);
      ctx.fill();
    }

    const triggeredAt = this.triggerTimes.get(key.index);
    if (triggeredAt !== undefined) {
      const progress = (performance.now() - triggeredAt) / 320;
      if (progress >= 1) {
        this.triggerTimes.delete(key.index);
      } else if (progress >= 0) {
        const expansion = 5 + progress * 14;
        ctx.globalAlpha = 1 - progress;
        ctx.strokeStyle = "#dfff8d";
        ctx.lineWidth = 3 - progress * 2;
        this.roundedRect(x - expansion, y - expansion, keyWidth + expansion * 2, keyHeight + expansion * 2, 14);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private roundedRect(x: number, y: number, width: number, height: number, radius: number): void {
    const ctx = this.context;
    const safeRadius = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + safeRadius, y);
    ctx.arcTo(x + width, y, x + width, y + height, safeRadius);
    ctx.arcTo(x + width, y + height, x, y + height, safeRadius);
    ctx.arcTo(x, y + height, x, y, safeRadius);
    ctx.arcTo(x, y, x + width, y, safeRadius);
    ctx.closePath();
  }
}
