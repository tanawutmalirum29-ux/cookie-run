import { paint, pose, HURT } from "./animation.js";
import { art } from "./art.js";
import { power } from "./map.js";
import { trails } from "./gameData.js";

const canvas = document.querySelector("#field canvas"),
  c = canvas.getContext("2d", { alpha: false });
const floor = 386,
  runner = 151,
  W = 960,
  H = 500,
  tau = Math.PI * 2;
let particles = [],
  messages = [],
  flash = 0;
export function resetScene() {
  particles = [];
  messages = [];
  flash = 0;
  resize();
}
export function resize() {
  const ratio = Math.min(
    2,
    Math.max(1, (canvas.getBoundingClientRect().width * devicePixelRatio) / W),
  );
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.lineJoin = c.lineCap = "round";
}
function circle(x, y, r, color, ry = r) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, tau);
  c.fill();
}
function box(x, y, w, h, r, fill, line, weight = 3) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = weight;
    c.stroke();
  }
}
function gradient(y, h, a, b) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}
function path(points, fill, line, weight = 3) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  if (fill) {
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = weight;
    c.stroke();
  }
}
function label(text, x, y, size, color) {
  c.textAlign = "center";
  c.font = "700 " + size + "px Mitr, sans-serif";
  c.strokeStyle = "#462114";
  c.lineWidth = size * 0.24;
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
}
function sparkle(x, y, r, color) {
  path(
    [
      [x, y - r],
      [x + r * 0.27, y - r * 0.23],
      [x + r * 0.83, y],
      [x + r * 0.27, y + r * 0.23],
      [x, y + r],
      [x - r * 0.27, y + r * 0.23],
      [x - r * 0.83, y],
      [x - r * 0.27, y - r * 0.23],
    ],
    color,
  );
}
function loot(n, x, y, size) {
  const u = art.loot.width / 4;
  c.drawImage(
    art.loot,
    (n % 4) * u,
    Math.floor(n / 4) * u,
    u,
    u,
    x - size / 2,
    y - size / 2,
    size,
    size,
  );
}
const pos = (a, period) => ((a % period) + period) % period;
function sky(r, fx) {
  const m = r.map.index,
    image = !m ? art.village : m < 5 ? art.worlds : art.realms;
  const tile = pos(m - 1, 4);
  const sx = m ? (tile % 2) * 836 + 4 : 0,
    sy = m ? Math.floor(tile / 2) * 470 + 5 : 0;
  // Reflect successive landscape panels at the seam, then scroll the nearer
  // decorations independently. Keep busy details behind a thin atmospheric veil.
  const offset = r.x * 0.085,
    x = offset % W;
  for (let i = 0; i < 2; i++) {
    c.save();
    c.translate(i * W - x, 0);
    if ((Math.floor(offset / W) + i) % 2) {
      c.translate(W, 0);
      c.scale(-1, 1);
    }
    c.drawImage(
      image,
      sx,
      sy,
      m ? 828 : 1672,
      m ? 460 : 740,
      0,
      0,
      W + 1,
      floor + 4,
    );
    c.restore();
  }
  const mist = gradient(0, floor, "#30244444", "#fff4d335");
  c.fillStyle = mist;
  c.fillRect(0, 0, W, floor);
  if (!fx) return;
  for (let i = 0; i < 34; i++) {
    const px = pos(73 * i - r.x * (0.18 + (i % 3) * 0.07), 1000) - 12,
      py = pos(i * 103 + r.t * (m === 4 ? -35 : 17), floor);
    if (m === 2) circle(px, py, 1 + (i % 3), "#ffffffee");
    else if (m === 7 || m === 3)
      circle(px, py, 4, m === 3 ? "#ebff8b" : "#ffbdd3", 2);
    else
      sparkle(
        px,
        py,
        3 + 3 * Math.sin(i + r.t * 2),
        m === 4 ? "#ffbf35" : "#fffac6",
      );
  }
}
function ground(r) {
  const m = r.map;
  c.fillStyle = m.base;
  c.fillRect(0, floor, W, H - floor);
  for (let x = -pos(r.x, 84); x < W; x += 84) {
    box(x + 1, floor + 4, 82, 112, 12, m.wall, m.base, 3);
    box(x + 8, floor + 20, 68, 76, 10, null, "#39192146", 4);
    if (m.index === 5 || m.index === 2) {
      path(
        [
          [x + 6, floor + 48],
          [x + 34, floor + 16],
          [x + 64, floor + 16],
          [x + 18, floor + 76],
        ],
        "#fff3",
      );
    } else if (m.index === 3 || m.index === 6) {
      for (let n = 0; n < 3; n++)
        box(x + 14 + 22 * n, floor + 36 + n * 5, 6, 39, 3, m.base + "88");
    } else {
      circle(x + 42, floor + 66, 12, m.base + "88");
      circle(x + 22, floor + 45, 6, m.base + "77");
      circle(x + 61, floor + 55, 5, "#fff4");
    }
  }
  c.fillStyle = m.icing;
  c.fillRect(0, floor, W, 19);
  for (let x = -pos(r.x, 84); x < W; x += 84) {
    for (let n = 0; n < 3; n++) {
      const y = floor + 21;
      const h = [14, 22, 11][n];
      circle(x + 14 + n * 28, y, 15, m.base, h + 3);
      circle(x + 14 + n * 28, y - 1, 15, m.icing, h);
    }
    box(x + 7, floor + 11, 16, 5, 3, "#fff7");
    box(x + 51, floor + 14, 8, 5, 3, m.wall);
  }
  c.fillStyle = "#472236";
  c.fillRect(0, floor - 2, W, 4);
  c.fillStyle = "#fffaec";
  c.fillRect(0, floor + 2, W, 6);
  c.fillStyle = gradient(floor + 28, 80, "#250e2200", "#240e2399");
  c.fillRect(0, floor + 28, W, 80);
}
function arrow(x, y, dir) {
  const points = [
    [x - 11, y + 5 * dir],
    [x, y - 4 * dir],
    [x + 11, y + 5 * dir],
  ];
  path(points, null, "#651d1d", 11);
  path(points, null, "#ffffc8", 5);
}
function block(o, x, m) {
  const w = o.w,
    h = o.h,
    l = x - w / 2,
    y = floor - h;
  const edge = "#4e1d25";
  if (o.k === "G") {
    c.fillStyle = gradient(floor, 106, "#281031", "#130829");
    c.fillRect(l, floor - 2, w, H - floor + 2);
    for (let n = 0; n < 6; n++) {
      const j = l + (n * w) / 6;
      path(
        [
          [j, 490],
          [j + w / 12, 451],
          [j + w / 6, 490],
        ],
        m.icing,
        m.wall,
      );
    }
    for (const xx of [l, l + w]) {
      box(xx - 5, floor - 3, 10, 110, 4, m.wall, edge);
      for (let n = 0; n < 4; n++)
        box(xx - 5, floor + n * 28, 10, 12, 3, "#ffde59");
    }
    arrow(x, floor + 20, 1);
    return;
  }
  if (o.k === "S") {
    for (const j of [x - 24, x + 24]) {
      box(j - 4, y - 142, 8, 78, 4, "#e79545", edge);
      circle(j, y - 144, 9, edge);
      circle(j, y - 144, 6, m.icing);
    }
    // Hanging glazed sign. The bottom edge is the slide clearance.
    box(l, y - 102, w, 94, 14, m.wall, edge, 5);
    box(l + 4, y - 99, w - 8, 84, 10, null, m.icing, 5);
    for (let n = 0; n < 4; n++) {
      const j = l + 3 + n * 18;
      path(
        [
          [j, y - 15],
          [j + 9, y],
          [j + 18, y - 15],
        ],
        "#fff3b1",
        edge,
      );
    }
    box(l - 4, y - 111, w + 8, 19, 8, m.icing, edge, 4);
    circle(x, y - 55, 22, "#722034");
    arrow(x, y - 61, -1);
    arrow(x, y - 49, -1);
    return;
  }
  const fill = gradient(y, h, m.wall, m.base);
  box(l, y, w, h, 9, fill, edge, 4);
  box(l + 6, y + 6, w - 12, h - 12, 6, null, m.icing, 3);
  for (let j = y + 20; j < floor - 12; j += 30) {
    box(l + 10, j - 7, w - 20, 19, 4, "#4315256e");
    box(l + 12, j - 6, w - 26, 4, 2, "#ffffff50");
  }
  box(l - 4, y, w + 8, 15, 6, m.icing, edge, 4);
  box(l + 1, y + 2, w - 2, 5, 3, "#fff7d7");
  if (m.index === 2 || m.index === 5) {
    for (let j = l + 2; j < l + w - 12; j += 15)
      path(
        [
          [j, y + 11],
          [j + 7, y + 27],
          [j + 14, y + 11],
        ],
        m.icing,
        edge,
        2,
      );
  }
  if (m.index === 3) {
    circle(x, y, w * 0.69, edge, 13);
    circle(x, y - 3, w * 0.64, "#ff5744", 12);
    circle(x - 10, y - 7, 5, "#fff3bb");
    circle(x + 12, y, 4, "#fff3bb");
  }
  if (m.index === 8) {
    circle(x, y + h * 0.57, 20, edge);
    circle(x, y + h * 0.57, 17, m.icing);
  }
  arrow(x, y + h * 0.56, 1);
  if (o.k === "D") arrow(x, y + h * 0.56 - 17, 1);
}
function jelly(x, y, special) {
  const dark = "#5a1235",
    tint = special ? "#b766ff" : "#ff3969";
  for (const xx of [x - 7, x + 7]) {
    circle(xx, y - 7, 6, dark);
    circle(xx, y - 7, 4, tint);
  }
  circle(x, y, 12.5, dark, 12);
  circle(x, y, 10.5, tint, 10);
  circle(x, y - 2, 9, special ? "#ebaeff" : "#ff8295", 7);
  for (const xx of [x - 4, x + 4]) circle(xx, y + 1, 1.5, dark, 2.5);
  circle(x - 4, y - 6, 3, "white", 1.8);
}
function pickup(o, x, r) {
  const y = floor - o.y,
    k = o.k;
  if (k === "B" || (k === "C" && power(r) === 1)) jelly(x, y, power(r) === 1);
  else if (k === "C") loot(15, x, y, 29);
  else if (k === "star") loot(7, x, y, 32);
  else {
    const size = k === "H" ? 52 : k === "h" ? 40 : 45;
    circle(x, y, size * 0.58, "#fff8bd88");
    circle(x, y, size * 0.45, "#fff8bd");
    loot(k === "M" ? 6 : k === "F" ? 9 : 8, x, y, size);
    sparkle(x + size * 0.4, y - size * 0.35, 8, "white");
  }
}
const skillColors = [
  "#ffd932",
  "#ff4a95",
  "#70ff7d",
  "#ffe969",
  "#70dfff",
  "#ca84ff",
];
function runnerSprite(r, alpha = 1) {
  const [action, f] = pose(r);
  c.save();
  c.globalAlpha *= action === HURT ? 1 : alpha;
  paint(c, r.team.hero, action, f, 81);
  c.restore();
}
function player(r, fx, color) {
  const y = floor - r.y,
    a = power(r),
    active = a !== -1;
  const hue = trails[color][1];
  const trail = (i) =>
    hue === "rainbow"
      ? "hsl(" + ((i * 50 + r.t * 120) % 360) + " 100% 70%)"
      : hue;
  circle(runner, floor, 42, "#50221360", 6);
  c.save();
  c.translate(runner, y);
  if (fx) {
    for (let i = 0; i < 9; i++) {
      const t = pos(r.t * 2 + i / 9, 1);
      sparkle(
        -14 - 118 * t,
        -16 - t * 16 + 9 * Math.sin(i * 34),
        9 * (1 - t),
        trail(i),
      );
    }
    if (active) {
      const tint = skillColors[a];
      for (let i = 0; i < 8; i++) {
        const t = pos(r.t * 2 + i / 8, 1);
        box(-30 - 145 * t, -12 - i * 9, 105 * t, 5, 2.5, tint + "bb");
        sparkle(Math.sin(t * tau) * 56, Math.cos(t * tau) * 50 - 41, 8, tint);
      }
      circle(0, -40, 54, tint + "65");
      if (a === 2)
        for (let i = 2; i >= 1; i--) {
          c.save();
          c.translate(-32 * i, 0);
          runnerSprite(r, 0.23);
          c.restore();
        }
    }
  }
  if (r.shield || r.magnet > r.t || active) {
    circle(0, -41, 55, r.shield ? "#58f6ff42" : "#fff5a22c");
    c.strokeStyle = r.shield ? "#53eeff" : active ? skillColors[a] : "#ff645e";
    c.lineWidth = 3;
    c.stroke();
  }
  runnerSprite(
    r,
    !active && r.immune > r.t && Math.floor(r.t * 12) % 2 ? 0.45 : 1,
  );
  c.restore();
  const petY = floor - 97 + Math.sin(r.t * 5) * 7 - r.y * 0.62;
  loot(r.team.pet, runner - 77, petY, 49);
  if (r.magnet > r.t) loot(6, runner - 103, petY - 17, 26);
}
function effects(r, dt, fx) {
  for (const e of r.events) {
    if (e.text) messages.push({ ...e, time: 0 });
    if (e.type === "damage") flash = 0.25;
    if (!fx) continue;
    const count = e.text ? 18 : e.type === "jump" ? 7 : 3;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * tau;
      particles.push({
        x: e.x + runner,
        y: floor - e.y,
        vx: Math.cos(angle) * 125 - 82,
        vy: Math.sin(angle) * 135 - 72,
        color: e.color,
        ttl: e.text ? 0.64 : 0.26,
      });
    }
  }
  for (const p of particles) {
    p.ttl -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 420 * dt;
    if (p.ttl > 0) sparkle(p.x, p.y, p.ttl * 17, p.color);
  }
  particles = particles.filter((p) => p.ttl > 0);
  messages = messages.filter((m) => (m.time += dt) < 0.92).slice(-2);
  messages.forEach((m, i) => {
    c.save();
    c.globalAlpha = Math.min(1, (1 - m.time) * 3);
    label(m.text, 420, 134 + 42 * i - 26 * m.time, 31, m.color);
    c.restore();
  });
  if (flash > 0 && fx) {
    c.fillStyle = "rgba(255,28,30," + flash + ")";
    c.fillRect(0, 0, W, H);
  }
  flash -= dt;
}
export function draw(r, dt, save) {
  sky(r, save.fx);
  ground(r);
  for (const o of r.blocks) {
    const x = runner + o.x - r.x;
    if (x > W + 85) break;
    if (x < -85 || (o.done && o.k !== "G" && power(r) === 2)) continue;
    block(o, x, r.map);
  }
  if (r.finish - r.x < W) {
    const x = runner + r.finish - r.x;
    box(x - 4, 138, 8, 256, 3, "#fff", "#60182d");
    for (let i = 0; i < 24; i++)
      box(
        x + 3 + (i % 6) * 14,
        138 + Math.floor(i / 6) * 14,
        14,
        14,
        0,
        ((i % 6) + Math.floor(i / 6)) % 2 ? "#fff" : "#412734",
      );
  }
  for (const o of r.items) {
    const x = runner + o.x - r.x;
    if (x > W + 44) break;
    if (!o.done && x > -40) pickup(o, x, r);
  }
  player(r, save.fx, save.color);
  if (r.t < 1.85) {
    c.save();
    c.globalAlpha = Math.min(1, (1.85 - r.t) * 3);
    label("0" + (1 + r.map.index) + "  " + r.map.name, 505, 140, 34, "#fff6c1");
    label(r.map.hint, 505, 175, 21, "#fff");
    c.restore();
  }
  effects(r, dt, save.fx);
}
