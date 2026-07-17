import type { FingerId, HandId } from "../tracking/fingers";

export interface FingerNoteAssignment {
  keyIndex: number;
  hand: "left" | "right";
  fingerId: FingerId;
  shortLabel: string;
  label: string;
}

export const FINGER_NOTE_ASSIGNMENTS: readonly FingerNoteAssignment[] = Object.freeze([
  { keyIndex: 0, hand: "left", fingerId: "pinky", shortLabel: "L-P", label: "Left pinky" },
  { keyIndex: 1, hand: "left", fingerId: "ring", shortLabel: "L-R", label: "Left ring" },
  { keyIndex: 2, hand: "left", fingerId: "middle", shortLabel: "L-M", label: "Left middle" },
  { keyIndex: 3, hand: "left", fingerId: "index", shortLabel: "L-I", label: "Left index" },
  { keyIndex: 4, hand: "left", fingerId: "thumb", shortLabel: "L-T", label: "Left thumb" },
  { keyIndex: 5, hand: "right", fingerId: "thumb", shortLabel: "R-T", label: "Right thumb" },
  { keyIndex: 6, hand: "right", fingerId: "index", shortLabel: "R-I", label: "Right index" },
  { keyIndex: 7, hand: "right", fingerId: "middle", shortLabel: "R-M", label: "Right middle" },
  { keyIndex: 8, hand: "right", fingerId: "ring", shortLabel: "R-R", label: "Right ring" },
  { keyIndex: 9, hand: "right", fingerId: "pinky", shortLabel: "R-P", label: "Right pinky" },
]);

export function keyIndexForFinger(handId: HandId, fingerId: FingerId): number | null {
  const hand = handId.startsWith("left") ? "left" : handId.startsWith("right") ? "right" : null;
  if (!hand) return null;
  return FINGER_NOTE_ASSIGNMENTS.find((assignment) => (
    assignment.hand === hand && assignment.fingerId === fingerId
  ))?.keyIndex ?? null;
}

export function assignmentForKeyIndex(keyIndex: number): FingerNoteAssignment | null {
  return FINGER_NOTE_ASSIGNMENTS.find((assignment) => assignment.keyIndex === keyIndex) ?? null;
}
