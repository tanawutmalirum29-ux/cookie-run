import { portraitFrame, IDLE, CAST, castFrame } from "./animation.js";
import {
  heroes,
  pets,
  relics,
  sets,
  quests,
  trails,
  maps,
  price,
  setIndex,
  value,
} from "./gameData.js";
import {
  createRun,
  step,
  tick,
  jump,
  slide,
  distance,
  money,
  stars,
  power,
  chainWindow,
} from "./map.js";
import { key, load, teamOf, settle } from "./save.js";
import { svg, sprite, treasure, landscape, loadArt, image } from "./art.js";
import { draw, resetScene, resize } from "./scene.js";
import { sound, unlock } from "./sound.js";

const $ = (id) => document.getElementById(id);
const dialog = document.querySelector("dialog"),
  fmt = (n) => n.toLocaleString("en-US");
const artReady = loadArt();
let save,
  storageOK = true,
  offline = "กำลังจัดเก็บไฟล์เกม…",
  state = "home",
  run,
  toastTimer;
try {
  save = load(localStorage);
} catch {
  save = load({ getItem: () => null });
  storageOK = false;
}
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(save));
    storageOK = true;
  } catch {
    storageOK = false;
    notify("บันทึกไม่ได้ • เล่นได้จนกว่าจะปิดหน้านี้");
  }
}
function notify(message) {
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 2400);
}
document.addEventListener("pointerdown", () => {
  if (save.sound) unlock();
});
document.addEventListener(
  "click",
  (e) => {
    if (save.sound && e.target.closest("button") && state !== "go")
      sound("click");
  },
  true,
);
const coin = (n) => `<span class="cost">${sprite(15)}${fmt(n)}</span>`;
const medal = (row) =>
  `<span class="medals">${row.map((on) => `<i class="${on ? "won" : ""}">★</i>`).join("")}</span>`;
