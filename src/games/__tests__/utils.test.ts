import assert from "node:assert/strict";
import test from "node:test";
import type { Word } from "../types";
import { calcReward, makeOptions } from "../utils";

const samplePool: Word[] = [
  { id: "1", en: "cat", tr: "kedi", category: "animals" },
  { id: "2", en: "dog", tr: "köpek", category: "animals" },
  { id: "3", en: "bird", tr: "kuş", category: "animals" },
  { id: "4", en: "fish", tr: "balık", category: "animals" },
  { id: "5", en: "apple", tr: "elma", category: "food" },
  { id: "6", en: "bread", tr: "ekmek", category: "food" },
];

test("makeOptions returns n unique options including the target word", () => {
  const target = samplePool[0];
  const options = makeOptions(target, samplePool, 4);

  assert.equal(options.length, 4);
  const ids = new Set(options.map((o) => o.id));
  assert.equal(ids.size, 4);
  assert.ok(ids.has(target.id));
});

test("makeOptions prefers distractors from the same category", () => {
  const target = samplePool[0]; // animals
  const options = makeOptions(target, samplePool, 4);
  const allAnimals = options.every((o) => o.category === "animals");
  assert.equal(allAnimals, true);
});

test("makeOptions falls back to other categories when same category has fewer items", () => {
  const target = samplePool[4]; // food (only 2 items in food)
  const options = makeOptions(target, samplePool, 4);
  assert.equal(options.length, 4);
  assert.ok(options.some((o) => o.id === "6"));
});

test("calcReward computes stars and xp consistently", () => {
  assert.deepEqual(
    calcReward({ correct: 5, wrong: 0, wrongItemIds: [], score: 50, durationMs: 5000 }),
    { stars: 3, xp: 65 }
  );
  assert.deepEqual(
    calcReward({ correct: 0, wrong: 3, wrongItemIds: ["1", "2", "3"], score: 0, durationMs: 4000 }),
    { stars: 0, xp: 0 }
  );
});
