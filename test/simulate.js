import { createRun, tick, jump, slide, money } from "../public/map.js";
import { maps, sets, relics } from "../public/gameData.js";
export function simulate(map, team = sets[0], untilLap = 1, level = 0) {
  const r = createRun({ map, team, levels: relics.map(() => level) });
  const apex = Math.sqrt(242 / r.gravity);
  while (!r.ended && r.laps < untilLap && r.t < 300) {
    const o = r.blocks.find((o) => !o.done);
    if (o) {
      const d = (o.x - r.x) / r.speed;
      if (o.k === "S" && d < 0.24) slide(r, true);
      else {
        slide(r, false);
        if (o.k !== "S" && r.jumps === 0 && d <= (o.k === "D" ? 2 : 1) * apex)
          jump(r);
        else if (o.k === "D" && r.jumps === 1 && d <= apex) jump(r);
      }
    }
    tick(r);
    r.events = [];
  }
  return r;
}
if (process.argv[1]?.endsWith("simulate.js")) {
  for (let i = 0; i < 9; i++) {
    const r = simulate(i);
    console.log(
      i,
      r.t.toFixed(1),
      r.score,
      money(r),
      r.laps,
      r.hits,
      r.bottles,
      r.chain,
      Math.round(r.hp),
    );
  }
  for (let i = 0; i < 9; i++)
    console.log(
      maps[i].id,
      sets
        .map((s) => {
          const r = simulate(i, s, 99);
          return [
            Math.round(r.t),
            Math.round(r.score / 1000),
            money(r),
            r.hits,
          ].join("/");
        })
        .join(" "),
    );
}