const level = () => 1 + Math.floor(save.xp / 500);
function init() {
  for (const [id, i, name] of [
    ["missions", 14, "ภารกิจ"],
    ["shop", 13, "ร้านค้า"],
    ["board", 12, "สถิติ"],
  ]) {
    $(id).innerHTML = sprite(i) + "<b>" + name + "</b>";
  }
  $("settings").innerHTML = svg("settings");
  $("prev").innerHTML = svg("prev");
  $("next").innerHTML = svg("next");
  $("start").innerHTML = "<b>เริ่มวิ่ง</b>" + svg("go");
  $("pause").innerHTML = svg("pause");
  $("jump").insertAdjacentHTML("afterbegin", svg("jump"));
  $("slide").insertAdjacentHTML("afterbegin", svg("slide"));
  $("coins").innerHTML = sprite(15) + "<b></b>";
  $("life").insertAdjacentHTML("afterbegin", "<b>♥</b>");
  $("hero").onclick = $("model").onclick = () => choose("hero");
  $("pet").onclick = $("buddy").onclick = () => choose("pet");
  $("gear").onclick = gearMenu;
  $("prev").onclick = () => changeMap(save.map - 1);
  $("next").onclick = () => changeMap(save.map + 1);
  $("route").onclick = () => courses();
  $("sets").onclick = teams;
  $("start").onclick = start;
  $("record").onclick = $("board").onclick = records;
  $("wallet").onclick = $("shop").onclick = shop;
  $("missions").onclick = missions;
  $("profile").onclick = profile;
  $("settings").onclick = settings;
  $("audio").onclick = () => {
    save.sound = !save.sound;
    if (save.sound) {
      unlock();
      sound("click");
    }
    home();
  };
  home();
}
// Brief five-frame gestures alternate with the full-resolution lobby artwork.
let idleTimer;
function idle(hero) {
  clearTimeout(idleTimer);
  const model = $("model");
  model.innerHTML =
    sprite(hero, true) + '<canvas hidden width="380" height="380"></canvas>';
  const canvas = model.lastElementChild;
  function gesture(t = 0) {
    if (state !== "home" || !canvas.isConnected) return;
    const active =
      t < 5 && !dialog.open && !portrait.matches && !document.hidden;
    model.firstElementChild.hidden = active;
    canvas.hidden = !active;
    if (active) portraitFrame(canvas, hero, IDLE, t);
    idleTimer = setTimeout(
      () => gesture(active ? t + 1 : 0),
      active ? [240, 150, 150, 480, 200][t] : 3500,
    );
  }
  image("runner" + hero).then((ok) => {
    if (ok && canvas.isConnected) idleTimer = setTimeout(gesture, 3400);
  });
}
function home() {
  state = "home";
  $("home").hidden = false;
  $("play").hidden = true;
  const { team, map, bank, name, xp } = save,
    { hero, pet, gear } = team;
  const m = maps[map],
    preset = sets[setIndex(team)];
  $("profile").innerHTML =
    `<div class="portrait">${sprite(hero, true)}</div><div><strong></strong><span class="xp"><i style="width:${(xp % 500) / 5}%"></i></span></div><span class="lv">Lv. ${level()}</span>`;
  $("profile").querySelector("strong").textContent = name;
  $("wallet").innerHTML =
    sprite(15) + "<b>" + fmt(bank) + "</b><i>" + svg("plus") + "</i>";
  $("audio").innerHTML = svg(save.sound ? "sound" : "mute");
  $("audio").setAttribute("aria-pressed", save.sound);
  $("missions").classList.toggle(
    "dot",
    quests.some((_, i) => available(i)),
  );
  idle(hero);
  $("buddy").innerHTML = sprite(pet);
  $("hero").innerHTML = sprite(hero, true) + "<b>คุกกี้</b>";
  $("pet").innerHTML = sprite(pet) + "<b>สัตว์เลี้ยง</b>";
  $("gear").innerHTML =
    (gear.length ? treasure(gear[0]) : svg("plus")) +
    "<b>สมบัติ</b>" +
    (gear.length > 1 ? "<small>+" + (gear.length - 1) + "</small>" : "");
  $("sets").innerHTML =
    svg("switch") + "<b>" + (preset ? "เซ็ต" + preset.name : "จัดเซ็ต") + "</b>";
  $("route").innerHTML =
    `<div class="preview" style="${landscape(map)}"></div><span>ด่าน 0${map + 1}</span><strong>${m.name}</strong>`;
  $("record").innerHTML =
    sprite(12) + "<span>สูงสุด</span><b>" + fmt(save.records[map].best) + "</b>";
  persist();
}
function changeMap(index) {
  save.map = (index + maps.length) % maps.length;
  home();
}
function close() {
  if (dialog.open) dialog.close();
}
function panel(title, content, handlers, allow = true) {
  const scroll = dialog.querySelector(".scroll")?.scrollTop || 0;
  const same = dialog.querySelector("h2")?.textContent === title && dialog.open;
  dialog.innerHTML = `<div class="pane"><h2>${title}</h2>${allow ? '<button class="round close" data-act="close" aria-label="ปิด">' + svg("close") + "</button>" : ""}<div class="scroll">${content}</div></div>`;
  dialog.setAttribute("aria-label", title);
  dialog.onclick = (e) => {
    if (e.target === dialog && allow) return close();
    const b = e.target.closest("[data-act]");
    if (!b || b.disabled) return;
    const [act, n] = b.dataset.act.split(":");
    if (act === "close") return close();
    handlers[act]?.(Number(n));
  };
  dialog.oncancel = (e) => {
    if (!allow) e.preventDefault();
  };
  if (portrait.matches) reopen = true;
  else if (!dialog.open) dialog.showModal();
  dialog.querySelector(".scroll").scrollTop = same ? scroll : 0;
}
const action = (id, text, main = false, disabled = false) =>
  `<button data-act="${id}" class="action ${main ? "green" : ""}" ${disabled ? "disabled" : ""}>${text}</button>`;
const check = (on) => (on ? `<i class="checked">${svg("check")}</i>` : "");
const teamIcons = (t) =>
  sprite(t.hero, true) + sprite(t.pet) + t.gear.map(treasure).join("");
const line = (a, b) =>
  `<div class="row"><strong>${a}</strong><span>${b}</span></div>`;
