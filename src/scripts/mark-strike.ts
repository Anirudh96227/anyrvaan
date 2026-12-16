import { eclipse, silk, shock, type Reveal, type Study } from './mark-reveals';

// Overlay coordinates are in the same 260-unit square as the WebGL mark.
// Build the branching paths once, then advance their tips with the glass.
type Point = [number, number];

export function createStrike(host: HTMLElement, resolution: number, reveal: Reveal, study: Study) {
  const canvas = document.createElement('canvas');
  canvas.className = 'strike';
  canvas.width = Math.round(resolution * 400 / 260);
  canvas.height = Math.round(resolution * 606 / 260);
  const context = canvas.getContext('2d');
  if (!context) return;
  const ctx = context;
  host.append(canvas);
  ctx.setTransform(canvas.width / 400, 0, 0, canvas.height / 606, canvas.width * .175, canvas.height * 300 / 606);

  // Recursive midpoint displacement gives each fork detail at several scales.
  function path(a: Point, b: Point, levels: number): Point[] {
    if (!levels) return [a, b];
    const bend = (Math.random() - .5) * .51;
    const mid: Point = [(a[0] + b[0]) / 2 + (a[1] - b[1]) * bend,
      (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend];
    return [...path(a, mid, levels - 1).slice(0, -1), ...path(mid, b, levels - 1)];
  }
  if (reveal !== 'tempest') {
    return {
      draw(t: number) {
        ctx.clearRect(-70, -300, 400, 606);
        ctx.globalCompositeOperation = 'lighter';
        if (reveal === 'silk') silk(ctx, glow, t);
        else eclipse(ctx, glow, t, study);
      },
      dispose() { canvas.remove(); },
    };
  }
  const leader = [...path([78, -300], [100, -92], 6), ...path([100, -92], [130, 28], 5)];
  const forks = [27, 43, 55, 65, 72, 79, 87].map((index, i) => {
    const [x, y] = leader[index];
    const branch = path([x, y], [x + (i % 2 ? -1 : 1) * (84 - 7 * i), y + 88 - i * 9], 4);
    const tip = branch[9];
    return { start: index / (leader.length - 1), branch,
      twig: path(tip, [tip[0] + (i % 2 ? 9 : -17), tip[1] + 21], 3) };
  });
  const bridges = [-1, 1].map(sign => path([130 + 102 * sign, 105], [130 + 62 * sign, 112], 5));
  function glow([x, y]: Point, radius: number, strength: number) {
    if (strength <= 0) return;
    const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
    halo.addColorStop(0, '#ffefff');
    halo.addColorStop(.11, '#c29affcc');
    halo.addColorStop(.38, '#8633f94d');
    halo.addColorStop(1, '#6722dc00');
    ctx.fillStyle = halo;
    ctx.globalAlpha = Math.min(1, strength);
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  function bolt(points: Point[], progress: number, brightness: number, weight = 1) {
    if (progress <= 0 || brightness <= .002) return;
    const end = Math.min(1, progress) * (points.length - 1);
    const index = Math.floor(end);
    const [x, y] = points[index];
    const [nx, ny] = points[Math.min(index + 1, points.length - 1)];
    const head: Point = [x + (nx - x) * (end - index), y + (ny - y) * (end - index)];
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let i = 1; i <= index; i++) ctx.lineTo(...points[i]);
    ctx.lineTo(...head);
    ctx.lineJoin = ctx.lineCap = 'round';
    const stroke = (width: number, color: string, alpha: number) => {
      ctx.lineWidth = width * weight;
      ctx.strokeStyle = color;
      ctx.globalAlpha = Math.min(1, brightness * alpha);
      ctx.stroke();
    };
    stroke(14, '#7421ff', .065);
    stroke(6, '#924bff', .22);
    stroke(2.8, '#af77ff', .68);
    stroke(1.18, '#fffaff', 1);
    glow(head, 24 * weight, brightness * .86);
  }
  return {
    draw(t: number) {
      ctx.clearRect(-70, -300, 400, 606);
      ctx.globalCompositeOperation = 'lighter';
      shock(ctx, glow, t);
      const progress = .41 + .59 * Math.pow(Math.min(1, t / .64), .8);
      const impact = Math.exp(-Math.abs(t - .64) * 6);
      const charge = (.60 + .77 * impact + .51 * Math.exp(-Math.abs(t - .89) * 16)) * Math.max(0, 1 - Math.max(0, t - .72) / .58);
      if (charge > 0) {
        for (const { start, branch, twig } of forks) {
          const reach = (progress - start) * 5;
          bolt(branch, reach, charge * .69, .51);
          bolt(twig, (reach - .55) * 2, charge * .46, .36);
        }
        bolt(leader, progress, charge);
        // At impact the crown is still a filament at the centre of the band.
        glow([130, 28], 88, impact * .97);
        ctx.save();
        ctx.translate(130, 28);
        ctx.scale(1, .043);
        glow([0, 0], 121, impact * .73);
        ctx.restore();
      }
      // Follow the two growing edges, jumping the air gap to the inner tips.
      for (const sign of [-1, 1]) {
        const outer = (t - .64) / 1.96;
        if (outer >= 0 && outer < 1) {
          const a = 2.72 * outer, r = 100 + 16 * outer * outer;
          glow([130 + sign * r * Math.sin(a), 129 - r * Math.cos(a)], 32, .67 * (1 - outer ** 6));
        }
        const inner = (t - 2.10) / 1.42;
        if (inner >= 0 && inner < 1) {
          const a = 2.15 * (1 - inner), r = 59 + 16 * (1 - inner) ** 2;
          glow([130 + sign * r * Math.sin(a), 153 + r * Math.cos(a)], 28, .59);
        }
      }
      for (const bridge of bridges) {
        bolt(bridge, (t - 1.72) / .38, .72 * Math.max(0, 1 - Math.abs(t - 2.10) / .45), .9);
      }
      glow([130, 212], 63, .93 * Math.exp(-Math.abs(t - 3.52) * 5));
    },
    dispose() { canvas.remove(); },
  };
}
