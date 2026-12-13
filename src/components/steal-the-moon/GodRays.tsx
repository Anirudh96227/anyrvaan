import { useEffect, useRef } from 'react';

// Light from behind one painting. It is drawn on the wall around the frame, above the darkness, with the frame cut out:
// never over the picture, never over the caption under it. Light is added to what is there, nothing is covered.
type Rect = { x: number; y: number; w: number; h: number };
const VERT = `attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `
precision highp float;
varying vec2 uv;
uniform vec2 size, lamp;       // canvas size and lamp position, in painting widths
uniform vec4 frame;            // outer edge of the frame: left, top, right, bottom
uniform float t, level, pulse, up;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
	vec2 q = uv * size, c = (frame.xy + frame.zw) * .5, half_ = (frame.zw - frame.xy) * .5;
	vec2 o = max(abs(q - c) - half_, 0.); float d = length(o);                 // distance from the frame
	if (d <= 0.) { gl_FragColor = vec4(0.); return; }
	vec2 v = q - lamp; vec2 a = v / length(v);
	// uneven beams: three layers of noise on the circle of directions, each drifting on its own
	float b = noise(a * 5.2 + vec2(t * .055, 3.)) * .50 + noise(a * 11. + vec2(9., -t * .075)) * .32 + noise(a * 23. + vec2(-t * .05, t * .06)) * .18;
	b = smoothstep(.34, .80, b);
	float breathe = .86 + .14 * sin(t * .42);
	float reach = mix(.62, .80, b);
	float fall = exp(-d * 4.4 / reach) * smoothstep(1., .25, d / reach);
	float soft = exp(-d * 9.) * .55;                                           // the glow that leaks out right behind the frame
	float I = (fall * (.16 + 1.15 * b) * breathe + soft) * level * (1. + pulse * .9);
	I *= smoothstep(frame.w - .06, frame.w - .85, q.y);                        // nothing near the caption
	I *= smoothstep(0., up, q.y) * smoothstep(0., .10, q.x) * smoothstep(0., .10, size.x - q.x);
	vec3 col = mix(vec3(1., .83, .60), vec3(1., .945, .83), smoothstep(0., .35, d) * .6 + .3 * b);
	vec3 L = col * I * .35;
	L += (hash(gl_FragCoord.xy + fract(t) * 91.) - .5) / 255. * step(.0015, I);  // dither: no bands in the dark
	gl_FragColor = vec4(max(L, 0.), 0.);                                       // alpha 0 with premultiplied colour = pure light
}`;

/** level: 0 off, about .35 faint, 1 full. pulse: change the number to send one soft wave through the rays. */
export default function GodRays({ slot, level, pulse, reduced }: { slot: Rect; level: number; pulse: number; reduced: boolean }) {
	const ref = useRef<HTMLCanvasElement>(null);
	const goal = useRef(level);
	const wave = useRef(0);
	const kick = useRef<() => void>(() => {});
	const border = Math.min(18, Math.max(10, window.innerWidth * 0.016)); // same clamp as .stm-painting__frame
	const side = slot.w * 0.8,
		over = Math.min(slot.w * 0.5, 230);
	const x0 = Math.max(0, slot.x - side),
		x1 = Math.min(document.documentElement.clientWidth, slot.x + slot.w + side);
	const y0 = slot.y - over,
		y1 = slot.y + slot.h + border;
	const box = { left: x0, top: y0, width: x1 - x0, height: y1 - y0 };

	useEffect(() => {
		const cv = ref.current;
		if (!cv) return;
		let gl: WebGLRenderingContext | null = null;
		let U: Record<string, WebGLUniformLocation | null> = {};
		let raf = 0,
			last = 0,
			time = 11,
			now_ = 0,
			seen = false;
		const setup = () => {
			gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
			if (!gl) return;
			const pr = gl.createProgram()!;
			for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
				const s = gl.createShader(type)!;
				gl.shaderSource(s, code);
				gl.compileShader(s);
				if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn('rays', gl.getShaderInfoLog(s));
				gl.attachShader(pr, s);
			}
			gl.linkProgram(pr);
			if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
				gl = null;
				return;
			}
			gl.useProgram(pr);
			gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
			gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
			const at = gl.getAttribLocation(pr, 'p');
			gl.enableVertexAttribArray(at);
			gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
			U = Object.fromEntries(['size', 'lamp', 'frame', 't', 'level', 'pulse', 'up'].map((n) => [n, gl!.getUniformLocation(pr, n)]));
		};
		const draw = () => {
			if (!gl) return;
			const w = Math.max(2, Math.round(box.width * 0.75)),
				h = Math.max(2, Math.round(box.height * 0.75));
			if (cv.width !== w || cv.height !== h) {
				cv.width = w;
				cv.height = h;
			}
			const u = slot.w;
			gl.viewport(0, 0, w, h);
			gl.uniform2f(U.size, box.width / u, box.height / u);
			gl.uniform4f(U.frame, (slot.x - border - x0) / u, (slot.y - border - y0) / u, (slot.x + slot.w + border - x0) / u, (slot.y + slot.h + border - y0) / u);
			gl.uniform2f(U.lamp, (slot.x + slot.w / 2 - x0) / u, (slot.y + slot.h * 0.36 - y0) / u);
			gl.uniform1f(U.t, time);
			gl.uniform1f(U.level, now_);
			gl.uniform1f(U.pulse, wave.current);
			gl.uniform1f(U.up, (over / u) * 0.7);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		};
		const tick = (t: number) => {
			raf = 0;
			const dt = last ? Math.min(0.06, (t - last) / 1000) : 0.016;
			if (last && t - last < 30) {
				raf = requestAnimationFrame(tick); // slow light: 30 pictures a second are plenty
				return;
			}
			last = t;
			time += dt;
			now_ += (goal.current - now_) * Math.min(1, dt * (goal.current > now_ ? 0.95 : 1.9));
			wave.current *= Math.exp(-dt * 1.5);
			draw();
			if (seen && !document.hidden && (goal.current > 0 || now_ > 0.004)) raf = requestAnimationFrame(tick);
			else last = 0;
		};
		const start = () => {
			if (!seen || document.hidden || !gl) return;
			if (reduced) {
				now_ = goal.current;
				wave.current = 0;
				draw();
			} else if (!raf) raf = requestAnimationFrame(tick);
		};
		kick.current = start;
		setup();
		now_ = Number(cv.dataset.now ?? 0);
		const io = new IntersectionObserver((e) => {
			seen = e[e.length - 1].isIntersecting;
			start();
		});
		io.observe(cv);
		const lost = (e: Event) => {
			e.preventDefault();
			gl = null;
		};
		const back = () => {
			setup();
			start();
		};
		document.addEventListener('visibilitychange', start);
		cv.addEventListener('webglcontextlost', lost);
		cv.addEventListener('webglcontextrestored', back);
		return () => {
			cv.dataset.now = String(now_);
			cancelAnimationFrame(raf);
			io.disconnect();
			document.removeEventListener('visibilitychange', start);
			cv.removeEventListener('webglcontextlost', lost);
			cv.removeEventListener('webglcontextrestored', back);
			kick.current = () => {};
		};
	}, [slot.x, slot.y, slot.w, slot.h, x0, x1, reduced]);

	useEffect(() => {
		goal.current = level;
		kick.current();
	}, [level]);
	useEffect(() => {
		if (pulse) wave.current = 1;
		kick.current();
	}, [pulse]);

	return <canvas ref={ref} className="stm-rays" style={box} aria-hidden="true" />;
}
