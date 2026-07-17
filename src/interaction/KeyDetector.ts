import type { VirtualKey } from "./KeyboardLayout";

export interface HoverResult {
  valid: boolean;
  keyIndex: number | null;
}

export class KeyDetector {
  public constructor(private readonly approachDistance: number) {
    if (!Number.isFinite(approachDistance) || approachDistance < 0 || approachDistance > 1) {
      throw new RangeError("Hover approach distance must be between 0 and 1.");
    }
  }

  public detect(x: number, y: number, keys: readonly VirtualKey[]): HoverResult {
    const firstKey = keys[0];
    const lastKey = keys[keys.length - 1];
    if (!firstKey || !lastKey || !Number.isFinite(x) || !Number.isFinite(y)) {
      return { valid: false, keyIndex: null };
    }

    const interactionTop = Math.max(0, firstKey.yMin - this.approachDistance);
    if (y < interactionTop || y > firstKey.yMax || x < firstKey.xMin || x > lastKey.xMax) {
      return { valid: false, keyIndex: null };
    }

    // Internal boundaries intentionally belong to the key on their right.
    const keyboardWidth = lastKey.xMax - firstKey.xMin;
    const relativeX = (x - firstKey.xMin) / keyboardWidth;
    const candidateIndex = Math.min(keys.length - 1, Math.floor(relativeX * keys.length));
    const key = keys[candidateIndex];
    if (!key || x < key.xMin || x > key.xMax) return { valid: false, keyIndex: null };
    return { valid: true, keyIndex: key.index };
  }
}
