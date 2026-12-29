import { swan, puff, wings } from "./gameData.js";
// Atlas coordinates shared by the canvas and the lobby.
const paths = {
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  sound: "M3 9v6h4l5 4V5L7 9H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
  mute: "M3 9v6h4l5 4V5L7 9H3z M16 10l5 5m-5 0 5-5",
  settings:
    "M10 3h4l.7 2.2 2 1.2 2.4-.5 2 3.5-1.7 1.9v2l1.7 1.8-2 3.4-2.6-.5-1.8 1L14 21h-4l-.7-2.1-2-1-2.5.5-2-3.5 1.7-1.8v-2.2L3 9.2l2-3.5 2.3.6 2-1Z M15.2 12a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 1 1 6.4 0",
  next: "M9 5l7 7-7 7",
  prev: "M15 5l-7 7 7 7",
  go: "M4 5l7 7-7 7m10-14 7 7-7 7",
  switch: "M3 8h17l-4-4M21 16H4l4 4",
  check: "M4 12l5 5L20 6",
  jump: "M5 12l7-7 7 7M12 6v14",
  slide: "M5 10l7 7 7-7M12 4v12M5 21h14",
  heart:
    "M12 21C8 17 2 13 2 8a5.4 5.4 0 0 1 10-2 5.4 5.4 0 0 1 10 2c0 5-6 9-10 13Z",
  flag: "M5 21V4l5-1c3 0 4 3 10 1v10c-6 2-7-1-10-1l-5 1",
  pause: "M8 5v14M16 5v14",
};
export const svg = (name) =>
  `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}" fill="none" stroke="currentColor" stroke-width="${["next", "prev", "go", "pause"].includes(name) ? 4 : 2.7}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const petSprite = (i) =>
  i === puff.pet
    ? '<span aria-hidden="true" class="sprite puff"></span>'
    : sprite(i);
export function sprite(i, hero = false) {
  if (hero && i === swan)
    return '<span aria-hidden="true" class="sprite swan"></span>';
  const n = hero ? 3 : 4,
    rows = hero ? 2 : 4;
  // The tip of the matcha scarf crosses the atlas boundary into cell 1.
  return `<span aria-hidden="true" class="sprite ${hero ? "cookie hero-" + i : "loot"}" style="background-position:${((i % n) * 100) / (n - 1)}% ${(Math.floor(i / n) * 100) / (rows - 1)}%"></span>`;
}
const shapes = [
  '<path fill="#ee5520" d="M34 35L20 9l23 6 12-9 22 5-14 24c48 51 19 60-16 60S-9 79 34 35Z"/><path fill="#ffc127" d="M28 30h41v12H28z"/><circle fill="#ffcc19" cx="49" cy="66" r="21"/><path fill="#fff685" stroke-width="2" d="m49 50 5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1Z"/>',
  '<circle cx="50" cy="57" r="36" fill="#ffc32a"/><circle cx="50" cy="57" r="21" fill="#e18719"/><circle cx="50" cy="60" r="16" fill="#fff2cb"/><path fill="#f5519f" d="M16 18 30 5h40l14 13-34 29Z"/><path fill="#ffa5d9" stroke-width="2" d="M16 18h68L70 5H30Zm20 0L50 46 65 18 55 5H44Z"/>',
  '<path fill="#ffad12" d="M14 71 6 22l25 19L49 9l18 32 27-19-8 49z"/><path fill="#ffe242" d="M12 66Q50 59 88 66L87 85Q50 79 13 85Z"/><path fill="#fd4c63" d="m49 30 11 14-11 14-11-14Z"/><circle fill="#fff087" cx="49" cy="10" r="7"/>',
];
export const treasure = (i) =>
  i === wings.gear
    ? '<span aria-hidden="true" class="sprite wing"></span>'
    : i < 6
      ? sprite(i + 6)
      : `<svg class="sprite" viewBox="0 0 100 100" stroke="#562710" stroke-width="5" stroke-linejoin="round">${shapes[i - 6]}</svg>`;
export function landscape(i) {
  if (!i)
    return "background-image:var(--village);background-size:cover;background-position:center";
  const n = (i - 1) % 4;
  return `background-image:var(--${i <= 4 ? "worlds" : "realms"});background-size:202% 202%;background-position:${(n % 2) * 100}% ${Math.floor(n / 2) * 100}%`;
}
export const art = {};
const loading = {};
export function image(name) {
  if (!loading[name]) {
    const img = (art[name] = new Image());
    img.src = globalThis.crumbArt?.[name] || "/art/" + name + ".webp";
    loading[name] = img.decode().then(
      () => true,
      () => {
        delete loading[name];
        return false;
      },
    );
  }
  return loading[name];
}
export async function loadArt(onProgress) {
  const names = [
    "village",
    "logo",
    "heroes",
    "loot",
    "worlds",
    "realms",
    "swan",
    "wing",
    "puff",
  ];
  let done = 0;
  const loaded = await Promise.all(
    names.map(async (name) => {
      const ok = await image(name);
      onProgress(++done / names.length);
      return ok;
    }),
  );
  return loaded.every(Boolean);
}
