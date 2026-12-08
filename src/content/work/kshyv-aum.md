---
title: "Kshyv × Aum"
summary: "A scrolling page for twenty-three devotional releases, rebuilt around cymatics after the first version came back as a copy of the site that inspired it."
year: "2026"
group: music
order: 3
tags: ["Interactive", "WebGL", "Art Direction"]
# The card plays the page scrolling itself — a capture of the real thing, not a mockup.
# `cover` stays underneath as the share image, which has to be a real file.
coverVideo: "/videos/kshyv-aum/kshyv-aum-hero"
coverVideoHero: true
cover: "../../assets/work/kshyv-aum/02-drift.jpg"
coverAlt: "Devotional covers drifting at mixed depths over a blue standing wave"
thesis: "Sound organises matter. If the page is about music, that should be the thing moving the page, not a motion language borrowed from somebody else."
gallery:
  - src: "../../assets/work/kshyv-aum/01-rejected.jpg"
    alt: "The rejected first version: covers tiled in two dense walls, faces cut by the viewport edges"
    caption: "The version that didn't ship"
    note: "Fast, polished, and wrong. Ninety-eight on mobile. Look at the right edge: the frame cuts straight through a face, and the covers are skewed to fake depth so the artwork leans and is sliced at the same time. The headline even borrowed the parenthesis trick from the reference site."
  - src: "../../assets/work/kshyv-aum/02-drift.jpg"
    alt: "Fourteen covers drifting at mixed depths over a faint blue standing wave"
    caption: "The opening"
    note: "Fourteen covers on a jittered grid, each one bounded by the slack left in its own cell, so neighbours can close to a twenty-pixel gap and never touch. The plate behind them is at full strength here and gone by the time you've scrolled a third of the way down."
  - src: "../../assets/work/kshyv-aum/03-figure.jpg"
    alt: "The covers gathered onto the antinodes of a circular standing wave"
    caption: "The figure"
    note: "Scroll tightens the mode from three lobes to seven, and the drifting covers gather onto the antinodes as it does. This is the one moment the page states its idea outright."
  - src: "../../assets/work/kshyv-aum/04-channels.jpg"
    alt: "The two channels arranged along a single figure-eight, labelled Kshyv and Aum"
    caption: "Two channels, one figure"
    note: "Kshyv and Aum stop being two orbits and become one lemniscate: each owns a lobe, and every cover runs out from the shared crossing, round its lobe and back through the centre. Depth comes from the same angle driving the figure, so where the streams meet one passes in front and the other behind."
  - src: "../../assets/work/kshyv-aum/05-ribbon.jpg"
    alt: "All twenty-three covers strung along a single curve across the frame"
    caption: "Every release, one line"
    note: "The last formation before the page hands off to the real HTML grid underneath it, twenty-three releases on a single curve, which is also the plainest statement of what the catalogue is."
draft: false
---

The music is written from Sanskrit hymns and released on two channels, Kshyv and Aum. Twenty-three of those releases needed somewhere to live that wasn't a YouTube grid.

The first brief pointed at an admired site and asked for something in that spirit. What came back was in that spirit the way a cover band is in the spirit of a song. It had the loader counting up to a hundred, the covers bursting out and tumbling with motion blur, the same covers reforming into a drum, a ribbon, a tilted grid. It even had the parenthesis trick in the headline. It was competent and it was fast (ninety-eight on mobile, a nine-tenths-of-a-second largest paint) and it very nearly shipped, because the numbers were good and nothing was visibly broken.

What stopped it was looking at the top of the page properly. Shiva's face was cut in half by the right edge of the viewport. The covers were skewed to fake depth, so the artwork was leaning and sliced at the same time. These are devotional images. The studio has a rule about them that predates this project: never crop a deity to the torso, never let the frame cut the face. The build hadn't broken a rule it didn't know about, but it would still have gone out under the Anyrvaan name.

The deeper problem was that none of the motion meant anything. Cards tumbled because tumbling reads as expensive. The loader counted because counting reads as loading, though the page was waiting on nothing and the number was invented. Strip the artwork out and the page could have been selling project management software.

So the search turned to a reason for things to move, and it was already in the subject. *Nāda* is sound as the thing the world is made of. Cymatics is the physical version of the same claim: a struck plate throws powder off its antinodes and the powder settles on the nodal lines, which is why a note has a shape. That gave the page one idea instead of five formations. A plate of standing waves sits behind the covers, loudest at the opening and withdrawn by the time you've scrolled a third of the way down. The covers drift in front of it, and they answer to it: each one samples the wave at its own position, which nudges it along its radius and breathes its scale by a few percent. Small enough to read as life rather than as an effect, but it means the field and the plate are one phenomenon rather than two layers.

Scroll tightens the mode from three lobes to seven, and the drifting covers gather onto the antinodes as it does. Further down, the two channels stop being two orbits and become one lemniscate: Kshyv owns the left lobe, Aum the right, and every cover runs out from the shared crossing, round its lobe and back through the centre. Depth comes from the same angle driving the figure, so where the two streams meet in the middle one passes in front and the other behind instead of colliding.

Most of the work after that was subtraction. The covers are contained inside their square rather than cropped to fill it, so nothing is ever cut. They translate and change depth but never rotate past about ten degrees, so no deity hangs at an angle. In the opening they sit on a jittered grid rather than a random scatter (a random scatter guarantees overlaps once you have more than a handful) and every offset that moves a card is measured against the slack left in its own cell, so neighbours can close to a twenty-pixel gap and never touch. The headline got a pool of blurred dark behind it and lost a third of its size. The loader is gone, and nothing replaced it.

The page is live at [Kshyv × Aum](/kshyv-aum/). It is better scrolled than described: the plate only makes sense once you watch the covers answer to it.

The honest summary is that the first version was faster to build, scored better on every available metric, and was wrong. The second one is the same catalogue, the same covers, the same links out to YouTube. What changed is that everything on screen now descends from one idea, and that idea belongs to the music instead of to a reference site.
