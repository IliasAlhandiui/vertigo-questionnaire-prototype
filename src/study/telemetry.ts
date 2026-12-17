import { fixtureVersion } from "./model.ts";
import type { Language } from "./fixtures.ts";

type Value = string | number | boolean | null;
type Payload = Record<string, Value>;

const ids = [
  "session_started", "phase_changed", "run_started", "screen_entered", "stage_started", "stage_finished",
  "answer_selected", "answer_committed", "branch_assigned", "branch_change_cancelled",
  "review_opened", "review_edit_opened", "validation_shown", "profile_toggled",
  "navigation_used", "run_finished", "rating_submitted", "help_trial_started",
  "help_opened", "help_closed", "hint_offered", "help_trial_finished",
  "page_visibility_changed", "question_visibility_changed", "input_method_changed", "session_finished",
] as const;
export type EventName = typeof ids[number];
type StudyEvent = { id: string; sequence: number; elapsedMs: number; type: EventName; payload: Payload };

function timingFor(events: readonly StudyEvent[]) {
  const idleThresholdMs = 60_000;
  const timing = { elapsedMs: 0, activeMs: 0, hiddenMs: 0, idleMs: 0, idleThresholdMs };
  let visible = true;
  let lastAction = 0;
  for (const { elapsedMs, type, payload } of events) {
    const interval = elapsedMs - timing.elapsedMs;
    if (visible) {
      const active = Math.max(0, Math.min(interval, lastAction + idleThresholdMs - timing.elapsedMs));
      timing.activeMs += active;
      timing.idleMs += interval - active;
    } else {
      timing.hiddenMs += interval;
    }
    timing.elapsedMs = elapsedMs;
    if (type === "page_visibility_changed") {
      visible = payload.state === "visible";
      if (visible) lastAction = elapsedMs;
    } else if (type !== "question_visibility_changed" && visible) {
      lastAction = elapsedMs;
    }
  }
  return timing;
}

export function createLocalRecorder(language: Language, now = () => performance.now(), id = () => crypto.randomUUID()) {
  const sessionId = id();
  const startedAt = now();
  const events: StudyEvent[] = [];
  let accepting = true;
  return {
    record(type: EventName, payload: Payload = {}) {
      if (!accepting) return;
      events.push({
        id: id(),
        sequence: events.length + 1,
        elapsedMs: Math.round(now() - startedAt),
        type,
        payload,
      });
    },
    snapshot() {
      if (!accepting) return null;
      return {
        dataMode: "local-test", sessionId, language, fixtureVersion, schemaVersion: 1,
        timing: timingFor(events), events: events.slice(),
      };
    },
    clear() {
      accepting = false;
      events.length = 0;
    },
  };
}
