// Living filaments in the same 260-unit space as the projected glass.
export const blooms = {
  lily: 14, fern: 15, anemone: 16, wisteria: 17, coral: 18,
  seed: 19, vines: 20, moth: 21, medusa: 22, phyllotaxis: 23, hybrid: 24,
} as const;
export type Bloom = keyof typeof blooms;
export function isBloom(value: string): value is Bloom {
  return Object.hasOwn(blooms, value);
}

type Point = [number, number];
type Glow = (point: Point, radius: number, strength: number) => void;
const { sin, cos, PI, min, max, abs, sqrt, exp } = Math;
const tau = 2 * PI;
const pale = '#ebdcff', violet = '#a16bff', lilac = '#cf9eff', rose = '#f9afff';
const mix = (a: number, b: number, f: number) => a + (b - a) * f;
function ease(t: number) {
  const n = min(1, max(0, t));
  return n * n * (3 - 2 * n);
}
function arc(u: number): Point {
  const r = 59 + 16 * u * u;
  return [130 + r * sin(2.15 * u), 153 + r * cos(2.15 * u)];
}
function blend(p: Point, q: Point, f: number): Point {
  return [mix(p[0], q[0], f), mix(p[1], q[1], f)];
}

// Group nearby florets by their horizontal position as the spiral opens.
// Each filament keeps its original light and releases one or two more.
const florets = Array.from({ length: 152 }, (_, i) => {
  const f = i / 152, radius = 60 * sqrt(f), angle = i * 2.399963;
  const landing = angle + .68 * 3.48 + .16;
  const u = Math.atan2(cos(landing), sin(landing)) / PI;
  return { f, radius, angle, u, target: arc(u), x: radius * cos(angle + .68 * 2.16 + .16) };
}).sort((a, b) => a.x - b.x);
const stems = Array.from({ length: 57 }, (_, i) =>
  florets.slice(Math.round(i * 152 / 57), Math.round((i + 1) * 152 / 57)));

