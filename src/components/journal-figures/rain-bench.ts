// Journal 002 data: BENCH-01, the Mumbai monsoon test (10 Dec 2026).
// Source of truth: anyrvaan-impossible-leap/docs/engine-review/BENCH01-rain-mumbai.md.
// Every number on the page comes from here. Do not hard-code numbers in the figures.

export type Story = 'all' | 'most' | 'loose';

export interface Clip {
	id: 'wan-4' | 'wan-20' | 'ltx-8' | 'ltx-30' | 'hunyuan-20' | 'h3-20';
	model: string;
	steps: number;
	stepsLabel: string; // short form used in sentences, e.g. "4-step"
	gpu: string;
	seconds: number; // GPU time billed for this clip (H3: whole session, incl. its 270 s model download)
	cost: number; // US dollars, Modal billing
	story: Story; // how many of the four prompt actions it kept, in order
	sound: boolean;
	notes: string[];
	/** false = licence does not allow showing the output on this site */
	public: boolean;
	poster?: string; // public clips only
	/** YouTube URL or id, added once the clip is uploaded. Empty = "coming soon". */
	youtube: string;
	mark?: string;
}

export const actions = ['Looks up at the rain', 'Opens the red umbrella', 'Steps out into the rain', 'Glances back'];

export const source = {
	image: '/journal/rain-bench/source.webp',
	alt: 'A woman in a long dark coat under a shop awning on a rainy Mumbai street at night, holding a closed red umbrella',
	seed: 7,
	seconds: 5,
};

export const clips: Clip[] = [
	{
		id: 'wan-4', model: 'Wan 2.2', steps: 4, stepsLabel: '4-step', gpu: 'L40S', seconds: 192, cost: 0.11,
		story: 'all', sound: false, public: true, poster: '/journal/rain-bench/wan-4.webp', youtube: 'Y_XymBoVDao',
		notes: ['Clean umbrella opening', 'Wide, flat camera', 'Feels like stock footage'],
	},
	{
		id: 'wan-20', model: 'Wan 2.2', steps: 20, stepsLabel: '20-step', gpu: 'L40S', seconds: 1485, cost: 0.82,
		story: 'all', sound: false, public: true, poster: '/journal/rain-bench/wan-20.webp', youtube: 'ypB7Q8rOaG8',
		notes: ['Low push-in, feels candid', 'Face clear, no distortion', 'Umbrella crumples for a moment'],
		mark: 'Clearest face',
	},
	{
		id: 'ltx-8', model: 'LTX-2.5', steps: 8, stepsLabel: '8-step', gpu: 'L40S', seconds: 199, cost: 0.16,
		story: 'loose', sound: true, public: true, poster: '/journal/rain-bench/ltx-8.webp', youtube: 'R8BkFJ0pFqg',
		notes: ['Misshapen umbrella', 'Shiny, plastic-looking coat', 'Stiff face'],
	},
	{
		id: 'ltx-30', model: 'LTX-2.5', steps: 30, stepsLabel: '30-step', gpu: 'L40S', seconds: 664, cost: 0.52,
		story: 'most', sound: true, public: true, poster: '/journal/rain-bench/ltx-30.webp', youtube: 'buhF6Rgid4M',
		notes: ['Clean umbrella with ribs', 'Turns back with a warm smile', 'Clear face'],
	},
	{
		id: 'hunyuan-20', model: 'HunyuanVideo 1.5', steps: 20, stepsLabel: '20-step', gpu: 'H100', seconds: 790, cost: 1.07,
		story: 'loose', sound: false, public: false, youtube: '',
		notes: ['Most photoreal, a real film look', 'Red umbrella light on her face', 'Never glances back'],
	},
	{
		id: 'h3-20', model: 'MiniMax H3', steps: 20, stepsLabel: '20-step', gpu: 'H100, India', seconds: 505, cost: 1.27,
		story: 'all', sound: true, public: false, youtube: '',
		notes: ['Truest to the picture', 'A rickshaw drives in with its headlights on', 'Price includes its 4.5 min model download'],
		mark: 'Best story',
	},
];

/** Six clips, plus model downloads, test runs and container start-ups. */
export const totalWithOverheads = 4.7;

export const storyLabel: Record<Story, string> = {
	all: 'All four actions',
	most: 'Most of the story',
	loose: 'Loose on the story',
};

export const privateReason = 'The licence does not allow its output to be shown here';

/** Few vs many steps, for the steps figure. */
export const stepPairs = [
	{ model: 'Wan 2.2', few: 'wan-4', many: 'wan-20' },
	{ model: 'LTX-2.5', few: 'ltx-8', many: 'ltx-30' },
] as const;

export const clipById = (id: Clip['id']) => clips.find((clip) => clip.id === id)!;

export const formatCost = (cost: number) => `$${cost.toFixed(2)}`;

export const formatTime = (seconds: number) => {
	const m = Math.floor(seconds / 60);
	const s = seconds % 60;
	return m ? `${m} min ${s} s` : `${s} s`;
};
