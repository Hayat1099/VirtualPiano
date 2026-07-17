import { describe, expect, it } from "vitest";
import { calculateCoverRect, projectMirroredLandmark } from "./coordinates";

describe("mirrored video coordinates", () => {
  it("mirrors X while preserving Y for a matching aspect ratio", () => {
    const rect = calculateCoverRect(1280, 720, 1280, 720);
    expect(projectMirroredLandmark(0.25, 0.4, rect)).toEqual({ x: 960, y: 288 });
  });

  it("accounts for horizontal cropping in a portrait target", () => {
    const rect = calculateCoverRect(1280, 720, 600, 800);
    const leftSourceEdge = projectMirroredLandmark(1, 0.5, rect);
    const center = projectMirroredLandmark(0.5, 0.5, rect);
    expect(rect.width).toBeCloseTo(1422.222, 2);
    expect(leftSourceEdge.x).toBeLessThan(0);
    expect(center).toEqual({ x: 300, y: 400 });
  });
});
