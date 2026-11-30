import type { FieldInput } from './kshyv-aum-formations';
import type field from './kshyv-aum-field';

export type FieldHit = { id: string; rect: [number, number, number, number] };
export type FieldOutput =
	| { type: 'ready' | 'failed' }
	| { type: 'progress'; value: number }
	| { type: 'hover'; value: boolean }
	| { type: 'hit'; value: FieldHit };
export type FieldMessage =
	| { type: 'start'; canvas: OffscreenCanvas; moduleUrl: string; introRemaining: number }
	| { type: 'input'; value: FieldInput };

const send = (message: FieldOutput) => globalThis.postMessage(message);
const controller = new AbortController();
let update: Awaited<ReturnType<typeof field.createRenderer>> | undefined;

globalThis.addEventListener('message', async (event: MessageEvent<FieldMessage>) => {
	const message = event.data;
	try {
		if (message.type === 'start') {
			// Load the same renderer and Three.js chunks used by the main-thread fallback.
			const { default: renderer } = await import(/* @vite-ignore */ message.moduleUrl) as typeof import('./kshyv-aum-field');
			const { createRenderer } = renderer;
			update = await createRenderer(message.canvas, performance.now() + message.introRemaining, send, controller.signal);
			send({ type: 'ready' });
		} else {
			update?.(message.value);
		}
	} catch {
		send({ type: 'failed' });
	}
});