export function drawBloom(ctx: CanvasRenderingContext2D, glow: Glow, study: Bloom, t: number) {
  const dissolve = study === 'hybrid' ? (t - 3.7) / .62 : (t - 1.87) / .75;
  const fade = ease(t / .21) * (1 - ease(dissolve));
  if (fade <= 0) return;
  const close = ease((t - 1.24) / 1.06);
  const sides = [-1, 1];
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';

  function bud(p: Point, size = 1, strength = 1) {
    if (size <= .01 || strength <= 0) return;
    glow(p, size * 10, strength * fade * .82);
    ctx.fillStyle = pale;
    ctx.globalAlpha = min(1, fade * strength);
    ctx.beginPath();
    ctx.arc(...p, size * .84, 0, tau);
    ctx.fill();
  }
  function thread(curve: (u: number) => Point, length: number, alpha: number, width = .74,
    color = lilac, steps = 20): Point {
    const start = curve(0);
    if (length <= .001 || alpha <= 0) return start;
    let p = start;
    ctx.beginPath();
    ctx.moveTo(...start);
    for (let j = 1; j <= steps; j++) {
      p = curve(length * j / steps);
      ctx.lineTo(...p);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = min(1, fade * alpha);
    ctx.stroke();
    return p;
  }

  switch (study) {
    case 'lily': {
      // Three whorls open at different speeds. Project the petal ribs
      // around their stem so the back petals stand up behind the cup.
      for (let layer = 0; layer < 3; layer++) {
        const open = ease((t - .13 * layer) / (1.16 - layer * .12));
        for (let j = -2; j <= 2; j++) {
          const a = j * .67 + (layer === 1 ? .28 : 0);
          const lean = a * (.18 + open * (.69 - layer * .15)) + .04 * sin(3 * t + layer);
          const height = (109 - layer * 19) * (.38 + .62 * open);
          for (let rib = -3; rib <= 3; rib++) {
            const tip = thread(u => {
              const flare = sin(PI * u) ** .8 * rib * 3.7 * open;
              const x = height * sin(lean) * u ** 1.46 + flare * cos(lean);
              const y = height * cos(.84 * lean) * u - flare * sin(lean);
              return blend([130 + x * .72, 211 - y], arc(u * j / 2), close);
            }, ease((t - .07 * layer) / .65), abs(rib) === 3 ? .67 : .24, .73,
            layer === 1 ? rose : rib ? violet : pale);
            if (!rib) bud(tip, 1.23, open * (1 - close));
          }
        }
      }
      glow([130, 193], 50, fade * .48);
      break;
    }
    case 'fern': {
      for (const side of sides) {
        // An unfurling tip pulls a spiral out of each fern stem.
        const grow = ease(t / 1.22);
        const stem = (u: number): Point => {
          const curl = max(0, (u - .54) / .46);
          const angle = curl * (6.95 - 1.34 * grow);
          const radius = 24 * (1 - .84 * curl);
          const x = 56 * sin(min(.54, u) * 2.8) - 24 + radius * cos(angle);
          const y = 211 - 123 * min(.54, u) - 1.7 * radius * sin(angle) - 27 * curl;
          return blend([130 + side * x, y], arc(side * u), close);
        };
        const head = thread(stem, grow, 1, 1.14, pale, 65);
        bud(head, 1.62);
        for (let i = 1; i <= 16; i++) {
          const f = i * .04, unfurl = ease((grow - f) * 3);
          if (!unfurl) continue;
          const base = stem(f), next = stem(f + .004);
          const theta = Math.atan2(next[1] - base[1], next[0] - base[0]);
          for (const sign of sides) {
            const span = 24 * sin(PI * i / 19) ** .55 * (1 - close);
            const tip = thread(u => {
              const a = theta + sign * (1.25 - .63 * u);
              return [base[0] + span * u * cos(a), base[1] + span * u * sin(a)];
            }, unfurl, .76, .8, lilac, 7);
            bud(tip, .61, unfurl * (1 - close));
          }
        }
      }
      break;
    }
    case 'hybrid':
    case 'anemone': {
      const hybrid = study === 'hybrid';
      // The pulse reaches neighbouring feelers in succession.
      for (let i = 0; i < 57; i++) {
        const f = i / 28 - 1, wave = t * 4.3 - 3.4 * f;
        const grow = ease((t - .23 * (1 + f)) / .68);
        if (!grow) continue;
        const foot = arc(f * .66);
        const height = (87 + 14 * sin(i * 17.1) + 13 * cos(wave)) * (1 - .39 * abs(f));
        const feeler = (u: number): Point => {
          const sway = sin(wave - 4 * u) * 14 + 6 * sin(i * 2.1 + 3 * u);
          return [foot[0] + (sway + f * 6) * u, foot[1] - u * height];
        };
        const size = .75 + .46 * sin(wave), color = i % 3 ? violet : pale;
        if (!hybrid) {
          const tip = thread(u => blend(feeler(u), arc(f), close), grow, .52, .71, color);
          bud(tip, size, grow * (1 - close));
          continue;
        }

        // Draw the roots up into the moving tips, then let each tip divide.
        const coil = ease((t - 1.06 - .24 * abs(f)) / .99);
        const origin = feeler(grow);
        if (coil < 1) {
          thread(u => feeler(grow * mix(coil, 1, u)), 1, .52 * (1 - coil), .71, color);
        }
        for (const seed of stems[i]) {
          const parent = seed === stems[i][0];
          if (!parent && !coil) continue;
          const a = seed.angle + .68 * t;
          const settle = ease((t - 2.68 - .51 * abs(seed.u)) / .82);
          // A short curved trail follows each seed. At the end it contracts
          // onto the same point where the glass starts to thicken.
          const path = (v: number): Point => {
            const d = seed.radius - 8 * (1 - v);
            const theta = a + .16 * v;
            const p: Point = [130 + d * cos(theta), 138 + d * sin(theta)];
            const lift = mix(origin[1], p[1], coil) - 13 * sin(PI * coil);
            return blend([mix(origin[0], p[0], coil), lift], seed.target, settle);
          };
          const tip = thread(path, 1, .45 * coil * (1 - settle), 1, parent ? lilac : violet, 4);
          const light = mix(parent ? grow : 0, .77 + .2 * sin(a + t * 3), coil);
          bud(tip, mix(size, .72 + seed.f * .55, coil), light * (1 - .93 * settle));
        }
      }
      if (hybrid) glow([130, 211], 43, .62 * fade * exp(-(((t - 3.42) / .23) ** 2)));
      break;
    }
    case 'wisteria': {
      // Clusters hang from the underside of the outer moon, then release.
      for (let i = -10; i <= 10; i++) {
        const f = i / 10, phase = 2.7 * t + f * 3.2;
        const length = 65 + 58 * cos(i * 3.91) ** 2;
        const reach = ease((t - abs(f) * .41) / .83);
        const fall = ease((t - 1.17 - .15 * sin(i * 5.2)) / .96);
        const vine = (u: number): Point => blend([
          130 + f * 63 + u * (7 * sin(phase - u * 3) + 3 * cos(7 * i)),
          45 + f * f * 27 + length * u,
        ], arc(f), fall);
        thread(vine, reach, .44, .72);
        for (let j = 1; j <= 10; j++) {
          const u = j / 10;
          if (u > reach) break;
          const [x, y] = vine(u);
          const r = (1 - fall) * (1.40 - .57 * u);
          bud([x + (j % 2 ? 1 : -1) * r * 1.4, y], r, .49 + .32 * cos(phase + 9 * u));
        }
        bud(vine(reach), 1.21, reach);
      }
      break;
    }
    case 'coral': {
      // A branch cannot begin to grow until the parent tip has reached it.
      function fork(p: Point, a: number, len: number, depth: number, seed: number) {
        const grow = ease((t - depth * .157 - .05 * sin(seed)) / .24);
        if (!grow) return;
        const end = thread(u => {
          const theta = a + .13 * sin(2.8 * t + seed + u * 1.7);
          const q: Point = [p[0] + len * sin(theta) * u, p[1] - len * cos(theta) * u];
          return blend(q, arc(max(-1, min(1, (q[0] - 130) / 62))), close * u);
        }, grow, .83, 1.6 - .18 * depth, depth > 3 ? lilac : violet, 6);
        if (depth === 6 || grow < .95) bud(end, .96, 1 - close);
        if (depth < 6) for (const s of sides) {
          fork(end, a * .76 + s * (.41 + .28 * sin(seed * 9 + s)), len * .81, depth + 1, seed * 2 + s);
        }
      }
      fork([130, 212], -.07, 32, 0, .78);
      break;
    }
    case 'seed': {
      const grow = ease(t / .72);
      const centre: Point = [130 + 7 * sin(t * 3), 208 - 77 * grow];
      thread(u => [130 + 7 * sin(u * t * 3), mix(211, centre[1], u)], 1, .72 * (1 - close), 1.2);
      for (let i = 0; i < 51; i++) {
        const a = i * 2.39996, f = cos(a);
        const wind = ease((t - .99 - .21 * sin(i * 8.1)) / 1.16);
        const r = (28 + 21 * sin(i * 31) ** 2) * ease((t - .24) / .68);
        const head: Point = [centre[0] + f * r, centre[1] + sin(a) * r];
        const p = blend(head, arc(f), wind);
        p[0] += sin(PI * wind) * (20 + 14 * sin(i));
        p[1] -= sin(PI * wind) * (16 + 17 * cos(i * 27));
        thread(u => blend(centre, head, u), 1, .41 * (1 - wind), .63, pale, 2);
        const opening = ease((t - .38) / .5);
        for (const side of sides) {
          thread(u => [
            p[0] + 6 * opening * u * cos(a + side * u),
            p[1] + 6 * opening * u * sin(a + side * u),
          ], 1, .69 * opening * (1 - wind), .75, lilac, 5);
        }
        bud(p, .89, grow * (1 - wind));
      }
      break;
    }
    case 'vines': {
      // Opposing shoots wind round a common axis. Depth controls their light.
      const growth = ease(t / 1.23);
      for (const s of sides) {
        const stem = (u: number): Point => {
          const angle = 3.1 * PI * u - t * 3.2;
          const x = s * (15 + 16 * u) * sin(angle) + 9 * sin(5 * u + .7 * t);
          return blend([130 + x, 211 - 126 * u], arc(s * u), close);
        };
        const tip = thread(stem, growth, .92, 1.42, pale, 53);
        bud(tip, 1.5);
        for (let i = 1; i <= 18; i++) {
          const f = i / 19, [x, y] = stem(f);
          const a = f * PI * 3.1 - t * 3.2;
          const leaf = ease((growth - f) * 8) * (1 - close);
          const z = .56 + .43 * s * cos(a);
          if (leaf < .02) continue;
          for (const edge of sides) {
            thread(u => {
              const bulge = 3.6 * sin(u * PI);
              return [x + s * (u * 20 + edge * bulge) * leaf, y - (u * 12 - edge * bulge) * leaf];
            }, 1, z, .92, edge === 1 ? rose : lilac, 9);
          }
          bud([x, y], .88, z);
        }
      }
      break;
    }
    case 'moth': {
      // Two fans of petal veins hinge in depth, like wings catching moonlight.
      const unfurl = ease(t / .75);
      const beat = 1 - .46 * (exp(-((t - 1.03) ** 2) * 62) + exp(-((t - 1.48) ** 2) * 83));
      for (const side of sides) {
        for (let i = 0; i <= 45; i++) {
          const f = i / 45;
          const a = -1.16 + 2.48 * f;
          const r = (f < .51 ? 91 - 62 * f : 76 - 29 * f) * (1 - .25 * exp(-((f - .53) ** 2) * 130));
          const tip = thread(u => {
            const wing = r * u * unfurl;
            const lift = 1 - (1 - beat) * (.65 + .35 * u);
            const x = 130 + side * (wing * cos(a) * lift + 8 * sin(u * PI));
            const y = 148 + wing * sin(a) + 8 * sin(PI * u) * (1 - 2 * f) + 11 * (1 - beat);
            return blend([x, y], arc(side * (1 - f) * u), close);
          }, ease((t - f * .24) / .64), i % 6 ? .34 : .89, i % 6 ? .58 : 1.02, f < .51 ? lilac : rose);
          if (i % 3 === 0) bud(tip, .94, unfurl * (1 - close));
        }
        thread(u => blend([130 + side * 15 * u * u, 147 - u * 41], [130, 211], close),
          unfurl, .9 * (1 - close), .8, pale);
      }
      glow([130, mix(148, 211, close)], 35, .81 * fade);
      break;
    }
    case 'medusa': {
      const breathe = .5 + .5 * sin(6.5 * t);
      const x = 130 + 7 * sin(2.5 * t);
      const y = 145 - 28 * ease(t / .85) + 5 * cos(t * 5.4);
      const open = ease(t / .64);
      const span = (44 + 16 * breathe) * open;
      for (let i = 0; i <= 32; i++) {
        const a = tau * i / 33 + t * .33;
        const depth = sin(a);
        const edge: Point = [x + span * cos(a), y + 10 * depth];
        const alpha = .68 + .29 * depth;
        thread(u => {
          const theta = u * PI / 2;
          const p: Point = [x + span * cos(a) * sin(theta),
            y - (48 - breathe * 12) * open * cos(theta) + 10 * depth * u];
          return blend(p, arc(cos(a) * u), close);
        }, 1, .65 * alpha, .8, pale);
        const tail = thread(u => {
          const sway = 10 * sin(7.2 * u - 4.8 * t + depth);
          const p: Point = [edge[0] - (edge[0] - x) * u * .4 + u * sway,
            edge[1] + u * (63 + 20 * cos(i * 43))];
          return blend(p, arc(cos(a)), close);
        }, ease((t - .14) / .63), .76 * alpha, .76, violet);
        bud(tail, .87, alpha * (1 - close));
        bud(blend(edge, arc(cos(a)), close), .9, alpha);
      }
      glow([x, y - 23], 56, .73 * open * fade * (1 - close));
      break;
    }
    case 'phyllotaxis': {
      // Golden-angle florets spiral outward in the order a seed head grows.
      for (let i = 0; i < 152; i++) {
        const f = i / 152, r = 60 * sqrt(f);
        const angle = i * 2.399963 + .68 * t;
        const open = ease((t - .72 * f) / .46);
        if (!open) continue;
        const sweep = ease((t - 1.12 - .29 * (1 - f)) / .94);
        const a = angle + (1 - open) * 1.15 + .78 * sweep;
        const point = (u: number): Point => {
          const d = r * open - 8 * (1 - u);
          const p: Point = [130 + d * cos(a + .16 * u), 138 + d * sin(a + .16 * u)];
          return blend(p, arc(cos(angle)), sweep);
        };
        const tip = thread(point, 1, .45 * open, 1, i % 2 ? lilac : violet, 4);
        bud(tip, .72 + f * .55, (1 - sweep) * open * (.77 + .2 * sin(a + t * 3)));
      }
      break;
    }
  }
  ctx.restore();
}
