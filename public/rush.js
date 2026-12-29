import { portraitFrame, IDLE, CAST, castFrame } from "./animation.js";
import {
  heroes,
  swan,
  puff,
  swanPair,
  pairBonus,
  wings,
  wingDescription,
  guardSeconds,
  bonusNames,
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
  flying,
  guarded,
  chainWindow,
} from "./map.js";
import { key, load, teamOf, settle } from "./save.js";
import {
  svg,
  sprite,
  petSprite,
  treasure,
  landscape,
  loadArt,
  image,
} from "./art.js";
import { draw, resetScene, resize } from "./scene.js";
import { sound, unlock } from "./sound.js";

const $ = (id) => document.getElementById(id);
const dialog = document.querySelector("dialog");
const fmt = new Intl.NumberFormat("en-US").format;
const shortNumber = new Intl.NumberFormat("en-US", { notation: "compact" })
  .format;
const compact = (n) => (n >= 1e6 ? shortNumber(n) : fmt(n));
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const portrait = matchMedia("(orientation: portrait)");
const toast = $("toast");
// WebKit may start a callout on artwork before a button gets a contextmenu.
// CSS handles the callout, these guards catch selection/drag and mouse menus.
for (const type of ["contextmenu", "selectstart", "dragstart", "copy", "cut"]) {
  document.addEventListener(
    type,
    (event) => {
      const target =
        event.target === document ? document.activeElement : event.target;
      if (!target.closest?.("input, textarea, [contenteditable=true]"))
        event.preventDefault();
    },
    true,
  );
}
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
  // A modal is in the browser's top layer. Keep feedback above its backdrop.
  (dialog.open ? dialog : document.body).append(toast);
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 2400);
}
dialog.addEventListener("close", () => {
  if (!dialog.open) document.body.append(toast);
});
// WebKit restores :focus-visible to the opener even after a tap on Close.
document.addEventListener(
  "pointerdown",
  () => {
    document.documentElement.classList.add("pointer-input");
    if (save.sound) unlock();
  },
  true,
);
document.addEventListener(
  "keydown",
  () => {
    document.documentElement.classList.remove("pointer-input");
  },
  true,
);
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
  `<span class="medals" role="img" aria-label="${row.length === 1 ? (row[0] ? "สำเร็จ" : "ยังไม่สำเร็จ") : "ดาว " + row.filter(Boolean).length + " จาก 3"}">${row.map((on) => `<i class="${on ? "won" : ""}">★</i>`).join("")}</span>`;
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
  $("life").insertAdjacentHTML("afterbegin", svg("heart"));
  $("meters").innerHTML = svg("flag") + "<b></b>";
  $("hero").onclick = $("model").onclick = () => choose("hero");
  $("pet").onclick = $("buddy").onclick = () => choose("pet");
  $("gear").onclick = gearMenu;
  $("prev").onclick = () => changeMap(save.map - 1);
  $("next").onclick = () => changeMap(save.map + 1);
  $("route").onclick = () => courses();
  $("sets").onclick = () => teams();
  $("start").onclick = start;
  $("record").onclick = $("board").onclick = records;
  $("wallet").onclick = $("shop").onclick = shop;
  $("missions").onclick = missions;
  $("profile").onclick = profile;
  $("settings").onclick = settings;
  $("audio").onclick = toggleAudio;
  home();
  prepare();
}
async function prepare() {
  $("home").inert = true;
  $("retryArt").hidden = true;
  $("loadMessage").textContent = "กำลังเตรียมสนาม…";
  fill($("loaded"), 0);
  const ok = await loadArt((part) => fill($("loaded"), part));
  if (!ok) {
    $("loadMessage").textContent = "โหลดภาพไม่ครบ โปรดตรวจการเชื่อมต่อ";
    $("retryArt").hidden = false;
    $("retryArt").onclick = prepare;
    $("retryArt").focus();
    return;
  }
  for (const logo of document.querySelectorAll(".logo, #turn img"))
    if (!logo.naturalWidth) logo.src = logo.src;
  $("home").inert = false;
  $("loading").hidden = true;
}
// Brief five-frame gestures alternate with the full-resolution lobby artwork.
let idleTimer;
function idle(hero) {
  const model = $("model");
  if (model.dataset.hero === String(hero) && idleTimer) return;
  model.dataset.hero = hero;
  clearTimeout(idleTimer);
  model.innerHTML =
    sprite(hero, true) + '<canvas hidden width="380" height="380"></canvas>';
  const canvas = model.lastElementChild;
  function gesture(t = 0) {
    if (!canvas.isConnected) return;
    idleTimer = null;
    const active =
      t < 5 &&
      state === "home" &&
      !dialog.open &&
      !motion.matches &&
      !document.hidden;
    model.firstElementChild.hidden = active;
    canvas.hidden = !active;
    if (active) portraitFrame(canvas, hero, IDLE, t);
    if (state !== "home" || motion.matches) return;
    idleTimer = setTimeout(
      () => gesture(active ? t + 1 : 0),
      active ? [240, 150, 150, 480, 200][t] : 3500,
    );
  }
  image("runner" + hero).then((ok) => {
    if (ok && canvas.isConnected && !motion.matches)
      idleTimer = setTimeout(gesture, 3400);
  });
}
motion.addEventListener("change", () => {
  if (state === "home") {
    clearTimeout(idleTimer);
    idleTimer = null;
    idle(save.team.hero);
  }
});
function toggleAudio() {
  save.sound = !save.sound;
  if (save.sound) {
    unlock();
    sound("click");
  }
  showAudio();
  persist();
}
function showAudio() {
  $("audio").innerHTML = svg(save.sound ? "sound" : "mute");
  $("audio").setAttribute("aria-pressed", save.sound);
}
function showWallet() {
  $("wallet").setAttribute("aria-label", fmt(save.bank) + " เหรียญ • ร้านค้า");
  $("wallet").innerHTML =
    sprite(15) + "<b>" + compact(save.bank) + "</b><i>" + svg("plus") + "</i>";
  $("missions").classList.toggle(
    "dot",
    quests.some((_, i) => available(i) > 0),
  );
}
function home() {
  state = "home";
  $("home").inert = false;
  $("home").hidden = false;
  $("play").hidden = true;
  const { team, map, name, xp } = save,
    { hero, pet } = team;
  $("profile").innerHTML =
    `<div class="portrait">${sprite(hero, true)}</div><div><strong></strong><span class="xp"><i style="width:${(xp % 500) / 5}%"></i></span></div><span class="lv">Lv. ${level()}</span>`;
  $("profile").querySelector("strong").textContent = name;
  $("profile").setAttribute("aria-label", name + " เลเวล " + level());
  showWallet();
  showAudio();
  idle(hero);
  $("buddy").innerHTML = petSprite(pet);
  $("hero").innerHTML = sprite(hero, true) + "<b>คุกกี้</b>";
  $("pet").innerHTML = petSprite(pet) + "<b>สัตว์เลี้ยง</b>";
  showGear();
  changeMap(map);
}
function showGear() {
  const gear = save.team.gear;
  const preset = sets[setIndex(save.team)];
  $("gear").innerHTML =
    (gear.length
      ? `<span class="equipped">${gear.map(treasure).join("")}</span>`
      : svg("plus")) + "<b>สมบัติ</b>";
  $("gear").setAttribute("aria-label", "สมบัติ " + gear.length + " จาก 3 ชิ้น");
  $("sets").classList.toggle("paired", swanPair(save.team));
  $("sets").innerHTML =
    svg("switch") +
    "<b>" +
    (swanPair(save.team)
      ? "คู่หงส์น้ำตาล"
      : preset
        ? "เซ็ต" + preset.name
        : "จัดเซ็ต") +
    "</b>";
}
function changeMap(index) {
  const map = (index + maps.length) % maps.length;
  save.map = map;
  const m = maps[map],
    record = save.records[map];
  const background = landscape(map);
  if ($("home").dataset.map !== String(map)) {
    $("home").dataset.map = map;
    $("scenery").style.cssText = background;
    $("scenery").animate?.([{ opacity: 0.55 }, { opacity: 1 }], {
      duration: motion.matches ? 0 : 230,
    });
  }
  $("route").innerHTML =
    `<div class="preview" style="${background}"></div><span class="badge">ด่าน 0${map + 1}</span>${medal(record.stars)}<strong>${m.name}</strong>`;
  $("record").setAttribute("aria-label", "คะแนนสูงสุด " + fmt(record.best));
  $("record").innerHTML =
    sprite(12) + "<span>สูงสุด</span><b>" + compact(record.best) + "</b>";
  persist();
}
function close() {
  if (dialog.open) dialog.close();
}
function panel(title, content, handlers, allow = true) {
  const scroll = dialog.querySelector(".scroll")?.scrollTop || 0;
  const same = dialog.querySelector("h2")?.textContent === title && dialog.open;
  const focused = same && document.activeElement.dataset.act;
  dialog.innerHTML = `<div class="pane"><h2>${title}</h2>${allow ? '<button class="round close" data-act="close" aria-label="ปิด">' + svg("close") + "</button>" : ""}<div class="scroll" tabindex="0" role="region" aria-label="${title}">${content}</div></div>`;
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
    if (allow) return;
    e.preventDefault();
    if (handlers.back) handlers.back();
    else if (handlers.resume && !portrait.matches) handlers.resume();
  };
  if (!dialog.open) dialog.showModal();
  if (!toast.hidden) dialog.append(toast);
  const area = dialog.querySelector(".scroll");
  const target =
    focused && dialog.querySelector(`[data-act="${focused}"]:enabled`);
  (target || dialog.querySelector(".close, .green:enabled") || area).focus({
    preventScroll: true,
  });
  area.scrollTop = same ? scroll : 0;
}
const action = (id, text, main = false, disabled = false) =>
  `<button data-act="${id}" class="action ${main ? "green" : ""}" ${disabled ? "disabled" : ""}>${text}</button>`;
