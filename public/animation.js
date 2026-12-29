import { frames } from "./frames.js";
import { low, flying } from "./map.js";
import { art } from "./art.js";

// Action rows are in the same order across the 5×6 atlases.
export const RUN = 0,
  JUMP = 1,
  SLIDE = 2,
  HURT = 3,
  CAST = 4,
  IDLE = 5;
export const castFrame = (t) => Math.min(4, Math.floor(t / 0.115));
export function pose(r) {
  if (flying(r)) return [CAST, Math.floor((r.t - r.cast) * 9) % 5];
  if (r.t - r.hurt < 0.525) return [HURT, Math.floor((r.t - r.hurt) / 0.105)];
  if (low(r)) {
    const f = Math.floor((r.t - r.slideAt) / 0.085);
    return [SLIDE, f < 5 ? f : [3, 2, 3, 4][(f - 5) % 4]];
  }
  if (r.y > 0) {
    const v = r.v / Math.sqrt(242 * r.gravity);
    return [
      JUMP,
      v > 0.76 ? 0 : v > 0.27 ? 1 : v > -0.27 ? 2 : v > -0.76 ? 3 : 4,
    ];
  }
  if (r.t - r.cast < 0.575) return [CAST, castFrame(r.t - r.cast)];
  if (r.team.hero === 2 && r.active > r.t)
    return [CAST, 1 + (Math.floor(r.t * 12) % 3)];
  return [RUN, Math.floor(r.x / 22) % 5];
}
export function paint(c, n, action, f, size) {
  const [x, y, w, h] = frames[n][action][f];
  const scale = size / [205, 211, 222, 202, 202, 200, 236][n];
  const width = w * scale;
  // Slide clearance is 44 logical pixels. Keep the actual feet on the ground
  // even when a pose is shorter or taller than the neighbouring cells.
  const height = action === SLIDE ? Math.min(44, h * scale) : h * scale;
  const lift = action === RUN ? [3, 0, 7, 3, 0][f] : 0;
  c.drawImage(
    art["runner" + n],
    x,
    y,
    w,
    h,
    -width / 2,
    -height - lift,
    width,
    height,
  );
}
export function portraitFrame(canvas, n, row, f) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height * 0.975);
  paint(ctx, n, row, f, canvas.height * 0.92);
  ctx.restore();
}
