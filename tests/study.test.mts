import assert from "node:assert/strict";
import test from "node:test";
import { catalogueA, catalogueB, profiles } from "../src/study/fixtures.ts";
import { assignment, getBranch, moveToBranch, pagesFor, scoreRun } from "../src/study/model.ts";
import { createLocalRecorder } from "../src/study/telemetry.ts";

test("the four study cells present each layout and each profile once", () => {
  const cells = [0, 1, 2, 3].map((cell) => assignment(cell, cell));
  assert.equal(new Set(cells.map(({ runs }) => JSON.stringify(runs[0]))).size, 4);
  assert.equal(new Set(cells.map(({ help }) => JSON.stringify(help[0]))).size, 4);
  for (const { runs, help } of cells) {
    assert.notEqual(runs[0].variant, runs[1].variant);
    assert.notEqual(runs[0].profileIndex, runs[1].profileIndex);
    assert.notEqual(help[0].termIndex, help[1].termIndex);
    assert.notEqual(help[0].affordance, help[1].affordance);
  }
});

test("grouping changes pagination only and exposes every question once", () => {
  for (const catalogue of [catalogueA, catalogueB["1"], catalogueB["2"]]) {
    assert.deepEqual(pagesFor(catalogue, "single").flat(), catalogue);
    assert.deepEqual(pagesFor(catalogue, "grouped").flat(), catalogue);
    assert.equal(pagesFor(catalogue, "grouped").length, Math.ceil(catalogue.length / 2));
  }
});

test("same-branch edits retain B and changing branch resets only the previous B", () => {
  const earlier = { "a-trigger": "movement", "a-company": "yes", "b1-motion": "turning" };
  assert.equal(getBranch(earlier), "1");
  assert.equal(moveToBranch(earlier, "1", "1"), earlier);
  const changed = { ...earlier, "a-trigger": "rest" };
  assert.equal(getBranch(changed), "2");
  assert.deepEqual(moveToBranch(changed, "1", "2"), { "a-trigger": "rest", "a-company": "yes" });
  assert.equal(earlier["b1-motion"], "turning");
});

test("scoring keeps omissions in the denominator and flags wrong-branch B scores", () => {
  const profile = profiles[0];
  const answers = { ...profile.expected, "a-company": profile.correctedCompany, "b1-location": undefined };
  const result = scoreRun(answers, "1", 0);
  assert.deepEqual(result.a, { correct: 5, total: 5, missing: 0 });
  assert.deepEqual(result.b, { correct: 3, total: 4, missing: 1 });
  assert.equal(result.correctionApplied, true);
  assert.equal(scoreRun({ ...answers, "a-trigger": "rest" }, "2", 0).b, null);
});

test("local telemetry separates hidden and idle time and stays cleared after withdrawal", () => {
  let time = 0;
  let id = 0;
  const recorder = createLocalRecorder("de", () => time, () => `id-${++id}`);
  recorder.record("session_started");
  time = 65_000;
  recorder.record("page_visibility_changed", { state: "hidden" });
  time = 70_000;
  recorder.record("page_visibility_changed", { state: "visible" });
  time = 71_000;
  recorder.record("session_finished");
  const snapshot = recorder.snapshot();
  assert.deepEqual(snapshot?.events.map(({ sequence }) => sequence), [1, 2, 3, 4]);
  assert.deepEqual(snapshot?.timing, {
    elapsedMs: 71_000, activeMs: 61_000, hiddenMs: 5_000, idleMs: 5_000, idleThresholdMs: 60_000,
  });
  recorder.clear();
  recorder.record("session_finished");
  assert.equal(recorder.snapshot(), null);
});

test("local telemetry generates UUIDs when randomUUID is unavailable over HTTP", () => {
  const crypto = globalThis.crypto;
  const original = Object.getOwnPropertyDescriptor(crypto, "randomUUID");
  Object.defineProperty(crypto, "randomUUID", { configurable: true, value: undefined });
  try {
    const recorder = createLocalRecorder("en");
    recorder.record("session_started");
    recorder.record("session_finished");
    const snapshot = recorder.snapshot();
    assert.ok(snapshot);
    const ids = [snapshot.sessionId, ...snapshot.events.map(({ id }) => id)];
    for (const id of ids) {
      assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
    assert.equal(new Set(ids).size, ids.length);
  } finally {
    if (original) Object.defineProperty(crypto, "randomUUID", original);
    else Reflect.deleteProperty(crypto, "randomUUID");
  }
});