function choose(k) {
  const hero = k === "hero";
  panel(
    hero ? "เลือกคุกกี้" : "เลือกสัตว์เลี้ยง",
    '<div class="grid">' +
      (hero ? heroes : pets)
        .map((item, i) => {
          const selected = save.team[k] === i;
          return `<button class="pick ${selected ? "chosen" : ""}" data-act="pick:${i}">${sprite(i, hero)}<div><strong>${hero ? item.name : item[0]}</strong>
  ${hero ? `<small>♥ ${item.hp} HP • อัตโนมัติทุก ${item.cd} วิ</small><b>${item.skill} ${item.duration ? " • " + item.duration + " วิ" : ""}</b>` : ""}
  <p>${hero ? item.desc : item[1]}</p></div>${check(selected)}</button>`;
        })
        .join("") +
      "</div>",
    {
      pick: (i) => {
        save.team[k] = i;
        close();
        home();
      },
    },
  );
}
function gearMenu() {
  const gear = save.team.gear;
  panel(
    "สมบัติ",
    `<div class="row"><strong>ใส่ได้ 3 ชิ้น • แตะซ้ำเพื่อถอด</strong>${coin(save.bank)}</div><div class="grid">` +
      relics
        .map(([name, desc, , , unit], i) => {
          const selected = gear.includes(i),
            lv = save.levels[i],
            cost = price(lv);
          return `<div class="relic"><button class="pick ${selected ? "chosen" : ""}" data-act="pick:${i}">${treasure(i)}<div><strong>${name}</strong><small>Lv. ${lv + 1}</small><p>${desc} ${value(i, save.levels)}${unit}</p></div>${check(selected)}</button>
  ${cost ? action("up:" + i, "อัปเกรด " + coin(cost), false, save.bank < cost) : "<b>เลเวลสูงสุด</b>"}</div>`;
        })
        .join("") +
      "</div>",
    {
      pick: (i) => {
        if (gear.includes(i)) gear.splice(gear.indexOf(i), 1);
        else if (gear.length === 3) {
          dialog.querySelector(".row strong").textContent =
            "ช่องเต็ม • ถอดสมบัติเดิมก่อน";
          return;
        } else gear.push(i);
        home();
        gearMenu();
      },
      up: (i) => {
        const cost = price(save.levels[i]);
        if (cost && save.bank >= cost) {
          save.bank -= cost;
          save.levels[i]++;
          home();
          gearMenu();
        }
      },
    },
  );
}
function teams() {
  panel(
    "จัดเซ็ต",
    `<p>จับคู่คุกกี้ สัตว์เลี้ยง และสมบัติชิ้นแรกของเซ็ตเพื่อเปิดโบนัส</p><div class="grid">` +
      sets
        .map(
          (s, i) =>
            `<button data-act="equip:${i}" class="pick set ${i === setIndex(save.team) ? "chosen" : ""}"><strong>${s.name}</strong><div>${teamIcons(s)}</div><p>${s.bonus}</p>${check(i === setIndex(save.team))}</button>`,
        )
        .join("") +
      "</div><h3>เซ็ตส่วนตัว</h3>" +
      save.slots
        .map(
          (s, i) =>
            `<div class="row"><div class="saved">${i + 1}. ${s ? teamIcons(s) : "ช่องว่าง"}</div>${s ? action("use:" + i, "ใช้เซ็ต", true) : ""}${action("store:" + i, s ? "เขียนทับ" : "บันทึก")}</div>`,
        )
        .join(""),
    {
      equip: (i) => {
        save.team = teamOf(sets[i]);
        close();
        home();
      },
      store: (i) => {
        save.slots[i] = teamOf(save.team);
        persist();
        teams();
      },
      use: (i) => {
        save.team = teamOf(save.slots[i]);
        close();
        home();
      },
    },
  );
}
function courses() {
  panel(
    "เลือกด่าน",
    '<div class="grid maps">' +
      maps
        .map(
          (m, i) =>
            `<button data-act="map:${i}" class="pick set ${save.map === i ? "chosen" : ""}"><div class="thumb" style="${landscape(i)}">${medal(save.records[i].stars)}</div><strong>0${i + 1} • ${m.name}</strong><small>ระดับ ${m.level}/5 • แต้ม ×${m.score} • เงิน ×${m.cash}</small><p>${m.hint}</p>${check(i === save.map)}</button>`,
        )
        .join("") +
      "</div>",
    {
      map: (i) => {
        close();
        changeMap(i);
      },
    },
  );
}
function records() {
  panel(
    "สถิติของฉัน",
    "<p>ดาวละ 50 เหรียญเมื่อทำได้ครั้งแรกในแต่ละด่าน</p>" +
      maps
        .map((m, i) => {
          const record = save.records[i];
          return `<div class="record"><div class="row"><strong>0${i + 1} • ${m.name}</strong>${medal(record.stars)}</div>
  <small>ครบ 1 รอบ • ต่อขวด ×5 • ${fmt(m.target)} แต้ม</small>
  ${line(fmt(record.best) + " แต้ม", fmt(record.far) + " ม. • " + fmt(record.cash) + " เหรียญ")}
  ${record.team ? '<div class="saved">ชุดแต้มสูงสุด ' + teamIcons(record.team) + "</div>" : ""}
  ${action("select:" + i, "เลือกด่าน", i === save.map)}</div>`;
        })
        .join(""),
    {
      select: (i) => {
        close();
        changeMap(i);
      },
    },
  );
}
function shop() {
  panel(
    "ร้านค้า",
    `<div class="row"><strong>เอฟเฟกต์เส้นทางวิ่ง</strong>${coin(save.bank)}</div><div class="grid">` +
      trails
        .map(([name, color, cost], i) => {
          const owned = save.owned.includes(i);
          return `<button data-act="buy:${i}" class="pick set ${save.color === i ? "chosen" : ""}" ${owned || cost <= save.bank ? "" : "disabled"}><div class="swatch" style="--color:${i === 5 ? "linear-gradient(90deg,#ff658c,#ffec83,#93f9bc,#5de2fd,#e39aff)" : color}"></div><strong>${name}</strong>${i === save.color ? "ใช้อยู่" : owned ? "เลือกใช้" : coin(cost)}</button>`;
        })
        .join("") +
      "</div>" +
      action("gear", "อัปเกรดสมบัติ", true),
    {
      buy: (i) => {
        if (!save.owned.includes(i)) {
          if (save.bank < trails[i][2]) return;
          save.bank -= trails[i][2];
          save.owned.push(i);
        }
        save.color = i;
        home();
        shop();
      },
      gear: gearMenu,
    },
  );
}
const available = (i) =>
  Math.floor(save.totals[quests[i][2]] / quests[i][3]) - save.claimed[i];
