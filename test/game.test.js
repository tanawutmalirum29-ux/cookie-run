import test from "node:test";
import assert from "node:assert/strict";
import {
  maps,
  sets,
  heroes,
  relics,
  setIndex,
  value,
} from "../public/gameData.js";
import {
  createRun,
  tick,
  jump,
  stars,
  money,
  chainWindow,
} from "../public/map.js";
import { load, settle, key } from "../public/save.js";
import { simulate } from "./simulate.js";
const game = (set = 0) =>
  createRun({ map: 0, team: sets[set], levels: relics.map(() => 0) });
const storage = (data) => ({ getItem: (k) => data[k] ?? null });
const empty = () => load(storage({}));
test("every course can be cleared and all bottles collected without movement or HP buffs", () => {
  assert.equal(new Set(maps.map((m) => m.pattern)).size, maps.length);
  for (const m of maps) {
    assert.equal(m.pattern.length, 36);
    assert.match(m.pattern, /^[JSWGDACMF]+$/);
    const r = simulate(m.index, { hero: 3, pet: 0, gear: [] });
    assert.equal(r.hits, 0, m.name);
    assert.equal(r.laps, 1, m.name);
    assert.equal(r.bottles, 6, m.name);
    assert.equal(r.bestChain, 5, m.name);
    assert.ok(r.perfect > 8, m.name);
  }
});
test("all 54 default builds have finite runs with distinct advantages", () => {
  for (const m of maps) {
    const runs = sets.map((t) => simulate(m.index, t, Infinity));
    assert.ok(
      runs.every((r) => r.ended && r.laps >= 1 && r.t < 210),
      m.name,
    );
    assert.equal(money(runs[0]), Math.max(...runs.map(money)), m.name);
    assert.equal(runs[2].t, Math.max(...runs.map((r) => r.t)), m.name);
    assert.ok(
      runs[1].score > runs[2].score && runs[1].score > runs[0].score,
      m.name,
    );
    assert.ok(stars(runs[1]).every(Boolean), m.name);
  }
});
test("missed potion breaks chain, magnets cannot pull bottles", () => {
  const r = game();
  r.hp = 30;
  const take = (k) => {
    r.items = [{ k, x: r.x, y: 32 }];
    tick(r);
  };
  take("h");
  assert.equal(Math.round(r.hp), 42);
  take("H");
  assert.equal(Math.round(r.hp), 63);
  r.magnet = 20;
  r.items = [{ x: r.x, y: 149, k: "H" }];
  tick(r);
  assert.equal(r.bottles, 2);
  r.t += chainWindow + 0.1;
  take("h");
  assert.equal(r.chain, 1);
  assert.equal(Math.round(r.hp), 75);
});
test("boots unlock third jump and skills trigger on cooldown without input", () => {
  const r = game(3);
  jump(r);
  jump(r);
  jump(r);
  assert.equal(r.jumps, 3);
  const g = game();
  jump(g);
  jump(g);
  jump(g);
  assert.equal(g.jumps, 2);
  const b = game(2);
  b.hp = 30;
  b.t = b.ready - 0.015;
  tick(b);
  assert.equal(Math.round(b.hp), 30);
  tick(b);
  assert.equal(Math.round(b.hp), 46);
  assert.equal(b.ready, b.t + heroes[4].cd);
  tick(b);
  assert.equal(Math.round(b.hp), 46);
});
test("revive once, collision invincibility and single reward payment", () => {
  const r = game(5);
  r.hp = 0;
  tick(r);
  assert.equal(r.hp, 28);
  r.blocks = [{ x: r.x, k: "J", h: 60, w: 55 }];
  tick(r);
  assert.equal(r.hits, 0);
  r.hp = 0;
  r.money = 15;
  r.score = 100000;
  tick(r);
  assert.ok(r.ended);
  const s = empty();
  assert.ok(settle(s, r));
  assert.ok(!settle(s, r));
  assert.equal(s.bank, 65);
  assert.equal(s.records[0].best, 100000);
  const next = game(5);
  next.score = 100000;
  next.ended = true;
  settle(s, next);
  assert.equal(s.bank, 65);
});
test("existing rush1 and legacy selections survive the upgrade; invalid data is clamped", () => {
  const old = load(
    storage({
      rush1: JSON.stringify({
        team: [3, 2, 1],
        best: { 4: 1234 },
        map: 4,
        bank: 100,
        owned: [0, 2],
        color: 2,
      }),
    }),
  );
  assert.deepEqual(old.team, { hero: 3, pet: 2, gear: [1] });
  assert.equal(old.bank, 100);
  assert.equal(old.records[4].best, 1234);
  assert.equal(old.color, 2);
  const legacy = load(
    storage({
      cr_lastChar: "matcha",
      cr_lastMap: "forest",
      cr_lastTreasures: '["shield","boots","ring"]',
    }),
  );
  assert.equal(legacy.team.hero, 2);
  assert.equal(legacy.map, 3);
  assert.deepEqual(legacy.team.gear, [3, 4, 7]);
  const broken = load(
    storage({ [key]: "{", rush1: '{"bank":-1,"map":25,"team":[0,1,42]}' }),
  );
  assert.equal(broken.bank, 0);
  assert.equal(broken.map, 0);
  assert.deepEqual(broken.team.gear, [0]);
  assert.equal(setIndex(sets[3]), 3);
  assert.equal(setIndex({ ...sets[3], gear: [1, 2] }), -1);
  assert.equal(
    value(
      2,
      relics.map(() => 3),
    ),
    6,
  );
});

