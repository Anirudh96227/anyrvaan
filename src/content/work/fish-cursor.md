---
title: "Fish Cursor"
summary: "A 28-second film in one unbroken shot: a blinking text cursor leaves its laptop, splits into four lights, draws a koi in a sketchbook, and the koi swims back into the screen. Nothing was filmed."
year: "2026"
order: 4
tags: ["Concept Film", "Real-time 3D", "Made with Code", "Motion Design"]
coverVideo: "/videos/fish-cursor/fish-cursor-hero"
coverVideoHero: true
cover: "../../assets/work/fish-cursor.jpg"
coverAlt: "A glowing koi made of light arcing over a laptop in a dark room, trailing colour across the desk"
thesis: "Every impossible thing in the film obeys real light. The cursor is the only lamp in the room, so when it leaves the screen, the room has to follow it."
facade:
  hero:
    youtube: "https://youtu.be/0GS_MpLsiQo"
    poster: "/videos/fish-cursor/poster.jpg"
    posterAlt: "A glowing koi made of light arcing over a laptop in a dark room"
    caption: "Fish Cursor — 28 seconds, one continuous shot, no footage."
gallery:
  - src: "../../assets/work/fish-cursor/01-brb.jpg"
    alt: "A dark desk at night, a laptop screen reading brb with a single glowing cursor beneath it"
    caption: "It types brb and leaves"
    note: "The whole film is set up in this one frame. The cursor is not a graphic sitting on a screen — it is a shadow-casting point light, and it is the only light in the room. Every blink floods the desk. That rule is what makes everything after it feel physical rather than drawn."
  - src: "../../assets/work/fish-cursor/02-drawn.jpg"
    alt: "Four coloured lights drawing the outline of a koi onto an open sketchbook page"
    caption: "Four lights draw a fish"
    note: "After the cursor splits, the four are pencil tips. They draw one koi on the right-hand page in hatched colour. It had to look drawn — stippled, uneven, a hand's work — because the next beat only lands if you believe a drawing came alive."
  - src: "../../assets/work/fish-cursor/03-koi.jpg"
    alt: "A three-dimensional glowing koi swimming in an arc over the laptop, leaving a coloured trail"
    caption: "The drawing inflates"
    note: "The pencil lines fade out as real skin takes over — clearcoat, iridescence, shader scales, translucent fins with rays that bend. This is the part I am least happy with. It still reads slightly as a tube with the drawing wrapped on it. A real koi has a hump behind the head and a tapered tail stock, and mine does not, quite."
  - src: "../../assets/work/fish-cursor/04-into-screen.jpg"
    alt: "The koi swimming inside the laptop screen among the letters of the word Anyrvaan"
    caption: "Back in through the glass"
    note: "It dives into its own screen and swims among the letters, lighting each one in a colour with a note as it passes. Getting in and out of the glass is the hardest seam in the film: the 3D body slides in while the flat screen koi draws itself from the same point, same heading, same tail phase."
  - src: "../../assets/work/fish-cursor/05-moon.jpg"
    alt: "A crescent of light in a night window above a laptop, resolving into the Anyrvaan mark"
    caption: "It goes home as the moon"
    note: "One cursor climbs out of the coffee, up the wall, and bends into a crescent in the window. The crescent duplicates and turns, and that is the Anyrvaan mark. The film ends still, which is the only way the line underneath it means anything."
draft: false
---

### A cursor is a light

The idea came from a stupid question: if a text cursor is bright, what is it lighting?

On a real screen, nothing. It is a rectangle of pixels. But if you take it seriously for one second — if the cursor is an actual lamp sitting inside a dark room — then every blink should throw the desk into light and drop it back into black. The keyboard should catch an edge. The mug should cast a shadow that moves.

So that became the rule for the whole film, and it is the only reason any of it works. **Every impossible moment obeys real light physics.** The cursor is a shadow-casting point light. The screen and the window are area lights. When four coloured lights mix, they read as white, because that is what coloured light does.

Nothing in the 28 seconds is filmed. There is no footage, no stock, no plate. It is React Three Fiber inside Remotion, physically lit, rendered as real-time 3D.

### The shot never cuts

One continuous move, start to finish.

It opens on an extreme close-up of the blinking cursor and pulls back to find the dark room and an empty night window. The cursor types **brb** on its own screen, then drips off the bottom of it and hops across the keys spelling *Anyrvaan*, the screen flipping colour on every letter — saffron, ultramarine, rose, mint, cream — and the room flashing with each one.

Then the camera pushes into the cursor until it vibrates, burns white at the edges, and splits into four.

The four draw the koi. The koi inflates, swims a slow loop around the laptop, dives into the screen, leaps back out, and goes into the coffee. A single cursor climbs out of the steam and goes up the wall to be the moon.

### Making it look like a phone

The thing that sells it is not the 3D. It is the camera pretending to be bad at its job.

There is handheld drift. The autofocus hunts and overshoots. Auto-exposure lags behind the colour flashes by a few frames, so the room blows out and then recovers, the way a phone does. There is a lens ghost and sensor grain over everything.

Take those four things away and it reads instantly as CGI. Put them back and people ask what app it was shot on.

### What I would still fix

**The fish is not fish enough.** When the drawing inflates into 3D it is still essentially a lathed tube with fins. A koi has a specific silhouette — a slight hump behind the skull, a mouth with barbels, a peduncle that narrows before the tail — and none of that is modelled. The pattern is pencil hatching stretched over a body rather than kohaku markings with soft bleeding edges.

**The glass is still a seam.** Going into the screen is a plunge-and-handover. It should be a nose-first push through a ripple in the glass, with refraction at the contact point and a bulge on the way back out. Right now the cut is hidden rather than solved, and I can see it every time.

This cut is the wide one. There is a 9:16 version with a different middle — the four draw a flower and give it to a plant instead — which is its own film rather than a crop of this one.
