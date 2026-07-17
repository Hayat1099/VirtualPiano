import { describe, expect, it } from "vitest";
import { assignmentForKeyIndex, FINGER_NOTE_ASSIGNMENTS, keyIndexForFinger } from "./FingerNoteMap";

describe("finger note map", () => {
  it("assigns one unique key to all ten fingers", () => {
    expect(FINGER_NOTE_ASSIGNMENTS).toHaveLength(10);
    expect(new Set(FINGER_NOTE_ASSIGNMENTS.map((assignment) => assignment.keyIndex)).size).toBe(10);
    expect(new Set(FINGER_NOTE_ASSIGNMENTS.map((assignment) => `${assignment.hand}:${assignment.fingerId}`)).size).toBe(10);
  });

  it("maps the left hand from C through G", () => {
    expect(keyIndexForFinger("left", "pinky")).toBe(0);
    expect(keyIndexForFinger("left", "thumb")).toBe(4);
  });

  it("maps the right hand from A through E", () => {
    expect(keyIndexForFinger("right", "thumb")).toBe(5);
    expect(keyIndexForFinger("right", "pinky")).toBe(9);
  });

  it("supports stable suffixed hand ids and rejects unknown hands", () => {
    expect(keyIndexForFinger("left-2", "index")).toBe(3);
    expect(keyIndexForFinger("right-2", "ring")).toBe(8);
    expect(keyIndexForFinger("unknown-1", "index")).toBeNull();
    expect(assignmentForKeyIndex(20)).toBeNull();
  });
});
