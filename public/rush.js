const $ = (id) => document.getElementById(id),
  canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d"),
  dialog = document.querySelector("dialog"),
  GW = 960,
  GROUND = 395;
let frame = 0,
  MAP,
  state = "home",
  run;
const save = {
  bank: 0,
  best: {},
  owned: [0],
  color: 0,
  team: [0, 0, 0],
  map: 0,
  ...JSON.parse(localStorage.rush1 || "{}"),
};
function persist() {
  localStorage.rush1 = JSON.stringify(save);
}
const pets = ["🐝 ผึ้งทอง", "🦊 จิ้งจอก", "🐳 วาฬฟ้า", "🐰 กระต่าย"],
  gear = ["🧲 แม่เหล็ก", "💎 พลอยดาว", "🧪 หลอดแก้ว", "🛡 โล่ขนม"],
  colors = ["#ffdf78", "#59fff0", "#ff71b7", "#ae92ff"];
const sets = [
    [0, 0, 0],
    [3, 1, 1],
    [4, 2, 2],
  ],
  hp = [92, 76, 74, 70, 78, 72],
  cd = [13, 12, 14, 14, 16, 15];
const names = [CHARS.map((x) => x.name), pets, gear],
  tips = [
    [
      "เหรียญ ×3 นาน 5 วิ",
      "เยลลี่ +80 นาน 5 วิ",
      "พุ่งอมตะ 3 วิ",
      "คะแนน ×2 นาน 5 วิ",
      "ฟื้น 16 HP",
      "อมตะ 4 วิ • ฟื้นครั้งเดียว 25 HP",
    ],
    [
      "ทุก 4 เหรียญ รับเพิ่ม 2",
      "ทุก 10 คอมโบ +350 แต้ม",
      "ขวดเลือด +5 HP",
      "ดูดของเพิ่ม 40 px",
    ],
    ["ดูดของเพิ่ม 55 px", "เยลลี่ +15 แต้ม", "ขวดเลือด +7 HP", "ลดเจ็บจากชน 8 HP"],
  ];
const routes = [
    "JJSJSSJJ",
    "SJSJJSJS",
    "JJSSJJSJ",
    "SJJDSJSJ",
    "DSJJDSJS",
    "JDSDSJJD",
  ],
  themes = [
    "เตาอบยามเย็น",
    "เนินสายไหม",
    "อ่าวเกล็ดหิมะ",
    "ป่าหิ่งห้อย",
    "ปล่องลาวา",
    "วงแหวนดาว",
  ],
  sky = [
    ["#673663", "#ff9962"],
    ["#733ec2", "#ff97c1"],
    ["#235198", "#93fafa"],
    ["#123451", "#42cb98"],
    ["#401544", "#ff5531"],
    ["#160e48", "#714dd6"],
  ];
function menu(title, options, action) {
  dialog.innerHTML = "<h2>" + title + "</h2>";
  options.forEach((label, i) => {
    let b = document.createElement("button");
    b.innerHTML = label;
    b.onclick = () => {
      dialog.close();
      action(i);
    };
    dialog.append(b);
  });
  dialog.showModal();
}
dialog.oncancel = (e) => {
  if (state === "pause" || state === "over") e.preventDefault();
};
const detail = (k, i) =>
  names[k][i] +
  "<small>" +
  (k ? "" : "♥ " + hp[i] + " • พัก " + cd[i] + " วิ • ") +
  tips[k][i] +
  "</small>";
