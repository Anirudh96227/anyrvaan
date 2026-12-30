// Films that play from our own storage (Cloudflare R2) instead of YouTube.
// The files are not part of this site: a page only holds the cover picture, and
// the film is fetched when somebody presses play.
//
// A file name contains a fingerprint of its content and never changes. A new cut
// gets new names here. Entries refer to a film by its id: `film: "toss"`.

interface HostedFilm {
	film: string;
	/** The lighter copy for phones. */
	small: string;
	/** A frame from the film, for entries without a cover picture of their own. */
	poster: string;
	shape: '16:9' | '9:16' | '1:1';
}

const MEDIA = 'https://media.anyrvaan.com';

const films = {
	'toss': {
		film: 'toss/c9bde3d3eb3a5641.mp4',
		small: 'toss/b0d6623cdd9e2a3e.mp4',
		poster: 'toss/8f6b53032cb3bc4a.jpg',
		shape: '16:9',
	},
	'what-the-bag-saw': {
		film: 'what-the-bag-saw/aa792aac91806b85.mp4',
		small: 'what-the-bag-saw/c78d7afa3552cd15.mp4',
		poster: 'what-the-bag-saw/ae3f3cb593885782.jpg',
		shape: '16:9',
	},
	'the-cook': {
		film: 'the-cook/ee4e41e380b62cde.mp4',
		small: 'the-cook/bf61ead6cf3fbc27.mp4',
		poster: 'the-cook/68a71b7701933eb7.jpg',
		shape: '16:9',
	},
	'niva': {
		film: 'niva/3bae59b06fdaead8.mp4',
		small: 'niva/bf2b777ecaf72bff.mp4',
		poster: 'niva/3c96b507500253f1.jpg',
		shape: '16:9',
	},
	'make-less-mean-more': {
		film: 'make-less-mean-more/f70fc956f130ecb9.mp4',
		small: 'make-less-mean-more/05ff19104d076b46.mp4',
		poster: 'make-less-mean-more/0024ea14173aaebf.jpg',
		shape: '16:9',
	},
	'twin-run': {
		film: 'twin-run/8992d860b8228990.mp4',
		small: 'twin-run/d60e11494e994dfc.mp4',
		poster: 'twin-run/2ab0bdb2f9eb8093.jpg',
		shape: '9:16',
	},
	'twin-run-original-1': {
		film: 'twin-run-original-1/cae971c2d863237f.mp4',
		small: 'twin-run-original-1/a220c2e3aa966edc.mp4',
		poster: 'twin-run-original-1/864d84c0a3e41362.jpg',
		shape: '9:16',
	},
	'twin-run-original-2': {
		film: 'twin-run-original-2/884cc990b33aa2b4.mp4',
		small: 'twin-run-original-2/3c312d72341daf0d.mp4',
		poster: 'twin-run-original-2/dfd88c082338baea.jpg',
		shape: '9:16',
	},
	'wish-vending-machine': {
		film: 'wish-vending-machine/db382d535e821663.mp4',
		small: 'wish-vending-machine/ec10dab8223a0b60.mp4',
		poster: 'wish-vending-machine/3b4009c62040daf7.jpg',
		shape: '16:9',
	},
	'settle': {
		film: 'settle/eb9cc64d2a9b9f79.mp4',
		small: 'settle/73fc29331fed2f46.mp4',
		poster: 'settle/067b826b275e8f1a.jpg',
		shape: '16:9',
	},
	'finn-and-fuzz-crooked': {
		film: 'finn-and-fuzz-crooked/06e6e9af78b5e3c5.mp4',
		small: 'finn-and-fuzz-crooked/4d24b06df75ebdfc.mp4',
		poster: 'finn-and-fuzz-crooked/17cfb9a790f847cf.jpg',
		shape: '16:9',
	},
	'finn-and-fuzz-a-spot-of-shade': {
		film: 'finn-and-fuzz-a-spot-of-shade/f0aa23f70b699396.mp4',
		small: 'finn-and-fuzz-a-spot-of-shade/ca34e02707b1f4aa.mp4',
		poster: 'finn-and-fuzz-a-spot-of-shade/69cb7483b1d4a859.jpg',
		shape: '16:9',
	},
	'alice-in-india': {
		film: 'alice-in-india/a432c3505f5f0923.mp4',
		small: 'alice-in-india/53b3c7dfdfb7c656.mp4',
		poster: 'alice-in-india/d49f65f88955dc8b.jpg',
		shape: '1:1',
	},
	'sky-dancers': {
		film: 'sky-dancers/a3a5f50a23583385.mp4',
		small: 'sky-dancers/c46fce43d3a5fa35.mp4',
		poster: 'sky-dancers/99d675f8a00c2a30.jpg',
		shape: '1:1',
	},
} satisfies Record<string, HostedFilm>;

export type HostedFilmId = keyof typeof films;
export const hostedFilmIds = Object.keys(films) as [HostedFilmId, ...HostedFilmId[]];

const SHAPES = { '16:9': 'aspect-video', '9:16': 'aspect-9/16', '1:1': 'aspect-square' } as const;

export function hostedFilm(id: HostedFilmId) {
	const f = films[id];
	return {
		film: `${MEDIA}/${f.film}`,
		small: `${MEDIA}/${f.small}`,
		poster: `${MEDIA}/${f.poster}`,
		shape: f.shape,
		aspectClass: SHAPES[f.shape],
	};
}
