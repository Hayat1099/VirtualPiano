export type FingerId = "thumb" | "index" | "middle" | "ring" | "pinky";
export type HandId = "left" | "right" | `unknown-${number}` | `left-${number}` | `right-${number}`;
export type FingerVoiceId = `${HandId}:${FingerId}`;

export interface FingerDefinition {
  id: FingerId;
  label: string;
  shortLabel: string;
  landmarkIndex: 4 | 8 | 12 | 16 | 20;
  color: string;
}

export const FINGER_DEFINITIONS: readonly FingerDefinition[] = Object.freeze([
  { id: "thumb", label: "Thumb", shortLabel: "T", landmarkIndex: 4, color: "#ff9f7a" },
  { id: "index", label: "Index", shortLabel: "I", landmarkIndex: 8, color: "#75ffd7" },
  { id: "middle", label: "Middle", shortLabel: "M", landmarkIndex: 12, color: "#ffd66f" },
  { id: "ring", label: "Ring", shortLabel: "R", landmarkIndex: 16, color: "#78b8ff" },
  { id: "pinky", label: "Pinky", shortLabel: "P", landmarkIndex: 20, color: "#c49aff" },
]);

export const FINGER_IDS: readonly FingerId[] = Object.freeze(FINGER_DEFINITIONS.map((finger) => finger.id));

export function fingerDefinition(fingerId: FingerId): FingerDefinition {
  const definition = FINGER_DEFINITIONS.find((candidate) => candidate.id === fingerId);
  if (!definition) throw new Error(`Unknown finger ${fingerId}`);
  return definition;
}

export function createFingerVoiceId(handId: HandId, fingerId: FingerId): FingerVoiceId {
  return `${handId}:${fingerId}`;
}

export function handShortLabel(handId: HandId): string {
  if (handId.startsWith("left")) return "L";
  if (handId.startsWith("right")) return "R";
  return "?";
}
