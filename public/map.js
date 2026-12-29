import {
  heroes,
  maps,
  setIndex,
  value,
  guardSeconds,
  sugar,
  wings,
  swanPair,
  puff,
  bonusNames,
} from "./gameData.js";

export const step = 1 / 120;
const height = { J: 60, W: 56, D: 152, G: 0, S: 44 };
const width = { J: 52, W: 104, D: 55, G: 128, S: 78 };
export const low = (r) => r.slide && r.y === 0;
export const power = (r) => (r.active > r.t ? r.team.hero : -1);
export const flying = (r) => r.hero.id === "swan" && r.active > r.t;
export const guarded = (r) => r.guardUntil > r.t;
export const chainWindow = 10.5;
export const distance = (r) => Math.floor(r.x / 10);
export const money = (r) =>
  Math.floor(
    (r.money * r.map.cash * (100 + r.gear[6] + (r.set === 0 ? 15 : 0))) / 100,
  );
export const stars = (r) => [
  r.laps > 0,
  r.bestChain >= 5,
  r.score >= r.map.target,
];
export function createRun({ map, team, levels }) {
  const gear = levels.map((_, i) =>
    team.gear.includes(i) ? value(i, levels) : 0,
  );
  const hero = heroes[team.hero],
    max = hero.hp + gear[8];
  const r = {
    map: maps[map],
    team,
    gear,
    hero,
    max,
    set: setIndex(team),
    hp: max,
    x: 0,
    y: 0,
    v: 0,
    jumps: 0,
    t: 0,
    slide: false,
    slideAt: -1,
    buffer: -1,
    hurt: -2,
    cast: -2,
    active: 0,
    ready: hero.cd - gear[5],
    immune: 0,
    guardUntil: 0,
    wingAt: gear[wings.gear] ? wings.first : Infinity,
    firstWings: true,
    drops: [],
    bonus: { sugar: 0, rainbow: 0, gold: 0 },
    magnet: 0,
    shield: false,
    revived: false,
    chain: 0,
    until: 0,
    bestChain: 0,
    score: 0,
    money: 0,
    coins: 0,
    bottles: 0,
    combo: 0,
    maxCombo: 0,
    perfect: 0,
    hits: 0,
    laps: 0,
    progress: 0,
    items: [],
    blocks: [],
    events: [],
    ended: false,
    speed: maps[map].speed,
    gravity: map === 5 ? 1550 : 1800,
  };
  buildLap(r);
  return r;
}

