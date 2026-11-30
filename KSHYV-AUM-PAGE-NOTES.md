# Kshyv × Aum music page

`/kshyv-aum/` presents 23 releases from the two channels. The page renders the library on the server and lays out five columns on desktop. Clicking a cover opens a keyboard-accessible dialog. Release links open YouTube when followed. A direct library fragment, reduced motion, disabled JavaScript and unavailable WebGL each serve the linked grid. Large cover images load when the dialog opens.

Native scroll moves through the gate, mandala, drum, two channel orbits and ribbon before the HTML library takes over. The stage spans 330svh and follows scroll with a critically damped spring with a 120 ms time constant. A warm radial light sits behind the opening canvas. The centered, two-line headline keeps its letter reveal and word cycle and fades on opacity during the swing.

The two gate leaves rest at 20° with up to 1° of hinge drift. Each uses one hinge transform and three parallel lattices. The local gutter is 12% of the card size. Depth planes are spaced 0.6 card sizes apart with half-cell offsets between adjacent planes. The desktop gap is `min(38vw, 560px)`. At 700 px or below, or on a coarse pointer, the gate rotates 90° around a gap of `min(38svh, 320px)`. The camera creeps forward and sways along the hinge axes. The mandala starts gathering before the leaves reach 80°. Gate sleeves detach after the leaves clear the viewport.

The module worker renders and raycasts on an OffscreenCanvas. The main-thread fallback uses the same formation functions and renderer. The gate has space for up to 48 sleeves on desktop and 24 on constrained devices. The handoff adds 23 mandala instances, which become the sole instances once the gate has cleared. Desktop retains depth shading, motion fringe and hover lean after the opening. Constrained rendering runs at pixel ratio 1. Pause freezes the camera and hinge drift and still allows native scroll to change formations. The render loop stops when the stage is off-screen, the tab is hidden or the library handoff settles.

## Release verification

Public YouTube counts and exact oEmbed titles were checked on 29 November 2026. Kshyv’s Videos tab and long-form uploads playlist showed 12 released devotional uploads. The ranking uses public regular-video watch-page counts. Aum’s public Albums and Singles shelf showed 12 releases. I compared the public track counts within each album and selected its highest-viewed track. I omitted Chamakam because its sleeve is the mirror of Namakam’s higher-ranked sleeve. The result is 12 Kshyv and 11 Aum releases. Exact YouTube titles are stored in the catalogue, with the original display labels retained for the ten existing IDs. [Kshyv uploads](https://www.youtube.com/channel/UCBGcVLIzzhoIo_zV4ghUseQ/videos) · [Aum albums and singles](https://www.youtube.com/channel/UCxbJpc0G2Y3OTyFn0460pRg/releases)

I fetched YouTube’s oEmbed endpoint for every final URL at 04:49 IST. The 23 responses all returned HTTP 200 with an exact match for the stored title and the expected channel author. A separate display label preserves the existing typography and shorter song titles. [result.md](<D:/Anyrvaan Studio Projects/03 Ideas bank (next versions)/kshyv-aum-page/screens-v4-advanced/result.md>)

A fresh check on 29 November at 05:48 IST again returned HTTP 200 and an exact title for all 23 URLs.

## Files

| File | Responsibility |
| --- | --- |
| `src/pages/kshyv-aum.astro` | Centered letter reveal, captions, library and dialog. |
| `src/styles/kshyv-aum.css` | Gap sizing, centered type, gate light and the 330svh stage. |
| `src/scripts/kshyv-aum-page.ts` | Loader, lazy field startup, filter, dialog and pause state. |
| `src/scripts/kshyv-aum-field.ts` | Viewport and grid metrics, shared camera, rendering, hit testing and fallback. |
| `src/scripts/kshyv-aum-formations.ts` | Gate lattice and angles, camera motion, scroll spring, formations and card exits. |
| `src/scripts/kshyv-aum-field.worker.ts` | OffscreenCanvas rendering through the shared field chunk. |
| `src/data/kshyv-aum.ts` | Ranked releases, exact oEmbed titles and shorter display labels. |
| `src/data/kshyv-aum-atlas.json` | Tile IDs, channels, leads and placeholder IDs. |
| `scripts/build-kshyv-aum-assets.mjs` | Square cover lookup, graphite override, thumbnail framing and WebP encoding. |
| `public/kshyv-aum/` | Small and detail covers, atlas and share image. |

## Add a release

1. Add the release to the appropriate ranked array in `src/data/kshyv-aum.ts`. Keep existing slugs. Use the exact oEmbed title and an optional display label. Rank Kshyv by regular-upload view count and Aum by the highest-viewed track per distinct sleeve.
2. Set `KSHYV_COVER_ROOT` to override the primary library at `D:\AUM KSHYV\AI Music Channel`. The builder next checks `D:\AUM KSHYV\Music - Ready - 296 Songs`, then the official `maxresdefault.jpg` and `hqdefault.jpg`. Ardhnarishwar uses the graphite companion directly. Set a framing override where the source needs one.
3. Run the builder from the checkout root with Node 22.18+ and an ffmpeg with WebP support. Set `KSHYV_FFMPEG` to select another executable.

   ```powershell
   $env:KSHYV_COVER_ROOT = 'D:\AUM KSHYV\AI Music Channel'
   node scripts/build-kshyv-aum-assets.mjs
   ```

4. Check that the manifest has no placeholders and review the square crops. The builder tries atlas qualities 85, 80 and 76 against a 900 KB limit, and caps each detail WebP at 150 KB.

The 23 interleaved atlas tiles come from 22 release thumbnails and the Ardhnarishwar graphite drawing at `src/content/studies/_companions/04-ardhnarishwar-companion.jpeg`. Both music-library roots matched zero covers in the regeneration. The rebuilt atlas keeps 23 distinct tiles and zero placeholders. The square crops retain the faces, blessing hands, weapons or complete figures chosen for the devotional artwork.

## Validation and performance

Astro 7.0.7 reported 0 errors, 0 warnings and 125 informational hints across 68 files. The production build generated 54 pages. The compiled page script is 7,253 B. The field and worker total 16,508 B. The 1280 × 1280 atlas is 417,538 B. The largest detail WebP is 149,156 B. The Ardhnarishwar cover is 11,736 B and its detail WebP is 140,898 B.

Chrome exercised the worker, the main-thread fallback and the static library. The five gate samples at each tested width had zero same-layer overlap. Across six viewport widths and a coarse-pointer tablet, the smallest projected same-layer gap was 3.25 px, the smallest front-face perspective ratio was 1.248× and the lowest sampled artwork coverage was 27.22%. The rear planes show through the front gutters with partial occlusion between planes. [Browser checks](<D:/Anyrvaan Studio Projects/03 Ideas bank (next versions)/kshyv-aum-page/screens-v6-gate/browser-checks.json>)

Mobile Lighthouse passed all four thresholds in two runs. At benchmarkIndex 2899 it scored 100 with 41 ms TBT, 0.000024 CLS and 908 ms LCP. At benchmarkIndex 3004.5 it scored 98 with 138 ms TBT, 0.000024 CLS and 909 ms LCP. [Lighthouse report](<D:/Anyrvaan Studio Projects/03 Ideas bank (next versions)/kshyv-aum-page/screens-v6-gate/mobile-lighthouse.json>)

[Browser captures and result](<D:/Anyrvaan Studio Projects/03 Ideas bank (next versions)/kshyv-aum-page/screens-v6-gate/result.md>)