function missions() {
  panel(
    "ภารกิจสะสม",
    quests
      .map(([name, what, k, goal, reward], i) => {
        const times = available(i);
        return `<div class="row"><div><strong>${name}</strong><p>${what} ${fmt(save.totals[k])} / ${fmt(goal * (save.claimed[i] + 1))}</p></div>${action("claim:" + i, "รับ " + coin(reward * Math.max(1, times)), true, !times)}</div>`;
      })
      .join("") + "<p>ทำซ้ำได้ • นับเฉพาะรอบที่วิ่งจนจบเกม</p>",
    {
      claim: (i) => {
        const n = available(i);
        if (n > 0) {
          save.claimed[i] += n;
          save.bank += n * quests[i][4];
          home();
          missions();
        }
      },
    },
  );
}
function profile() {
  panel(
    "โปรไฟล์นักวิ่ง",
    `<div class="profile">${sprite(save.team.hero, true)}<strong>Lv. ${level()} • ${save.xp % 500} / 500 XP</strong></div><label>ชื่อผู้เล่น <input maxlength="18" id="name"></label>` +
      line("คะแนนรวม", fmt(save.totals.score)) +
      line(
        "ดาวสะสม",
        save.records.reduce((n, r) => n + r.stars.filter(Boolean).length, 0) +
          " / 27",
      ) +
      action("apply", "บันทึก", true),
    {
      apply: () => {
        save.name = $("name").value.trim() || save.name;
        close();
        home();
      },
    },
  );
  $("name").value = save.name;
}
function settings() {
  panel(
    "ตั้งค่า",
    action("sound", "เสียงเอฟเฟกต์ • " + (save.sound ? "เปิด" : "ปิด")) +
      action("fx", "อนุภาคและแสง • " + (save.fx ? "เปิด" : "ปิด")) +
      (document.fullscreenEnabled
        ? action("screen", document.fullscreenElement ? "ออกจากเต็มจอ" : "เต็มจอ")
        : "") +
      action("help", "วิธีเล่น", true) +
      `<p id="status">${offline}</p><small>${storageOK ? "บันทึกในเบราว์เซอร์นี้ • ล้างข้อมูลเว็บไซต์จะลบเซฟ" : "พื้นที่เก็บข้อมูลไม่พร้อม เซฟจะหายเมื่อปิดหน้านี้"}</small>`,
    {
      sound: () => {
        $("audio").click();
        settings();
      },
      fx: () => {
        save.fx = !save.fx;
        persist();
        settings();
      },
      screen: async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
          settings();
        } catch {
          close();
          notify("เครื่องนี้ไม่รองรับเต็มจอ");
        }
      },
      help: () => help(settings),
    },
  );
}
function help(back) {
  panel(
    "วิธีเล่น",
    `<div class="help">
 ${line("กระโดด • Space / ↑", "กดซ้ำใกล้จุดสูงสุดเพื่อข้ามเสาสูง")}
 ${line("สไลด์ • ↓", "กดค้างเพื่อลอดป้าย กดกลางอากาศเพื่อลงเร็ว")}
 ${line("สกิลอัตโนมัติ", "ทำงานเองเมื่อเกจเต็ม พักเกมด้วย P หรือ Esc")}
 <p>แตะปุ่มบนจอได้ แนะนำแนวนอน วิ่งตามแนวเยลลี่ให้พ้นสิ่งกีดขวาง เลือกทางบนเก็บดาวทำแต้ม หรือทางล่างเก็บเหรียญ</p>
 <h3>จังหวะ Perfect</h3><p>ให้จุดสูงสุดของการกระโดดตรงกับกลางอุปสรรค หรือเริ่มสไลด์ก่อนถึงกลางป้ายไม่เกิน 0.33 วิ รับแต้มและ XP พิเศษ ชนแล้วคอมโบจะเริ่มใหม่</p>
 <h3>ต่อขวดเลือด</h3><p>ขวดเล็ก +12 และขวดใหญ่ +19 HP สลับทุก 6 จังหวะ เก็บห่างกันไม่เกิน 10.5 วิ รับเพิ่มขั้นละ 2 สูงสุด +8 แม่เหล็กไม่ดูดขวด ต้องวิ่งให้ตรงแนวหรืออยู่ในช่วงพุ่ง</p>
 <p>วิ่งจบสนามจะได้ 2,500 แต้ม แล้วเริ่มรอบที่เร็วขึ้นทันที สะสมดาวจากการวิ่งครบหนึ่งรอบ ต่อขวดถึง ×5 และทำแต้มถึงเป้า</p></div>` +
      action("back", "กลับ", true),
    { back },
    state === "home",
  );
}

