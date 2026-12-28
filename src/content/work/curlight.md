---
title: "Curlight"
summary: "A reading light ad set on a night train. She lifts the corner of her lamp, the page of Moby-Dick turns into the sea, and the man asleep next to her never wakes up."
year: "2026"
group: commercial
order: 4
tags: ["Spec Ad", "Product Film", "AI Filmmaking", "Made with Code"]
coverVideo: "/videos/curlight/curlight-hero"
cover: "../../assets/work/curlight.jpg"
coverAlt: "A small sailing ship in a dark storm, lit gold, rising out of the open page of a book"
thesis: "A reading light that only lights your page. So what if your page was the whole ocean?"
video: "https://youtu.be/ZL_yEPNq4Bs"
poster: "/videos/curlight/poster.jpg"
draft: false
---

### Watch it first

It's 27 seconds. A woman is reading Moby-Dick on a night train. The train goes into a tunnel and the lights die. She lifts the corner of her lamp, the page turns into the sea, and a whale comes out of the book. The old man asleep next to her doesn't wake up.

Curlight isn't a real product. The name and the lamp are ours, so this is a spec ad and there's nothing to buy. The people in it aren't real either. The train scenes were made with AI.

### The lamp came first

Before any story, we designed the thing. Curlight is one thin curved sheet of brushed metal that clips to the top of your book. Folded flat, it's off. Lift it like the corner of a page and it's on. A small knurled brass pin sets how bright it is, and the light is warm and stays on your page.

That last part became the story. If the light only reaches her page, then whatever happens on that page can be as big as we like, and the person next to her sleeps through all of it.

### Image models can't set type

We picked Moby-Dick, chapter 51, where a whale's spout shows up on a moonlit night. The book had to look like a real paperback, halfway through, dense with text. Every image model we tried gave us gibberish or a page that looked too neat to be real.

So we typeset the real pages ourselves, in HTML, from the original text. Pages 246 and 247, set in Garamond, 30 lines each. That spread went in as the exact page for every storyboard frame, and the storyboard ended up as 14 frames, from the cabin at dusk to the lamp folding flat.

### Then it stalled

Our first tries with Google Flow went badly. The page flipped over by itself and the words turned into nonsense. "Moby-Dick" came out as "Mody-Dick". We tried building the page turn in code instead, and it looked like a stiff sheet of card folding over.

At that point I said I was getting bored, and we parked the whole film.

### What brought it back

The next day I tried Seedance on Higgsfield. I gave it 19 reference pictures in order: the reader, the old man, the lamp off, on and close up, the typeset page, and the storyboard frames. It came back with a 30-second take in one go, and it was the first version that felt like a film.

We cut it in Remotion. It now starts on the train instead of the page, and we took out a shot where she laughs as light streams into the book. Until the lamp comes on, the picture is cold and teal with black bars top and bottom, under a low drone. When the light comes on, it all turns warm and the bars open up.

### The ending is code, not AI

The last few seconds are the lamp on its own, and none of that is AI. It was built in Three.js the same way we built [KEYPLAY](/work/keyplay/): a brass pin with 72 ridges, brushed metal on the curve, and a warm reflector underneath. The camera pulls back, the pin turns, the sheet lifts, there's one small click, and the light comes on. The name and the line "One more page" are set in code on top.

Doing it in code means the lamp looks exactly the way we designed it, right down to the ridges on the pin.

### What still bugs me

**It's soft.** The AI footage came out at 720p, so the fine text and the skin will never be sharp, however big we export it.

**The pages don't all read.** In the wide shots, some of the lines on the page turn to mush if you pause and look closely.

**The pin close-up.** When she turns the pin, the whole frame gets brighter, not only the page, and her hand goes a little orange.
