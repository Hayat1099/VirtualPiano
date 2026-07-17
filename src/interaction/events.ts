import type { FingerId, FingerVoiceId, HandId } from "../tracking/fingers";

export interface NoteOnEvent {
  type: "note-on";
  handId: HandId;
  fingerId: FingerId;
  voiceId: FingerVoiceId;
  keyIndex: number;
  midiNote: number;
  frequency: number;
  velocity: number;
  timestamp: number;
}

export interface NoteOffEvent {
  type: "note-off";
  handId: HandId;
  fingerId: FingerId;
  voiceId: FingerVoiceId;
  keyIndex: number;
  midiNote: number;
  timestamp: number;
}

export type GestureEvent = NoteOnEvent | NoteOffEvent;
