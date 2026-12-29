// Short synthesized UI and gameplay effects only. No audio downloads.
let audio,
  nextPickup = 0;
export function unlock() {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume().catch(() => {});
}
const effects = {
  coin: [1260, 1850, 0.07],
  jelly: [710, 900, 0.05],
  jump: [310, 770, 0.14],
  damage: [185, 42, 0.23],
  skill: [280, 1280, 0.3],
  heal: [510, 1550, 0.21],
  perfect: [870, 1640, 0.13],
  lap: [240, 1360, 0.48],
  click: [500, 370, 0.065],
  end: [380, 60, 0.55],
};
export function sound(name) {
  if (!audio || !effects[name]) return;
  const now = audio.currentTime;
  if (name === "coin" || name === "jelly") {
    if (now < nextPickup) return;
    nextPickup = now + 0.075;
  }
  const [start, end, time] = effects[name];
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.type = name === "damage" ? "sawtooth" : "sine";
  o.frequency.setValueAtTime(start, now);
  o.frequency.exponentialRampToValueAtTime(end, now + time);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.055, now + 0.009);
  g.gain.exponentialRampToValueAtTime(0.0001, now + time);
  o.connect(g).connect(audio.destination);
  o.start(now);
  o.stop(now + time);
}
