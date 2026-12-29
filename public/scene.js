import { paint, pose, HURT } from "./animation.js";
import { art } from "./art.js";
import { power, guarded, flying, low } from "./map.js";
import { trails, puff, guardSeconds } from "./gameData.js";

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
export function resetScene(map) {
  particles = [];
  messages = [];
  flash = 0;
  resize();
  bakeGround(map);
}
export function resize() {
  // Whole 48:25 increments keep the bitmap and CSS viewport identical in
  // aspect, even with fractional browser zoom. Assigning width erases a frame.
  const width = canvas.getBoundingClientRect().width;
  if (!width) return false;
  const units = Math.min(
    40,
    Math.max(20, Math.ceil((width * devicePixelRatio) / 48)),
  );
  const ratio = units / 20;
  if (
    canvas.width === units * 48 &&
    canvas.height === units * 25 &&
    c.lineJoin === "round"
  )
    return false;
  canvas.width = units * 48;
  canvas.height = units * 25;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.lineJoin = c.lineCap = "round";
  return true;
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
  // Crop each panel to the horizon instead of flattening taller scenery.
  const sw = m ? 828 : image.naturalWidth;
  const sh = (sw * (floor + 4)) / W;
  const sx = m ? (tile % 2) * 836 + 4 : 0,
    sy = m ? Math.floor(tile / 2) * 470 + (470 - sh) * 0.46 : 36;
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
    c.drawImage(image, sx, sy, sw, sh, 0, 0, W + 1, floor + 4);
    c.restore();
  }
  const mist = gradient(0, floor, "#2720466b", "#fff2cb65");
  mist.addColorStop(0.52, "#483a710d");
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
// One seamless 84-unit wafer per course. Paint decorative details once per
// run so they don't add hundreds of paths to each frame on high-DPI phones.
const tile = document.createElement("canvas");
const tileSize = 84;
let groundTexture;
function bakeGround(m) {
  const depth = H - floor + 2;
  tile.width = tileSize * 2;
  tile.height = depth * 2;
  const g = tile.getContext("2d");
  g.scale(2, 2);
  g.lineWidth = 3;
  g.lineJoin = g.lineCap = "round";
  function rect(x, y, w, h, r, color) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = color;
    g.fill();
  }
  function line(color, ...points) {
    g.strokeStyle = color;
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.stroke();
  }
  function dot(x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fill();
  }
  rect(0, 0, 84, depth, 0, m.base);
  rect(1, 5, 82, 110, 10, m.wall);
  rect(5, 24, 74, 83, 9, "#ffffff38");
  rect(5, 21, 74, 83, 9, m.base);
  rect(8, 24, 68, 78, 7, m.wall);
  const shade = "#44122961",
    light = "#ffffff66";
  switch (m.id) {
    case "bakery":
      for (const [x, y, r] of [
        [25, 57, 7],
        [47, 78, 11],
        [61, 53, 5],
        [18, 87, 4],
      ]) {
        dot(x, y + 2, r, light);
        dot(x, y, r, m.base);
        dot(x - 1, y - 2, r * 0.6, shade);
      }
      break;
    case "candy":
      for (let i = 0; i < 3; i++) {
        const x = i * 21;
        line(m.icing, [17 + x, 89], [29 + x, 50]);
        line(light, [21 + x, 89], [33 + x, 50]);
      }
      break;
    case "icecream":
      for (const angle of [0, Math.PI / 3, -Math.PI / 3]) {
        g.save();
        g.translate(42, 70);
        g.rotate(angle);
        line(light, [0, -23], [0, 23]);
        for (const k of [-1, 1])
          line(light, [-6, k * 17], [0, k * 12], [6, k * 17]);
        g.restore();
      }
      break;
    case "forest":
      for (const x of [20, 42, 64]) {
        line(shade, [x, 39], [x - 4, 57], [x + 4, 83], [x, 99]);
        line(light, [x + 4, 39], [x, 57], [x + 8, 83]);
      }
      break;
    case "lava":
      rect(9, 31, 66, 70, 6, m.base);
      line(m.wall, [23, 33], [40, 58], [28, 67], [62, 99]);
      line("#ffb529", [40, 58], [53, 64], [73, 51]);
      break;
    case "space":
      dot(42, 69, 19, m.base);
      dot(40, 66, 15, m.wall);
      g.strokeStyle = m.icing;
      g.beginPath();
      g.ellipse(42, 69, 28, 6, -0.45, 0, tau);
      g.stroke();
      dot(19, 51, 3, light);
      dot(64, 87, 2, light);
      break;
    case "island":
      for (const x of [14, 34, 54]) {
        line(shade, [x, 51], [x + 16, 68], [x, 87]);
        line(light, [x + 16, 51], [x, 68], [x + 16, 87]);
      }
      break;
    case "lantern":
      rect(37, 35, 10, 60, 2, m.base);
      rect(21, 48, 42, 37, 14, m.base);
      rect(25, 50, 34, 32, 12, m.wall);
      rect(34, 50, 16, 32, 7, m.icing);
      break;
    case "clock":
      dot(42, 69, 24, m.base);
      dot(42, 69, 20, m.icing);
      line(m.base, [42, 55], [42, 69], [52, 76]);
      dot(42, 69, 3, m.base);
      break;
  }
  rect(0, 0, 84, 24, 0, m.base);
  rect(0, 4, 84, 17, 0, m.icing);
  for (const [x, d] of [
    [14, 15],
    [42, 23],
    [70, 12],
  ]) {
    rect(x - 14, 10, 28, d + 13, 14, m.base);
    rect(x - 14, 7, 28, d + 13, 14, m.icing);
    rect(x - 10, 14, 6, d - 3, 3, light);
  }
  rect(0, 0, 84, 4, 0, "#472236");
  rect(0, 4, 84, 6, 0, "#fff7d7");
  rect(24, 12, 12, 4, 2, m.wall);
  rect(54, 15, 9, 4, 2, "#fffa");
  const shadow = g.createLinearGradient(0, 28, 0, depth);
  shadow.addColorStop(0, "#250e2200");
  shadow.addColorStop(1, "#240e2399");
  rect(0, 28, 84, depth - 28, 0, shadow);
  groundTexture = c.createPattern(tile, "repeat-x");
}
function ground(r) {
  c.save();
  c.translate(-pos(r.x, tileSize), floor - 2);
  c.scale(0.5, 0.5);
  c.fillStyle = groundTexture;
  c.fillRect(0, 0, (W + tileSize) * 2, tile.height);
  c.restore();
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
    box(l + 3, y - 108, w - 6, 5, 2, "#fff9");
    for (const xx of [l + 12, l + w - 12]) {
      circle(xx, y - 84, 5, edge);
      circle(xx, y - 85, 3, "#fff8cf");
    }
    circle(x, y - 55, 25, "#fff1bd");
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
  if (m.id === "candy" || m.id === "lantern") {
    for (let j = l + 5; j < l + w - 6; j += 14)
      path(
        [
          [j, y + 12],
          [j + 7, y + 3],
        ],
        null,
        "#ff638b",
        5,
      );
  }
  if (m.id === "lava") {
    for (const xx of [l + 7, l + w - 7])
      box(xx - 2, y + 17, 4, h - 21, 2, "#ff8b24");
  }
  if (m.id === "clock" || o.k === "D") {
    circle(x, y + h * 0.56 - 6, 22, m.icing);
    circle(x, y + h * 0.56 - 6, 19, edge);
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
  circle(x, y, 13.8, "#fff3c6", 13.3);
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
  else if (k === "C") {
    circle(x, y, 14, power(r) === 0 ? "#ffff73" : "#fff8d6");
    loot(15, x, y, 29);
  } else if (k === "star") {
    circle(x, y, 17, "#fffbe594");
    loot(7, x, y, 32);
  } else {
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
  "#78fff3",
];
// Drops use the simulation's arrival times. Follow the runner even as the
// player changes altitude, with the last part of each curve converging faster.
const goldTrail = ["#ffab21", "#fff6b2", "#ffce4b"];
const rainbowTrail = ["#ff858d", "#ffe78d", "#60fff9", "#c8b4ff"];
const flightTrail = ["#ff8e98", "#fff4a6", "#88fbd8", "#92dfff", "#d1a2ff"];
function drops(r, fx) {
  const dest = floor - r.y - (low(r) ? 19 : 40);
  for (const d of r.drops) {
    const u = (r.t - d.start) / d.travel;
    if (u < 0 || u >= 1) continue;
    const t = 1 - u * u;
    const dust = d.kind === "sugar";
    const angle = d.i * 2.4 + (fx ? u * 1.4 : 0);
    const x =
      runner +
      t *
        (dust
          ? (102 + 14 * (d.i % 3)) * Math.cos(angle)
          : 100 + ((d.i * 163) % 570));
    const y = dust
      ? dest + Math.sin(angle) * 85 * t
      : 6 + (dest - 6) * u + 32 * Math.sin(Math.PI * u);
    const size = Math.min(1, u * 10, (1 - u) * 6);
    if (dust) {
      const z = 9 * size;
      if (fx) circle(x, y, 1.65 * z, "#99ffff7a");
      path(
        [
          [x, y - z * 1.2],
          [x + z, y],
          [x, y + z * 1.2],
          [x - z, y],
        ],
        "#7df6ff",
        "#346181",
        2,
      );
      sparkle(x - z * 0.12, y - z * 0.23, z, "#fffff4");
      if (fx) sparkle(x + z, y - z, 4 * size, "#fff8ad");
    } else {
      const gold = d.kind === "gold";
      const w = (gold ? 40 : 47) * size;
      const frame = art.wing.width / 2;
      c.save();
      c.translate(x, y);
      c.globalAlpha = Math.min(1, Math.max(0, (y - 54) / 36));
      if (fx) {
        c.rotate(0.28 * Math.sin(angle * 3));
        const hues = gold ? goldTrail : rainbowTrail;
        for (let i = 0; i < hues.length; i++) {
          c.fillStyle = gradient(-78, 78, hues[i] + "00", hues[i] + "d9");
          c.fillRect((i - hues.length * 0.5) * 5, -78, 5, 78);
        }
        sparkle(14, -24, 7, "#fffbe6");
      }
      circle(0, 0, 0.49 * w, gold ? "#ffeb7599" : "#feffffa1");
      c.drawImage(
        art.wing,
        gold ? frame : 0,
        0,
        frame,
        frame,
        -w / 2,
        -w / 2,
        w,
        w,
      );
      c.restore();
    }
  }
}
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
    if (flying(r)) {
      const bend = r.v * 0.14;
      const colors = flightTrail;
      for (let i = 0; i < colors.length; i++) {
        const start = -44 + i * 6;
        const g = c.createLinearGradient(-runner, 0, -15, 0);
        g.addColorStop(0, colors[i] + "00");
        g.addColorStop(1, colors[i]);
        c.lineWidth = 6;
        c.strokeStyle = g;
        c.beginPath();
        c.moveTo(-15, start);
        c.bezierCurveTo(
          -88,
          start,
          -82,
          start + bend,
          -runner,
          start + bend + Math.sin(r.t * 6) * 7,
        );
        c.stroke();
      }
    }
    for (let i = 0; i < 9; i++) {
      const t = pos(r.t * 2 + i / 9, 1);
      sparkle(
        -14 - 118 * t,
        -16 - t * 16 + 9 * Math.sin(i * 34),
        9 * (1 - t),
        trail(i),
      );
    }
    if (active && !flying(r)) {
      const tint = skillColors[a];
      for (let i = 0; i < 8; i++) {
        const t = pos(r.t * 2 + i / 8, 1);
        box(-30 - 145 * t, -12 - i * 9, 105 * t, 5, 2.5, tint + "bb");
        sparkle(Math.sin(t * tau) * 56, Math.cos(t * tau) * 50 - 41, 8, tint);
      }
      circle(0, -40, 54, tint + "65");
      if (a === 0 || a === 3) {
        const phase = r.t * 2.7;
        for (let j = 0; j < 3; j++) {
          const angle = phase + (j * tau) / 3;
          loot(
            a === 0 ? 15 : 7,
            Math.cos(angle) * 52,
            Math.sin(angle) * 50 - 42,
            21,
          );
        }
      }
      if (a === 2 || a === 5)
        for (let i = 2; i >= 1; i--) {
          c.save();
          c.translate(-32 * i, a === 5 ? Math.sin(r.t * 6 + i) * 10 : 0);
          runnerSprite(r, 0.23);
          c.restore();
        }
    }
  }
  if (guarded(r)) {
    circle(0, -39, 53, "#4aefff3a");
    c.strokeStyle = "#20729c";
    c.lineWidth = 5;
    c.stroke();
    c.beginPath();
    c.arc(
      0,
      -39,
      53,
      -Math.PI / 2,
      (tau * (r.guardUntil - r.t)) / guardSeconds - Math.PI / 2,
    );
    c.lineWidth = 3.6;
    c.strokeStyle = "#afffff";
    c.stroke();
    sparkle(36, -77, 10, "#fffbdc");
  } else if (r.shield || r.magnet > r.t || active) {
    circle(0, -41, 55, r.shield ? "#58f6ff42" : "#fff5a22c");
    c.strokeStyle = r.shield ? "#53eeff" : active ? skillColors[a] : "#ff645e";
    c.lineWidth = 3;
    c.stroke();
  }
  runnerSprite(
    r,
    !active && r.immune > r.t
      ? fx
        ? 0.67 + 0.2 * Math.sin(r.t * 16)
        : 0.7
      : a === 5
        ? 0.78
        : 1,
  );
  c.restore();
  const petY = floor - 97 + Math.sin(r.t * 5) * 7 - r.y * 0.62;
  if (r.team.pet === puff.pet) {
    c.save();
    c.translate(runner - 80, petY);
    c.scale(-1, 1);
    c.drawImage(art.puff, -26, -26, 52, 52);
    c.restore();
  } else loot(r.team.pet, runner - 77, petY, 49);
  if (r.magnet > r.t) loot(6, runner - 103, petY - 17, 26);
}
function effects(r, dt, fx) {
  // Resizes redraw the paused frame without consuming pending input effects.
  if (dt > 0)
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
    label(m.text, 345, 119 + 35 * i - (fx ? 16 * m.time : 0), 26, m.color);
    c.restore();
  });
  if (flash > 0 && fx) {
    c.fillStyle = "rgba(255,28,30," + flash + ")";
    c.fillRect(0, 0, W, H);
  }
  flash -= dt;
}
export function draw(r, dt, save, reducedMotion) {
  const fx = save.fx && !reducedMotion;
  sky(r, fx);
  ground(r);
  // Keep slide and jump cues legible as the wings fall through the course.
  if (r.drops.length) drops(r, fx);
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
  player(r, fx, save.color);
  if (r.t < 1.85) {
    c.save();
    c.globalAlpha = Math.min(1, (1.85 - r.t) * 3);
    c.font = "700 21px Mitr, sans-serif";
    const w = c.measureText(r.map.hint).width + 44;
    box(480 - w / 2, 95, w, 43, 21, "#3a1326cc", "#fff3b1", 2);
    label(r.map.hint, 480, 124, 21, "#fff8cf");
    c.restore();
  }
  effects(r, dt, fx);
}
