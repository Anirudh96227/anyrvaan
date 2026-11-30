import atlas from '../data/kshyv-aum-atlas.json';
import { cardLayout, clamp, cymaticMode, follow, formation, gateLayout, gateMotion, maxGateCards, stageGeometry, storyState, thresholdCamera, type FieldInput, type GridTarget, type Metrics, type Point } from './kshyv-aum-formations';
import type { FieldHit, FieldMessage, FieldOutput } from './kshyv-aum-field.worker';

interface Options {
	page: HTMLElement;
	stage: HTMLElement;
	story: HTMLElement;
	library: HTMLElement;
	canvas: HTMLCanvasElement;
	signal: AbortSignal;
	reduced: MediaQueryList;
	introEnds: number;
	gridCovers: () => Iterable<[id: string, cover: HTMLElement]>;
	setGridReady: (ready: boolean) => void;
	openSong: (id: string, rect: DOMRectReadOnly, trigger: HTMLElement | null) => void;
	onFailure: () => void;
}

export interface Field {
	dispose(): void;
	remeasure(): void;
	setPaused(paused: boolean): void;
	jump(): void;
}

async function createField(options: Options): Promise<Field | undefined> {
	const { page, stage, story, library, canvas, signal, reduced } = options;
	const compact = matchMedia('(max-width: 700px), (pointer: coarse)');
	const hoverable = matchMedia('(hover: hover)');
	const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
	const lowPower = (memory ?? 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
	const listeners = new AbortController();
	const listen = { signal: listeners.signal };
	let worker: Worker | undefined;
	let deliver: (input: FieldInput) => void;
	let resize: ResizeObserver | undefined;
	let intersection: IntersectionObserver | undefined;
	let raf = 0;
	let startupTimeout = 0;
	let dirty = true;
	let visible = true;
	let paused = false;
	let gridReady = false;
	let origin = 0;
	let travel = 1;
	let raw = -1;
	let hover: Point | null = null;
	let click: Point | undefined;
	let snap = false;
	let needsInput = true;
	let painted: number | undefined;

	function dispose() {
		listeners.abort();
		worker?.terminate();
		clearTimeout(startupTimeout);
		cancelAnimationFrame(raf);
		intersection?.disconnect();
		resize?.disconnect();
		canvas.removeAttribute('data-hit');
		delete page.dataset.fieldRenderer;
	}

	function receive(message: FieldOutput) {
		if (listen.signal.aborted) return;
		if (message.type === 'failed') options.onFailure();
		if (message.type === 'progress') {
			painted = message.value;
			schedule();
		}
		if (message.type === 'hover') canvas.toggleAttribute('data-hit', message.value);
		if (message.type === 'hit') {
			const bounds = canvas.getBoundingClientRect();
			const [x, y, width, height] = message.value.rect;
			options.openSong(message.value.id, new DOMRect(bounds.left + x, bounds.top + y, width, height), null);
		}
	}

	const canStart = () => !signal.aborted && !reduced.matches && page.isConnected
		&& scrollY <= 60 && !page.querySelector('dialog[open]');
	if (!canStart()) return;
	signal.addEventListener('abort', dispose, { ...listen, once: true });
	let mode = 'main';
	try {
		if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof canvas.transferControlToOffscreen === 'function'
			&& (HTMLScriptElement.supports?.('module') ?? true)) {
			const instance = new Worker(new URL('./kshyv-aum-field.worker.ts', import.meta.url), { type: 'module' });
			worker = instance;
			mode = 'worker';
			await new Promise<void>((resolve, reject) => {
				const fail = () => reject(new Error('Field worker unavailable'));
				startupTimeout = window.setTimeout(fail, 5000);
				listen.signal.addEventListener('abort', fail, { once: true });
				instance.addEventListener('error', event => {
					event.preventDefault();
					fail();
					if (page.hasAttribute('data-motion')) receive({ type: 'failed' });
				}, listen);
				instance.addEventListener('messageerror', () => {
					fail();
					if (page.hasAttribute('data-motion')) receive({ type: 'failed' });
				}, listen);
				instance.addEventListener('message', (event: MessageEvent<FieldOutput>) => {
					if (event.data.type === 'ready') resolve();
					else if (event.data.type === 'failed' && !page.hasAttribute('data-motion')) fail();
					else receive(event.data);
				}, listen);
				const surface = canvas.transferControlToOffscreen();
				instance.postMessage({ type: 'start', canvas: surface, moduleUrl: import.meta.url,
					introRemaining: Math.max(0, options.introEnds - performance.now()) } satisfies FieldMessage, [surface]);
			});
			clearTimeout(startupTimeout);
			deliver = value => instance.postMessage({ type: 'input', value } satisfies FieldMessage);
		} else {
			deliver = await createRenderer(canvas, options.introEnds, receive, listen.signal);
		}
		if (!canStart()) {
			dispose();
			return;
		}
	} catch {
		dispose();
		return;
	}

	function measure(): Metrics {
		const width = stage.clientWidth;
		const height = stage.clientHeight;
		const bounds = stage.getBoundingClientRect();
		const libraryBounds = library.getBoundingClientRect();
		origin = scrollY + story.getBoundingClientRect().top;
		travel = Math.max(1, library.offsetTop);
		const constrained = compact.matches || lowPower;
		const targets: GridTarget[] = [];
		for (const [id, cover] of options.gridCovers()) {
			const row = cover.closest<HTMLElement>('[data-song]')!;
			if (row.hidden) continue;
			const size = cover.offsetWidth;
			// Offset coordinates ignore the temporary filter transition transforms.
			const top = row.offsetTop;
			if (size && top < height && top + size > 0) {
				targets.push([id, libraryBounds.left + row.offsetLeft - bounds.left + size / 2 - width / 2,
					height / 2 - top - size / 2, size]);
			}
		}
		const [x, y, drop] = stageGeometry(width, height, compact.matches);
		const [topInset = 0, , bottomInset = topInset] = getComputedStyle(canvas).clipPath.match(/[\d.]+px/g)?.map(parseFloat) ?? [];
		page.style.setProperty('--split-x', `${x}px`);
		page.style.setProperty('--split-y', `${y}px`);
		page.style.setProperty('--label-drop', `${drop}px`);
		return { width, height, travel, compact: compact.matches, constrained, canvasInsets: [topInset, bottomInset], targets,
			ratio: Math.min(devicePixelRatio || 1, constrained ? 1 : 1.5) };
	}

	function paint(p: number) {
		const state = storyState(p);
		page.dataset.formation = state.name;
		page.toggleAttribute('data-hero-out', state.hero === 0);
		page.style.setProperty('--hero', String(state.hero));
		page.style.setProperty('--mandala-copy', String(state.mandala));
		page.style.setProperty('--orbit-copy', String(state.drum));
		page.style.setProperty('--channel-copy', String(state.channels));
		page.style.setProperty('--field', String(1 - state.handoff));
		page.style.setProperty('--library', String(state.handoff));
		const ready = state.handoff > .65;
		if (ready !== gridReady) {
			gridReady = ready;
			options.setGridReady(ready);
		}
	}

	function schedule() {
		if (!raf && !listen.signal.aborted) raf = requestAnimationFrame(flush);
	}

	function flush() {
		raf = 0;
		const metrics = dirty ? measure() : undefined;
		dirty = false;
		const next = clamp((scrollY - origin) / travel);
		if (metrics || next !== raw || needsInput) {
			raw = next;
			try {
				deliver({ metrics, raw, visible: visible && !document.hidden, paused, hover, click, snap });
			} catch {
				options.onFailure();
				return;
			}
			needsInput = false;
			click = undefined;
			snap = false;
		}
		if (painted !== undefined) {
			paint(painted);
			painted = undefined;
		}
	}
	const remeasure = () => {
		dirty = true;
		schedule();
	};
	const queue = () => {
		needsInput = true;
		schedule();
	};
	const localPoint = (event: MouseEvent): Point => {
		const rect = canvas.getBoundingClientRect();
		return [event.clientX - rect.left, event.clientY - rect.top];
	};

	canvas.addEventListener('pointermove', event => {
		if (hoverable.matches && event.pointerType !== 'touch') {
			hover = localPoint(event);
			queue();
		}
	}, listen);
	canvas.addEventListener('pointerleave', () => {
		if (!hover) return;
		hover = null;
		canvas.removeAttribute('data-hit');
		queue();
	}, listen);
	canvas.addEventListener('click', event => {
		click = localPoint(event);
		queue();
	}, listen);
	window.addEventListener('scroll', schedule, { ...listen, passive: true });
	window.addEventListener('resize', remeasure, { ...listen, passive: true });
	compact.addEventListener('change', remeasure, listen);
	document.addEventListener('visibilitychange', () => {
		// A hidden document's animation frames can stop before flushing.
		if (document.hidden) deliver({ raw: Math.max(raw, 0), visible: false, paused, hover: null, snap: false });
		else queue();
	}, listen);
	intersection = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		queue();
	});
	intersection.observe(stage);
	resize = new ResizeObserver(remeasure);
	resize.observe(stage);
	resize.observe(library);
	page.dataset.fieldRenderer = mode;
	paint(0);
	page.dataset.motion = '';
	options.setGridReady(false);
	schedule();
	return {
		dispose, remeasure,
		setPaused(value) {
			paused = value;
			queue();
		},
		jump() {
			snap = true;
			queue();
		},
	};
}

