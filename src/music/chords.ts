export type ChordId =
  | "c-major"
  | "d-minor"
  | "e-minor"
  | "f-major"
  | "g-major"
  | "a-minor"
  | "b-diminished";

export interface ChordDefinition {
  id: ChordId;
  symbol: string;
  label: string;
  keyIndices: readonly [number, number, number];
  voicing: "Root position" | "1st inversion" | "2nd inversion";
}

interface NoteKey {
  noteName: string;
}

export const DEFAULT_CHORD_ID: ChordId = "c-major";

export const COMMON_CHORDS: readonly ChordDefinition[] = Object.freeze([
  { id: "c-major", symbol: "C", label: "C major", keyIndices: [0, 2, 4], voicing: "Root position" },
  { id: "d-minor", symbol: "Dm", label: "D minor", keyIndices: [1, 3, 5], voicing: "Root position" },
  { id: "e-minor", symbol: "Em", label: "E minor", keyIndices: [2, 4, 6], voicing: "Root position" },
  { id: "f-major", symbol: "F", label: "F major", keyIndices: [3, 5, 7], voicing: "Root position" },
  { id: "g-major", symbol: "G", label: "G major", keyIndices: [4, 6, 8], voicing: "Root position" },
  { id: "a-minor", symbol: "Am", label: "A minor", keyIndices: [5, 7, 9], voicing: "Root position" },
  { id: "b-diminished", symbol: "Bdim", label: "B diminished", keyIndices: [1, 3, 6], voicing: "1st inversion" },
]);

export function isChordId(value: string): value is ChordId {
  return COMMON_CHORDS.some((chord) => chord.id === value);
}

export function chordDefinition(id: ChordId): ChordDefinition {
  const chord = COMMON_CHORDS.find((candidate) => candidate.id === id);
  if (!chord) throw new RangeError(`Unknown chord: ${id}`);
  return chord;
}

export function chordNoteNames(chord: ChordDefinition, keys: readonly NoteKey[]): readonly string[] {
  return chord.keyIndices.map((keyIndex) => {
    const key = keys[keyIndex];
    if (!key) throw new RangeError(`Chord ${chord.label} references missing key ${keyIndex}.`);
    return key.noteName;
  });
}
