import type { FingerId } from "./fingers";

interface LandmarkPoint {
  x: number;
  y: number;
  z: number;
}

const JOINT_CHAINS: Readonly<Record<FingerId, readonly [number, number, number, number]>> = {
  thumb: [1, 2, 3, 4],
  index: [5, 6, 7, 8],
  middle: [9, 10, 11, 12],
  ring: [13, 14, 15, 16],
  pinky: [17, 18, 19, 20],
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function bendAt(a: LandmarkPoint, b: LandmarkPoint, c: LandmarkPoint): number {
  const ab = { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
  const cb = { x: c.x - b.x, y: c.y - b.y, z: c.z - b.z };
  const denominator = Math.hypot(ab.x, ab.y, ab.z) * Math.hypot(cb.x, cb.y, cb.z);
  if (denominator <= Number.EPSILON) return 0;
  const cosine = Math.max(-1, Math.min(1, (ab.x * cb.x + ab.y * cb.y + ab.z * cb.z) / denominator));
  const angle = Math.acos(cosine);
  return clamp01((Math.PI - angle) / (Math.PI / 2));
}

function distance(a: LandmarkPoint, b: LandmarkPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function thumbOppositionScore(landmarks: readonly LandmarkPoint[], tip: LandmarkPoint): number {
  const wrist = landmarks[0];
  const indexMcp = landmarks[5];
  const middleMcp = landmarks[9];
  const ringMcp = landmarks[13];
  const pinkyMcp = landmarks[17];
  if (!wrist || !indexMcp || !middleMcp || !ringMcp || !pinkyMcp) return 0;

  const palmCenter = {
    x: (wrist.x + indexMcp.x + middleMcp.x + ringMcp.x + pinkyMcp.x) / 5,
    y: (wrist.y + indexMcp.y + middleMcp.y + ringMcp.y + pinkyMcp.y) / 5,
    z: (wrist.z + indexMcp.z + middleMcp.z + ringMcp.z + pinkyMcp.z) / 5,
  };
  const palmWidth = distance(indexMcp, pinkyMcp);
  if (palmWidth <= Number.EPSILON) return 0;
  const normalizedTipDistance = distance(tip, palmCenter) / palmWidth;
  return clamp01((1.05 - normalizedTipDistance) / 0.65);
}

export function calculateFingerCurl(landmarks: readonly LandmarkPoint[], fingerId: FingerId): number {
  const [baseIndex, middleIndex, distalIndex, tipIndex] = JOINT_CHAINS[fingerId];
  const base = landmarks[baseIndex];
  const middle = landmarks[middleIndex];
  const distal = landmarks[distalIndex];
  const tip = landmarks[tipIndex];
  if (!base || !middle || !distal || !tip) return 0;
  const proximalBend = bendAt(base, middle, distal);
  const distalBend = bendAt(middle, distal, tip);
  const jointCurl = clamp01(proximalBend * 0.65 + distalBend * 0.35);
  if (fingerId !== "thumb") return jointCurl;

  const opposition = thumbOppositionScore(landmarks, tip);
  const flexionCurl = jointCurl * 0.72;
  const palmCurl = opposition * 0.75 + jointCurl * 0.25;
  return clamp01(Math.max(flexionCurl, palmCurl));
}