// Compute collectible heights from the same ballistics as the runner. Each
// beat is measured in seconds, so faster maps still have a fair landing zone.
const velocity = (r) => Math.sqrt(2 * r.gravity * 121);
function arc(r, t) {
  return Math.max(0, velocity(r) * t - (r.gravity * t * t) / 2);
}
function buildLap(r) {
  const m = r.map;
  r.speed = m.speed + Math.min(95, r.laps * 18);
  r.startX = r.x;
  let x = r.x + r.speed * (r.laps ? 1.05 : 2.6);
  const add = (k, x, y) => r.items.push({ k, x, y });
  if (!r.laps)
    for (let i = 0; i < 10; i++)
      add(i % 3 ? "B" : "C", r.speed * 0.55 + i * 39, 32);
  const apex = velocity(r) / r.gravity;
  for (let i = 0; i < m.pattern.length; i++) {
    const k = m.pattern[i],
      bottle = i % 6 === 4;
    if (k in height) r.blocks.push({ k, x, h: height[k], w: width[k] });
    const double = k === "D",
      flat = "SACMF".includes(k);
    const count = double ? 5 : flat ? 4 : 3;
    for (let n = -count; n <= count; n++) {
      const dt = n * (flat ? 0.105 : 0.097);
      let y = 32;
      if (!flat) {
        y += double
          ? dt < -apex
            ? arc(r, dt + 2 * apex)
            : 121 + arc(r, dt + apex)
          : arc(r, dt + apex);
      }
      if (k === "S") y = 19;
      let item =
        (n + i) % 3 === 0 ||
        k === "C" ||
        k === "A" ||
        (m.id === "candy" && n % 2 === 0)
          ? "C"
          : "B";
      if (n === 0) {
        if (bottle) item = i % 12 === 10 ? "H" : "h";
        else if (k === "F" || k === "M") item = k;
        else if (double) item = "star";
      }
      add(item, x + dt * r.speed, y);
      if (k === "A") add("star", x + dt * r.speed, 32 + arc(r, dt + apex));
    }
    const sync =
      m.id === "clock"
        ? [0.88, 1.12, 0.94, 1.06][i % 4]
        : [1, 0.96, 1.04, 1][i % 4];
    // Allow enough time for both the previous landing and the next takeoff.
    const next = m.pattern[i + 1];
    const min =
      (flat ? 0.23 : apex + 0.025) + (next === "D" ? apex * 2 : apex) + 0.13;
    x +=
      r.speed * Math.max(min, m.beat * sync - Math.min(0.18, r.laps * 0.035));
  }
  r.finish = x;
}
function emit(r, type, text = "", color = "#ffdf54", x = 0, y = r.y + 44) {
  r.events.push({ type, text, color, x, y });
}
export function jump(r) {
  if (r.ended || flying(r)) return;
  if (r.jumps >= (r.gear[4] ? 3 : 2) || r.y > 157) {
    r.buffer = r.t + 0.1;
    return;
  }
  r.slide = false;
  r.v = velocity(r);
  r.jumps++;
  r.buffer = -1;
  emit(r, "jump", "", "#fff", 0, r.y);
}
export function slide(r, held) {
  if (flying(r)) return;
  if (held && !r.slide) r.slideAt = r.t;
  r.slide = held;
  if (held && r.y > 0) r.v = Math.min(r.v, -820);
}
function heal(r, amount) {
  const actual = Math.min(r.max - r.hp, amount);
  r.hp += actual;
  return Math.round(actual);
}
function autoSkill(r) {
  // Protection starts on the last skill's expiry, including instant heals.
  if (r.active && r.active <= r.t) {
    r.guardUntil = r.active + guardSeconds;
    r.active = 0;
    if (r.hero.id === "swan") r.v = Math.min(0, r.v);
  }
  if (r.ended || r.t < r.ready) return;
  r.cast = r.t;
  r.ready = r.t + r.hero.cd - r.gear[5];
  r.active = r.t + r.hero.duration;
  if (r.team.hero === 4) {
    r.guardUntil = r.t + guardSeconds;
    r.active = 0;
    if (r.chain) r.until += 5;
    emit(r, "heal", "+" + heal(r, 16) + " HP", "#85ffad");
  } else if (flying(r)) {
    r.slide = false;
    r.buffer = r.slideAt = -1;
    r.jumps = 0;
    r.v = 360;
    shower(
      r,
      "sugar",
      sugar.count,
      swanPair(r.team) ? sugar.paired : sugar.points,
      r.hero.duration,
    );
    emit(r, "skill", "กดค้างเพื่อบินขึ้น", "#9dfff9");
  } else emit(r, "skill", r.hero.skill);
}
// A wave belongs to the run, not to a lap or a frame. Pay each pickup
// once, when it reaches the runner, even if several arrive in one frame.
function shower(r, kind, count, base, duration) {
  const wave = { count, score: 0 };
  const travel = kind === "sugar" ? 0.78 : 1.05;
  for (let i = 0; i < count; i++) {
    const start = r.t + (i / (count - 1)) * (duration - travel - 0.05);
    r.drops.push({ kind, i, start, travel, base, wave });
  }
  r.drops.sort((a, b) => a.start + a.travel - (b.start + b.travel));
}
function bonuses(r) {
  if (r.t >= r.wingAt) {
    const rainbow = r.firstWings;
    const kind = rainbow ? "rainbow" : "gold";
    shower(
      r,
      kind,
      wings[kind],
      r.gear[wings.gear] * (rainbow ? wings.multiplier : 1),
      2.4,
    );
    r.firstWings = false;
    r.wingAt += wings.interval;
  }
  while (r.drops.length && r.drops[0].start + r.drops[0].travel <= r.t) {
    const { kind, base, wave } = r.drops.shift();
    const earned = points(r, base);
    r.bonus[kind] += earned;
    wave.score += earned;
    wave.count--;
    if (wave.count === 0) {
      emit(
        r,
        "perfect",
        bonusNames[kind] + " +" + wave.score.toLocaleString("en-US"),
        kind === "gold" ? "#ffe071" : "#adfff7",
      );
    }
  }
}
function points(r, n) {
  const earned = Math.round(
    n *
      r.map.score *
      (power(r) === 3 ? 2 : 1) *
      (r.set === 1 && r.combo >= 30 ? 1.27 : 1),
  );
  r.score += earned;
  return earned;
}
function collect(r, o) {
  let k = o.k,
    a = power(r),
    p = r.team.pet;
  o.done = true;
  r.combo++;
  r.maxCombo = Math.max(r.maxCombo, r.combo);
  if (p === puff.pet && r.combo % puff.combo === 0) {
    const amount = heal(r, puff.heal);
    if (amount) emit(r, "heal", "ปุยเมอแรงก์ +" + amount + " HP", "#9bffda");
  }
  let score = 10;
  if (k === "h" || k === "H") {
    r.chain = Math.min(5, r.chain + 1);
    r.bestChain = Math.max(r.bestChain, r.chain);
    r.until = r.t + chainWindow;
    r.bottles++;
    const amount =
      (k === "H" ? 19 : 12) +
      (r.chain - 1) * 2 +
      (p === 2 ? 4 : 0) +
      r.gear[2] +
      (r.set === 2 && r.chain >= 3 ? 4 : 0);
    emit(r, "heal", "+" + heal(r, amount) + " HP  ×" + r.chain, "#8bffb6");
  } else if (k === "M" || k === "F") {
    if (k === "M") r.magnet = r.t + 4;
    else r.shield = true;
    emit(r, "skill", k === "M" ? "แม่เหล็ก 4 วิ" : "โล่ 1 ครั้ง", "#a4eeff");
  } else {
    if (k === "C" && a !== 1) {
      r.coins++;
      r.money += (a === 0 ? 3 : 1) + (p === 0 && r.coins % 4 === 0 ? 2 : 0);
    } else
      score =
        (k === "star" ? 180 : 55) +
        r.gear[1] +
        (a === 1 ? 120 + (r.set === 4 ? 85 : 0) : 0);
    emit(
      r,
      k === "C" && a !== 1 ? "coin" : "jelly",
      "",
      k === "C" && a !== 1 ? "#ffde48" : "#ff8de1",
      o.x - r.x,
      o.y,
    );
  }
  points(
    r,
    score +
      Math.min(55, r.combo) +
      (p === 1 && r.combo % 20 === 0 ? 600 : 0) +
      (r.combo >= 30 ? r.gear[7] : 0),
  );
}
function avoid(r, o, perfect, smash) {
  o.done = true;
  const pet = r.team.pet;
  if (perfect) {
    r.perfect++;
    if (pet === 5) r.ready -= 1;
    if (r.set === 5 && r.perfect % 3 === 0) heal(r, 6);
  }
  points(
    r,
    150 +
      (perfect ? 250 + r.gear[4] : 0) +
      (smash && r.set === 3 ? 1000 : 0) +
      ((perfect || smash) && pet === 4 ? 350 : 0),
  );
  if (smash || perfect)
    emit(r, "perfect", smash ? "SMASH!" : "Perfect!", "#ffeb70");
}
function obstacle(r, o) {
  const d = o.x - r.x,
    reach = o.w / 2 + (o.k === "G" ? -6 : 12);
  if (o.done || d > reach) return;
  if (power(r) === 2) return avoid(r, o, false, true);
  const hit = o.k === "S" ? !low(r) : r.y <= o.h;
  if (d >= -reach && hit) {
    if (r.immune > r.t || guarded(r) || flying(r) || power(r) === 5) {
      o.done = true;
      return;
    }
    o.done = true;
    if (r.shield) {
      r.shield = false;
      emit(r, "skill", "โล่ป้องกัน!", "#a4eeff");
    } else {
      const damage = (o.k === "G" ? 24 : 19) - r.gear[3];
      r.hp -= damage;
      r.hurt = r.t;
      r.hits++;
      r.combo = 0;
      emit(r, "damage", "−" + damage + " HP", "#ff8379");
    }
    r.immune = r.t + 1;
    return;
  }
  if (d <= 0 && o.precise == null) {
    o.precise =
      o.k === "S"
        ? r.t - r.slideAt < 0.33
        : Math.abs(r.y - (o.k === "D" ? 242 : 121)) < 10 && Math.abs(r.v) < 190;
  }
  if (d < -reach) avoid(r, o, o.precise, false);
}
export function tick(r, lifting = false) {
  if (r.ended) return;
  r.t += step;
  autoSkill(r);
  const a = power(r);
  r.x += step * r.speed * (a === 2 ? 1.35 : 1);
  // Keep the usual energy cost after a skill, but never end the run during
  // the recovery window. Flight itself suspends energy loss entirely.
  const drain =
    step *
    (2.15 + 0.021 * r.t + 0.95 * r.laps + 0.035 * r.map.level) *
    (1.54 / r.map.beat);
  if (!flying(r))
    r.hp -= guarded(r) ? Math.min(Math.max(0, r.hp - 1), drain) : drain;
  if (r.until < r.t) r.chain = 0;
  if (flying(r)) {
    r.v = lifting
      ? Math.min(300, r.v + 2300 * step)
      : Math.max(-245, r.v - 1600 * step);
    r.y = Math.max(18, Math.min(220, r.y + r.v * step));
    if ((r.y === 18 && r.v < 0) || (r.y === 220 && r.v > 0)) r.v = 0;
  } else {
    r.v -= r.gravity * step;
    r.y += r.v * step;
    if (r.y <= 0) {
      r.y = r.v = r.jumps = 0;
      if (r.buffer >= r.t) jump(r);
    }
  }
  if (r.drops.length || r.t >= r.wingAt) bonuses(r);
  for (const o of r.blocks) obstacle(r, o);
  const reach = 44 + r.gear[0] + (r.team.pet === 3 ? 38 : 0);
  for (const o of r.items) {
    const dx = o.x - r.x;
    if (o.done || dx > 235) continue;
    if (dx < -100) {
      o.done = true;
      continue;
    }
    const food = ["B", "C", "star"].includes(o.k);
    const magnet =
      a === 2 || (food && (r.magnet > r.t || (a === 0 && o.k === "C")));
    const dy = o.y - r.y - (low(r) ? 17 : 32);
    if (
      (magnet && Math.abs(dx) < 125) ||
      dx * dx + dy * dy < (food ? reach : 49) ** 2
    )
      collect(r, o);
  }
  r.progress = (r.x - r.startX) / (r.finish - r.startX);
  if (r.hp <= 0) {
    if (r.team.hero === 5 && !r.revived) {
      r.revived = true;
      r.hp = 28;
      r.immune = r.t + 2;
      emit(r, "heal", "คืนชีพ +28 HP", "#eeabff");
    } else {
      r.hp = 0;
      r.ended = true;
      return;
    }
  }
  if (r.progress >= 1) {
    r.laps++;
    r.progress = 0;
    points(r, 2500);
    emit(r, "lap", "รอบ " + (r.laps + 1) + "  •  เร็วขึ้น!");
    r.blocks = [];
    r.items = [];
    buildLap(r);
  }
}
