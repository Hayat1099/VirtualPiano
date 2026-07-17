export interface VirtualKey {
  index: number;
  noteName: string;
  midiNote: number;
  frequency: number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  hovered: boolean;
  pressed: boolean;
}

export interface KeyboardGeometry {
  width: number;
  height: number;
  bottomMargin: number;
}

const NOTE_DEFINITIONS: ReadonlyArray<
  Readonly<{ noteName: string; midiNote: number; frequency: number }>
> = [
  { noteName: "C4", midiNote: 60, frequency: 261.63 },
  { noteName: "D4", midiNote: 62, frequency: 293.66 },
  { noteName: "E4", midiNote: 64, frequency: 329.63 },
  { noteName: "F4", midiNote: 65, frequency: 349.23 },
  { noteName: "G4", midiNote: 67, frequency: 392.0 },
  { noteName: "A4", midiNote: 69, frequency: 440.0 },
  { noteName: "B4", midiNote: 71, frequency: 493.88 },
  { noteName: "C5", midiNote: 72, frequency: 523.25 },
  { noteName: "D5", midiNote: 74, frequency: 587.33 },
  { noteName: "E5", midiNote: 76, frequency: 659.25 },
];

export const MINIMUM_OCTAVE_SHIFT = -2;
export const MAXIMUM_OCTAVE_SHIFT = 2;

function midiFrequency(midiNote: number): number {
  return 440 * 2 ** ((midiNote - 69) / 12);
}

function transposeNoteName(noteName: string, octaveShift: number): string {
  const octave = Number(noteName.slice(-1));
  return `${noteName.slice(0, -1)}${octave + octaveShift}`;
}

export class KeyboardLayout {
  private readonly mutableKeys: VirtualKey[];
  private currentOctaveShift = 0;

  public constructor(geometry: Readonly<KeyboardGeometry>) {
    this.validateGeometry(geometry);
    const xMin = (1 - geometry.width) / 2;
    const yMax = 1 - geometry.bottomMargin;
    const yMin = yMax - geometry.height;
    const keyWidth = geometry.width / NOTE_DEFINITIONS.length;

    this.mutableKeys = NOTE_DEFINITIONS.map((note, index) => ({
      index,
      noteName: note.noteName,
      midiNote: note.midiNote,
      frequency: note.frequency,
      xMin: xMin + index * keyWidth,
      xMax: xMin + (index + 1) * keyWidth,
      yMin,
      yMax,
      hovered: false,
      pressed: false,
    }));
  }

  public get keys(): readonly VirtualKey[] {
    return this.mutableKeys;
  }

  public get octaveShift(): number {
    return this.currentOctaveShift;
  }

  public setOctaveShift(octaveShift: number): void {
    if (
      !Number.isInteger(octaveShift)
      || octaveShift < MINIMUM_OCTAVE_SHIFT
      || octaveShift > MAXIMUM_OCTAVE_SHIFT
    ) {
      throw new RangeError(`Octave shift must be an integer from ${MINIMUM_OCTAVE_SHIFT} to ${MAXIMUM_OCTAVE_SHIFT}.`);
    }
    this.currentOctaveShift = octaveShift;
    for (const key of this.mutableKeys) {
      const definition = NOTE_DEFINITIONS[key.index];
      if (!definition) continue;
      key.noteName = transposeNoteName(definition.noteName, octaveShift);
      key.midiNote = definition.midiNote + octaveShift * 12;
      key.frequency = midiFrequency(key.midiNote);
    }
  }

  public setHoveredKey(keyIndex: number | null): void {
    for (const key of this.mutableKeys) key.hovered = key.index === keyIndex;
  }

  public setHoveredKeys(keyIndices: ReadonlySet<number>): void {
    for (const key of this.mutableKeys) key.hovered = keyIndices.has(key.index);
  }

  public setPressedKey(keyIndex: number | null): void {
    for (const key of this.mutableKeys) key.pressed = key.index === keyIndex;
  }

  public setPressedKeys(keyIndices: ReadonlySet<number>): void {
    for (const key of this.mutableKeys) key.pressed = keyIndices.has(key.index);
  }

  public clearInteraction(): void {
    for (const key of this.mutableKeys) {
      key.hovered = false;
      key.pressed = false;
    }
  }

  private validateGeometry(geometry: Readonly<KeyboardGeometry>): void {
    const { width, height, bottomMargin } = geometry;
    if (!Number.isFinite(width) || width <= 0 || width > 1) {
      throw new RangeError("Keyboard width must be greater than 0 and no more than 1.");
    }
    if (!Number.isFinite(height) || height <= 0 || height > 1) {
      throw new RangeError("Keyboard height must be greater than 0 and no more than 1.");
    }
    if (!Number.isFinite(bottomMargin) || bottomMargin < 0 || bottomMargin >= 1) {
      throw new RangeError("Keyboard bottom margin must be between 0 and 1.");
    }
    if (height + bottomMargin > 1) {
      throw new RangeError("Keyboard height and bottom margin must fit inside the viewport.");
    }
  }
}
