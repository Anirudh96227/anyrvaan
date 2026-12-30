import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { hostedFilmIds } from './data/hostedFilms';

// A film that plays from our own storage, by its id in src/data/hostedFilms.ts.
// Set this instead of `video`. A misspelled id stops the build.
const film = z.enum(hostedFilmIds).optional();

// The Journal (/journal). Was `blog` until V3; it had no entries when it moved.
const journal = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/journal' }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		date: z.coerce.date(),
		// Set when an entry is meaningfully revised after publication.
		updated: z.coerce.date().optional(),
		tags: z.array(z.string()).default([]),
		// Ids of related entries elsewhere on the site, e.g. 'work/twin-run'.
		related: z.array(z.string()).default([]),
		figures: z.boolean().default(false),
		// A code-generated hero motif rendered above the title. Each value maps
		// to a generative canvas renderer (see initPostHero in Layout.astro),
		// picked to fit the post's theme. Omit for no hero visual.
		heroMotif: z.enum(['funnel', 'ripple', 'graph']).optional(),
		// A bespoke, topic-literal, touch-reactive hero (PostHero.tsx React
		// island). Each value enacts that post's subject and answers to mouse
		// and touch. Takes precedence over heroMotif when both are set.
		hero: z
			.enum([
				'index-swarm',
				'cell-flood',
				'stubborn-path',
				'two-tempos',
				'vanishing-ui',
				'three-throws',
				'strata-dig',
			])
			.optional(),
		// An interactive code-generated demo rendered above the article, in
		// place of a hero motif, for posts that embed a live component.
		demo: z.enum(['sheet-to-dashboard']).optional(),
		// A single video (YouTube URL or local /path) shown as a framed hero
		// player under the header — for posts whose subject is one film. The
		// chapter films live in the Journal; each post embeds the relevant one.
		youtube: z.string().optional(),
		draft: z.boolean().default(false),
	}),
});

// A case study on /work. Body is the project's own framing statement.
// `video`/`poster` are for a single-video case study — shown as a hero
// player right under the header when present. `gallery` is for an
// image-plate case study — shown as a grid, last item as a wide finale.
// Gallery images are colocated under each project's folder (not public/) so
// the `image()` helper can run them through Astro's build-time pipeline
// (WebP output, responsive srcset, intrinsic width/height for CLS).
const work = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			summary: z.string(),
			year: z.string(),
			// Explicit position in the /work list and homepage featured set —
			// lower comes first; entries without one sort after, by year.
			order: z.number().optional(),
			tags: z.array(z.string()).default([]),
			// Which heading the project sits under on /work. Plain groups, not
			// filters. Entries without one fall into "More work".
			group: z.enum(['films', 'commercial', 'motion', 'music', 'technology']).optional(),
			// The project's face: one still shown on the /work index card and the
			// homepage preview. Runs through Astro's image pipeline. Entries
			// without one render as compact text rows (reference works).
			cover: image().optional(),
			coverAlt: z.string().optional(),
			// A card that dissolves from `cover` into this second image, on a slow
			// loop — for a project whose subject is the change between two states.
			// Sketch to Video uses it for drawing → finished frame. Ranks below
			// `coverVideo` and `coverMotion`: real footage or a drawn face beats a
			// dissolve wherever one exists.
			coverFadeTo: image().optional(),
			// A card face drawn in code rather than photographed — the WorkCover
			// React island renders in place of `cover` on the /work index and the
			// homepage. For projects whose subject is the renderer itself, so the
			// card demonstrates the claim instead of showing one still the system
			// happened to produce. `cover` is still authored alongside it: it stays
			// the share/OG image, which has to be a real file.
			// A short silent loop used as the card face instead of a still —
			// a base path with no extension; `.webm`, `.mp4` and `.jpg` (poster)
			// are expected alongside each other in public/. Takes precedence over
			// `cover` and `coverMotion` wherever a card is drawn.
			coverVideo: z.string().optional(),
			// By default a `coverVideo` is only a card face. Set this to also lead
			// the case study with it. Explicit rather than inferred: Miniature
			// wants the loop on its card and nothing at the top of its page.
			coverVideoHero: z.boolean().default(false),
			coverMotion: z
				.enum([
					'render-mandala',
					'diorama-shelf',
					'four-collections',
					'orb-witness',
					'cut-early',
					'atlas-index',
					'almost-nothing',
					'night-planting',
				])
				.optional(),
			// 16:9 stills pulled from the films — shown as a "Stills" strip under
			// the narrative so a case study about screen work actually shows the
			// screens, not just describes them. Run through the image pipeline.
			frames: z
				.array(
					z.object({
						src: image(),
						alt: z.string(),
						caption: z.string().optional(),
					})
				)
				.optional(),
			video: z.string().optional(),
			film,
			poster: z.string().optional(),
			// Shape of the hero player. Defaults to 16:9; set this when the lead
			// film is vertical, so it isn't letterboxed into a thin strip.
			videoAspect: z.enum(['landscape', 'portrait', '16/9', '9/16']).optional(),
			// A single-piece case study can lead with an embedded Behance project
			// instead of a video — same centered hero treatment, sized to
			// Behance's own embed ratio rather than 16:9.
			behanceId: z.string().optional(),
			// The single line naming the connecting idea across the piece — shown as
			// a large pull-quote right under the header, swept in the site's heading
			// light-sweep treatment. What used to live buried in the closing
			// paragraph of the body now leads the page.
			thesis: z.string().optional(),
			// Overrides for the multi-video "studies" grid section — different
			// projects hold different kinds of pieces, so the section copy
			// shouldn't be hardcoded to any one project's theme.
			studiesEyebrow: z.string().optional(),
			studiesHeading: z.string().optional(),
			studiesIntro: z.string().optional(),
			// A "hub" case study that gathers several other work entries into one
			// page: the ids of its member projects, rendered in order as collections
			// (each with its own reel, prose, and studies grid). Members are kept as
			// draft entries — sourced here, not shown as separate cards or pages.
			collections: z.array(z.string()).optional(),
			// A "facade video" case study: a hero film plus N library variants, each
			// shown as a poster + play button whose YouTube iframe loads only on
			// click. Posters are plain public/ paths (like `poster` above), so the
			// build never depends on files still being supplied.
			facade: z
				.object({
					// Exactly one of `youtube` / `film`.
					hero: z.object({
						youtube: z.string().optional(),
						film,
						poster: z.string(),
						posterAlt: z.string(),
						caption: z.string().optional(),
					}),
					librariesEyebrow: z.string().optional(),
					librariesHeading: z.string().optional(),
					librariesIntro: z.string().optional(),
					libraries: z
						.array(
							z.object({
								youtube: z.string(),
								poster: z.string(),
								posterAlt: z.string(),
								caption: z.string().optional(),
								label: z.string().optional(),
							})
						)
						.default([]),
				})
				.optional(),
			gallery: z
				.array(
					z.object({
						src: image(),
						alt: z.string(),
						caption: z.string().optional(),
						// Reader-facing prose for this plate, shown beside it in the
						// alternating layout — distinct from `alt`, which stays a plain
						// accessibility description of the image itself.
						note: z.string().optional(),
					})
				)
				.optional(),
			// Vertical social media campaign posters / vignettes — shown as a
			// dedicated section exploring how the concept translates into vertical
			// social posts across characters and scenarios.
			socialStrip: z
				.object({
					eyebrow: z.string().optional(),
					heading: z.string().optional(),
					intro: z.string().optional(),
					posts: z.array(
						z.object({
							image: image(),
							alt: z.string(),
							title: z.string().optional(),
							tagline: z.string().optional(),
							caption: z.string().optional(),
						})
					),
				})
				.optional(),
			draft: z.boolean().default(false),
		}),
});

