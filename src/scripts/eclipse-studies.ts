import { blooms, isBloom, drawBloom } from './bloom-studies';

// Each cut shares the corona and replaces only the second beat. The numeric
// values are also used by the mesh shader to time the solid glass behind it.
export const cuts = {
  ...blooms,
  shatter: 4, totality: 5, magnet: 6, blink: 7, gravity: 8,
  voice: 9, iris: 10, bloom: 11, comet: 12, infinity: 13,
} as const;
export type Cut = keyof typeof cuts;
export function isCut(name: string | null): name is Cut {
  return !!name && Object.hasOwn(cuts, name);
}

type Point = [number, number];
const { sin, cos, PI, min, max, exp, abs } = Math;
const tau = 2 * PI;
function ease(n: number) {
  const a = min(1, max(0, n));
  return a * a * (3 - 2 * a);
}
function rim(u: number): Point {
  const r = 59 + 16 * u * u;
  return [130 + r * sin(2.15 * u), 153 + r * cos(2.15 * u)];
}

export function drawCut(ctx: CanvasRenderingContext2D,
  glow: (p: Point, size: number, a: number) => void, cut: Cut, t: number) {
  if (isBloom(cut)) return drawBloom(ctx, glow, cut, t);
  const fade = ease(t / .28) * (1 - ease((t - 1.86) / .85));
  if (!fade) return;
  const alpha = (a: number) => { ctx.globalAlpha = min(1, max(0, a * fade)); };
  const light = (p: Point, r: number, a = 1) => glow(p, r, a * fade);
  function stroke(width: number, a: number, color = '#c093ff') {
    alpha(a);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function line(from: Point, to: Point, width: number, a: number, color?: string) {
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.lineTo(...to);
    stroke(width, a, color);
  }
  function disk(p: Point, r: number, color: string | CanvasGradient, a: number) {
    ctx.beginPath();
    ctx.arc(...p, r, 0, tau);
    alpha(a);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  switch (cut) {
    case 'shatter': {
      // Slivers come in from depth, picking up the edge light as they land.
      for (let i = 0; i < 47; i++) {
        const u = 2 * i / 46 - 1;
        const [x, y] = rim(u);
        const q = 1 - ease((t - .12 - .68 * abs(u) - .22 * sin(i * 43)) / 1.08);
        const a = i * 2.4 + q * .74;
        const r = (44 + 22 * sin(i * 41)) * q;
        const length = (5 + 4 * cos(i)) * q;
        const p: Point = [x + r * cos(a), y + r * sin(a) - 36 * q];
        const edge: Point = [p[0] + length * sin(a * 3), p[1] + length * cos(a * 3)];
        line(p, edge, 1.25, .53 * q, '#e0bfff');
        ctx.lineTo(p[0] + length * .62, p[1] - length * .5);
        ctx.fillStyle = '#923bff';
        ctx.fill();
        if (q > 0 && i % 4 === 0) light(p, 16, .67 * sin(q * PI));
      }
      break;
    }
    case 'totality': {
      // A second dark disc eclipses a pearl and leaves a crescent of white.
      const open = ease(t / .62), r = 65 * open;
      const p: Point = [130, 148];
      const shift = 133 * (1 - ease((t - .38) / 1.02));
      const a = 1 - ease((t - 1.37) / .60);
      light(p, 112, .46 * a);
      ctx.globalCompositeOperation = 'source-over';
      const g = ctx.createRadialGradient(106, 123, 0, ...p, r + 4);
      g.addColorStop(0, '#fffaff'); g.addColorStop(.6, '#c2afff');
      g.addColorStop(.95, '#7453ca'); g.addColorStop(1, '#fff');
      disk(p, r, g, a);
      ctx.save();
      ctx.clip();
      disk([130 + shift * .62, 114 - shift], 68, '#08040f', a);
      ctx.restore();
      ctx.globalCompositeOperation = 'lighter';
      light([130 + 56 * cos(t * 2.7), 148 + 56 * sin(t * 2.7)], 35, a * .62);
      break;
    }
    case 'magnet': {
      const tension = 1 - ease((t - 1.02) / .69);
      const width = 62 * ease(t / .53);
      for (let j = -13; j <= 13; j++) {
        const y = 112 + 16 * tension;
        ctx.beginPath();
        ctx.moveTo(130 - width, y);
        const bend = j * 6 * tension + (1 - tension) * 132;
        ctx.bezierCurveTo(130 - 83, y + bend, 130 + 83, y + bend, 130 + width, y);
        stroke(.75, (.12 + .24 * sin(j + t * 6) ** 2) * ease(t / .5) * tension);
      }
      for (const s of [-1, 1]) light([130 + width * s, 112 + 16 * tension], 39, .9 * (1 - ease((t - 1.27) / .8)));
      light([130, 211], 64, exp(-abs(t - 1.68) * 7));
      break;
    }
    case 'blink': {
      // A blade of light opens into an iris. The lower lid stays behind.
      const open = ease(t / .48) * (1 - ease((t - 1.13) / .43));
      const y = 135 + 38 * ease((t - 1.05) / .52);
      const x = 113 + 31 * ease((t - .52) / .19) - 14 * ease((t - 1.) / .18);
      const strength = 1 - ease((t - 1.45) / .28);
      ctx.beginPath(); ctx.moveTo(58, y);
      ctx.quadraticCurveTo(130, y - 72 * open, 202, y);
      ctx.quadraticCurveTo(130, y + 72 * open, 58, y);
      stroke(5, .18 * strength); stroke(1, strength, '#f8eeff');
      ctx.clip();
      for (let i = 0; i < 144; i++) {
        const a = tau * i / 144, radius = 9 + 5 * sin(2 * t);
        line([x + radius * cos(a), y + radius * sin(a)],
          [x + 31 * cos(a + .09), y + 31 * sin(a + .09)], 1, .45 + .38 * sin(31 * i));
      }
      light([x - 11, y - 11], 17, 1.3);
      disk([x - 11, y - 11], 3.5, '#fff', 1);
      break;
    }
    case 'gravity': {
      const a = 1 - ease((t - 1.19) / .82);
      const y = 131 + 39 * (1 - a);
      ctx.save();
      ctx.translate(130, y);
      ctx.rotate(-.34 * a);
      for (let i = 0; i < 46; i++) {
        const r = 34 + (i * 1.08 + 8 * sin(i * 39)) * a;
        const start = i * 2.4 + t * (6 - i * .08);
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * .19, 0, start, start + 1.65);
        stroke(.88, a * (.5 - .008 * i), i % 4 ? '#a574ff' : '#fff6ff');
      }
      ctx.globalCompositeOperation = 'source-over';
      disk([0, 0], 33 * a, '#020105', 1);
      stroke(6, .22 * a); stroke(1, .92 * a, '#faf5ff');
      ctx.globalCompositeOperation = 'lighter';
      light([-29, -8], 49, a);
      ctx.restore();
      light([130, y], 77, exp(-abs(t - 1.62) * 8));
      break;
    }
    case 'voice': {
      const settle = ease((t - .88) / .94);
      for (let i = -36; i <= 36; i++) {
        const u = i / 36, p = rim(u);
        const x = (130 + u * 71) * (1 - settle) + p[0] * settle;
        const y = 142 * (1 - settle) + p[1] * settle;
        const beat = exp(-4 * abs(u - .73 * sin(4.4 * t)));
        const h = (1 + (16 + 39 * beat) * sin(i * 48.3 - t * 7) ** 2 * (1 - abs(u))) * (1 - settle);
        line([x, y - h], [x, y + h], 1.1, .93 * (1 - settle), '#d8afff');
        line([x, y - h], [x, y + h], 3.1, .17 * (1 - settle), '#975eff');
      }
      break;
    }
    case 'iris': {
      const open = 1 - ease((t - 1.14) / .77);
      const hole = 3 + 70 * (1 - open) + 19 * (1 - ease(t / 1.04));
      ctx.translate(130, 138);
      ctx.beginPath(); ctx.arc(0, 0, 73, 0, tau); ctx.clip();
      ctx.globalCompositeOperation = 'source-over';
      ctx.rotate(.86 * open);
      for (let i = 0; i < 9; i++) {
        ctx.rotate(tau / 9);
        const g = ctx.createLinearGradient(hole, 0, 75, 15);
        g.addColorStop(0, '#c996ff'); g.addColorStop(.31, '#452477'); g.addColorStop(1, '#0b0718');
        ctx.beginPath(); ctx.moveTo(hole, -hole * .364);
        ctx.lineTo(88, -hole * .364); ctx.lineTo(88, 74); ctx.lineTo(hole, hole * .364);
        ctx.closePath(); ctx.fillStyle = g; alpha(open); ctx.fill();
        stroke(.8, .68 * open);
      }
      light([0, 0], 70, exp(-abs(t - 1.07) * 6));
      break;
    }
    case 'bloom': {
      for (let i = 0; i < 27; i++) {
        const u = i / 13 - 1;
        const bud = ease((t - .66 * abs(u)) / .85);
        const close = ease((t - 1.15) / .87);
        const x = 130 + u * 69;
        const height = (103 - 52 * abs(u)) * bud;
        const p = rim(u);
        const tip: Point = [x + 8 * sin(t * 3 + i * .68), 209 - height];
        const base: Point = [130 + (p[0] - 130) * close, 209 + (p[1] - 209) * close];
        ctx.beginPath(); ctx.moveTo(...base);
        ctx.quadraticCurveTo(x + 19 * u, 200 - height * .26, ...tip);
        stroke(.86, (.55 + .34 * sin(i)) * (1 - close));
        light(tip, 10, .87 * bud * (1 - close));
      }
      break;
    }
    case 'comet': {
      const head = (t - .68) / 1.09;
      for (let i = 0; i < 92; i++) {
        const f = head - i * .0046;
        if (f > 1) continue;
        const p = f < 0 ? [68 - f * 126, 112 + f * 221] as Point : rim(2 * f - 1);
        light(p, i === 0 ? 49 : 8, i === 0 ? 1.38 : .21 * (1 - i / 92));
        if (i > 0) disk(p, .7, '#fff', .59 * (1 - i / 92));
      }
      break;
    }
    case 'infinity': {
      const f = ease((t - .82) / 1.22);
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath();
        for (let j = 0; j <= 150; j++) {
          const u = 2 * j / 150 - 1, a = PI * u;
          const [x, y] = rim(u);
          const z = 1 + .2 * cos(a + 3 * t);
          const px = 130 + 67 * sin(a) * z;
          const py = 147 + (31 + i * 1.7) * sin(2 * a + .41 * sin(4 * t)) * z;
          ctx.lineTo(px + (x - px) * f, py + (y - py) * f);
        }
        stroke(i ? .9 : 2, (i ? .48 : .98) * (1 - f), i ? '#956aff' : '#f6e6ff');
      }
      break;
    }
  }
  ctx.restore();
}