function home() {
  state = "home";
  $("play").hidden = true;
  $("stage").append(canvas);
  persist();
  let m = save.map;
  MAP = MAPS[m];
  MAP.acc = MAP.accent;
  $("wallet").textContent = "🪙 " + save.bank;
  $("route").innerHTML =
    "<b>0" +
    (m + 1) +
    "　" +
    themes[m] +
    "</b><small>" +
    MAP.name +
    " • ความเร็ว " +
    speed() +
    " • แต้ม +" +
    m * 10 +
    "%</small>";
  $("info").innerHTML =
    "🏆 " +
    (save.best[m] || 0).toLocaleString() +
    "　 •　" +
    (m < 3 ? "ฝึกกระโดดและสไลด์" : "มีเสาสูง • กระโดดสองครั้ง") +
    "<small>เก็บขวดต่อเนื่องภายใน 13 วิ เพื่อเพิ่มพลังฟื้นฟู</small>";
  ["hero", "pet", "gear"].forEach((id, k) => {
    let b = $(id);
    b.innerHTML =
      '<span style="float:right">❯</span>' + detail(k, save.team[k]);
    b.onclick = () =>
      menu(
        ["นักวิ่ง", "สัตว์เลี้ยง", "สมบัติ"][k],
        names[k].map((_, i) => detail(k, i)),
        (i) => {
          save.team[k] = i;
          home();
        },
      );
  });
  Array.from($("sets").children).forEach(
    (b, i) =>
      (b.className = String(save.team) == String(sets[i]) ? "active" : ""),
  );
}
["หาเงิน", "ทำแต้ม", "วิ่งไกล"].forEach((s, i) => {
  let b = document.createElement("button");
  b.textContent = s;
  b.onclick = () => {
    save.team = sets[i].slice();
    home();
  };
  $("sets").append(b);
});
$("shop").onclick = () =>
  menu(
    "สีออร่า • " + save.bank + " เหรียญ",
    colors
      .map(
        (c, i) =>
          '<span style="color:' +
          c +
          '">✦ ' +
          ["ทอง", "มิ้นต์", "กุหลาบ", "ลาเวนเดอร์"][i] +
          "</span>　" +
          (i === save.color
            ? "ใช้อยู่"
            : save.owned.includes(i)
              ? "เลือก"
              : "ซื้อ 150 เหรียญ"),
      )
      .concat("กลับ"),
    (i) => {
      if (i === 4) return;
      if (!save.owned.includes(i)) {
        if (save.bank < 150) return menu("เหรียญไม่พอ", ["กลับ"], home);
        save.bank -= 150;
        save.owned.push(i);
      }
      save.color = i;
      home();
    },
  );