// One video-driven "study" belonging to a work entry (`project` matches that
// entry's id). Body is the study's own long-form brief.
const studies = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/studies' }),
	schema: ({ image }) =>
		z.object({
			project: z.string(),
			number: z.number(),
			title: z.string(),
			creator: z.string().optional(),
			// A short (few-word) phrase naming this study's own angle on the
			// project's connecting thread — shown on the grid tile beneath the
			// title, so the grid reads as chapters of one idea, not a video wall.
			thread: z.string().optional(),
			// A study is either a video (local file or YouTube URL) or an embedded
			// Behance project — exactly one of `video` / `behanceId` is set.
			video: z.string().optional(),
			film,
			aspect: z.enum(['landscape', 'portrait', '16/9', '9/16']).optional(),
			behanceId: z.string().optional(),
			poster: z.string().optional(),
			// A second, graphite-style AI-generated illustration of the same
			// subject — an alternate rendering shown alongside the video, not
			// concept art and not claimed to precede it (see companionLabel).
			companion: image().optional(),
			companionLabel: z.string().optional(),
			// The generation workflow for this piece: an ordered list of steps,
			// each a short label + one line of detail. Rendered as an interactive,
			// step-by-step disclosure rather than a wall of prose.
			toolChain: z
				.array(
					z.object({
						step: z.string(),
						detail: z.string(),
					})
				)
				.optional(),
			draft: z.boolean().default(false),
		}),
});

// Release status shared by Lab experiences and Microtools. Anything that is
// not `live` stays out of the nav, the homepage and every index page.
const status = z.enum(['building', 'live']).default('building');
// A live piece that is still a prototype: shown with a "Work in progress" tag
// and updated in place as it grows.
const inProgress = z.boolean().default(false);

// An Interaction Lab experience (/experiments/<id>). The experience itself is
// a page of its own; this entry carries its identity, dates and version.
const lab = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/lab' }),
	schema: z.object({
		title: z.string(),
		summary: z.string(),
		published: z.coerce.date().optional(),
		updated: z.coerce.date().optional(),
		version: z.string().optional(),
		status,
		inProgress,
		poster: z.string().optional(),
		related: z.array(z.string()).default([]),
	}),
});

// A Microtool (/microtools/<id>): downloadable software with real releases.
const tools = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/tools' }),
	schema: z.object({
		title: z.string(),
		summary: z.string(),
		status,
		inProgress,
		version: z.string().optional(),
		published: z.coerce.date().optional(),
		platforms: z.array(z.string()).default([]),
		download: z
			.object({ url: z.string(), size: z.string(), sha256: z.string() })
			.optional(),
		releases: z
			.array(z.object({ version: z.string(), date: z.coerce.date(), notes: z.string() }))
			.default([]),
		privacy: z.string().optional(),
		limitations: z.array(z.string()).default([]),
		related: z.array(z.string()).default([]),
	}),
});

export const collections = { journal, work, studies, lab, tools };