// Fixed physics steps are independent of refresh rate. Discard wall time while paused.
let last = 0,
  acc = 0,
  frameId;
function text(el, value) {
  if (el.textContent !== String(value)) el.textContent = value;
}
function hud() {
  const r = run,
    active = power(r) >= 0;
  $("life").querySelector("div").style.width =
    Math.max(0, (r.hp / r.max) * 100) + "%";
  $("life").classList.toggle("danger", r.hp < r.max * 0.25);
  text($("life").querySelector("span"), Math.ceil(r.hp) + " / " + r.max);
  text(
    $("chain"),
    r.chain
      ? "ขวด ×" +
          r.chain +
          "  •  " +
          Math.ceil(Math.min(chainWindow + 5, r.until - r.t)) +
          " วิ"
      : "รอบ " + (r.laps + 1) + " • " + r.map.name,
  );
  text($("score"), fmt(r.score));
  text($("combo"), r.combo ? r.combo + " COMBO" : "");
  text($("coins").querySelector("b"), fmt(money(r)));
  text($("meters"), fmt(distance(r)) + " ม.");
  $("progress").firstChild.style.width = 100 * r.progress + "%";
  const time = active ? r.active - r.t : r.ready - r.t;
  $("charge").style.width =
    Math.max(
      0,
      Math.min(
        1,
        active ? time / r.hero.duration : 1 - time / (r.hero.cd - r.gear[5]),
      ),
    ) *
      100 +
    "%";
  const cast = r.t - r.cast;
  $("cast").hidden = cast >= 0.575;
  $("skill").firstChild.hidden = !$("cast").hidden;
  if (!$("cast").hidden)
    portraitFrame($("cast"), r.team.hero, CAST, castFrame(cast));
  $("skill").classList.toggle("active", active);
  text(
    $("timer"),
    (active ? "กำลังทำงาน" : "อัตโนมัติ") +
      " • " +
      Math.max(0, Math.ceil(time)) +
      " วิ",
  );
}
async function start() {
  if (portrait.matches) return;
  close();
  state = "loading";
  if (!(await artReady) || !(await image("runner" + save.team.hero))) {
    state = "home";
    notify("โหลดภาพไม่ครบ โปรดเชื่อมต่อแล้วโหลดหน้าใหม่");
    return;
  }
  $("home").hidden = true;
  $("play").hidden = false;
  $("skill").innerHTML =
    sprite(save.team.hero, true) +
    '<canvas id="cast" width="128" height="128" hidden></canvas><div><strong>' +
    heroes[save.team.hero].skill +
    '</strong><div class="track"><i id="charge"></i></div><small id="timer"></small></div>';
  run = createRun(save);
  resetScene();
  resume();
}
function resume() {
  if (portrait.matches) {
    state = "pause";
    pause();
    return;
  }
  close();
  state = "go";
  acc = 0;
  last = performance.now();
  cancelAnimationFrame(frameId);
  frameId = requestAnimationFrame(frame);
}
function pause() {
  if (state !== "go" && state !== "pause") return;
  state = "pause";
  cancelAnimationFrame(frameId);
  slide(run, false);
  const set = sets[run.set];
  panel(
    "พักเกม",
    `<h3>${run.map.name} • รอบ ${1 + run.laps}</h3>
 <p>${run.hero.skill} • ${run.hero.desc} ${run.hero.duration ? run.hero.duration + " วิ" : ""}</p>
 <p>${set ? "เซ็ต" + set.name + " • " + set.bonus : "เซ็ตส่วนตัว"}</p>
 <div class="buttons">${action("resume", "วิ่งต่อ", true) + action("restart", "เริ่มใหม่") + action("help", "วิธีเล่น") + action("exit", "กลับล็อบบี้")}</div><small>เริ่มใหม่หรือกลับล็อบบี้จะไม่ได้รางวัลรอบนี้</small>`,
    {
      resume,
      restart: start,
      help: () => help(pause),
      exit: () => {
        close();
        home();
      },
    },
    false,
  );
}
function results() {
  state = "over";
  if (save.sound) sound("end");
  const r = run;
  panel(
    r.isBest ? "สถิติใหม่!" : "จบการวิ่ง",
    `<div class="result">${sprite(r.team.hero, true)}<div><strong>${fmt(r.score)} แต้ม</strong>
 ${medal(stars(r))}<p>${r.map.name} • ${fmt(distance(r))} ม.</p></div></div>
 <div class="buttons">${coin(money(r) + r.reward)} <span>+${r.xp} XP</span></div>
 ${r.reward ? "<p>รวมโบนัสดาวใหม่ " + r.reward + " เหรียญ</p>" : ""}
 <div class="buttons">${action("retry", "วิ่งอีกครั้ง", true) + action("exit", "จัดทีมใหม่")}</div>
 ${line("คอมโบสูงสุด", r.maxCombo) + line("ต่อขวดสูงสุด", "×" + r.bestChain) + line("Perfect", r.perfect + " ครั้ง") + line("ชน", r.hits + " ครั้ง")}
 <p>${r.bestChain < 5 ? "เก็บขวดภายใน 10.5 วิให้ถึง ×5 เพื่อรับดาว" : r.laps === 0 ? "ลองใช้เซ็ตวิ่งมาราธอนเพื่อให้ถึงเส้นชัย" : "ลองใช้เซ็ตทุบสถิติ ทำแต้มให้ถึง " + fmt(r.map.target)}</p>`,
    {
      retry: start,
      exit: () => {
        close();
        home();
      },
    },
    false,
  );
}
function frame(now) {
  if (state !== "go") return;
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  acc += dt;
  while (acc >= step && !run.ended) {
    tick(run);
    acc -= step;
  }
  if (save.sound) for (const e of run.events) sound(e.type);
  draw(run, dt, save);
  hud();
  run.events.length = 0;
  if (run.ended) {
    if (settle(save, run)) persist();
    if (run.t - run.hurt < 0.525) {
      state = "ending";
      const finish = (stamp) => {
        run.t += Math.max(0, Math.min(0.1, (stamp - last) / 1000));
        last = stamp;
        draw(run, 0.016, save);
        if (run.t - run.hurt < 0.525) frameId = requestAnimationFrame(finish);
        else results();
      };
      frameId = requestAnimationFrame(finish);
    } else results();
  } else frameId = requestAnimationFrame(frame);
}
function act(key) {
  if (state !== "go") return;
  if (key === "jump") jump(run);
  if (key === "slide") slide(run, true);
}
const bindings = { Space: "jump", ArrowUp: "jump", ArrowDown: "slide" };
document.addEventListener("keydown", (e) => {
  if (portrait.matches) return;
  if (state === "home" && !dialog.open) {
    if (e.code === "ArrowRight") changeMap(save.map + 1);
    if (e.code === "ArrowLeft") changeMap(save.map - 1);
    return;
  }
  if (state === "pause" && e.code === "KeyP" && !e.repeat) {
    resume();
    return;
  }
  if (state !== "go") return;
  if (bindings[e.code] || ["KeyP", "Escape"].includes(e.code))
    e.preventDefault();
  if (e.repeat) return;
  if (save.sound) unlock();
  if (e.code === "KeyP" || e.code === "Escape") pause();
  else act(bindings[e.code]);
});
document.addEventListener("keyup", (e) => {
  if (e.code === "ArrowDown" && state === "go") slide(run, false);
});
for (const b of $("controls").children) {
  b.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    act(b.id);
  };
  b.oncontextmenu = (e) => e.preventDefault();
}
$("slide").onlostpointercapture = () => {
  if (state === "go") slide(run, false);
};
$("pause").onclick = pause;
document.onvisibilitychange = () => {
  if (document.hidden && state === "go") pause();
};
window.addEventListener("blur", () => {
  if (state === "go") pause();
});
window.addEventListener("resize", () => {
  if (state === "go") resize();
});
const portrait = matchMedia("(orientation: portrait)");
let reopen = false;
function orient() {
  if (portrait.matches) {
    if (state === "go") pause();
    if (dialog.open) {
      reopen = true;
      close();
    }
  } else if (reopen) {
    reopen = false;
    if (!dialog.open) dialog.showModal();
  }
}
portrait.addEventListener("change", orient);
$("rotate").onclick = async () => {
  try {
    if (!document.fullscreenElement && document.fullscreenEnabled)
      await document.documentElement.requestFullscreen();
    if (screen.orientation?.lock) await screen.orientation.lock("landscape");
  } catch {
    /* Safari and desktop require physical rotation or resizing. */
  }
  if (portrait.matches) $("rotate").textContent = "หมุนจอด้วยตนเอง";
};
init();
orient();
function status(msg) {
  offline = msg;
  if ($("status")) text($("status"), msg);
}
if (globalThis.crumbArt || location.protocol === "file:")
  status("เวอร์ชันออฟไลน์");
else if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/service-worker.js")
    .then(async (registration) => {
      const worker = registration.installing;
      if (worker)
        worker.addEventListener("statechange", () => {
          if (worker.state === "redundant")
            status("แคชไม่สำเร็จ • ลองเปิดเกมใหม่เมื่อออนไลน์");
        });
      await navigator.serviceWorker.ready;
      status("พร้อมเล่นออฟไลน์");
    })
    .catch(() => status("แคชไม่สำเร็จ • ตรวจการเชื่อมต่อแล้วโหลดใหม่"));
} else status("เบราว์เซอร์นี้ไม่รองรับการแคชออฟไลน์");
