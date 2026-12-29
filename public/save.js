import {
  heroes,
  pets,
  relics,
  sets,
  maps,
  trails,
  quests,
} from "./gameData.js";
import { distance, money, stars } from "./map.js";
export const key = "rush2";
const number = (x) => (Number.isSafeInteger(x) && x >= 0 ? x : 0);
const index = (n, arr) => (number(n) < arr.length ? number(n) : 0);
const validTeam = (s) =>
  s &&
  Number.isInteger(s.hero) &&
  heroes[s.hero] &&
  Number.isInteger(s.pet) &&
  pets[s.pet] &&
  Array.isArray(s.gear) &&
  s.gear.length <= 3 &&
  s.gear.every((i) => Number.isInteger(i) && relics[i]) &&
  new Set(s.gear).size === s.gear.length;
export const teamOf = ({ hero, pet, gear }) => ({
  hero,
  pet,
  gear: gear.slice(),
});
function get(storage, k) {
  try {
    return JSON.parse(storage.getItem(k)) || {};
  } catch {
    return {};
  }
}
export function load(storage) {
  const read = (k) => {
    const item = get(storage, k);
    return item && typeof item === "object" ? item : {};
  };
  const old = read("rush1"),
    data = read(key);
  const s = data.team ? data : old;
  let team = teamOf(sets[0]);
  if (validTeam(s.team)) team = teamOf(s.team);
  else if (Array.isArray(old.team)) {
    const [hero, pet, g] = old.team;
    team = {
      hero: index(hero, heroes),
      pet: index(pet, pets),
      gear: [index(g, relics)],
    };
  } else {
    const h = heroes.findIndex((x) => x.id === storage.getItem("cr_lastChar"));
    const m = maps.findIndex((x) => x.id === storage.getItem("cr_lastMap"));
    if (h >= 0) team.hero = h;
    if (m >= 0) s.map = m;
    const gear = get(storage, "cr_lastTreasures");
    if (Array.isArray(gear)) {
      const items = gear
        .map((id) => ({ shield: 3, boots: 4, ring: 7 })[id])
        .filter(Number.isInteger);
      if (items.length) team.gear = Array.from(new Set(items)).slice(0, 3);
    }
  }
  const owned = trails.flatMap((_, i) =>
    !i || (Array.isArray(s.owned) && s.owned.includes(i)) ? [i] : [],
  );
  return {
    name: String(
      s.name || storage.getItem("cr_playerName") || "นักวิ่งหน้าใหม่",
    ).slice(0, 18),
    bank: number(s.bank),
    xp: number(s.xp),
    sound: s.sound !== false,
    fx: s.fx !== false,
    map: index(s.map, maps),
    team,
    owned,
    color: owned.includes(s.color) ? s.color : 0,
    slots: [0, 1, 2].map((i) =>
      validTeam(s.slots?.[i]) ? teamOf(s.slots[i]) : null,
    ),
    levels: relics.map((_, i) => Math.min(3, number(s.levels?.[i]))),
    totals: Object.fromEntries(
      quests.map((q) => [q[2], number(s.totals?.[q[2]])]),
    ),
    claimed: quests.map((_, i) => number(s.claimed?.[i])),
    records: maps.map((_, i) => {
      const record = s.records?.[i];
      return {
        best: number(record?.best) || number(old.best?.[i]),
        far: number(record?.far),
        cash: number(record?.cash),
        team: validTeam(record?.team) ? teamOf(record.team) : null,
        stars: [0, 1, 2].map((j) => !!record?.stars?.[j]),
      };
    }),
  };
}
export function settle(save, r) {
  if (!r.ended || r.paid) return false;
  r.paid = true;
  const record = save.records[r.map.index];
  r.isBest = r.score > record.best;
  if (r.isBest) {
    record.best = r.score;
    record.team = teamOf(r.team);
  }
  record.far = Math.max(record.far, distance(r));
  record.cash = Math.max(record.cash, money(r));
  let reward = 0;
  stars(r).forEach((won, i) => {
    if (won && !record.stars[i]) {
      record.stars[i] = true;
      reward += 50;
    }
  });
  r.reward = reward;
  r.xp = Math.floor(distance(r) / 10) + r.perfect * 2;
  save.xp += r.xp;
  save.bank += money(r) + reward;
  for (const k in save.totals) save.totals[k] += r[k];
  return true;
}