import { frames } from "../public/frames.js";
import { pose, RUN, JUMP, CAST, SLIDE, HURT } from "../public/animation.js";
import { slide, step } from "../public/map.js";
import { readFileSync } from "node:fs";
test("210 distinct source rectangles fit in the corresponding WebP files", () => {
  assert.equal(frames.length, heroes.length);
  for (const [i, sheet] of frames.entries()) {
    const file = readFileSync("public/art/runner" + i + ".webp");
    assert.equal(file.toString("ascii", 12, 16), "VP8X");
    const width = file.readUIntLE(24, 3) + 1,
      height = file.readUIntLE(27, 3) + 1;
    assert.equal(sheet.length, 6);
    for (const row of sheet) {
      assert.equal(row.length, 5);
      assert.equal(new Set(row.map(String)).size, 5);
      for (const [x, y, w, h] of row) {
        assert.ok(
          x >= 0 &&
            x + w <= width &&
            y >= 0 &&
            y + h <= height &&
            w > 120 &&
            h > 120,
        );
      }
    }
  }
});
test("all five animation frames are reachable per action, hit and jump override casting", () => {
  for (const [i, hero] of heroes.entries()) {
    const r = createRun({
      map: 0,
      team: { hero: i, pet: 0, gear: [] },
      levels: relics.map(() => 0),
    });
    r.items = [];
    r.blocks = [];
    const seen = Array.from({ length: 5 }, () => new Set());
    const until = Math.max(22, hero.cd + hero.duration + 0.25);
    for (let n = 0; n < Math.ceil(until / step); n++) {
      if (n === 120) jump(r);
      if (n === 240) slide(r, true);
      if (n === 360) slide(r, false);
      if (n === 480) r.blocks.push({ x: r.x, k: "J", h: 60, w: 55 });
      tick(r);
      const [row, f] = pose(r);
      seen[row].add(f);
    }
    for (const row of [RUN, JUMP, SLIDE, HURT, CAST])
      assert.equal(seen[row].size, 5, r.hero.name + " row " + row);
    r.cast = r.t;
    jump(r);
    tick(r);
    assert.equal(pose(r)[0], JUMP);
    r.hurt = r.t;
    assert.equal(pose(r)[0], HURT);
  }
});