async function createRenderer(
	canvas: HTMLCanvasElement | OffscreenCanvas,
	introRemaining: number,
	send: (message: FieldOutput) => void,
	signal: AbortSignal,
) {
	const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' });
	if (!gl) throw new Error('WebGL2 unavailable');
	const [three, response] = await Promise.all([import('three'), fetch('/kshyv-aum/atlas.webp', { signal })]);
	const {
		Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, LinearFilter,
		Matrix4, Mesh, MeshBasicMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, ShaderMaterial,
		SRGBColorSpace, Texture, Vector2, Vector3, WebGLRenderer,
	} = three;
	if (signal.aborted) throw new Error('Field closed');
	if (!response.ok) throw new Error('Cover atlas unavailable');
	const blob = await response.blob();
	const bitmap = typeof createImageBitmap === 'function'
		? await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none' })
		: undefined;
	let artwork: ImageBitmap | HTMLImageElement | undefined = bitmap;
	if (!artwork && typeof HTMLCanvasElement === 'function' && canvas instanceof HTMLCanvasElement) {
		const image = new Image();
		const url = URL.createObjectURL(blob);
		try {
			image.src = url;
			await image.decode();
			artwork = image;
		} finally {
			URL.revokeObjectURL(url);
		}
	}
	if (signal.aborted || gl.isContextLost()) {
		bitmap?.close();
		throw new Error('Canvas closed before the field was ready');
	}
	if (!artwork) throw new Error('Cover atlas could not be decoded');
	const texture = new Texture(artwork);
	texture.colorSpace = SRGBColorSpace;
	texture.minFilter = LinearFilter;
	texture.generateMipmaps = false;
	texture.flipY = !bitmap;
	texture.needsUpdate = true;
	const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: false });
	renderer.setClearColor(new Color(0x000000), 0);
	const camera = new PerspectiveCamera(42, 1, 1, 8000);
	const scene = new Scene();
	const geometry = new PlaneGeometry(1, 1);
	const material = new MeshBasicMaterial({ map: texture, side: DoubleSide, toneMapped: false });
	const cards = cardLayout(atlas.ids.length + maxGateCards);
	const releases = cards.slice(0, atlas.ids.length);
	const cells = new Float32Array(cards.length * 4);
	const effects = new Float32Array(cards.length * 3);
	const effectAttribute = new InstancedBufferAttribute(effects, 3).setUsage(DynamicDrawUsage);
	const inset = atlas.gutter + .5;
	const inner = atlas.tile - inset * 2;
	for (const [i, card] of cards.entries()) {
		cells.set([
			(card.tile % atlas.cols * atlas.tile + inset) / (atlas.cols * atlas.tile),
			1 - ((Math.floor(card.tile / atlas.cols) + 1) * atlas.tile - inset) / (atlas.rows * atlas.tile),
			inner / (atlas.cols * atlas.tile), inner / (atlas.rows * atlas.tile),
		], i * 4);
	}
	geometry.setAttribute('coverCell', new InstancedBufferAttribute(cells, 4));
	geometry.setAttribute('coverEffect', effectAttribute);
	let metrics: Metrics | undefined;
	material.customProgramCacheKey = () => String(Boolean(metrics?.constrained));
	material.onBeforeCompile = shader => {
		const effect = metrics?.constrained ? 'art.rgb *= 1.0 - vCoverEffect.z * 0.5;' : `
			if (dot(vCoverEffect.xy, vCoverEffect.xy) > 0.000001) {
				vec2 beforeUv = vCoverCell.xy + clamp(localUv - vCoverEffect.xy, 0.0, 1.0) * vCoverCell.zw;
				vec2 afterUv = vCoverCell.xy + clamp(localUv + vCoverEffect.xy, 0.0, 1.0) * vCoverCell.zw;
				vec4 before = texture2D(map, beforeUv);
				vec4 after = texture2D(map, afterUv);
				art = art * 0.5 + (before + after) * 0.25;
				art.r = mix(art.r, after.r, 0.45);
				art.b = mix(art.b, before.b, 0.45);
			}
			float grey = dot(art.rgb, vec3(0.2126, 0.7152, 0.0722));
			art.rgb = mix(art.rgb, vec3(grey), vCoverEffect.z * 0.56) * (1.0 - vCoverEffect.z * 0.5);`;
		const varying = 'varying vec3 vCoverEffect;\n';
		shader.vertexShader = `attribute vec4 coverCell;
			attribute vec3 coverEffect;
			varying vec4 vCoverCell;\n${varying}${shader.vertexShader}`.replace('#include <uv_vertex>', `
			#include <uv_vertex>
			vCoverCell = coverCell;
			vCoverEffect = coverEffect;`);
		shader.fragmentShader = `varying vec4 vCoverCell;\n${varying}${shader.fragmentShader}`.replace('#include <map_fragment>', `
			vec2 localUv = gl_FrontFacing ? vMapUv : vec2(1.0 - vMapUv.x, vMapUv.y);
			vec4 art = texture2D(map, vCoverCell.xy + localUv * vCoverCell.zw);
			if (vCoverEffect.z < 0.0) {
				art.rgb *= pow(0.24, -vCoverEffect.z);
			} else {
				${effect}
			}
			diffuseColor *= art;`);
	};

	const mesh = new InstancedMesh(geometry, material, cards.length);
	mesh.instanceMatrix.setUsage(DynamicDrawUsage);
	mesh.frustumCulled = false;
	scene.add(mesh);

	// The cymatic plate. Light gathers where the standing wave cancels, which is what Chladni powder does.
	const plateUniforms = {
		uT: { value: 0 }, uPhase: { value: 0 }, uN: { value: 3 }, uK: { value: 11 }, uCool: { value: 0.26 },
	};
	const plateMat = new ShaderMaterial({
		// Draw in the opaque pass before the covers and write premultiplied RGBA to the clear canvas.
		depthWrite: false, depthTest: false,
		uniforms: plateUniforms,
		vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
		fragmentShader: `
			precision highp float;
			varying vec2 vUv;
			uniform float uT, uPhase, uN, uK, uCool;
			const float PI = 3.14159265;
			float bes(float x, float n){ float a = max(abs(x), 0.9); return sqrt(2.0/(PI*a))*cos(a - n*1.5707963 - 0.7853982); }
			void main(){
				vec2 q = (vUv - 0.5) * 2.0;
				float r = length(q) * 1.08;
				float th = atan(q.y, q.x);
				r += 0.004 * sin(th * 7.0 + uT * 0.5);
				float plate = 1.0 - smoothstep(0.94, 1.0, r);
				float f = bes(uK*r, uN) * cos(uN*th) * cos(uT*0.9)
				        + 0.6 * bes(uK*1.62*r, uN+3.0) * cos((uN+3.0)*th) * cos(uT*0.63 + 1.2);
				float nodal = exp(-abs(f) * 34.0);
				float halo  = exp(-abs(f) * 8.0) * 0.22;
				vec3 tone = mix(vec3(1.0,0.70,0.37), vec3(0.34,0.58,1.0), clamp(uCool,0.0,1.0));
				// 0.11 keeps it underneath the artwork instead of competing with it
				vec3 col = tone * (nodal + halo) * (0.11 + 0.52 * uPhase);
				col += tone * exp(-r*r*2.0) * 0.035;
				float a = plate * (0.14 + 0.86 * uPhase);
				gl_FragColor = vec4(col * a, a);
			}`,
	});
	const plateMesh = new Mesh(new PlaneGeometry(1, 1), plateMat);
	plateMesh.frustumCulled = false;
	plateMesh.renderOrder = -1;
	scene.add(plateMesh);

	const transform = new Object3D();
	const hinges = [new Object3D(), new Object3D()];
	const ray = new Raycaster();
	const pointer = new Vector2();
	const corner = new Vector3();
	const matrix = new Matrix4();
	const sizes = new Float32Array(cards.length);
	const previous = new Float32Array(cards.length * 2);
	const bound = (n: number) => Math.max(-.035, Math.min(.035, n));
	// c4 restores the pre-gate opening: covers drifting in 3D. Flip to true to get the gate back.
	const showGate = false as boolean;
	let state: FieldInput = { raw: 0, visible: false, paused: false, hover: null, snap: false };
	let gate: ReturnType<typeof gateLayout>;
	let elapsed = -Math.max(0, introRemaining - performance.now()) / 1000;
	let position = 0;
	let velocity = 0;
	let frameId = 0;
	let lastFrame = 0;
	let reported = -1;
	let dirty = true;
	let hovering = false;
	let closed = false;

	function intersect(point: Point) {
		if (!metrics || position > .93 || elapsed < .4) return;
		const { width, height } = metrics;
		pointer.set(point[0] / width * 2 - 1, 1 - point[1] / height * 2);
		ray.setFromCamera(pointer, camera);
		mesh.boundingSphere = null;
		return ray.intersectObject(mesh, false).find(item => item.instanceId !== undefined && sizes[item.instanceId] >= 10)?.instanceId;
	}

	function projectedBounds(index: number): [number, number, number, number] {
		const { width, height } = metrics!;
		mesh.getMatrixAt(index, matrix);
		let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
		for (const x of [-.5, .5]) {
			for (const y of [-.5, .5]) {
				corner.set(x, y, 0).applyMatrix4(matrix).project(camera);
				const px = (corner.x + 1) * width / 2;
				const py = (1 - corner.y) * height / 2;
				left = Math.min(left, px);
				top = Math.min(top, py);
				right = Math.max(right, px);
				bottom = Math.max(bottom, py);
			}
		}
		return [left, top, right, bottom];
	}

	function project(index: number): FieldHit {
		const [left, top, right, bottom] = projectedBounds(index);
		return { id: cards[index].id, rect: [left, top, right - left, bottom - top] };
	}

	function fitCovers(start: number, end: number, { width, height, canvasInsets }: Metrics) {
		const halfWidth = width / 2;
		const halfHeight = height / 2;
		const [topInset, bottomInset] = canvasInsets;
		let scale = 1;
		for (let i = start; i < end; i++) {
			const [left, top, right, bottom] = projectedBounds(i);
			scale = Math.min(scale,
				(halfWidth - 1) / Math.max(1, halfWidth - left, right - halfWidth),
				(halfHeight - topInset - 1) / Math.max(1, halfHeight - top),
				(halfHeight - bottomInset - 1) / Math.max(1, bottom - halfHeight));
		}
		if (scale === 1) return;
		scale = Math.max(0, scale);
		const { x, y } = camera.position;
		// Scale the projected formation about the camera axis, preserving the shape and depth of each cover.
		for (let i = start; i < end; i++) {
			mesh.getMatrixAt(i, matrix);
			const e = matrix.elements;
			e[0] *= scale;
			e[1] *= scale;
			e[4] *= scale;
			e[5] *= scale;
			e[12] = x + (e[12] - x) * scale;
			e[13] = y + (e[13] - y) * scale;
			mesh.setMatrixAt(i, matrix);
			sizes[i] *= scale;
		}
	}

	function paint(hasPrevious: boolean) {
		if (!metrics) return;
		const { constrained, compact } = metrics;
		const { x: viewX, y: viewY, z: viewZ, zoom, focal } = thresholdCamera(metrics, position, elapsed);
		camera.position.set(viewX, viewY, viewZ);
		if (camera.zoom !== zoom) {
			camera.zoom = zoom;
			camera.updateProjectionMatrix();
		}
		camera.updateMatrixWorld();
		const poses = formation(releases, metrics, position, state.raw, elapsed, state.paused ? null : state.hover);
		mesh.count = poses.length;
		for (const [i, [x, y, z, size, pitch, yaw, roll]] of poses.entries()) {
			let motionX = 0;
			if (!constrained) {
				const scale = !state.paused && hasPrevious ? .12 * (1 - position) / Math.max(size, 20) : 0;
				motionX = bound((x - previous[i * 2]) * scale);
				effects[i * 3] = motionX;
				effects[i * 3 + 1] = bound((y - previous[i * 2 + 1]) * scale);
				previous[i * 2] = x;
				previous[i * 2 + 1] = y;
			}
			// Depth of field: the opening leans harder on depth, so the far covers sit back in haze
			// while the near ones stay bright. It relaxes once the figure has formed.
			const depthLean = 1 + .85 * Math.max(0, 1 - position / .26);
			effects[i * 3 + 2] = constrained ? 0
				: Math.min(1, clamp((155 - z) / 440) * depthLean) * (1 - position ** 7);
			sizes[i] = size * focal / (viewZ - z);
			transform.position.set(x, y, z);
			transform.rotation.set(pitch, yaw, roll);
			transform.scale.set(Math.max(.001, size * (1 + Math.abs(motionX))), Math.max(.001, size), 1);
			transform.updateMatrix();
			mesh.setMatrixAt(i, transform.matrix);
		}

		const { angle, detach } = gateMotion(position, elapsed);
		// c4 opens on the drifting field, so the gate leaves are never built or drawn.
		if (showGate && detach < 1) {
			for (const [index, hinge] of hinges.entries()) {
				const side = index ? 1 : -1;
				hinge.position.set(compact ? 0 : side * gate.hinge, compact ? side * gate.hinge : 0, gate.hingeZ);
				hinge.rotation.set(compact ? -side * angle : 0, compact ? 0 : side * angle, 0);
				hinge.updateMatrix();
			}
			const size = gate.size * (1 - detach) ** 2;
			mesh.count += gate.slots.length;
			for (const [slot, { side, layer, u, v, z }] of gate.slots.entries()) {
				const i = poses.length + slot;
				const hinge = hinges[side === 1 ? 1 : 0];
				transform.position.set(compact ? v : -side * u, compact ? -side * u : v, z);
				transform.rotation.set(0, 0, 0);
				transform.scale.set(size, size, 1);
				transform.updateMatrix();
				matrix.multiplyMatrices(hinge.matrix, transform.matrix);
				if (detach > 0) {
					const [destX, destY, destZ] = poses[cards[i].tile];
					corner.setFromMatrixPosition(matrix).lerp(transform.position.set(destX, destY, destZ - 80), detach);
					matrix.setPosition(corner);
				}
				effects[i * 3 + 2] = -.04 - layer * .7;
				sizes[i] = size * focal / (viewZ - matrix.elements[14]);
				mesh.setMatrixAt(i, matrix);
			}
		}
		fitCovers(0, poses.length, metrics);
		fitCovers(poses.length, mesh.count, metrics);
		mesh.instanceMatrix.needsUpdate = true;
		effectAttribute.needsUpdate = true;
		// The plate is loudest through the threshold and the figure, then recedes under the drum.
		// The plate is there from the first frame, held through the gate, then it withdraws and
		// leaves the covers the page. Present, felt, gone — it never returns.
		const fade = Math.max(0, Math.min(1, (position - 0.10) / 0.22));
		const platePhase = 1 - fade * fade * (3 - 2 * fade);
		plateUniforms.uT.value = elapsed;
		plateUniforms.uPhase.value = platePhase;
		plateUniforms.uN.value = cymaticMode(position);
		plateUniforms.uK.value = 7.0 + cymaticMode(position) * 1.15;
		plateUniforms.uCool.value = 1;   // the plate reads blue, not brass
		{
			const spread = Math.max(metrics.width, metrics.height) * 2.1;
			plateMesh.position.set(0, 0, -420);
			plateMesh.scale.set(spread, spread, 1);
			plateMesh.updateMatrix();
			plateMesh.updateMatrixWorld();
		}
		plateMesh.visible = platePhase > 0.002;
		renderer.render(scene, camera);
	}

	function stop() {
		if (frameId) cancelAnimationFrame(frameId);
		frameId = 0;
		lastFrame = 0;
	}

	function dispose() {
		if (closed) return;
		closed = true;
		stop();
		geometry.dispose();
		material.dispose();
		plateMat.dispose();
		plateMesh.geometry.dispose();
		mesh.dispose();
		texture.dispose();
		bitmap?.close();
		renderer.dispose();
	}
	const fail = (event?: Event) => {
		event?.preventDefault();
		dispose();
		send({ type: 'failed' });
	};
	canvas.addEventListener('webglcontextlost', fail, { signal });
	canvas.addEventListener('contextlost', fail, { signal });
	signal.addEventListener('abort', dispose, { once: true });

	function wake() {
		if (!frameId && state.visible && !closed) frameId = requestAnimationFrame(frame);
	}

	function frame(now: number) {
		frameId = 0;
		if (!state.visible || closed || !metrics) return;
		if (lastFrame && now - lastFrame < 1000 / (metrics.constrained ? 30 : 48) - 1) {
			wake();
			return;
		}
		try {
			const delta = lastFrame ? Math.min(.075, (now - lastFrame) / 1000) : 0;
			const prior = position;
			[position, velocity] = state.snap ? [state.raw, 0] : follow(position, velocity, state.raw, delta);
			state.snap = false;
			const moving = position !== state.raw;
			if (!state.paused && position < 1) elapsed += delta;
			// The loader covers the field until the handoff. Skip draws behind it.
			if ((elapsed >= 0 || position > 0) && (dirty || prior !== position || (!state.paused && position < 1))) {
				paint(Boolean(lastFrame));
			}
			if (reported !== position) {
				reported = position;
				send({ type: 'progress', value: position });
			}
			const over = state.hover !== null && intersect(state.hover) !== undefined;
			if (over !== hovering) {
				hovering = over;
				send({ type: 'hover', value: over });
			}
			if (state.click) {
				const index = intersect(state.click);
				state.click = undefined;
				if (index !== undefined) send({ type: 'hit', value: project(index) });
			}
			dirty = false;
			lastFrame = now;
			if (moving || (!state.paused && position < 1)) wake();
			else stop();
		} catch {
			fail();
		}
	}

	return (input: FieldInput) => {
		dirty ||= Boolean(input.metrics) || input.raw !== state.raw || input.paused !== state.paused;
		state = { ...input, click: input.click ?? state.click, snap: input.snap || state.snap };
		if (input.metrics) {
			const { width, height, ratio, constrained } = input.metrics;
			material.needsUpdate = metrics?.constrained !== constrained;
			if (metrics?.width !== width || metrics?.height !== height || metrics?.ratio !== ratio) {
				renderer.setPixelRatio(ratio);
				renderer.setSize(width, height, false);
				camera.aspect = width / height;
				camera.updateProjectionMatrix();
			}
			metrics = input.metrics;
			gate = gateLayout(metrics);
		}
		if (state.visible) wake();
		else stop();
	};
}

// The module worker reuses this built entry point and its shared Three.js chunk.
export default { createField, createRenderer };
