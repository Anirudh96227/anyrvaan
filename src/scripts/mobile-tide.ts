import {
	Mesh, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial,
	TextureLoader, Vector2, WebGLRenderer,
} from 'three';

export type Tide = { dispose(): void };

const vertexShader = `
	varying vec2 vUv;
	void main() {
		vUv = uv;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
	}
`;

// Intersect an orthographic ray with the lunar sphere, then rotate the surface
// normal into the texture's frame. The sun stays in world space as the moon turns.
const moonShader = `
	varying vec2 vUv;
	uniform sampler2D lunar;
	uniform vec2 size;
	uniform float radius, bottom, angle, intensity, time, reveal;
	void main() {
		vec2 p = vUv * size - vec2(size.x * .5, bottom + radius + .022 * radius * sin(time * .33));
		float edge = length(p) - radius;
		float d = length(p - radius * vec2(sin(angle), -cos(angle)));
		float arc = exp(-abs(edge) * .84 - d / 42.);
		float bloom = exp(-d / 13.) * .34 + exp(-d / 2.2);
		float light = min(.95, arc * .58 + bloom) * intensity;
		vec3 color = vec3(.10, .085, .22) * exp(-abs(edge) / 14.) * (.38 + light);
		if (edge < 0.) {
			vec2 xy = p / radius;
			vec3 n = vec3(xy, sqrt(max(0., 1. - dot(xy, xy))));
			vec3 local = n;
			local.yz = mat2(.6, -.8, .8, .6) * n.yz;
			vec2 uv = vec2(.43 + atan(local.x, local.z) / 6.283185 - time * .0032,
				.5 + asin(clamp(local.y, -1., 1.)) / 3.141593);
			float rock = textureLod(lunar, uv, max(0., .8 - 2. * n.z)).r;
			vec3 sun = normalize(vec3(.47 + .09 * sin(time * .21), -.68, -.91));
			float daylight = smoothstep(-.14, .62, dot(sun, n)) * smoothstep(0., 1.5, -edge);
			vec3 tint = mix(vec3(.24, .19, .41), vec3(.42, .53, .77), smoothstep(-.2, .8, n.x));
			color += tint * daylight * clamp(2.12 * rock - .52, .08, 1.);
		}
		color += vec3(.34, .33, .47) * exp(-edge * edge * 1.2);
		color = mix(color, mix(vec3(.51, .63, 1.), vec3(.97, .99, 1.), light), light);
		gl_FragColor = vec4(color, reveal);
	}
`;

// Project a travelling swell from sea level back onto the subdivided surface.
// The breaker on the left rolls separately from the more distant open water.
const swellVertex = `
	varying vec2 vUv;
	varying float slope;
	uniform vec2 crop;
	uniform float time;
	void main() {
		vUv = uv;
		vec2 st = uv * crop + (1. - crop) * vec2(.04, .5);
		float depth = .497 - st.y;
		float ocean = smoothstep(.37, .61, st.x + .55 * (depth - .12)) * smoothstep(.0, .07, depth);
		float z = .16 / max(.065, depth);
		float x = (st.x - .5) * z * 3.2;
		vec3 phase = vec3(.55, -1.7, 3.6) * x + vec3(3.1, 4.3, 5.2) * z + vec3(1.1, 1.5, 1.93) * time;
		float height = dot(sin(phase), vec3(.56, .30, .14));
		slope = dot(cos(phase), vec3(.42, .36, .22)) * ocean;
		float wave = (1. - smoothstep(.38, .57, st.x)) * smoothstep(.04, .42, st.y)
			* (1. - smoothstep(.73, .94, st.y)) * smoothstep(0., .1, st.x);
		wave *= 1. - smoothstep(.32, .40, st.x) * (1. - smoothstep(.01, .12, abs(depth)));
		float roll = .95 * time - st.x * 5.;
		vec3 displaced = position;
		displaced.y += (.017 * wave * sin(roll) + .042 * depth * ocean * height) / crop.y;
		displaced.x += .012 * wave * cos(roll) / crop.x;
		float border = min(min(uv.x, 1. - uv.x), min(uv.y, 1. - uv.y));
		displaced = mix(position, displaced, smoothstep(0., .06, border));
		gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.);
	}
`;