$("prev").onclick = () => {
  save.map = (save.map + 5) % 6;
  home();
};
$("next").onclick = () => {
  save.map = (save.map + 1) % 6;
  home();
};
function speed() {
  return 320 + save.map * 28;
}
function start() {
  let h = save.team[0];
  run = {
    h,
    hp: hp[h],
    x: 0,
    y: 0,
    v: 0,
    jumps: 0,
    slide: false,
    t: 0,
    score: 0,
    money: 0,
    coins: 0,
    combo: 0,
    next: 760,
    index: 0,
    items: [],
    immune: 0,
    active: 0,
    ready: 2,
    last: -99,
    chain: 0,
  };
  state = "go";
  $("play").prepend(canvas);
  $("play").hidden = false;
}
$("start").onclick = start;
function pause() {
  if (state !== "go") return;
  state = "pause";
  run.slide = false;
  menu("หยุดพัก", ["วิ่งต่อ", "เริ่มใหม่", "กลับล็อบบี้ • ทิ้งรอบนี้"], (i) =>
    i === 0 ? (state = "go") : i === 1 ? start() : home(),
  );
}
$("pause").onclick = pause;
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
function jump() {
  let r = run;
  if (state === "go" && r.jumps < 2) {
    r.slide = false;
    r.v = 705;
    r.jumps++;
  }
}
function skill() {
  let r = run;
  if (state !== "go" || r.t < r.ready) return;
  r.ready = r.t + cd[r.h];
  r.active = r.t + [5, 5, 3, 5, 0, 4][r.h];
  if (r.h === 4) r.hp = Math.min(hp[4], r.hp + 16);
}
document.onkeydown = (e) => {
  if (e.repeat || state !== "go") return;
  if (["Space", "ArrowUp"].includes(e.code)) {
    e.preventDefault();
    jump();
  }
  if (e.code === "ArrowDown") run.slide = true;
  if (e.code === "KeyF") skill();
  if (e.code === "KeyP") pause();
};
document.onkeyup = (e) => {
  if (run && e.code === "ArrowDown") run.slide = false;
};
$("jump").onpointerdown = jump;
$("skill").onpointerdown = skill;
$("slide").onpointerdown = (e) => {
  e.target.setPointerCapture(e.pointerId);
  run.slide = true;
};
$("slide").onlostpointercapture = () => (run.slide = false);
function plan(r, s) {
  let i = r.index++,
    type = routes[save.map][i % 8],
    gap = s * (1.56 - save.map * 0.058),
    x = r.next;
  r.items.push({ x, type, y: 0 });
  for (let j = -2; j <= 2; j++) {
    let y = type === "S" ? 16 : (type === "D" ? 205 : 125) - j * j * 17;
    r.items.push({
      type: j === 0 && i % 6 === 4 ? "H" : (j + i) % 2 ? "C" : "B",
      x: x + j * 46,
      y,
    });
  }
  r.next += gap;
}
function tick(dt) {
  let r = run,
    [h, p, g] = save.team;
  r.t += dt;
  let a = r.t < r.active ? h : -1,
    s = speed() + Math.min(85, r.t * 0.8);
  r.x += s * dt * (a === 2 ? 1.45 : 1);
  r.hp -= dt * (4.2 + r.t * 0.026);
  r.v -= 1800 * dt;
  r.y += r.v * dt;
  if (r.y <= 0) r.y = r.v = r.jumps = 0;
  while (r.next < r.x + 940) plan(r, s);
  let low = r.slide && !r.y;
  for (let o of r.items) {
    let d = o.x - r.x,
      k = o.type;
    if (o.done) continue;
    if ("JDS".includes(k)) {
      if (
        Math.abs(d) < 35 &&
        r.immune < r.t &&
        a !== 2 &&
        a !== 5 &&
        (k === "S" ? !low : r.y < (k === "D" ? 151 : 55))
      ) {
        r.hp -= g === 3 ? 10 : 18;
        r.combo = 0;
        r.immune = r.t + 1;
        o.done = true;
        r.msg = "ชน!";
        r.until = r.t + 0.6;
      }
      continue;
    }
    if (d < -110) {
      r.combo = 0;
      o.done = true;
      continue;
    }
    if (
      Math.hypot(d, o.y - r.y - (low ? 15 : 30)) <
      (a === 2 ? 230 : 44 + (g === 0 ? 55 : 0) + (p === 3 ? 40 : 0))
    ) {
      o.done = true;
      r.combo++;
      if (k === "C") {
        r.money += (a === 0 ? 3 : 1) + (++r.coins % 4 === 0 && p === 0 ? 2 : 0);
      }
      if (k === "H") {
        r.chain = r.t - r.last <= 13 ? Math.min(4, r.chain + 1) : 1;
        r.last = r.t;
        let heal = 13 + r.chain * 2 + (p === 2 ? 5 : 0) + (g === 2 ? 7 : 0);
        r.hp = Math.min(hp[h], r.hp + heal);
        r.msg = "♥ +" + heal + "   CHAIN ×" + r.chain;
        r.until = r.t + 1;
      }
      r.score += Math.round(
        ((k === "B" ? 40 + (g === 1 ? 15 : 0) + (a === 1 ? 80 : 0) : 10) +
          Math.min(50, r.combo) +
          (p === 1 && r.combo % 10 === 0 ? 350 : 0)) *
          (a === 3 ? 2 : 1) *
          (1 + save.map * 0.1),
      );
    }
  }
  r.items = r.items.filter((o) => !o.done && o.x > r.x - 170);
  if (r.hp <= 0) {
    if (h === 5 && !r.revived) {
      r.revived = true;
      r.hp = 25;
      r.immune = r.t + 2;
      return;
    }
    state = "over";
    save.bank += r.money;
    save.best[save.map] = Math.max(save.best[save.map] || 0, r.score);
    persist();
    menu(
      r.score.toLocaleString() +
        " แต้ม<br>🪙 +" +
        r.money +
        " • " +
        Math.floor(r.x / 10) +
        " ม.",
      ["วิ่งอีกครั้ง", "จัดทีมใหม่"],
      (i) => (i ? home() : start()),
    );
  }
}
function dot(x, y, r, c) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
}
function label(t, x, y, size = 22, c = "#fff") {
  ctx.font = "900 " + size + "px system-ui";
  ctx.textAlign = "center";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#28183b";
  ctx.strokeText(t, x, y);
  ctx.fillStyle = c;
  ctx.fillText(t, x, y);
}
function render() {
  let lobby = state === "home",
    r = run,
    m = save.map,
    scroll = lobby ? frame * 0.8 : r.x;
  let grad = ctx.createLinearGradient(0, 0, 0, 395);
  sky[m].forEach((c, i) => grad.addColorStop(i, c));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 960, 480);
  for (let i = 5; i > 0; i--) dot(726, 139, 48 + i * 16, "#fff7c015");
  dot(726, 139, 58, m === 5 ? "#be85ff" : "#fff3bb");
  for (let i = 0; i < 46; i++)
    dot(
      (i * 157 - ((scroll * 0.12) % 1020) + 1020) % 1020,
      35 + ((i * 73) % 300),
      2 + Math.sin(frame * 0.04 + i),
      "#fffad5bb",
    );
  ctx.save();
  drawMapScenery(MAP.id, scroll * 0.18, scroll * 0.48);
  ctx.restore();
  ctx.fillStyle = MAP.ground[1];
  ctx.fillRect(0, 395, 960, 85);
  for (let i = -scroll % 80; i < 960; i += 80) {
    ctx.fillStyle = MAP.ground[0];
    rrectPath(ctx, i, 397, 78, 65, 12);
    ctx.fill();
    dot(i + 40, 407, 21, MAP.accent);
  }
  ctx.fillStyle = "#ffefce";
  ctx.fillRect(0, 395, 960, 10);
  let x = lobby ? 480 : 150,
    y = lobby ? 395 : 395 - r.y,
    a = !lobby && r.active > r.t,
    low = !lobby && r.slide && !r.y;
  if (!lobby)
    for (let o of r.items) {
      let u = x + o.x - r.x,
        v = 395 - o.y,
        k = o.type;
      if ("JSD".includes(k)) {
        let air = k === "S",
          height = air ? 110 : k === "D" ? 154 : 58;
        drawObs({
          type: air ? "air" : "ground",
          x: u - 22,
          y: 395 - height - (air ? 39 : 0),
          w: 44,
          h: height,
        });
        label(
          air ? "↓" : k === "D" ? "↑↑" : "↑",
          u,
          air ? 354 : 385 - height,
          23,
        );
      } else if (k === "H") {
        dot(u, v, 23, "#fff3");
        ctx.fillStyle = "#ffdfad";
        ctx.fillRect(u - 7, v - 20, 14, 11);
        dot(u, v, 15, "white");
        dot(u, v, 12, "#ff2560");
        label("+", u, v + 7, 19);
      } else {
        dot(u, v, 13, "#402147");
        dot(u, v, 11, k === "C" ? "#ff9b14" : "#f52483");
        dot(u, v - 2, 9, k === "C" ? "#ffe460" : "#ff7abe");
        dot(u - 3, v - 5, 3, "white");
      }
    }
  let scale = lobby ? 4 : 1.08,
    c = CHARS[save.team[0]],
    wave = Math.sin(frame * 0.25);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale * (low ? 0.49 : 1));
  ctx.shadowColor = colors[save.color];
  ctx.shadowBlur = a ? 36 : 14;
  if (lobby || a) {
    for (let i = 1; i <= 3; i++)
      dot(0, -31, 30 + i * 5, colors[save.color] + "28");
  }
  drawGingerbread(
    ctx,
    0,
    -31,
    1,
    { id: c.id, body: c.bodyColor, chip: c.chipColor, eye: c.eyeColor },
    {
      legSwing: lobby ? 2 : wave * 9,
      bob: -Math.abs(wave) * 2,
      frame,
      alpha: !lobby && r.immune > r.t ? 0.5 : 1,
    },
  );
  ctx.restore();
  label(
    pets[save.team[1]].split(" ")[0],
    x - 53 * scale,
    y - 45 * scale + Math.sin(frame * 0.07) * 6,
    lobby ? 83 : 32,
  );
  if (lobby) {
    label(c.name, 480, 80, 46);
    label("✦", 608, 214, 53, colors[save.color]);
    return;
  }
  ctx.fillStyle = "#160e32be";
  ctx.fillRect(0, 0, 960, 65);
  ctx.fillStyle = "#453654";
  ctx.fillRect(22, 20, 238, 24);
  ctx.fillStyle = r.hp < 25 ? "#ff4141" : "#ff6188";
  ctx.fillRect(22, 20, (238 * Math.max(0, r.hp)) / hp[r.h], 24);
  label("♥ " + Math.ceil(Math.max(0, r.hp)), 141, 40);
  label("🪙 " + r.money, 337, 41);
  label(r.score.toLocaleString(), 505, 43, 32, "#ffe282");
  label(r.combo + " COMBO", 692, 40);
  label(Math.floor(r.x / 10) + " ม.", 833, 40);
  if (r.until > r.t) label(r.msg, 470, 116, 29, "#ffea82");
  $("skill").textContent = a
    ? "✦ " + Math.ceil(r.active - r.t)
    : r.ready > r.t
      ? "พัก " + Math.ceil(r.ready - r.t)
      : "ใช้สกิล";
  $("skill").className = r.ready <= r.t ? "active" : "";
}
let last = performance.now(),
  acc = 0;
function loop(now) {
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state === "go" || state === "home") {
    frame += dt * 60;
    if (state === "go") {
      acc += dt;
      while (acc >= 1 / 120 && state === "go") {
        tick(1 / 120);
        acc -= 1 / 120;
      }
    }
    render();
  }
  requestAnimationFrame(loop);
}
home();
requestAnimationFrame(loop);
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("/service-worker.js")
    .then(() => navigator.serviceWorker.ready)
    .then(() => ($("status").textContent = "พร้อมเล่นออฟไลน์"));
