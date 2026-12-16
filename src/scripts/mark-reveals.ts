import { cuts, drawCut, isCut, type Cut } from './eclipse-studies';

// The temporary overlay and WebGL mesh share a 260-unit coordinate space.
type Point = [number, number];
type Glow = (point: Point, radius: number, strength: number) => void;
export type Study = Cut | 'prism' | 'mercury' | 'echo';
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
export function eclipse(ctx: CanvasRenderingContext2D, glow: Glow, t: number, study: Study) {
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
  if (t < 2.32) return;
  const age = t - 2.32;
  if (isCut(study)) return drawCut(ctx, glow, study, age);
  if (study === 'prism') {
    // The seam comes down from the crown. Its caustics fan out as the
    // edge-on glass turns towards the viewer.
    const power = smooth(age / .31) * (1 - smooth((age - .56) / .91));
    const tip = 49 + 164 * smooth(age / .67);
    const spread = 43 * smooth((age - .45) / .93);
    const beam = ctx.createLinearGradient(130, 44, 130, tip + 1);
    beam.addColorStop(0, '#ad62ff00');
    beam.addColorStop(.68, '#9664ff');
    beam.addColorStop(1, '#fffaff');
    ctx.strokeStyle = beam;
    for (let i = -9; i <= 9; i++) {
      const k = i / 9;
      ctx.globalAlpha = power * (i === 0 ? 1 : .34 * (1 - Math.abs(k)));
      ctx.lineWidth = i === 0 ? 1.8 : .8;
      ctx.beginPath();
      ctx.moveTo(130, 44);
      ctx.quadraticCurveTo(130 + k * spread * 2, tip - 32, 130, tip);
      ctx.stroke();
    }
    flare(ctx, glow, [130, tip], power);
    glow([130, 156], 98, power * .43);
  } else if (study === 'mercury') {
    // Surface tension holds the bead at the crown before it falls and
    // displaces two concentric ripples at the base of the inner moon.
    const fall = Math.min(1, Math.max(0, (age - .28) / .69));
    const y = 47 + 165 * fall * fall;
    const size = 8.5 * smooth(age / .28) * (1 - smooth((age - .95) / .13));
    if (size > 0) {
      // A thin neck breaks away from the rim, trailing light behind the bead.
      const stretch = smooth((age - .35) / .24);
      const top = 43 + (y - 43) * stretch * .64;
      const wake = ctx.createLinearGradient(130, top, 130, y);
      wake.addColorStop(0, '#8849fd00');
      wake.addColorStop(.8, '#c09bff66');
      wake.addColorStop(1, '#f6eaff');
      ctx.globalAlpha = smooth(age / .23) * (1 - smooth((age - .92) / .16));
      ctx.fillStyle = wake;
      ctx.beginPath();
      ctx.moveTo(130, top);
      ctx.quadraticCurveTo(130, y - size, 130 + size * .7, y);
      ctx.lineTo(130 - size * .7, y);
      ctx.quadraticCurveTo(130, y - size, 130, top);
      ctx.fill();
      glow([130, y], 38, .85 * Math.min(1, size / 7));
      ctx.save();
      ctx.translate(130, y);
      ctx.scale(1 - .24 * fall, 1 + .85 * fall);
      const bead = ctx.createRadialGradient(-size * .36, -size * .47, 0, 0, 0, size);
      bead.addColorStop(0, '#ffffff');
      bead.addColorStop(.21, '#cba8ff');
      bead.addColorStop(.59, '#36175a');
      bead.addColorStop(.85, '#170a36');
      bead.addColorStop(1, '#e9c9ff');
      ctx.globalAlpha = 1;
      ctx.fillStyle = bead;
      ctx.beginPath();
      ctx.arc(0, 0, size, 0, tau);
      ctx.fill();
      ctx.restore();
    }
    const impact = age - .97;
    if (impact < 0) return;
    flare(ctx, glow, [130, 212], 1.18 * Math.exp(-impact * 5));
    for (let ring = 0; ring < 3; ring++) {
      const f = impact - ring * .12;
      if (f <= 0 || f >= .94) continue;
      const r = 80 * (1 - Math.exp(-f * 3.4));
      ctx.globalAlpha = .82 * (1 - f / .94) ** 2;
      ctx.lineWidth = .97;
      ctx.strokeStyle = '#d2aeff';
      ctx.beginPath();
      ctx.ellipse(130, 212, r, r * .15, 0, 0, tau);
      ctx.stroke();
    }
    const lift = Math.min(1, impact / 1.16);
    const r = 59 + 16 * lift * lift;
    for (const side of [-1, 1]) {
      const a = side * 2.15 * lift;
      glow([130 + r * Math.sin(a), 153 + r * Math.cos(a)], 37, Math.sin(lift * Math.PI));
    }
  } else {
    const merge = smooth((age - .62) / 1.04);
    const gap = 39 * (1 - merge);
    for (const side of [-1, 1]) {
      const x = 130 + gap * side;
      const y = 171 + 41 * merge;
      glow([x, y], 45, .62 * smooth(age / .3) * (1 - merge));
    }
    const pulse = Math.exp(-Math.abs(age - 1.66) * 6);
    flare(ctx, glow, [130, 212], pulse);
  }
}

// Each reveal stays on the vertical hinge. The idle turns begin and end
// face-on so dragging can always hand control back without a jump.
export function openingYaw(study: Study, t: number) {
  const age = t - 2.32;
  if (age < 0) return 0;
  if (study === 'hybrid') return .24 * Math.sin(Math.PI * smooth((age - 3.87) / 1.09));
  if (isCut(study)) {
    if (cuts[study] >= 14) {
      const pulse = smooth((age - 1.87) / 1.3);
      return .29 * Math.sin(pulse * Math.PI) * (cuts[study] % 2 ? -1 : 1);
    }
    const start = study === 'comet' ? 1.74 : study === 'totality' ? 1.85
      : study === 'blink' || study === 'infinity' ? 2.04 : 1.38;
    const k = smooth((age - start) / (3.17 - start));
    return (.26 + .07 * (cuts[study] % 5)) * Math.sin(k * Math.PI * (study === 'magnet' ? 2 : 1))
      * (cuts[study] % 2 ? -1 : 1);
  }
  if (study === 'prism') {
    return 1.04 * (1 - smooth((age - .6) / 1.13))
      - .37 * Math.sin(Math.PI * smooth((age - 1.29) / 1.69));
  }
  if (study === 'mercury') {
    return .39 * Math.sin(Math.PI * smooth((age - 1.67) / 1.45));
  }
  return .95 * (1 - smooth((age - .4) / 1.26))
    + .26 * Math.sin((age - 1.66) * 6) * smooth((age - 1.66) / .14) * (1 - smooth((age - 1.66) / 1.43));
}

export function idleYaw(study: Study, t: number) {
  if (isCut(study)) {
    const phase = t * (.46 + .055 * (cuts[study] % 6));
    return (.35 + .06 * (cuts[study] % 4)) * Math.sin(phase) * (.85 + .15 * Math.cos(phase * 3));
  }
  if (study === 'prism') return .76 * Math.sin(.7 * t) ** 3;
  if (study === 'mercury') return -.36 * Math.sin(.59 * t) * (.73 + .27 * Math.cos(1.18 * t));
  return .49 * Math.sin(.8 * t) - .16 * Math.sin(2.4 * t);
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
