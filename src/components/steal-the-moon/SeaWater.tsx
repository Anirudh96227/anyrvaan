import { useEffect, useRef } from 'react';

// The night sea, alive. The painting stays the only texture: its own brush strokes are carried along a flow map
// (measured from the direction of the painted strokes), lifted by a swell in real perspective, and lit by the moon
// through the slopes of that swell. Sky, horizon and the inside of the barrel never move: the map is empty there.
const FLOW_SRC = '/lab/steal-the-moon/v6/sea-flow.png'; // top half: direction, bottom half: water / foam / spray
const PERIOD = 4.2; // seconds one stroke travels before it is quietly handed over to the next

const VERT = `attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `
precision highp float;
varying vec2 uv;
uniform sampler2D paint, flow;
uniform float t, since, power;
uniform vec3 moon;                      // x, waterline y, radius (painting units)
const float HZ = .503;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec2 mirror(vec2 p){ return 1. - abs(1. - abs(p)); }
vec3 dirAt(vec2 p){ vec4 a = texture2D(flow, vec2(p.x, clamp(p.y, .004, .996) * .5)); return vec3((a.rg - .50196) * 2., 0.); }
vec3 maskAt(vec2 p){ return texture2D(flow, vec2(p.x, clamp(p.y, .004, .996) * .5 + .5)).rgb; }

// the sea surface seen from above: X to the side, Z away from the viewer
vec2 world(vec2 p){ float z = .16 / max(p.y - HZ, .012); return vec2((p.x - .5) * z * 3.2, z); }
// height and slopes of the long swell
vec3 swell(vec2 w, float t){
	vec3 r = vec3(0.);
	vec2 k; float a, ph;
	k = vec2(.55, 3.1);  ph = dot(k, w) + t * 1.15;       a = .50; r += vec3(sin(ph), k * cos(ph)) * a;
	k = vec2(-1.7, 4.3); ph = dot(k, w) + t * 1.55 + 1.3; a = .28; r += vec3(sin(ph), k * cos(ph)) * a;
	k = vec2(3.6, 5.2);  ph = dot(k, w) + t * 2.05 + 4.;  a = .13; r += vec3(sin(ph), k * cos(ph)) * a;
	return r;
}

