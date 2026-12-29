import test from "node:test";
import assert from "node:assert/strict";
import {
  createRun,
  tick,
  jump,
  slide,
  step,
  flying,
  guarded,
} from "../public/map.js";
import {
  heroes,
  relics,
  swan,
  puff,
  wings,
  sugar,
  guardSeconds,
} from "../public/gameData.js";
import { load, key } from "../public/save.js";
import { pose, CAST, RUN } from "../public/animation.js";

function track(hero = swan, pet = puff.pet, gear = [], level = 0) {
  const r = createRun({
    map: 0,
    team: { hero, pet, gear },
    levels: relics.map(() => level),
  });
  r.blocks = [];
  r.items = [];
  return r;
}
function advance(r, seconds, held = false) {
  for (let i = 0; i < Math.round(seconds / step); i++) tick(r, held);
}
function hazard(r, k = "J") {
  r.blocks = [{ k, x: r.x, w: 55, h: 260 }];
  tick(r);
}
test("every cookie gets three seconds of collision protection starting at skill end", () => {
  for (let i = 0; i < heroes.length; i++) {
    const r = track(i);
    r.ready = step;
    tick(r);
    const end = r.t + r.hero.duration;
    if (r.hero.duration) {
      assert.ok(!guarded(r));
      if (![2, 5, swan].includes(i)) {
        hazard(r);
        assert.equal(r.hits, 1);
      }
      while (r.t < end) tick(r);
    }
    assert.ok(guarded(r), r.hero.name);
    assert.equal(r.guardUntil, end + 3);
    r.shield = true;
    r.combo = 23;
    r.hp = 1;
    hazard(r, "G");
    advance(r, guardSeconds - 0.05);
    hazard(r, "S");
    assert.ok(!r.ended && r.shield && guarded(r));
    assert.equal(r.combo, 23);
    advance(r, 0.05);
    assert.ok(!guarded(r));
    r.hp = 48;
    r.shield = false;
    const hits = r.hits;
    hazard(r);
    assert.equal(r.hits, hits + 1);
    assert.equal(r.combo, 0);
  }
});
test("flight lifts off mid-slide, floats on release, ignores obstacles and drains no energy", () => {
  const r = track();
  assert.equal(r.ready, 24);
  slide(r, true);
  r.ready = step;
  tick(r);
  assert.ok(flying(r) && !r.slide);
  assert.equal(pose(r)[0], CAST);
  const start = r.x;
  r.shield = true;
  r.combo = 25;
  advance(r, 1, true);
  const high = r.y;
  assert.ok(high > 180 && high < 250);
  hazard(r, "S");
  jump(r);
  slide(r, true);
  assert.equal(r.jumps, 0);
  assert.ok(!r.slide);
  advance(r, 1.3);
  assert.ok(r.y > 0 && r.y < high);
  hazard(r, "D");
  advance(r, 0.5, true);
  assert.ok(r.y > 100 && r.x > start);
  while (flying(r)) {
    assert.ok(r.y > 0);
    assert.equal(r.hp, r.max);
    tick(r, true);
  }
  assert.ok(r.shield && guarded(r) && !r.hits);
  assert.equal(r.combo, 25);
  assert.equal(r.bonus.sugar, 3000);
  advance(r, 0.6);
  assert.equal(r.y, 0);
  assert.equal(pose(r)[0], RUN);
  jump(r);
  assert.equal(r.jumps, 1);
  assert.equal(r.ready, 24 + step);
});
test("sugar arrives one grain at a time, with a pet bonus independent of gear", () => {
  for (const [pet, perGrain] of [
    [0, 75],
    [puff.pet, 100],
  ]) {
    const r = track(swan, pet);
    r.ready = step;
    tick(r);
    assert.equal(r.drops.length, 30);
    assert.equal(r.score, 0);
    advance(r, 0.8);
    assert.equal(r.score, perGrain);
    advance(r, 4.2);
    assert.equal(r.score, sugar.count * perGrain);
    assert.equal(r.drops.length, 0);
    assert.equal(r.combo, 0);
  }
});
test("Puff restores five HP at each 40-combo milestone, also with other cookies", () => {
  const r = track(0);
  r.hp = 30;
  for (let i = 1; i <= 81; i++) {
    r.items = [{ k: "B", x: r.x, y: 32 }];
    const hp = r.hp;
    tick(r);
    // Allow the ordinary fraction of HP spent during this physics step.
    assert.ok(Math.abs(r.hp - hp - (i % 40 === 0 ? 5 : 0)) < 0.03);
  }
});
test("rainbow once per run, then gold every 22s even across laps, upgrade scales both", () => {
  for (const level of [0, 3]) {
    const r = track(0, 0, [wings.gear], level);
    const base = 100 + level * 20;
    r.hp = 500;
    advance(r, 9.95);
    assert.equal(r.drops.length, 0);
    advance(r, 0.1);
    assert.equal(r.drops.length, 8);
    assert.ok(r.drops.every((d) => d.kind === "rainbow"));
    assert.equal(r.bonus.rainbow, 0);
    advance(r, 2.4);
    assert.equal(r.bonus.rainbow, 8 * 3 * base);
    r.finish = r.x;
    tick(r);
    assert.equal(r.laps, 1);
    r.blocks = r.items = [];
    assert.equal(r.wingAt, 32);
    for (const due of [32, 54]) {
      while (r.t < due - step) tick(r);
      assert.equal(r.drops.length, 0);
      advance(r, 2 * step);
      assert.equal(r.drops.length, 5);
      advance(r, 2.4);
      assert.equal(r.bonus.gold, (due === 32 ? 5 : 10) * base);
      assert.equal(r.bonus.rainbow, 8 * 3 * base);
    }
  }
  const r = track();
  advance(r, 12.5);
  assert.equal(r.score, 0);
});
test("simultaneous wing and sugar waves award by arrival and stop at game over", () => {
  const r = track(swan, puff.pet, [wings.gear]);
  r.ready = wings.first;
  advance(r, 12.5);
  assert.equal(r.bonus.rainbow, 2400);
  assert.ok(r.bonus.sugar > 0 && r.bonus.sugar < 3000);
  const score = r.score;
  r.ended = true;
  advance(r, 3);
  assert.equal(r.score, score);
});
test("old and new teams, upgrade levels and personal slots round-trip", () => {
  const old = {
    team: { hero: 5, pet: 5, gear: [4, 3, 8] },
    levels: Array(9).fill(2),
    bank: 577,
  };
  const read = (value) =>
    load({ getItem: (k) => (k === key ? JSON.stringify(value) : null) });
  const s = read(old);
  assert.deepEqual(s.team, old.team);
  assert.equal(s.levels[wings.gear], 0);
  s.slots[1] = s.team;
  s.team = { hero: swan, pet: puff.pet, gear: [wings.gear, 8, 0] };
  s.levels[wings.gear] = 2;
  const restored = read(s);
  assert.deepEqual(restored, s);
});