const check = (on) => (on ? `<i class="checked">${svg("check")}</i>` : "");
const teamIcons = (t) =>
  sprite(t.hero, true) + petSprite(t.pet) + t.gear.map(treasure).join("");
const line = (a, b) =>
  `<div class="row"><strong>${a}</strong><span>${b}</span></div>`;
// Keep visual, keyboard and screen reader order identical without changing
// the saved indices of the other characters or treasures.
function featuredFirst(items, index) {
  return [index, ...Array.from(items.keys()).filter((i) => i !== index)];
}
function equipPair() {
  save.team.hero = swan;
  save.team.pet = puff.pet;
  close();
  home();
}
function pairAction() {
  return swanPair(save.team)
    ? '<b class="pair-active">เปิดโบนัสคู่แล้ว</b>'
    : action("pair", "ใช้ทั้งคู่", true);
}
function choose(k) {
  const hero = k === "hero";
  const items = hero ? heroes : pets;
  const highlight = hero ? swan : puff.pet;
  const equipped = (i) =>
    save.team.gear.includes(i) ? value(i, save.levels) : 0;
  panel(
    hero ? "เลือกคุกกี้" : "เลือกสัตว์เลี้ยง",
    '<div class="grid roster">' +
      featuredFirst(items, highlight)
        .map((i) => {
          const item = items[i];
          const selected = save.team[k] === i;
          const featured = i === highlight;
          const button = `<button class="pick ${selected ? "chosen" : ""}" aria-pressed="${selected}" data-act="pick:${i}">${hero ? sprite(i, true) : petSprite(i)}<div><strong>${hero ? item.name : item[0]}</strong>
  ${hero ? `<small>♥ ${item.hp + equipped(8)} HP · อัตโนมัติทุก ${item.cd - equipped(5)} วิ</small><b class="ability">${item.skill} · ${item.duration ? item.duration + " วิ" : "ทันที"}</b>` : ""}
  <p>${hero ? item.desc : item[1]}</p></div>${check(selected)}</button>`;
          return featured
            ? `<div class="spotlight">${button}<div class="pair-row">${hero ? petSprite(puff.pet) : sprite(swan, true)}<span>${pairBonus}</span>${pairAction()}</div></div>`
            : button;
        })
        .join("") +
      "</div>" +
      (hero ? `<p>คุกกี้ทุกตัวอมตะ ${guardSeconds} วิ หลังสกิลจบ</p>` : ""),
    {
      pair: equipPair,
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
  const equipped = gear
    .map(
      (i) =>
        `<button class="unequip" aria-label="ถอด${relics[i][0]}" data-act="remove:${i}">${treasure(i)}${svg("close")}</button>`,
    )
    .join("");
  function remove(i) {
    if (!gear.includes(i)) return;
    gear.splice(gear.indexOf(i), 1);
    showGear();
    persist();
    gearMenu();
  }
  panel(
    "สมบัติ",
    `<div class="row inventory"><strong>ใส่แล้ว ${gear.length}/3</strong><div class="worn">${equipped}</div>${coin(save.bank)}</div><div class="grid inventory-grid">` +
      featuredFirst(relics, wings.gear)
        .map((i) => {
          const [name, desc, , , unit] = relics[i];
          const selected = gear.includes(i),
            lv = save.levels[i],
            cost = price(lv);
          const base = value(i, save.levels);
          const details =
            i === wings.gear ? wingDescription(base) : desc + " " + base + unit;
          return `<div class="relic${i === wings.gear ? " featured" : ""}"><button class="pick ${selected ? "chosen" : ""}" aria-pressed="${selected}" data-act="pick:${i}">${treasure(i)}<div><strong>${name}</strong><small>Lv. ${lv + 1}</small><p>${details}</p></div>${check(selected)}</button>
  ${cost ? action("up:" + i, "อัปเกรด " + coin(cost), false, save.bank < cost) : "<b>เลเวลสูงสุด</b>"}</div>`;
        })
        .join("") +
      "</div>",
    {
      remove,
      pick: (i) => {
        if (gear.includes(i)) return remove(i);
        if (gear.length === 3) {
          notify("ช่องเต็ม • ถอดสมบัติเดิมก่อน");
          return;
        }
        gear.push(i);
        showGear();
        persist();
        gearMenu();
      },
      up: (i) => {
        const cost = price(save.levels[i]);
        if (cost && save.bank >= cost) {
          save.bank -= cost;
          save.levels[i]++;
          showWallet();
          persist();
          gearMenu();
          if (storageOK)
            notify(relics[i][0] + " เลเวล " + (save.levels[i] + 1));
        }
      },
    },
  );
}
function teams(position) {
  const map = maps[save.map],
    record = save.records[save.map];
  const selected = setIndex(save.team);
  // Recommend a goal using this course's actual payouts and unearned stars.
  const suggested =
    map.cash >= 1.2 ? 0 : !record.stars[0] || !record.stars[1] ? 2 : 1;
  const reason = [
    `เหรียญ ×${map.cash}`,
    `เป้า ${fmt(map.target)} แต้ม`,
    "ต่อขวดเพื่อวิ่งให้ไกลขึ้น",
  ][suggested];
  panel(
    "จัดเซ็ต",
    `<div class="suggestion"><div style="${landscape(save.map)}"></div><div><strong>${map.name} · ${reason}</strong>
    <p>แนะนำเซ็ต${sets[suggested].name}</p></div></div>
    <div class="pair-row special">${sprite(swan, true)}${petSprite(puff.pet)}<span>${pairBonus}</span>${pairAction()}</div>
    <div class="grid">` +
      sets
        .map(
          (s, i) =>
            `<button data-act="equip:${i}" aria-pressed="${i === selected}" class="pick set ${i === selected ? "chosen" : ""}"><strong>${s.name}</strong><div>${teamIcons(s)}</div><p>${s.bonus}</p>${check(i === selected)}</button>`,
        )
        .join("") +
      "</div><p>ใช้คุกกี้ สัตว์เลี้ยง และสมบัติชิ้นแรกของเซ็ตพร้อมกันเพื่อเปิดโบนัส</p><h3>เซ็ตส่วนตัว</h3>" +
      save.slots
        .map(
          (s, i) =>
            `<div class="row"><div class="saved">${i + 1}. ${s ? teamIcons(s) : "ช่องว่าง"}</div>${s ? action("use:" + i, "ใช้เซ็ต", true) : ""}${action("store:" + i, s ? "เขียนทับ" : "บันทึก")}</div>`,
        )
        .join(""),
    {
      pair: equipPair,
      equip: (i) => {
        save.team = teamOf(sets[i]);
        close();
        home();
      },
      store: (i) => {
        const top = dialog.querySelector(".scroll").scrollTop;
        const store = () => {
          save.slots[i] = teamOf(save.team);
          persist();
          teams(top);
          if (storageOK) notify("บันทึกเซ็ตช่อง " + (i + 1) + " แล้ว");
        };
        if (!save.slots[i]) return store();
        panel(
          "เขียนทับเซ็ตช่อง " + (i + 1) + " หรือไม่",
          `<div class="profile">${teamIcons(save.slots[i])}</div><p>ทีมเดิมในช่องนี้จะถูกแทนที่ด้วยทีมที่ใส่อยู่</p><div class="buttons">${action("back", "ยกเลิก", true)}${action("store", "เขียนทับ")}</div>`,
          { back: () => teams(top), store },
          false,
        );
      },
      use: (i) => {
        save.team = teamOf(save.slots[i]);
        close();
        home();
      },
    },
  );
  if (position != null) dialog.querySelector(".scroll").scrollTop = position;
}
function courses() {
  panel(
    "เลือกด่าน",
    '<div class="grid maps">' +
      maps
        .map(
          (m, i) =>
            `<button aria-pressed="${save.map === i}" data-act="map:${i}" class="pick set ${save.map === i ? "chosen" : ""}"><div class="thumb" style="${landscape(i)}">${medal(save.records[i].stars)}</div><strong>0${i + 1} · ${m.name}</strong><small>ระดับ ${m.level}/5 · เป้า ${fmt(m.target)}</small><small>แต้ม ×${m.score} · เงิน ×${m.cash}</small><p>${m.hint}</p>${check(i === save.map)}</button>`,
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
  dialog.querySelector(".maps .chosen").scrollIntoView({ block: "nearest" });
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
          return `<button aria-pressed="${save.color === i}" data-act="buy:${i}" class="pick set ${save.color === i ? "chosen" : ""}" ${owned || cost <= save.bank ? "" : "disabled"}><div class="swatch" style="--color:${i === 5 ? "linear-gradient(90deg,#ff658c,#ffec83,#93f9bc,#5de2fd,#e39aff)" : color}"></div><strong>${name}</strong>${i === save.color ? "ใช้อยู่" : owned ? "เลือกใช้" : coin(cost)}</button>`;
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
        showWallet();
        persist();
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
        const progress = Math.min(
          1,
          Math.max(0, save.totals[k] / goal - save.claimed[i]),
        );
        return `<div class="row quest"><div><strong>${name}</strong><p>${what} ${fmt(save.totals[k])} / ${fmt(goal * (save.claimed[i] + 1))}</p><span class="xp"><i style="width:${progress * 100}%"></i></span></div>${action("claim:" + i, "รับ " + coin(reward * Math.max(1, times)), true, times <= 0)}</div>`;
      })
      .join("") + "<p>ทำซ้ำได้ • นับเฉพาะรอบที่วิ่งจนจบเกม</p>",
    {
      claim: (i) => {
        const n = available(i);
        if (n > 0) {
          save.claimed[i] += n;
          save.bank += n * quests[i][4];
          showWallet();
          persist();
          missions();
          if (storageOK) notify("รับ " + fmt(n * quests[i][4]) + " เหรียญแล้ว");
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
  $("name").onkeydown = (event) => {
    if (event.key === "Enter" && !event.isComposing)
      dialog.querySelector('[data-act="apply"]').click();
  };
}
const toggle = (id, title, on) =>
  `<button class="action toggle" role="switch" aria-checked="${on}" data-act="${id}">${title}<i></i></button>`;
function settings() {
  panel(
    "ตั้งค่า",
    toggle("sound", "เสียงเอฟเฟกต์", save.sound) +
      toggle("fx", "อนุภาคและแสง", save.fx) +
      (document.fullscreenEnabled
        ? action("screen", document.fullscreenElement ? "ออกจากเต็มจอ" : "เต็มจอ")
        : "") +
      action("help", "วิธีเล่น", true) +
      `<p id="status">${offline}</p><small>${storageOK ? "บันทึกในเบราว์เซอร์นี้ • ล้างข้อมูลเว็บไซต์จะลบเซฟ" : "พื้นที่เก็บข้อมูลไม่พร้อม เซฟจะหายเมื่อปิดหน้านี้"}</small>`,
    {
      sound: () => {
        toggleAudio();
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
 ${line("สกิลอัตโนมัติ", "ทำงานเมื่อเกจเต็ม จบสกิลแล้วอมตะ " + guardSeconds + " วิ")}
 ${line("หงส์น้ำตาล", "ระหว่างบิน กดกระโดดหรือสไลด์ค้างเพื่อบินขึ้น ปล่อยทั้งสองปุ่มเพื่อลง")}
 ${line("พักเกม", "กดปุ่มพัก หรือใช้ P / Esc")}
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
function fill(el, part) {
  el.style.transform = "scaleX(" + Math.max(0, Math.min(1, part)) + ")";
}
const skillStatus = [
  "เหรียญ ×3",
  "เยลลี่พิเศษ",
  "พุ่งอมตะ",
  "แต้ม ×2",
  "ฟื้น HP",
  "ทะลุอุปสรรค",
  "บินอมตะ",
];
function hud() {
  const r = run,
    active = power(r) >= 0;
  const hp = Math.ceil(r.hp);
  fill($("life").querySelector("div"), r.hp / r.max);
  $("chain").classList.toggle("high-jump", r.y > 205);
  $("life").classList.toggle("danger", r.hp < r.max * 0.25);
  if ($("life").getAttribute("aria-valuenow") !== String(hp))
    $("life").setAttribute("aria-valuenow", hp);
  text($("life").querySelector("span"), hp + " / " + r.max);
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
  text($("meters").querySelector("b"), fmt(distance(r)) + " ม.");
  fill($("progress").firstChild, r.progress);
  const time = active ? r.active - r.t : r.ready - r.t;
  fill(
    $("charge"),
    active ? time / r.hero.duration : 1 - time / (r.hero.cd - r.gear[5]),
  );
  const cast = r.t - r.cast;
  const casting = !motion.matches && cast < 0.575;
  if ($("cast").hidden === casting) {
    $("cast").hidden = !casting;
    $("skill").firstChild.hidden = casting;
  }
  if (casting) portraitFrame($("cast"), r.team.hero, CAST, castFrame(cast));
  const guard = guarded(r) && !active;
  const flight = flying(r);
  $("skill").classList.toggle("active", active);
  $("skill").classList.toggle("guarded", guard);
  if ($("controls").classList.contains("flight") !== flight) {
    $("controls").classList.toggle("flight", flight);
    text($("jump").querySelector("b"), flight ? "บินขึ้น" : "กระโดด");
    text($("slide").querySelector("b"), flight ? "บินขึ้น" : "สไลด์");
    $("slide").querySelector("svg").outerHTML = svg(flight ? "jump" : "slide");
  }
  text(
    $("timer"),
    guard
      ? "อมตะ • " + Math.ceil(r.guardUntil - r.t) + " วิ"
      : (active ? skillStatus[r.team.hero] : "อัตโนมัติ") +
          " • " +
          Math.max(0, Math.ceil(time)) +
          " วิ",
  );
}
let afterTurn;
function requestTurn(action) {
  const paused = state === "pause";
  close();
  state = "turn";
  $("home").inert = $("play").inert = true;
  $("turn").hidden = false;
  $("rotate").hidden = !document.fullscreenEnabled && !screen.orientation?.lock;
  $("rotate").textContent = "เปิดเต็มจอ";
  $("cancelTurn").textContent = paused ? "กลับหน้าพัก" : "กลับล็อบบี้";
  $("cancelTurn").onclick = () => {
    finishTurn();
    if (paused) {
      state = "pause";
      pause();
    } else home();
  };
  afterTurn = action;
}
function finishTurn() {
  $("turn").hidden = true;
  $("home").inert = $("play").inert = false;
  afterTurn = null;
}
async function start() {
  if (state === "loading" || !$("loading").hidden) return;
  if (portrait.matches) return requestTurn(start);
  const previous = state;
  state = "loading";
  $("home").inert = true;
  $("start").setAttribute("aria-busy", "true");
  const ok = await image("runner" + save.team.hero);
  $("start").removeAttribute("aria-busy");
  $("home").inert = false;
  if (!ok) {
    state = previous === "turn" ? "home" : previous;
    notify("โหลดภาพคุกกี้ไม่สำเร็จ • แตะเริ่มวิ่งเพื่อลองใหม่");
    return;
  }
  close();
  toast.hidden = true;
  $("home").hidden = true;
  $("play").hidden = false;
  $("skill").innerHTML =
    sprite(save.team.hero, true) +
    '<canvas id="cast" width="128" height="128" hidden></canvas><div><strong>' +
    heroes[save.team.hero].skill +
    '</strong><div class="track"><i id="charge"></i></div><small id="timer"></small></div>';
  run = createRun(save);
  $("life").setAttribute("aria-valuemax", run.max);
  $("play").style.setProperty("--wall", run.map.wall);
  resetScene(run.map);
  render(0);
  if (portrait.matches || document.hidden) {
    state = "go";
    pause();
  } else resume();
}
function resume() {
  if (portrait.matches) return requestTurn(resume);
  close();
  resizeField();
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
  releaseControls();
  const set = sets[run.set];
  panel(
    "พักเกม",
    `<div class="run-summary">${sprite(run.team.hero, true)}<div><h3>${run.map.name} · รอบ ${1 + run.laps}</h3><strong>${fmt(run.score)} แต้ม · ${fmt(distance(run))} ม.</strong></div></div>
 ${goals(run)}
 <p>${run.hero.skill} · ${run.hero.duration ? run.hero.duration + " วิ" : "ทันที"} • ${run.hero.desc}</p>
 <p>${swanPair(run.team) ? pairBonus : set ? "เซ็ต" + set.name + " • " + set.bonus : "เซ็ตส่วนตัว"}</p>
 ${run.gear[wings.gear] ? line(run.firstWings ? "ปีกรุ้ง" : "ปีกทอง", "อีก " + Math.ceil(run.wingAt - run.t) + " วิ") : ""}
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
function goals(r) {
  const earned = stars(r);
  return `<div class="goals">${[
    "ครบ 1 รอบ",
    "ต่อขวด ×5",
    fmt(r.map.target) + " แต้ม",
  ]
    .map((label, i) => `<div>${medal([earned[i]])}<span>${label}</span></div>`)
    .join("")}</div>`;
}
function results() {
  state = "over";
  releaseControls();
  if (save.sound) sound("end");
  const r = run;
  panel(
    r.isBest ? "สถิติใหม่!" : "จบการวิ่ง",
    `<div class="result">${sprite(r.team.hero, true)}<div><strong>${fmt(r.score)} แต้ม</strong>
 <p>${r.map.name} • ${fmt(distance(r))} ม.</p></div></div>
 ${goals(r)}
 <div class="buttons rewards">${coin(money(r) + r.reward)} <span>+${r.xp} XP</span></div>
 ${r.reward ? "<p>รวมโบนัสดาวใหม่ " + r.reward + " เหรียญ</p>" : ""}
 <div class="buttons">${action("retry", "วิ่งอีกครั้ง", true) + action("exit", "จัดทีมใหม่")}</div>
 ${Object.entries(bonusNames)
   .map(([k, v]) => (r.bonus[k] ? line(v, fmt(r.bonus[k]) + " แต้ม") : ""))
   .join("")}
 ${line("คอมโบสูงสุด", r.maxCombo) + line("ต่อขวดสูงสุด", "×" + r.bestChain) + line("Perfect", r.perfect + " ครั้ง") + line("ชน", r.hits + " ครั้ง")}
 <p>${stars(r).every(Boolean) ? "เก็บครบทั้ง 3 ดาวแล้ว!" : r.bestChain < 5 ? "เก็บขวดภายใน 10.5 วิให้ถึง ×5 เพื่อรับดาว" : r.laps === 0 ? "ลองใช้เซ็ตวิ่งมาราธอนเพื่อให้ถึงเส้นชัย" : "ลองใช้เซ็ตทุบสถิติ ทำแต้มให้ถึง " + fmt(r.map.target)}</p>`,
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
function render(dt) {
  draw(run, dt, save, motion.matches);
  hud();
}
function frame(now) {
  if (state !== "go") return;
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  acc += dt;
  while (acc >= step && !run.ended) {
    tick(run, held.size > 0);
    acc -= step;
  }
  if (save.sound) for (const e of run.events) sound(e.type);
  render(dt);
  run.events.length = 0;
  if (run.ended) {
    if (settle(save, run)) persist();
    if (run.t - run.hurt < 0.525) {
      state = "ending";
      const finish = (stamp) => {
        run.t += Math.max(0, Math.min(0.1, (stamp - last) / 1000));
        last = stamp;
        draw(run, 0.016, save, motion.matches);
        if (run.t - run.hurt < 0.525) frameId = requestAnimationFrame(finish);
        else results();
      };
      frameId = requestAnimationFrame(finish);
    } else results();
  } else frameId = requestAnimationFrame(frame);
}
const bindings = { Space: "jump", ArrowUp: "jump", ArrowDown: "slide" };
// Pointer capture keeps a held slide active when the thumb leaves the button.
// Releasing one finger must not cancel a second finger or a held key.
const held = new Map();
function press(input, key) {
  if (state !== "go" || held.has(input)) return;
  held.set(input, key);
  $(key).classList.add("held");
  if (key === "jump") jump(run);
  if (key === "slide") slide(run, true);
}
function release(input) {
  const key = held.get(input);
  if (!key) return;
  held.delete(input);
  if ([...held.values()].includes(key)) return;
  $(key).classList.remove("held");
  if (key === "slide") slide(run, false);
}
function releaseControls() {
  for (const input of held.keys()) release(input);
}
document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
  if (state === "home" && !dialog.open && $("loading").hidden) {
    if (e.code === "ArrowRight") changeMap(save.map + 1);
    if (e.code === "ArrowLeft") changeMap(save.map - 1);
    return;
  }
  if (
    state === "pause" &&
    e.code === "KeyP" &&
    !e.repeat &&
    !portrait.matches
  ) {
    resume();
    return;
  }
  if (state !== "go") return;
  const key =
    bindings[e.code] ||
    (e.code === "Enter" && e.target.closest?.("#controls button")?.id);
  if (key || ["KeyP", "Escape"].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (save.sound) unlock();
  if (e.code === "KeyP" || e.code === "Escape") pause();
  else if (key) press(e.code, key);
});
document.addEventListener("keyup", (e) => release(e.code));
for (const b of $("controls").children) {
  b.onpointerdown = (e) => {
    if (e.button !== 0 || state !== "go") return;
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    press(e.pointerId, b.id);
  };
  b.onpointerup =
    b.onpointercancel =
    b.onlostpointercapture =
      (e) => release(e.pointerId);
}
$("pause").onclick = pause;
document.onvisibilitychange = () => {
  if (document.hidden && state === "go") pause();
};
window.addEventListener("blur", () => {
  if (state === "go") pause();
});
function resizeField() {
  if (run && !$("play").hidden && resize()) {
    draw(run, 0, save, motion.matches);
  }
}
new ResizeObserver(resizeField).observe($("field"));
window.addEventListener("resize", resizeField);
portrait.addEventListener("change", ({ matches }) => {
  if (matches && state === "go") pause();
  else if (!matches && afterTurn) {
    const action = afterTurn;
    finishTurn();
    action();
  }
});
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
