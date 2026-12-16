import {
	Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial,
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

// The light travels along the lower limb of the moon. Distances are in CSS pixels.
const rimShader = `
	varying vec2 vUv;
	uniform vec2 size;
	uniform float radius, bottom, angle, intensity;
	void main() {
		vec2 p = vUv * size - vec2(size.x * .5, bottom + radius);
		vec2 source = radius * vec2(sin(angle), -cos(angle));
		float d = length(p - source);
		float edge = abs(length(p) - radius);
		float arc = exp(-edge * .84 - d / 42.);
		float bloom = exp(-d / 13.) * .34 + exp(-d / 2.2);
		float light = min(.95, arc * .58 + bloom) * intensity;
		gl_FragColor = vec4(mix(vec3(.51, .63, 1.), vec3(.97, .99, 1.), light), light);
	}
`;

// Vary the reflected light on the painted highlights without moving the painting.
const seaShader = `
	varying vec2 vUv;
	uniform sampler2D sea;
	uniform vec2 crop;
	uniform float time, reflection, intensity;
	void main() {
		vec2 st = vUv * crop + (1. - crop) * vec2(.04, .5);
		float crest = smoothstep(.09, .52, texture2D(sea, st).g);
		float depth = .5 - st.y;
		float x = vUv.x - reflection;
		float a = 31. * x + 154. * depth - 1.6 * time;
		float b = 53. * x - 266. * depth + 2.1 * time;
		float slope = sin(a + sin(b)) + .55 * sin(b);
		float ripple = pow(max(0., 1. - abs(slope) * .75), 4.);
		float path = exp(-abs(x) / (.075 + .21 * max(0., depth)));
		float glints = path * (.13 + ripple * .80) * smoothstep(0., .025, depth);
		float foam = .07 * (.5 + .5 * sin(13. * st.x - 8. * st.y - time));
		float fade = smoothstep(0., .30, vUv.y) * smoothstep(.05, .57, 1. - vUv.y);
		gl_FragColor = vec4(.68, .78, 1., (foam + glints) * crest * fade * intensity);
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
	const intensity = { value: 0 };
	const size = new Vector2();
	const crop = new Vector2();
	const rim = new ShaderMaterial({
		vertexShader, fragmentShader: rimShader, transparent: true,
		uniforms: {
			size: { value: size }, bottom: { value: 0 }, radius: { value: 0 },
			angle: { value: 0 }, intensity,
		},
	});
	const sea = new TextureLoader().load('/lab/steal-the-moon/v2/paint-sea.webp', layout);
	const glints = new ShaderMaterial({
		vertexShader, fragmentShader: seaShader, transparent: true,
		uniforms: {
			sea: { value: sea }, crop: { value: crop }, reflection: { value: 0 },
			time: { value: 0 }, intensity,
		},
	});
	const sky = new Mesh(geometry, rim);
	const surf = new Mesh(geometry, glints);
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
		rim.uniforms.radius.value = parseFloat(disc.width) / 2;
		rim.uniforms.bottom.value = parseFloat(disc.bottom);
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
		rim.uniforms.angle.value = angle;
		intensity.value = Math.min(1, time / 1.4) * (.77 + .17 * Math.sin(time * .73));
		glints.uniforms.time.value = time;
		glints.uniforms.reflection.value = .5 + Math.sin(angle) * rim.uniforms.radius.value / size.x;
		renderer.render(scene, camera);
	}
	function playback() {
		cancelAnimationFrame(frame);
		if (visible && !document.hidden && !renderer.getContext().isContextLost()) {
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
			rim.dispose();
			glints.dispose();
			sea.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
		},
	};
}
