// The temporary overlay and WebGL mesh share a 260-unit coordinate space.
type Point = [number, number];
type Glow = (point: Point, radius: number, strength: number) => void;
export type Reveal = 'tempest' | 'eclipse' | 'silk';

const tau = Math.PI * 2;
const smooth = (n: number) => {
  const v = Math.max(0, Math.min(1, n));
  return v * v * (3 - 2 * v);
};

function flare(ctx: CanvasRenderingContext2D, glow: Glow, p: Point, intensity: number) {
  glow(p, 47, intensity);
  ctx.save();
  ctx.translate(...p);
  ctx.scale(1, .022);
  glow([0, 0], 158, intensity);
  ctx.restore();
}

// A grazing light crosses the far side of a dark disc. Its corona resolves
// into the outside edge of the glass as the inner moon rises.
export function eclipse(ctx: CanvasRenderingContext2D, glow: Glow, t: number) {
  const light = smooth(t / .62) * (1 - smooth((t - 1.85) / 1.36));
  const radius = 44 + 57 * (1 - Math.pow(1 - Math.min(t / 1.26, 1), 3));
  const sun = -2.96 + 4.42 * smooth(t / 2.55);
  const point = (angle: number, r = radius): Point => [130 + r * Math.cos(angle), 129 + r * Math.sin(angle)];
  if (light > 0) {
    const aura = ctx.createRadialGradient(130, 129, radius - 6, 130, 129, radius + 75);
    aura.addColorStop(0, '#ad78ff00');
    aura.addColorStop(.071, '#eedcff');
    aura.addColorStop(.119, '#bb80ff9c');
    aura.addColorStop(.25, '#713beb4c');
    aura.addColorStop(1, '#42157e00');
    ctx.globalAlpha = light * .86;
    ctx.fillStyle = aura;
    ctx.fillRect(-49, -48, 358, 358);
    // Fine, uneven plumes break the silhouette of the corona.
    ctx.lineWidth = .65;
    for (let i = 0; i < 420; i++) {
      const a = i * tau / 420 + .024 * t;
      const facing = .5 + .5 * Math.cos(a - sun);
      const rays = Math.sin(a * 9 - t) * Math.sin(a * 23 + t * 1.4);
      const tail = 4 + (1 + rays) * (9 + 16 * facing) * (.5 + .5 * Math.sin(i * 217.8));
      ctx.globalAlpha = light * (facing ** 4 * .135 + .02);
      ctx.strokeStyle = '#c892ff';
      ctx.beginPath();
      ctx.moveTo(...point(a));
      ctx.quadraticCurveTo(...point(a + .022, radius + tail * .5), ...point(a + .06, radius + tail));
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#fff3ff';
    ctx.globalAlpha = light;
    ctx.beginPath();
    ctx.arc(130, 129, radius, 0, tau);
    ctx.stroke();
    for (let i = 1; i < 8; i++) {
      ctx.lineWidth = i * 1.45;
      ctx.globalAlpha = light * .68 / i;
      ctx.beginPath();
      ctx.arc(130, 129, radius, sun - .85 / i, sun + .85 / i);
      ctx.stroke();
    }
    flare(ctx, glow, point(sun), light * (1.08 + .67 * Math.sin(t * 2.4) ** 4));
  }
  // The last two glints pass each other below the lip, like a double sunrise.
  const lift = smooth((t - 2.32) / 1.42);
  for (const sign of [-1, 1]) {
    const a = sign * 2.15 * lift;
    const r = 59 + 16 * lift * lift;
    glow([130 + r * Math.sin(a), 153 + r * Math.cos(a)], 41, Math.sin(lift * Math.PI) * .95);
  }
}

// Project two bundles of threads. Each winds through depth before it
// contracts onto the centreline of its own crescent, from one tip to the other.
export function silk(ctx: CanvasRenderingContext2D, glow: Glow, t: number) {
  for (const inner of [false, true]) {
    const time = t - (inner ? .76 : 0);
    if (time < 0) continue;
    const unravel = smooth(time / 1.6);
    const vanish = 1 - smooth((time - 2.35) / 1.33);
    if (vanish <= 0) continue;
    const ease = smooth(time / .52);
    for (let i = 0; i < 32; i++) {
      const layer = i / 31;
      const seed = i * 2.39996;
      const start = (inner ? -1 : 1) * (1 - unravel);
      ctx.beginPath();
      for (let j = 0; j <= 90; j++) {
        const u = j / 90;
        const end = 2 * u - 1;
        const close = smooth((time - .03 - u * 1.66 - layer * .18) / .99);
        const swing = (1 - close) * (inner ? -1 : 1);
        const phase = seed + end * 4.7 + time * 2.35;
        const ribbon = Math.sin(phase);
        const depth = Math.cos(phase);
        const a = end * (inner ? 2.15 : 2.72) + swing * (3.87 - time * .76 + .18 * ribbon);
        const r = (inner ? 59 : 100) + 16 * end * end
          + swing * (23 * Math.sin(end * 6. + time * 2.1) + 14 * ribbon + 13 * depth)
          + (layer - .5) * 14 * (1 - end * end);
        const z = depth * 33 * swing + 46 * swing * Math.cos(end * 4 - time);
        const perspective = 410 / (410 - z);
        const px = r * Math.sin(a) * perspective;
        const py = (inner ? 1 : -1) * r * Math.cos(a) * perspective;
        const x = 130 + px + start * Math.sin(end * 3.3 + time) * 58;
        const y = (inner ? 153 : 129) + py * (1 - .68 * (1 - close)) - start * (62 + px * .51);
        ctx.lineTo(x, y);
      }
      ctx.globalAlpha = ease * vanish * (.10 + .20 * layer);
      ctx.strokeStyle = i % 5 === 0 ? '#ffeaff' : inner ? '#b390ff' : '#9950ff';
      ctx.lineWidth = .42 + .65 * layer;
      ctx.stroke();
      if (i % 7 === 0) {
        ctx.globalAlpha = ease * vanish * .045;
        ctx.lineWidth = 6.5;
        ctx.stroke();
      }
    }
    const front = (time - 1.05) / 1.76;
    if (front > 0 && front < 1) {
      const u = 2 * front - 1;
      const a = u * (inner ? 2.15 : 2.72);
      const r = (inner ? 59 : 100) + 16 * u * u;
      glow([130 + r * Math.sin(a), (inner ? 153 : 129) + (inner ? 1 : -1) * r * Math.cos(a)], 50, .72);
    }
  }
}

// Return strokes and a radial pressure wave radiate from the point of impact.
export function shock(ctx: CanvasRenderingContext2D, glow: Glow, t: number) {
  const age = t - .64;
  if (age < 0 || age > 1.5) return;
  const pulse = (1 - age / 1.5) ** 2;
  const r = 146 * (1 - Math.exp(-age * 2.4));
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = pulse * .32 / (i + 1);
    ctx.lineWidth = .78 + i * 2;
    ctx.strokeStyle = '#c691ff';
    ctx.beginPath();
    ctx.ellipse(130, 28, r, r * .33, -.12, 0, tau);
    ctx.stroke();
  }
  for (let i = 0; i < 36; i++) {
    const a = i * 2.4;
    const dist = r * (.33 + .61 * Math.sin(i * 61.7) ** 2);
    const x = Math.cos(a) * dist, y = Math.sin(a) * dist;
    ctx.globalAlpha = pulse * .88;
    ctx.strokeStyle = i % 4 ? '#be82ff' : '#fffaff';
    ctx.lineWidth = .8;
    ctx.beginPath();
    ctx.moveTo(130 + x, 28 + y + age * age * 35);
    ctx.lineTo(130 + x * .93, 28 + y * .93 + age * age * 32);
    ctx.stroke();
  }
  glow([130, 28], 141, .62 * pulse);
}