const seaShader = `
	varying vec2 vUv;
	varying float slope;
	uniform sampler2D sea, flow;
	uniform vec2 crop;
	uniform float time, reflection, intensity, reveal;
	void main() {
		vec2 st = vUv * crop + (1. - crop) * vec2(.04, .5);
		// The Night Sea atlas stores directions above its water, foam and spray masks.
		vec2 atlas = vec2(st.x, .5 * (1. - st.y));
		vec3 mask = texture2D(flow, atlas + vec2(0., .5)).rgb;
		vec2 direction = (texture2D(flow, atlas).rg - .50196) * vec2(2., -2.);
		vec2 drift = direction * max(mask.r, mask.b) * .033;
		drift *= mix(1., smoothstep(.0, .05, abs(st.y - .497)), smoothstep(.31, .41, st.x));
		// Crossfade two currents half a cycle apart to hide the phase reset.
		float a = fract(time * .29 + .17 * sin(18. * st.x + 23. * st.y));
		float b = fract(a + .5);
		vec3 left = textureGrad(sea, st - drift * (a - .5), dFdx(st), dFdy(st)).rgb;
		vec3 right = textureGrad(sea, st - drift * (b - .5), dFdx(st), dFdy(st)).rgb;
		vec3 water = mix(left, right, smoothstep(0., 1., abs(2. * a - 1.)));
		water = mix(water, max(left, right), .35 * (mask.g + mask.b) * sin(6.283185 * a) * sin(6.283185 * a));
		float crest = smoothstep(.09, .52, water.g);
		float depth = .497 - st.y;
		float x = vUv.x - reflection;
		float ripple = sin(31. * x + 154. * depth - 1.6 * time + slope)
			+ .55 * sin(53. * x - 266. * depth + 2.1 * time);
		float path = exp(-abs(x) / (.075 + .21 * max(0., depth)));
		float glints = path * (.13 + .80 * pow(max(0., 1. - abs(ripple) * .75), 4.))
			* smoothstep(0., .025, depth);
		float foam = .12 * (mask.g + mask.b) * (.6 + .4 * sin(13. * st.x - 8. * st.y - time));
		float fade = smoothstep(0., .30, vUv.y) * smoothstep(.05, .48, 1. - vUv.y);
		vec3 color = water * (.55 + slope * .12) + vec3(.61, .73, 1.) * (foam + glints) * crest * intensity;
		gl_FragColor = vec4(color * fade, reveal);
	}
`;