void main(){
	vec3 m = maskAt(uv);
	float water = m.r, foam = m.g, spray = m.b;
	float open = smoothstep(.40, .60, uv.x + (uv.y - .62) * .55) * smoothstep(HZ, HZ + .03, uv.y);   // open sea, away from the big wave
	float near = clamp((uv.y - HZ) / (1. - HZ), 0., 1.);
	vec2 w = world(uv);
	float wt = t * .9;

	// 1. the swell lifts and drops the painted surface
	vec3 s = swell(w, wt);
	float lift = s.x * (.0016 + .0155 * near * near + .006 * near) * open;
	// the big wave draws itself up and leans, very slowly, as one body
	float body = water * (1. - open) * smoothstep(1., .62, uv.y);
	vec2 heave = vec2(sin(t * .62) * .0045, sin(t * .62 + 1.1) * .006) * body * smoothstep(0., .12, uv.x);

	// 2. ripples where the moon touches the water, in the same perspective
	vec2 mw = world(vec2(moon.x, moon.y + .012));
	float rd = length((w - mw) * vec2(1., 1.25));
	float first = exp(-pow((rd - since * .42) * 3.2, 2.)) * exp(-since * .55) * 2.6;
	float ring = sin(rd * 17. - t * 4.6);
	float rip = (first + exp(-rd * 2.1) * .55) * open * power * smoothstep(.0, .25, since);
	lift += ring * rip * .0052 * (.35 + near);

	vec2 at = uv + vec2(0., lift) * water + heave;

	// 3. the strokes travel: two copies, half a period apart, each one invisible at the moment it jumps back
	vec2 dir = dirAt(uv).xy;
	float amp = mix(.034, .046, open) * mix(1., .8, foam);
	float ph = t / ${PERIOD.toFixed(1)} + noise(uv * vec2(7., 12.)) * .9;
	float a = fract(ph), b = fract(ph + .5);
	float go = max(water, spray * .95);
	vec2 ja = vec2(hash(vec2(floor(ph), 1.)), hash(vec2(floor(ph), 2.))) - .5, jb = vec2(hash(vec2(floor(ph + .5), 3.)), hash(vec2(floor(ph + .5), 4.))) - .5;
	vec2 pa = mirror(at - dir * (a - .5) * amp * go), pb = mirror(at - dir * (b - .5) * amp * go);
	vec3 ca = texture2D(paint, pa).rgb, cb = texture2D(paint, pb).rgb;
	float k = abs(a * 2. - 1.); k = k * k * (3. - 2. * k);
	vec3 col = mix(ca, cb, k);
	// blending two copies softens the paint: give the contrast back, bright strokes first
	vec3 top = max(ca, cb);
	col = mix(col, top, .30 * water + .55 * max(foam, spray));

	// 4. light: the swell shows in the paint itself
	float lum = dot(col, vec3(.3, .59, .11));
	float face = s.z * .085 + s.y * .05;
	col *= 1. + clamp(face, -.42, .6) * open * smoothstep(.02, .2, near) * .75;
	// fine chop, carried with the swell
	vec2 q = w * vec2(7., 15.) + vec2(t * .55, t * 1.1);
	float e = .12, n0 = noise(q) + .5 * noise(q * 2.3 + 7. - t * .8);
	float nx = noise(q + vec2(e, 0.)) + .5 * noise((q + vec2(e, 0.)) * 2.3 + 7. - t * .8) - n0;
	float nz = noise(q + vec2(0., e)) + .5 * noise((q + vec2(0., e)) * 2.3 + 7. - t * .8) - n0;
	vec2 slope = vec2(nx, nz) / e * .30 + s.yz * vec2(.16, .075) + vec2(0., ring * rip * .7);

	// the path of moonlight: only the little faces of water that tilt the right way send the moon to the eye
	float below = uv.y - moon.y;
	float wide = moon.z * .62 + max(below, 0.) * .30;
	float off = (uv.x - moon.x) / wide;
	float hit = exp(-pow(off * 1.15 + slope.x * 1.9, 2.) * 1.3) * smoothstep(.02, .46, slope.y + .20 - abs(off) * .12);
	float path = hit * smoothstep(-.004, .03, below) * exp(-off * off * .42) * mix(1., .62, smoothstep(.05, .36, below));
	vec3 ivory = vec3(1., .955, .84);
	float daub = .42 + 2.6 * lum;                                   // thicker where the paint is thicker
	col += ivory * path * daub * .62 * water * power;
	// a soft sheen of moonlight on everything around it, and on the foam of the big wave
	float far = length((uv - moon.xy) * vec2(1.775, 1.5));
	col += col * ivory * (exp(-far * 2.6) * 1.15 * water + foam * .34 + spray * .2) * power;
	// the touch itself: a bright broken lip where the water meets the moon
	float lip = exp(-pow((uv.y - moon.y - .004) * 95., 2.)) * smoothstep(moon.z * 1.25, moon.z * .55, abs(uv.x - moon.x)) * (.55 + .45 * noise(vec2(uv.x * 90. + t, t * 1.7)));
	col += ivory * lip * .34 * power;

	col = mix(vec3(dot(col, vec3(.3, .59, .11))), col, 1.05) * 1.08;
	gl_FragColor = vec4(col + (hash(uv * 917. + fract(t)) - .5) / 255., 1.);
}`;

/** The same long swell in JavaScript, so the moon rides the water it lies in. Returns height and tilt. */
function swellAt(x: number, y: number, t: number) {
	const z = 0.16 / Math.max(y - 0.503, 0.012),
		X = (x - 0.5) * z * 3.2;
	let h = 0,
		dx = 0;
	for (const [kx, kz, a, sp, o] of [[0.55, 3.1, 0.5, 1.15, 0], [-1.7, 4.3, 0.28, 1.55, 1.3], [3.6, 5.2, 0.13, 2.05, 4]]) {
		const ph = kx * X + kz * z + t * 0.9 * sp + o;
		h += Math.sin(ph) * a;
		dx += kx * Math.cos(ph) * a;
	}
	return { h, dx };
}

type Props = {
	src: string;
	active: boolean;
	reduced: boolean;
	/** where the water cuts the moon, in painting units: x, y, radius */
	moon: { x: number; y: number; r: number };
	/** called every frame with the moon's ride: up/down in painting heights, tilt in degrees; null when it ends */
	onRide: (ride: { y: number; tilt: number } | null) => void;
};

export default function SeaWater({ src, active, reduced, moon, onRide }: Props) {
	const ref = useRef<HTMLCanvasElement>(null);
	const activeRef = useRef(active);
	const since = useRef(0);
	const kick = useRef<() => void>(() => {});
	const ride = useRef(onRide);
	ride.current = onRide;

	useEffect(() => {
		const cv = ref.current;
		if (!cv) return;
		let gl: WebGLRenderingContext | null = null;
		let U: Record<string, WebGLUniformLocation | null> = {};
		let ready = false,
			alive = true,
			seen = false,
			raf = 0,
			last = 0,
			time = 20,
			power = 0;
		const images: HTMLImageElement[] = [];

		const setup = () => {
			gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
			if (!gl) return; // no WebGL: the painting simply stays a painting
			const make = (type: number, code: string) => {
				const s = gl!.createShader(type)!;
				gl!.shaderSource(s, code);
				gl!.compileShader(s);
				if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS) && !gl!.isContextLost()) console.warn('sea', gl!.getShaderInfoLog(s));
				return s;
			};
			const pr = gl.createProgram()!;
			gl.attachShader(pr, make(gl.VERTEX_SHADER, VERT));
			gl.attachShader(pr, make(gl.FRAGMENT_SHADER, FRAG));
			gl.linkProgram(pr);
			if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
			gl.useProgram(pr);
			gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
			gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
			const at = gl.getAttribLocation(pr, 'p');
			gl.enableVertexAttribArray(at);
			gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
			U = Object.fromEntries(['paint', 'flow', 't', 'since', 'power', 'moon'].map((n) => [n, gl!.getUniformLocation(pr, n)]));
			images.forEach((img, i) => {
				gl!.activeTexture(gl!.TEXTURE0 + i);
				gl!.bindTexture(gl!.TEXTURE_2D, gl!.createTexture());
				gl!.pixelStorei(gl!.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl!.NONE);
				gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, img);
				for (const [k, val] of [[gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE], [gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE], [gl!.TEXTURE_MIN_FILTER, gl!.LINEAR], [gl!.TEXTURE_MAG_FILTER, gl!.LINEAR]]) gl!.texParameteri(gl!.TEXTURE_2D, k, val);
			});
			gl.uniform1i(U.paint, 0);
			gl.uniform1i(U.flow, 1);
			ready = true;
		};

		const draw = () => {
			if (!gl || !ready) return;
			const k = Math.min(1.5, window.devicePixelRatio || 1);
			const w = Math.max(2, Math.round(cv.clientWidth * k)),
				h = Math.max(2, Math.round(cv.clientHeight * k));
			if (cv.width !== w || cv.height !== h) {
				cv.width = w;
				cv.height = h;
			}
			gl.viewport(0, 0, w, h);
			gl.uniform1f(U.t, time);
			gl.uniform1f(U.since, since.current);
			gl.uniform1f(U.power, power);
			const s = swellAt(moon.x, moon.y, time);
			gl.uniform3f(U.moon, moon.x, moon.y, moon.r);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			cv.dataset.on = '1';
			if (activeRef.current && !reduced) ride.current({ y: -s.h * 0.04, tilt: s.dx * 7 });
		};

		const tick = (now: number) => {
			raf = 0;
			const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
			last = now;
			time += dt;
			if (activeRef.current) since.current += dt;
			power += ((activeRef.current ? 1 : 0) - power) * Math.min(1, dt * (activeRef.current ? 2.6 : 3.4));
			draw();
			if (alive && seen && !document.hidden && (activeRef.current || power > 0.01)) raf = requestAnimationFrame(tick);
			else last = 0;
		};
		const start = () => {
			if (!ready || !seen || document.hidden) return;
			if (reduced) {
				// one still picture: the moon on the water, nothing moves
				power = activeRef.current ? 1 : 0;
				since.current = 60;
				draw();
			} else if (!raf && (activeRef.current || power > 0.01)) raf = requestAnimationFrame(tick);
		};
		kick.current = start;

		const load = (url: string) =>
			new Promise<HTMLImageElement>((ok, no) => {
				const i = new Image();
				i.onload = () => ok(i);
				i.onerror = no;
				i.src = url;
			});
		const io = new IntersectionObserver((e) => {
			seen = e[e.length - 1].isIntersecting;
			if (seen && !images.length) {
				Promise.all([load(src), load(FLOW_SRC)])
					.then((im) => {
						if (!alive || images.length) return;
						images.push(...im);
						setup();
						start();
					})
					.catch(() => {});
			} else start();
		}, { rootMargin: '200px' });
		io.observe(cv);
		const lost = (e: Event) => {
			e.preventDefault();
			ready = false;
			delete cv.dataset.on;
		};
		const back = () => {
			setup();
			start();
		};
		const ro = new ResizeObserver(() => reduced && start());
		ro.observe(cv);
		document.addEventListener('visibilitychange', start);
		cv.addEventListener('webglcontextlost', lost);
		cv.addEventListener('webglcontextrestored', back);
		return () => {
			alive = false;
			cancelAnimationFrame(raf);
			io.disconnect();
			ro.disconnect();
			document.removeEventListener('visibilitychange', start);
			cv.removeEventListener('webglcontextlost', lost);
			cv.removeEventListener('webglcontextrestored', back);
			kick.current = () => {};
		};
	}, [src, reduced, moon.x, moon.y, moon.r]);

	useEffect(() => {
		activeRef.current = active;
		if (active) since.current = 0;
		kick.current();
		return () => {
			if (active) ride.current(null);
		};
	}, [active]);

	return <canvas ref={ref} className="stm-sea" aria-hidden="true" />;
}
