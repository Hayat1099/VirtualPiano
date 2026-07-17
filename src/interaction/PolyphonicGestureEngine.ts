import {
  createFingerVoiceId,
  type FingerId,
  type FingerVoiceId,
  type HandId,
} from "../tracking/fingers";
import type { GestureEvent } from "./events";
import {
  FingerStateMachine,
  type FingerInteractionFrame,
  type FingerState,
  type GestureSettings,
} from "./FingerStateMachine";
import type { VirtualKey } from "./KeyboardLayout";

export interface FingerGestureInput extends FingerInteractionFrame {
  handId: HandId;
  fingerId: FingerId;
  voiceId: FingerVoiceId;
}

const TRACKING_LOST_FRAME = {
  detected: false,
  confidence: 0,
  y: 0,
  velocityY: 0,
  downwardVelocity: 0,
  hoveredKeyIndex: null,
} as const;

export class PolyphonicGestureEngine {
  private readonly machines = new Map<FingerVoiceId, FingerStateMachine>();

  public constructor(
    private readonly settings: Readonly<GestureSettings>,
    private readonly keys: readonly VirtualKey[],
  ) {}

  public update(inputs: readonly FingerGestureInput[], timestamp: number): readonly GestureEvent[] {
    const visibleVoices = new Set<FingerVoiceId>();
    const events: GestureEvent[] = [];

    for (const input of inputs) {
      visibleVoices.add(input.voiceId);
      events.push(...this.machineFor(input.handId, input.fingerId).update(input));
    }

    for (const [voiceId, machine] of [...this.machines]) {
      if (visibleVoices.has(voiceId)) continue;
      events.push(...machine.update({ ...TRACKING_LOST_FRAME, timestamp }));
      if (machine.state === "NO_TRACKING" && machine.activeKeyIndex === null) {
        this.machines.delete(voiceId);
      }
    }
    return events;
  }

  public get voiceIds(): readonly FingerVoiceId[] {
    return [...this.machines.keys()];
  }

  public stateFor(voiceId: FingerVoiceId): FingerState {
    return this.machines.get(voiceId)?.state ?? "NO_TRACKING";
  }

  public activeKeyFor(voiceId: FingerVoiceId): number | null {
    return this.machines.get(voiceId)?.activeKeyIndex ?? null;
  }

  public noteVelocityFor(voiceId: FingerVoiceId): number {
    return this.machines.get(voiceId)?.noteVelocity ?? 0;
  }

  public get activeKeyIndices(): readonly number[] {
    const keys: number[] = [];
    for (const machine of this.machines.values()) {
      if (machine.activeKeyIndex !== null) keys.push(machine.activeKeyIndex);
    }
    return keys;
  }

  public reset(): void {
    for (const machine of this.machines.values()) machine.reset();
    this.machines.clear();
  }

  private machineFor(handId: HandId, fingerId: FingerId): FingerStateMachine {
    const voiceId = createFingerVoiceId(handId, fingerId);
    let machine = this.machines.get(voiceId);
    if (!machine) {
      machine = new FingerStateMachine(handId, fingerId, this.settings, this.keys);
      this.machines.set(voiceId, machine);
    }
    return machine;
  }
}
