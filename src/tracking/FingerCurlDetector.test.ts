import { describe, expect, it } from "vitest";
import { calculateFingerCurl } from "./FingerCurlDetector";

function landmarksFor(chain: readonly [number, number, number, number], points: readonly {x: number; y: number; z: number}[]) {
  const landmarks = Array.from({length: 21}, () => ({x: 0, y: 0, z: 0}));
  chain.forEach((index, pointIndex) => { landmarks[index] = points[pointIndex] ?? {x: 0, y: 0, z: 0}; });
  return landmarks;
}

describe("finger curl detection", () => {
  it("scores a straight finger as relaxed", () => {
    const landmarks = landmarksFor([5, 6, 7, 8], [
      {x: 0, y: 3, z: 0}, {x: 0, y: 2, z: 0}, {x: 0, y: 1, z: 0}, {x: 0, y: 0, z: 0},
    ]);
    expect(calculateFingerCurl(landmarks, "index")).toBeCloseTo(0);
  });

  it("scores a finger with two right-angle bends as pressed", () => {
    const landmarks = landmarksFor([9, 10, 11, 12], [
      {x: 0, y: 3, z: 0}, {x: 0, y: 2, z: 0}, {x: 1, y: 2, z: 0}, {x: 1, y: 3, z: 0},
    ]);
    expect(calculateFingerCurl(landmarks, "middle")).toBeCloseTo(1);
  });

  it("returns a safe relaxed score when landmarks are incomplete", () => {
    expect(calculateFingerCurl([], "thumb")).toBe(0);
  });

  it("keeps an extended thumb below its press threshold", () => {
    const landmarks = Array.from({length: 21}, () => ({x: 0, y: 0, z: 0}));
    landmarks[0] = {x: 0.5, y: 1, z: 0};
    landmarks[5] = {x: 0.25, y: 0.5, z: 0};
    landmarks[9] = {x: 0.43, y: 0.42, z: 0};
    landmarks[13] = {x: 0.58, y: 0.44, z: 0};
    landmarks[17] = {x: 0.75, y: 0.52, z: 0};
    landmarks[1] = {x: 0.32, y: 0.62, z: 0};
    landmarks[2] = {x: 0.22, y: 0.55, z: 0};
    landmarks[3] = {x: 0.12, y: 0.48, z: 0};
    landmarks[4] = {x: 0.02, y: 0.41, z: 0};
    expect(calculateFingerCurl(landmarks, "thumb")).toBeLessThan(0.24);
  });

  it("recognizes a thumb opposed into the palm as pressed", () => {
    const landmarks = Array.from({length: 21}, () => ({x: 0, y: 0, z: 0}));
    landmarks[0] = {x: 0.5, y: 1, z: 0};
    landmarks[5] = {x: 0.25, y: 0.5, z: 0};
    landmarks[9] = {x: 0.43, y: 0.42, z: 0};
    landmarks[13] = {x: 0.58, y: 0.44, z: 0};
    landmarks[17] = {x: 0.75, y: 0.52, z: 0};
    landmarks[1] = {x: 0.32, y: 0.62, z: 0};
    landmarks[2] = {x: 0.35, y: 0.54, z: 0};
    landmarks[3] = {x: 0.43, y: 0.5, z: 0};
    landmarks[4] = {x: 0.5, y: 0.58, z: 0};
    expect(calculateFingerCurl(landmarks, "thumb")).toBeGreaterThan(0.45);
  });
});
