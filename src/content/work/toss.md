---
title: "TOSS!"
summary: "A 19-second pet ad where a corgi puppy chases one biscuit through a record, two hoops and a mail slot, then rides a paper plane. Every frame, the fur and the music were made in code."
year: "2026"
group: motion
order: 0.5
tags: ["Product Film", "Spec Ad", "WebGL", "Made with Code"]
coverVideo: "/videos/toss/toss-hero"
cover: "../../assets/work/toss.jpg"
coverAlt: "A fluffy corgi puppy popping through a brass mail slot, a biscuit and an envelope on the mat below"
thesis: "Mochi wants one biscuit. The machine keeps throwing it somewhere else."
video: "https://youtu.be/Mq1108f2GVU"
poster: "/videos/toss/poster.jpg"
draft: false
---

### Watch it first

It's 19 seconds. A pet camera throws a biscuit, and Mochi chases it across a spinning record, through two hoops and out through a mail slot. The envelope he knocks loose folds itself into a paper plane, and he flies it home.

TOSS! isn't a real product. We made up a pet camera that throws treats so we'd have something to make an ad for, so there's nothing to buy.

### Casting a dog

We started the way you'd start any film with an actor: auditions. We made six corgi characters as AI concept pictures, each with its own personality. Mochi's was "Jumps first. Aims later." He got the part.

That picture was only a reference. Nothing from it is in the film.

### Building him in code

Mochi is built in code with Three.js, starting with his head. It's made of curved surfaces, and the fur is lots of thin tapered strands that are combed in different directions around his cheeks, ears and muzzle. His eyes have their own shader that draws the fibres in the iris and the little reflections on top.

We tested the head on its own first, turning it all the way round and then making it glance, lift an ear and smile. Then came the body. Each paw that touches the floor is pinned to that spot, so his feet don't slide while his shoulders and hips move above them. His chest, tail and legs each lag a little behind the rest of him, which is what makes him feel soft and heavy, and not like a toy.

### Seven versions of the ad

The first real test was six seconds of him catching a biscuit. After a few longer shot tests came seven full versions of the ad, and most rounds got two separate reviews. One reviewer looked only at the story and the acting. The other looked only at the picture: where things are in the frame, the light and the camera.

Some of what they caught:

- His eyes were being turned inward twice, once in the model and once in the animation, so sometimes his pupils vanished behind his nose. In the air he was looking down while the biscuit was above him.
- He missed the biscuit standing up, and one frame later he was lying on his back on a record. Nothing showed how he got there. Now you see him tumble, and his landing is what starts the record spinning.
- The swipe at the biscuit pointed the wrong way, and the jump after the sneeze flipped direction across a cut.

The last version added the mail slot. The biscuit goes through it, Mochi follows and gets an ear caught for a moment, and the envelope he knocks off the mat becomes the paper plane.

### Sound and finish

The music and every sound in the film are made in code too, including the biscuit crunch, the thumps and the paw taps. Where Mochi's paws hit the floor in the animation, that's where the taps go in the sound.

Each frame was rendered at full 4K in the browser, 570 frames in all, and FFmpeg joined them into the video. The TOSS! letters at the end were picked from an AI concept frame. Then each letter was cut out and animated in code as its own little piece.

### What still bugs me

**The hoop crosses his face.** As the camera moves through the second hoop, it passes in front of him for a moment.

**The machine has corners.** If you look closely at its shoulders, you can see small flat facets where it should be smoothly curved.

**The biscuit is too neat.** Its edges and holes are all the same, and a baked biscuit would be a bit more uneven.