export function createTide(host: HTMLElement): Tide | undefined {
	const moon = host.parentElement!.querySelector<HTMLElement>('.moon-horizon')!;
	const water = host.parentElement!.querySelector<HTMLElement>('.night-sea')!;
	const canvas = document.createElement('canvas');
	const context = canvas.getContext('webgl2', { alpha: true, depth: false, powerPreference: 'low-power' });
	if (!context) return;

	const renderer = new WebGLRenderer({ canvas, context, alpha: true });
	host.append(canvas);
	const scene = new Scene();
	const camera = new OrthographicCamera(0, 1, 1, 0, 0, 2);
	camera.position.z = 1;
	const geometry = new PlaneGeometry();
	const surface = new PlaneGeometry(1, 1, 112, 72);
	const intensity = { value: 0 };
	const reveal = { value: 0 };
	const clock = { value: 0 };
	const loader = new TextureLoader();
	const lunar = loader.load('/lab/steal-the-moon/moon-lroc-1k.jpg', playback);
	lunar.wrapS = RepeatWrapping;
	const flow = loader.load('/lab/steal-the-moon/v6/sea-flow.png', playback);
	flow.flipY = false;
	const size = new Vector2();
	const crop = new Vector2();
	const moonMaterial = new ShaderMaterial({
		vertexShader, fragmentShader: moonShader, transparent: true,
		uniforms: {
			size: { value: size }, bottom: { value: 0 }, radius: { value: 0 },
			angle: { value: 0 }, intensity, time: clock, reveal, lunar: { value: lunar },
		},
	});
	const sea = loader.load('/lab/steal-the-moon/v2/paint-sea.webp', () => {
		layout();
		playback();
	});
	const seaMaterial = new ShaderMaterial({
		vertexShader: swellVertex, fragmentShader: seaShader, transparent: true,
		uniforms: {
			sea: { value: sea }, crop: { value: crop }, reflection: { value: 0 },
			time: clock, intensity, reveal, flow: { value: flow },
		},
	});
	const sky = new Mesh(geometry, moonMaterial);
	const surf = new Mesh(surface, seaMaterial);
	scene.add(sky, surf);

	function layout() {
		const w = host.clientWidth, h = host.clientHeight;
		if (!w || !h || !canvas.isConnected) return;
		// Keep the transparent canvas small even on high-density Android screens.
		renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, 1200 / h));
		renderer.setSize(w, h, false);
		camera.right = w;
		camera.top = h;
		camera.updateProjectionMatrix();
		const disc = getComputedStyle(moon, '::before');
		moonMaterial.uniforms.radius.value = parseFloat(disc.width) / 2;
		moonMaterial.uniforms.bottom.value = parseFloat(disc.bottom);
		size.set(w, moon.offsetHeight);
		sky.scale.set(w, size.y, 1);
		sky.position.set(w / 2, h - size.y / 2, 0);
		const wh = water.offsetHeight;
		surf.scale.set(w, wh, 1);
		surf.position.set(w / 2, wh / 2, 0);
		surf.visible = Boolean(sea.image);
		if (sea.image) {
			// Match the background-size: cover crop at every aspect ratio.
			const ratio = (w / wh) / (sea.image.width / sea.image.height);
			crop.set(Math.min(1, ratio), Math.min(1, 1 / ratio));
		}
	}

	let frame = 0, last = 0, time = 0;
	let visible = false;
	function draw(now: number) {
		frame = requestAnimationFrame(draw);
		if (now - last < 32) return;
		time += Math.min(.066, (now - last) / 1000);
		last = now;
		const angle = .32 + .126 * Math.sin(time * .21);
		moonMaterial.uniforms.angle.value = angle;
		intensity.value = Math.min(1, time / 1.4) * (.77 + .17 * Math.sin(time * .73));
		clock.value = time;
		reveal.value = Math.min(1, time / .85);
		seaMaterial.uniforms.reflection.value = .5 + Math.sin(angle) * moonMaterial.uniforms.radius.value / size.x;
		renderer.render(scene, camera);
	}
	function playback() {
		cancelAnimationFrame(frame);
		if (canvas.isConnected && lunar.image && sea.image && flow.image &&
			visible && !document.hidden && !renderer.getContext().isContextLost()) {
			last = performance.now();
			frame = requestAnimationFrame(draw);
		}
	}
	const resize = new ResizeObserver(layout);
	resize.observe(host);
	resize.observe(moon);
	const view = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		playback();
	});
	layout();
	view.observe(host);
	document.addEventListener('visibilitychange', playback);
	canvas.addEventListener('webglcontextlost', playback);
	canvas.addEventListener('webglcontextrestored', playback);

	return {
		dispose() {
			cancelAnimationFrame(frame);
			resize.disconnect();
			view.disconnect();
			document.removeEventListener('visibilitychange', playback);
			canvas.removeEventListener('webglcontextlost', playback);
			canvas.removeEventListener('webglcontextrestored', playback);
			canvas.remove();
			geometry.dispose();
			surface.dispose();
			lunar.dispose();
			flow.dispose();
			moonMaterial.dispose();
			seaMaterial.dispose();
			sea.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
		},
	};
}
