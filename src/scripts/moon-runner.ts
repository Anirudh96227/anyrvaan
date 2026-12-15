// The two source stills are in the same 525px coordinate system. Each
// cutout includes its joint so neighbouring sections overlap as they turn.
type Point = [number, number];
type Joint = [number, number, number];
const rad = Math.PI / 180;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function ease(t: number) {
	t = Math.min(1, Math.max(0, t));
	return t*t*(3-2*t);
}

// Ankle x, height above the ground, and shoe pitch through a full stride.
// The first two intervals travel backwards at the speed of the runner.
const stride: Joint[] = [
	[88, 43, -7], [0, 43, 0], [-88, 43, 0], [-172, 88, 54],
	[-207, 156, 79], [-165, 215, 87], [-79, 231, 71],
	[23, 211, 43], [121, 154, 15], [162, 77, -12],
];
function ankle(phase: number): Joint {
	const t = (phase % 1) * stride.length;
	const i = Math.floor(t);
	const u = t - i;
	const sample = (k: number) => {
		const a = stride[(i+9)%10][k], b = stride[i][k];
		const c = stride[(i+1)%10][k], d = stride[(i+2)%10][k];
		return b + .5*u*(c-a + u*(2*a-5*b+4*c-d + u*(3*(b-c)+d-a)));
	};
	return [sample(0),sample(1),sample(2)];
}

export function makeRunner(canvas: HTMLCanvasElement, a: HTMLImageElement, c: HTMLImageElement) {
	const context = canvas.getContext('2d');
	if (!context) return;
	const ctx = context;

	// Make small, reusable layers once. During the run only rigid joint
	// transforms and transparent draws are needed, even at high refresh rates.
	function part(img: HTMLImageElement, bounds: [number,number,number,number],
		pivot: Point, path: string, angle = 0) {
		const [x,y,w,h] = bounds;
		const layer = document.createElement('canvas');
		layer.width = w;
		layer.height = h;
		const cut = layer.getContext('2d')!;
		cut.translate(-x,-y);
		cut.clip(new Path2D(path));
		cut.drawImage(img,0,0,img.naturalWidth,img.naturalHeight);
		return (at: Point, rotation: number) => {
			ctx.save();
			ctx.translate(...at);
			ctx.rotate(rotation - angle*rad);
			ctx.drawImage(layer,x-pivot[0],y-pivot[1]);
			ctx.restore();
		};
	}
	const torso = part(a,[185,0,220,335],[244,316],
		'M191 278L230 237L242 198L247 152L267 125L300 96L269 0H405V119L355 143L343 190L326 239L294 320Z');
	const thigh = part(c,[194,260,218,189],[245,314],
		'M213 285Q257 255 309 296L398 386Q417 405 398 428Q379 450 351 430L220 346Q190 313 213 285Z',-54);
	const shin = part(c,[339,370,124,203],[378,409],
		'M344 417Q375 361 402 395L463 533L441 559L407 565Z',-24);
	const boot = part(c,[395,513,130,92],[439,544],
		'M409 547Q426 521 450 539L525 539V604H416Z',-22);
	const sleeve = part(c,[155,88,174,100],[292,133],
		'M169 151Q178 122 286 98Q322 92 319 141Q316 162 287 162L202 171Q167 183 169 151Z',78);
	const hand = part(a,[315,110,165,150],[345,225],
		'M322 217Q334 191 355 197L431 111H478V163L381 239Q323 270 322 217Z',-126);

	const next = ([x,y]: Point, angle:number, length:number): Point =>
		[x + length*Math.sin(angle), y + length*Math.cos(angle)];

	return (progress:number, flight:number) => {
		const phase = .79 + progress*1.5;
		const swing = Math.cos((phase-.07)*Math.PI*2);
		const reach = .85*ease(flight/.35) + .15*ease(flight/.69);
		const settle = ease((flight-.65)/.35);
		const lift = mix(294-19*Math.cos((phase-.10)*Math.PI*4), 264, reach) - settle*51;
		const hip: Point = [0, 670 - lift];
		const lean = .04*swing + reach*.14 - .12*settle;
		const shoulder = next(hip, Math.PI - .335 - lean, 191);

		const leg = (near:boolean) => {
			const [x,height,pitch] = ankle(phase + (near ? 0 : .5));
			const dx = mix(mix(x,near ? -199 : 219,reach),near ? -45 : 34,settle);
			const dy = lift - mix(mix(height,near ? 67 : 113,reach),43,settle);
			// Two-bone IK keeps a planted ankle stationary while the hip moves.
			const angle = Math.atan2(dx,dy);
			const bend = Math.acos(Math.min(1, Math.hypot(dx,dy)/294));
			const knee = next(hip,angle+bend,147);
			const foot = next(knee,angle-bend,147);
			boot(foot, mix(mix(pitch,near ? 69 : -12,reach),0,settle)*rad);
			shin(knee, bend-angle);
			thigh(hip, -angle-bend);
		};
		const arm = (near:boolean) => {
			const f = (near ? -1 : 1)*swing;
			const upper = mix(mix(-21 + f*57, near ? 79 : 87,reach), -47,settle)*rad;
			const lower = mix(mix(76 + f*68,near ? 96 : 102,reach), -22,settle)*rad;
			const elbow = next(shoulder,upper,105);
			sleeve(shoulder,-upper);
			hand(elbow,-lower);
		};
		ctx.clearRect(0,0,canvas.width,canvas.height);
		ctx.save();
		ctx.scale(canvas.width/800,canvas.height/800);
		ctx.translate(365,0);
		arm(false);
		leg(false);
		leg(true);
		torso(hip,lean);
		arm(true);
		ctx.restore();
	};
}
