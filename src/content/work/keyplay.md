---
title: "KEYPLAY"
summary: "A 19-second keyboard ad where the Esc key runs away. Every key, spring, light and sound in it was written in code, with no 3D software and no AI video."
year: "2026"
group: commercial
order: 0.9
tags: ["Product Film", "Spec Ad", "WebGL", "Made with Code"]
coverVideo: "/videos/keyplay/keyplay-hero"
cover: "../../assets/work/keyplay.jpg"
coverAlt: "An orange Esc key popping off a blue and white mechanical keyboard on a mint green desk"
thesis: "What if the key you press to get out is the one that actually leaves?"
video: "/videos/keyplay/keyplay.mp4"
poster: "/videos/keyplay/poster.jpg"
gallery:
  - src: "../../assets/work/keyplay/01-esc.jpg"
    alt: "An orange Esc key jumping off a blue and white keyboard"
    caption: "Esc escapes"
    note: "The whole ad hangs off one small joke. You press Esc to get out of things, so this Esc gets out. It hops off the board and straight at the lens."
  - src: "../../assets/work/keyplay/02-launch.jpg"
    alt: "Rows of keycaps lifting off a keyboard in a wave"
    caption: "The rows follow"
    note: "Once one key goes, the rest go too, row by row, as a wave. Each key has its own little delay, so it ripples instead of jumping all at once."
  - src: "../../assets/work/keyplay/03-switch.jpg"
    alt: "An exploded mechanical switch with a gold spring floating in a green tunnel among keycaps"
    caption: "Inside the switch"
    note: "This is where a product ad usually shows off the parts. We pulled a switch apart in mid-air so you can see the gold spring. It's the one shiny thing in the film."
  - src: "../../assets/work/keyplay/04-ports.jpg"
    alt: "Close up of the back of the keyboard showing a switch, a USB-C port and a USB port"
    caption: "The boring bit, made nice"
    note: "Every keyboard ad has to show the ports. We gave them the same soft light as everything else and moved on quickly."
  - src: "../../assets/work/keyplay/05-paper.jpg"
    alt: "A sheet of paper with a play symbol sweeping across a keyboard on a desk"
    caption: "Paper wipe"
    note: "The Esc key comes back down on the spacebar and a sheet of paper wipes the scene. It's a transition that's also a thing in the room."
  - src: "../../assets/work/keyplay/06-pinball.jpg"
    alt: "A keyboard set into a blue pinball table with star bumpers and flippers"
    caption: "Pinball"
    note: "The keyboard becomes a pinball table. The ball hits four bumpers, one after the other, spelling P, L, A, Y, nine frames apart."
  - src: "../../assets/work/keyplay/07-colourways.jpg"
    alt: "An orange, white and blue keyboard under the KeyPlay logo"
    caption: "Four colourways"
    note: "The pinball turns into the dot in the logo. Then the keyboard changes colour four times, each one rolling across the keys as a wave."
  - src: "../../assets/work/keyplay/08-wordmark.jpg"
    alt: "A blue and orange keyboard under the KeyPlay wordmark and the line Just Your Type"
    caption: "Just Your Type"
    note: "The last frame. The logo lettering was drawn in code too, so it could move with the rest of the film."
draft: false
---

### Watch it first

It's 19 seconds. The Esc key runs off, the rest of the keyboard follows, and by the end it's a pinball table.

KEYPLAY isn't a real brand. We made it up so we'd have something to make an ad for, so there's nothing to buy.

### No 3D software, no AI video

Nothing in this film was modelled in Blender or made by a video model. Every keycap, switch, spring and port is built in code with Three.js and WebGL, and drawn in the browser. The lettering is drawn in code too, and so is the sound. Every click and clack is made in JavaScript, not taken from a sound library.

The light comes from soft glowing cards placed around the keyboard, the way a product photographer would set up a studio. Each frame is drawn four times with tiny shifts and blended, which is what makes the edges look like a camera shot instead of a video game.

Then a script steps through the film one frame at a time, saves every frame in 4K, and FFmpeg joins them into the video.

### The order we worked in

We kept to a fixed order and didn't skip ahead. First the shapes, so you could tell what everything was in plain grey. Then where things touch, then the camera, then the motion. Only after that did we do materials, light, type, sound and the final export.

It's slower at the start and much faster at the end, because you never have to relight a shot you've already decided to cut.

### Where the idea came from

The beat order follows a real keyboard launch ad that we studied as a reference: the parts, the ports, the colourways, the logo at the end. We kept that rhythm and built everything else ourselves, including the story of the runaway key, the pinball and every frame you see.
